import * as THREE from 'three';
import './ghost.css';
import { TRACK_LEN, ROAD_HALF, ROAD_Y, VISIBLE, mod, clamp, lerp, elevationAt, sampleX, activeCourse, COURSES, DEFAULT_COURSE } from './track.js';
import { buildCar, CAR_TYPES } from './car.js';
import { activeMode } from './cup.js';

/* ------------------------------------------------------------------ */
/*  Ghost car: a see-through car that repeats your best run            */
/* ------------------------------------------------------------------ */

// In Sprint and Score run, the best run of that car, mode and course is
// recorded as a row of [distance, lateral] samples. A new run plays it back
// in a ghost car, so you can race yourself. The ghost cannot touch the player
// or traffic. Each course keeps its own ghost, because the bends and hills
// change the line you drive.

const KEY = 'sunset-drive-ghost-v1'; // local storage key for the saved best runs
const STEP = 0.1; // seconds between recorded samples (ten per second)
const MODES = ['sprint', 'goal', 'race'];
const M_PER_UNIT = 4 / 3.6; // metres per road unit, the same as the distance readouts

const wrapDelta = (v) => mod(v + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;

// Saved runs are keyed by mode, car and course, for example goal:gt:desert.
// The menu makes the run's course the active course before the run starts.
const ghostKey = (state) => `${activeMode(state)}:${state.type}:${activeCourse().id}`;

// One saved run is kept for each car in each mode and on each course, so
// the ghost matches the car you drive, the road you drive and its bests.
// Junk or missing data is skipped.
function readRec(rec) {
  if (!rec || typeof rec !== 'object') return null;
  if (!Number.isFinite(rec.dur) || rec.dur <= 0) return null;
  const pts = rec.pts;
  if (!Array.isArray(pts) || pts.length < 4 || pts.length % 2 !== 0) return null;
  let ok = pts.length <= 60000;
  for (let i = 0; ok && i < pts.length; i++) {
    if (!Number.isFinite(pts[i])) ok = false;
  }
  if (!ok) return null;
  const type = CAR_TYPES.some((t) => t.id === rec.type) ? rec.type : CAR_TYPES[0].id;
  return { type, dur: rec.dur, pts: pts.slice() };
}

function readStore() {
  const store = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved || typeof saved !== 'object') return store;
    for (const mode of MODES) {
      // Older saves hold one run per mode; move it to its car on Sunset Hills.
      const old = readRec(saved[mode]);
      if (old) store[`${mode}:${old.type}:${DEFAULT_COURSE}`] = old;
      for (const t of CAR_TYPES) {
        // Runs saved before the second course also count on Sunset Hills.
        const legacy = readRec(saved[`${mode}:${t.id}`]);
        if (legacy) store[`${mode}:${t.id}:${DEFAULT_COURSE}`] = legacy;
        for (const c of COURSES) {
          const rec = readRec(saved[`${mode}:${t.id}:${c.id}`]);
          if (rec) store[`${mode}:${t.id}:${c.id}`] = rec;
        }
      }
    }
  } catch {
    /* Storage is blocked, or it holds junk. Start with no ghost. */
  }
  return store;
}

function writeStore(store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* Storage is full or blocked. The ghost still works on this page. */
  }
}

