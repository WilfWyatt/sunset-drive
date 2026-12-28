import * as THREE from 'three';
import { clamp, mulberry32 } from './track.js';
import { createDust } from './dust.js';
import { stepWeather, weatherNow, weatherRamp } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Weather particles: rain, snow, lightning and the dust storm        */
/* ------------------------------------------------------------------ */

// The weather ramp starts a little way into the run, so the light fades
// and the road is wet before the sun goes down. The live strength and
// wind come from weather.js, which makes each run different.
export function rainLevel(dusk) {
  return weatherRamp(dusk);
}

const DROPS = 700;
const HALF_W = 19; // half the width of the rain volume around the camera
const TOP = 15; // highest drop, above the camera
const BOTTOM = -9; // lowest drop, below the camera
const NEAR = 3.4; // nearest drop, so none fall right onto the lens
const FAR = -34; // furthest drop
const FALL_MIN = 24; // slowest drop, units per second
const FALL_MAX = 36; // fastest drop

const FLAKES = 520;
const S_TOP = 14;
const S_BOTTOM = -5;
const S_NEAR = 2.7;
const S_FAR = -33;
const S_FALL_MIN = 4.5;
const S_FALL_MAX = 9.5;

// A soft white streak: bright down the middle, fading at the sides and ends.
function makeStreakTexture() {
  const W = 16;
  const H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const fy = y / (H - 1);
    const up = Math.pow(Math.sin(Math.PI * fy), 0.55);
    for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - W / 2) / 1.3;
      const a = up * Math.exp(-dx * dx) * (0.55 + 0.45 * fy);
      const o = (y * W + x) * 4;
      img.data[o] = 255;
      img.data[o + 1] = 255;
      img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * Math.min(1, a));
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A round soft snowflake: a bright middle that fades to nothing.
function makeFlakeTexture() {
  const S = 24;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - S / 2) / (S / 2);
      const dy = (y + 0.5 - S / 2) / (S / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      const a = Math.max(0, 1 - d);
      const o = (y * S + x) * 4;
      img.data[o] = 255;
      img.data[o + 1] = 255;
      img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * a * a);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createRain(scene) {
  const dust = createDust(scene);
  const rand = mulberry32(7143);

  // Rain streaks.
  const pos = new Float32Array(DROPS * 3);
  const fall = new Float32Array(DROPS);
  for (let i = 0; i < DROPS; i++) {
    pos[i * 3] = (rand() * 2 - 1) * HALF_W;
    pos[i * 3 + 1] = BOTTOM + rand() * (TOP - BOTTOM);
    pos[i * 3 + 2] = FAR + rand() * (NEAR - FAR);
    fall[i] = FALL_MIN + rand() * (FALL_MAX - FALL_MIN);
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  const mat = new THREE.PointsMaterial({
    map: makeStreakTexture(),
    color: 0xd3e3f4,
    size: 0.7,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.visible = false;
  scene.add(points);

  // Snow flakes, slower and larger than the rain.
  const sPos = new Float32Array(FLAKES * 3);
  const sFall = new Float32Array(FLAKES);
  const sSway = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) {
    sPos[i * 3] = (rand() * 2 - 1) * HALF_W;
    sPos[i * 3 + 1] = S_BOTTOM + rand() * (S_TOP - S_BOTTOM);
    sPos[i * 3 + 2] = S_FAR + rand() * (S_NEAR - S_FAR);
    sFall[i] = S_FALL_MIN + rand() * (S_FALL_MAX - S_FALL_MIN);
    sSway[i] = rand() * 6.283;
  }
  const sGeo = new THREE.BufferGeometry();
  const sAttr = new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage);
  sGeo.setAttribute('position', sAttr);
  const sMat = new THREE.PointsMaterial({
    map: makeFlakeTexture(),
    color: 0xf4f8ff,
    size: 0.62,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const snow = new THREE.Points(sGeo, sMat);
  snow.frustumCulled = false;
  snow.renderOrder = 5;
  snow.visible = false;
  scene.add(snow);

  // Lightning bolt: a jagged line with two short forks, drawn during a
  // flash on the rain courses.
  const BOLT_MAX = 26;
  const boltPos = new Float32Array(BOLT_MAX * 3);
  const boltGeo = new THREE.BufferGeometry();
  const boltAttr = new THREE.BufferAttribute(boltPos, 3).setUsage(THREE.DynamicDrawUsage);
  boltGeo.setAttribute('position', boltAttr);
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xe8f1ff,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const bolt = new THREE.LineSegments(boltGeo, boltMat);
  bolt.frustumCulled = false;
  bolt.renderOrder = 2;
  bolt.visible = false;
  scene.add(bolt);

  let snowT = 0;
  let lastStrike = -1;

  function buildBolt(seed) {
    const r = mulberry32(seed || 1);
    const pts = [];
    let x = 0;
    let y = 58;
    pts.push([x, y]);
    for (let i = 0; i < 8; i++) {
      x += (r() * 2 - 1) * 8;
      y -= 6.2 + r() * 1.4;
      pts.push([x, y]);
    }
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
    for (let b = 0; b < 2; b++) {
      const from = pts[2 + b * 2];
      let bx = from[0];
      let by = from[1];
      for (let i = 0; i < 2; i++) {
        const nx = bx + (b === 0 ? -1 : 1) * (4 + r() * 6);
        const ny = by - 4 - r() * 3;
        segs.push([[bx, by], [nx, ny]]);
        bx = nx;
        by = ny;
      }
    }
    const n = Math.min(BOLT_MAX, segs.length * 2);
    for (let i = 0; i < n; i++) {
      const p = segs[i >> 1][i & 1];
      boltPos[i * 3] = p[0];
      boltPos[i * 3 + 1] = p[1] - 30;
      boltPos[i * 3 + 2] = 0;
    }
    boltGeo.setDrawRange(0, n);
    boltAttr.needsUpdate = true;
  }

  // dt is 0 while paused. level is the weather ramp, speed the car speed
  // in road units. weather.js decides what kind of weather is active.
  function update(dt, camera, level, speed = 0) {
    stepWeather(dt, level, speed);
    const w = weatherNow();
    const kind = w.kind;
    const on = w.strength > 0.01;

    // Dust on Desert Dusk.
    dust.update(dt, camera, kind === 'dust' ? w.strength : 0, speed, w.wind, w.gust);

    // Rain on Sunset Hills and Forest Road.
    const rainOn = kind === 'rain' && on;
    points.visible = rainOn;
    if (rainOn) {
      mat.opacity = Math.min(1, 0.58 * w.strength + 0.08 * w.gust);
      points.position.set(camera.position.x, camera.position.y, 0);
      const h = TOP - BOTTOM;
      const wd = HALF_W * 2;
      const drift = (w.wind * 4.2 - speed * 0.04) * dt;
      const fat = 1 + 0.25 * w.gust;
      for (let i = 0; i < DROPS; i++) {
        const o = i * 3;
        pos[o + 1] -= fall[i] * fat * dt;
        if (pos[o + 1] < BOTTOM) pos[o + 1] += h;
        pos[o] += drift;
        if (pos[o] < -HALF_W) pos[o] += wd;
        else if (pos[o] > HALF_W) pos[o] -= wd;
      }
      posAttr.needsUpdate = true;
    }

    // Snow on Frozen Tundra.
    const snowOn = kind === 'snow' && on;
    snow.visible = snowOn;
    if (snowOn) {
      snowT += dt;
      sMat.opacity = Math.min(1, 0.8 * w.strength + 0.08 * w.gust);
      snow.position.set(camera.position.x, camera.position.y, 0);
      const h = S_TOP - S_BOTTOM;
      const wd = HALF_W * 2;
      const drift = (w.wind * 6.5 - speed * 0.035) * dt;
      const rush = 0.75 + 0.35 * w.gust;
      for (let i = 0; i < FLAKES; i++) {
        const o = i * 3;
        sPos[o + 1] -= sFall[i] * rush * dt;
        if (sPos[o + 1] < S_BOTTOM) sPos[o + 1] += h;
        sPos[o] += drift + Math.sin(snowT * 1.7 + sSway[i]) * 0.5 * dt;
        if (sPos[o] < -HALF_W) sPos[o] += wd;
        else if (sPos[o] > HALF_W) sPos[o] -= wd;
      }
      sAttr.needsUpdate = true;
    }

    // Lightning flash and bolt.
    if (kind === 'rain' && w.flash > 0.02 && w.strikeId > 0) {
      if (w.strikeId !== lastStrike) {
        lastStrike = w.strikeId;
        buildBolt(w.boltSeed);
      }
      bolt.visible = true;
      boltMat.opacity = Math.min(1, w.flash * 1.35);
      bolt.position.set(camera.position.x + w.boltX * 75, camera.position.y - 2, -140);
    } else {
      bolt.visible = false;
    }
  }

  return { update };
}