export function buildGhost(scene, env) {
  const root = buildCar(scene, env, { compact: true });

  // One pale, see-through material for every part of the car.
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0xcfeeff,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  // The glow card and the soft shadow are flat textured planes, not car
  // parts. Remove them first so the ghost is only the see-through car.
  const extras = [];
  root.traverse((o) => {
    if (o.isMesh && o.material && o.material.userData && o.material.userData.ghostSkip) extras.push(o);
  });
  for (const o of extras) {
    if (o.parent) o.parent.remove(o);
  }
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.material = ghostMat;
    o.renderOrder = 1;
  });
  root.visible = false;

  const store = readStore();
  let rec = null; // saved run being played back, if any
  let active = false; // true while a ghost is shown
  let startPos = 0; // player road position at the start of the run
  let t = 0; // run time in seconds
  let gDist = 0;
  let gX = 0;
  let gVx = 0;
  let recording = false;
  let recT = 0;
  let nextT = 0;
  let pts = [];
  const gapEl = document.getElementById('ghost-gap');
  const gapValEl = document.getElementById('ghost-gap-val');
  let lastGap = '';
  let lastGapTone = '';

  // The ghost's distance and lateral position at run time `time`.
  function sampleAt(time) {
    const n = rec.pts.length / 2;
    const last = n - 1; // the final sample, at rec.dur
    const gridT = (last - 1) * STEP; // the last regular sample before it
    if (time >= rec.dur) return [rec.pts[last * 2], rec.pts[last * 2 + 1]];
    if (time >= gridT) {
      const u = rec.dur > gridT ? (time - gridT) / (rec.dur - gridT) : 1;
      return [lerp(rec.pts[(last - 1) * 2], rec.pts[last * 2], u), lerp(rec.pts[(last - 1) * 2 + 1], rec.pts[last * 2 + 1], u)];
    }
    const f = time / STEP;
    const i = Math.floor(f);
    const u = f - i;
    return [lerp(rec.pts[i * 2], rec.pts[i * 2 + 2], u), lerp(rec.pts[i * 2 + 1], rec.pts[i * 2 + 3], u)];
  }

  // Show how far the player is ahead of or behind the ghost, in metres.
  function showGap(gap) {
    if (!gapEl || !gapValEl) return;
    if (!Number.isFinite(gap)) {
      if (!gapEl.hidden) gapEl.hidden = true;
      lastGap = '';
      lastGapTone = '';
      return;
    }
    const m = Math.round(Math.abs(gap) * M_PER_UNIT);
    const tone = m === 0 ? 'even' : gap > 0 ? 'ahead' : 'behind';
    const text = m === 0 ? 'Even' : `${tone === 'ahead' ? 'Ahead' : 'Behind'} ${m} m`;
    if (gapEl.hidden) gapEl.hidden = false;
    if (text !== lastGap) {
      gapValEl.textContent = text;
      lastGap = text;
    }
    if (tone !== lastGapTone) {
      gapEl.dataset.tone = tone;
      lastGapTone = tone;
    }
  }

  return {
    // True when this run has a saved ghost to race against.
    hasGhost() {
      return active;
    },

    // How far the player is ahead of the ghost, in road units. Negative means behind.
    gap(state) {
      return active ? state.dist - gDist : null;
    },

    // Start a new run: load the ghost for this mode, car and course, and clear the recording.
    reset(state) {
      const playable = MODES.includes(activeMode(state));
      const key = ghostKey(state);
      rec = playable && store[key] ? store[key] : null;
      active = Boolean(rec);
      startPos = state.pos;
      t = 0;
      gDist = 0;
      gX = 0;
      gVx = 0;
      if (rec) root.setStyle(rec.type, 0xffffff);
      root.visible = false;
      recording = playable;
      recT = 0;
      nextT = STEP;
      pts = playable ? [0, 0] : [];
      showGap(null);
    },

    // One frame of the run: move the ghost on and record the player.
    tick(dt, state) {
      if (active) {
        if (dt > 0) {
          t += dt;
          const [d, x] = sampleAt(Math.min(t, rec.dur));
          gVx += ((x - gX) / dt - gVx) * Math.min(1, dt * 8);
          gDist = d;
          gX = x;
        }
        showGap(state.dist - gDist);
      } else {
        showGap(null);
      }
      if (recording) {
        recT += dt;
        while (recT >= nextT) {
          pts.push(state.dist, state.playerX);
          nextT += STEP;
        }
      }
    },

    // Called when a run ends. A run that sets a new best for its car, mode
    // and course becomes the ghost for next time on that road.
    finish(state, newBest) {
      showGap(null);
      if (!recording) return false;
      recording = false;
      if (!newBest || !MODES.includes(activeMode(state))) return false;
      pts.push(state.dist, state.playerX);
      store[ghostKey(state)] = { type: state.type, dur: Math.max(recT, 0.001), pts };
      writeStore(store);
      return true;
    },

    // Put the ghost car on the road near the player for the camera.
    place(playerPos, show) {
      if (!show) {
        root.visible = false;
        showGap(null);
        return;
      }
      if (!active || t >= rec.dur) {
        root.visible = false;
        return;
      }
      const gs = mod(startPos + gDist, TRACK_LEN);
      const d = wrapDelta(gs - playerPos);
      if (d > VISIBLE - 8 || d < -4) {
        root.visible = false;
        return;
      }
      const baseY = elevationAt(playerPos);
      const dd = Math.max(0, d);
      const slope = (elevationAt(gs + 1.8) - elevationAt(gs - 1.8)) / 3.6;
      const dx = (sampleX(dd + 1.4) - sampleX(dd - 1.4)) / 2.8;
      root.visible = true;
      root.position.set(
        sampleX(dd) + gX * ROAD_HALF,
        elevationAt(gs) - baseY + ROAD_Y + 0.006,
        -d
      );
      root.rotation.set(
        Math.atan(slope),
        -Math.atan(dx) - clamp(gVx * 0.06, -0.1, 0.1),
        clamp(-gVx * 0.04, -0.07, 0.07)
      );
    },
  };
}
