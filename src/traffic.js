import * as THREE from 'three';
import {
  TAU,
  TRACK_LEN,
  ROAD_HALF,
  ROAD_Y,
  VISIBLE,
  clamp,
  mod,
  mulberry32,
  elevationAt,
  sampleX,
} from './track.js';
import { makePixelPaint, shadeModel } from './pixelpaint.js';
import { LANES, LANE_SPEEDS, createLaneFlow } from './laneflow.js';
import { weatherNow } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Slow traffic                                                       */
/* ------------------------------------------------------------------ */

const PER_LANE = 4;
const BASE_S = [118, 286, 202];
const KIND_POOL = [
  ['hatch', 'van', 'pickup', 'hatch'],
  ['pickup', 'hatch', 'van', 'pickup'],
  ['van', 'pickup', 'hatch', 'van'],
];
const PAINT_POOL = [
  [0, 2, 4, 5],
  [1, 3, 0, 6],
  [2, 4, 5, 1],
];
const PAINT_COLORS = [0xe9b62c, 0x3f6fc0, 0xece6d6, 0x2f9c88, 0x7e6ab2, 0xcdd5dd, 0x6f8f4a];

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);
const WHEEL_GEOS = new Map();
const HUB_GEOS = new Map();

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(10,14,24,0.5)');
  gr.addColorStop(0.6, 'rgba(10,14,24,0.28)');
  gr.addColorStop(1, 'rgba(10,14,24,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeMaterials(env) {
  const standard = (opts) => new THREE.MeshStandardMaterial({ envMap: env, ...opts });
  return {
    paint: PAINT_COLORS.map((hex) =>
      standard({
        map: makePixelPaint(hex),
        color: 0xffffff,
        metalness: 0,
        roughness: 0.62,
        envMapIntensity: 0.18,
      })
    ),
    glass: standard({ color: 0x16273a, metalness: 0.3, roughness: 0.1, envMapIntensity: 0.9 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.95, metalness: 0 }),
    hub: standard({ color: 0xc6ccd4, metalness: 0.5, roughness: 0.42, envMapIntensity: 0.6 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.82, metalness: 0.08 }),
    chrome: standard({ color: 0xdfe3e9, metalness: 0.7, roughness: 0.26, envMapIntensity: 0.9 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf1ecdc, roughness: 0.62, metalness: 0 }),
    head: new THREE.MeshStandardMaterial({
      color: 0xd8d0b4,
      emissive: 0xffe6b0,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.05,
    }),
    shadow: new THREE.MeshBasicMaterial({
      map: makeShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  };
}

function box(g, mat, w, h, d, x, y, z, rx = 0, ry = 0) {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  g.add(m);
  return m;
}

// Glass pane on a flat front or rear face. `face` is 1 for the rear (+z)
// and -1 for the front (-z). The pane sits just outside the face, even when
// it is tilted, so the paint never hides it.
function glassPane(g, M, w, h, x, y, z, tilt, face) {
  const out = Math.abs(Math.sin(tilt)) * (h / 2) + 0.024;
  return box(g, M.glass, w, h, 0.028, x, y, z + face * out, tilt);
}

function addWheels(g, M, halfW, halfL, r, w) {
  const key = `${r}:${w}`;
  let tire = WHEEL_GEOS.get(key);
  if (!tire) {
    tire = new THREE.CylinderGeometry(r, r, w, 14);
    WHEEL_GEOS.set(key, tire);
  }
  let hub = HUB_GEOS.get(key);
  if (!hub) {
    hub = new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.03, 12);
    HUB_GEOS.set(key, hub);
  }
  const x = halfW + w / 2 - 0.06;
  for (const sx of [-1, 1]) {
    for (const z of [-halfL + 0.8, halfL - 0.8]) {
      const t = new THREE.Mesh(tire, M.tire);
      t.position.set(sx * x, r, z);
      t.rotation.z = Math.PI / 2;
      g.add(t);
      const h = new THREE.Mesh(hub, M.hub);
      h.position.set(sx * x, r, z);
      h.rotation.z = Math.PI / 2;
      g.add(h);
    }
  }
}

function addShadow(g, M, halfW, halfL) {
  const s = new THREE.Mesh(UNIT_PLANE, M.shadow);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.025;
  s.scale.set(halfW * 2 + 0.7, halfL * 2 + 0.8, 1);
  s.renderOrder = 2;
  g.add(s);
}

function addPlate(g, M, y, z) {
  box(g, M.plate, 0.42, 0.13, 0.025, 0, y, z);
}

// Amber indicator lamps on the four corners. The left lamps use M.indL and
// the right lamps use M.indR, so each side can blink on its own.
function addIndicators(g, M, halfW, halfL, y) {
  const x = halfW - 0.04;
  for (const s of [-1, 1]) {
    const mat = s < 0 ? M.indL : M.indR;
    box(g, mat, 0.075, 0.15, 0.055, s * x, y, halfL + 0.03);
    box(g, mat, 0.075, 0.15, 0.055, s * x, y, -halfL - 0.03);
  }
}

/* ------------------------------------------------------------------ */
/*  Traffic cars (nose toward -z, rear toward +z)                      */
/* ------------------------------------------------------------------ */

function buildHatch(M, paint) {
  const g = new THREE.Group();
  const L = 3.6;
  const W = 1.74;
  const halfL = L / 2;
  const halfW = W / 2;

  box(g, paint, W, 0.56, L, 0, 0.63, 0);
  box(g, M.trim, W * 0.99, 0.14, L * 0.99, 0, 0.34, 0);

  // Cabin sits toward the rear.
  const cabL = 2.12;
  const cabZ = 0.34;
  box(g, paint, W * 0.88, 0.58, cabL, 0, 1.17, cabZ);
  box(g, paint, W * 0.8, 0.05, cabL * 0.92, 0, 1.48, cabZ);
  glassPane(g, M, W * 0.72, 0.4, 0, 1.2, cabZ + cabL / 2, -0.14, 1);
  glassPane(g, M, W * 0.72, 0.36, 0, 1.16, cabZ - cabL / 2, 0.28, -1);
  for (const s of [-1, 1]) {
    box(g, M.glass, 0.02, 0.36, cabL * 0.68, s * (W * 0.44 + 0.005), 1.2, cabZ);
    box(g, M.tail, 0.3, 0.15, 0.04, s * (halfW - 0.24), 0.72, halfL + 0.012);
    box(g, M.head, 0.28, 0.13, 0.04, s * (halfW - 0.24), 0.72, -halfL - 0.012);
  }
  box(g, M.trim, W * 0.97, 0.15, 0.1, 0, 0.41, halfL + 0.008);
  box(g, M.trim, W * 0.97, 0.15, 0.1, 0, 0.41, -halfL - 0.008);
  addPlate(g, M, 0.57, halfL + 0.058);
  addIndicators(g, M, halfW, halfL, 0.72);

  addWheels(g, M, halfW, halfL, 0.31, 0.22);
  addShadow(g, M, halfW, halfL);
  return { group: g, halfLen: halfL, halfW };
}

function buildVan(M, paint) {
  const g = new THREE.Group();
  const L = 4.9;
  const W = 1.94;
  const halfL = L / 2;
  const halfW = W / 2;

  box(g, paint, W, 1.42, L, 0, 1.06, 0);
  box(g, paint, W * 0.92, 0.16, L * 0.98, 0, 1.82, 0);
  box(g, M.trim, W * 0.99, 0.16, L * 0.99, 0, 0.37, 0);
  box(g, paint, W * 0.96, 0.5, 0.1, 0, 0.72, -halfL - 0.02);

  // Split rear doors and windows.
  box(g, M.trim, 0.05, 1.12, 0.03, 0, 1.04, halfL + 0.008);
  for (const s of [-1, 1]) {
    box(g, M.glass, W * 0.3, 0.46, 0.035, s * W * 0.2, 1.38, halfL + 0.012);
    box(g, M.glass, 0.02, 0.44, 0.8, s * (halfW + 0.005), 1.38, -halfL + 0.85);
    box(g, M.tail, 0.16, 0.42, 0.045, s * (halfW - 0.15), 0.92, halfL + 0.015);
    box(g, M.head, 0.26, 0.16, 0.04, s * (halfW - 0.32), 0.82, -halfL - 0.04);
  }
  glassPane(g, M, W * 0.76, 0.5, 0, 1.36, -halfL, 0.08, -1);
  box(g, M.trim, W * 0.98, 0.18, 0.12, 0, 0.44, halfL + 0.02);
  box(g, M.trim, W * 0.98, 0.18, 0.12, 0, 0.44, -halfL - 0.02);
  addPlate(g, M, 0.64, halfL + 0.085);
  addIndicators(g, M, halfW, halfL, 0.92);

  // Roof rack.
  for (const z of [-1.4, 0.5]) box(g, M.trim, W * 0.76, 0.05, 0.06, 0, 1.93, z);

  addWheels(g, M, halfW, halfL, 0.36, 0.24);
  addShadow(g, M, halfW, halfL);
  return { group: g, halfLen: halfL, halfW };
}

function buildPickup(M, paint) {
  const g = new THREE.Group();
  const L = 4.7;
  const W = 1.9;
  const halfL = L / 2;
  const halfW = W / 2;

  box(g, paint, W, 0.58, L, 0, 0.76, 0);
  box(g, M.trim, W * 0.99, 0.14, L * 0.99, 0, 0.44, 0);

  // Cab toward the front, cargo bed at the rear.
  const cabL = 1.6;
  const cabZ = -0.5;
  box(g, paint, W * 0.9, 0.64, cabL, 0, 1.35, cabZ);
  box(g, paint, W * 0.82, 0.05, cabL * 0.92, 0, 1.69, cabZ);
  glassPane(g, M, W * 0.68, 0.4, 0, 1.4, cabZ + cabL / 2, -0.16, 1);
  glassPane(g, M, W * 0.72, 0.38, 0, 1.38, cabZ - cabL / 2, 0.28, -1);
  for (const s of [-1, 1]) {
    box(g, M.glass, 0.02, 0.38, cabL * 0.68, s * (W * 0.45 + 0.005), 1.4, cabZ);
  }
  box(g, M.trim, W * 0.78, 0.05, 1.55, 0, 1.06, 1.36);
  box(g, paint, W * 0.93, 0.42, 0.06, 0, 0.86, halfL + 0.005);
  for (const s of [-1, 1]) {
    box(g, M.tail, 0.22, 0.26, 0.045, s * (halfW - 0.21), 0.82, halfL + 0.03);
    box(g, M.head, 0.28, 0.16, 0.04, s * (halfW - 0.28), 0.82, -halfL - 0.012);
  }
  box(g, M.chrome, W * 0.99, 0.15, 0.12, 0, 0.5, halfL + 0.03);
  box(g, M.chrome, W * 0.99, 0.15, 0.12, 0, 0.5, -halfL - 0.03);
  addPlate(g, M, 0.68, halfL + 0.075);
  addIndicators(g, M, halfW, halfL, 0.82);

  addWheels(g, M, halfW, halfL, 0.35, 0.24);
  addShadow(g, M, halfW, halfL);
  return { group: g, halfLen: halfL, halfW };
}

/* ------------------------------------------------------------------ */
/*  Traffic system                                                     */
/* ------------------------------------------------------------------ */

// A soft wedge of headlight light on the road in front of a car. The rows
// are [z, half width, brightness]; the bright centre line fades to both sides.
function makeBeamGeometry() {
  const rows = [
    [0, 0.75, 0.9],
    [-3.5, 1.3, 0.62],
    [-10, 2.4, 0],
  ];
  const pos = new Float32Array(rows.length * 9);
  const col = new Float32Array(rows.length * 9);
  const idx = [];
  rows.forEach(([z, hw, f], i) => {
    const o = i * 9;
    pos.set([-hw, 0, z, 0, 0, z, hw, 0, z], o);
    col.set([0, 0, 0, f, f * 0.93, f * 0.78, 0, 0, 0], o);
    if (i < rows.length - 1) {
      const a = i * 3;
      const c = a + 3;
      idx.push(a, a + 1, c + 1, a, c + 1, c, a + 1, a + 2, c + 2, a + 1, c + 2, c + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// Returns the traffic cars and two helpers. `advance` moves the cars on
// the loop; `place` puts visible cars on the road for the camera.
export function buildTraffic(scene, env) {
  const M = makeMaterials(env);
  const builders = { hatch: buildHatch, van: buildVan, pickup: buildPickup };
  const rand = mulberry32(60142);
  const cars = [];
  let time = 0;

  const beamGeo = makeBeamGeometry();
  const beamMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  let beamsOn = false;

  for (let laneIdx = 0; laneIdx < LANES.length; laneIdx++) {
    for (let i = 0; i < PER_LANE; i++) {
      const kind = KIND_POOL[laneIdx][i];
      const paint = M.paint[PAINT_POOL[laneIdx][i]];
      // Each car has its own tail lamps and indicators, so brake lights
      // and blinkers can shine on one car at a time.
      const tailMat = new THREE.MeshStandardMaterial({
        color: 0x6e1310,
        emissive: 0xff2a18,
        emissiveIntensity: 1.5,
        roughness: 0.35,
        metalness: 0.05,
      });
      const indMat = () =>
        new THREE.MeshStandardMaterial({
          color: 0x7a4a10,
          emissive: 0xff9a1c,
          emissiveIntensity: 0,
          roughness: 0.4,
          metalness: 0.05,
        });
      const indL = indMat();
      const indR = indMat();
      const built = builders[kind]({ ...M, tail: tailMat, indL, indR }, paint);
      const root = built.group;
      shadeModel(root, paint);
      root.visible = false;
      scene.add(root);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 0.055, -built.halfLen - 0.05);
      beam.renderOrder = 3;
      beam.visible = false;
      root.add(beam);

      const s = mod(BASE_S[laneIdx] + i * (TRACK_LEN / PER_LANE) + (rand() - 0.5) * 50, TRACK_LEN);
      cars.push({
        root,
        beam,
        kind,
        s,
        baseS: s,
        lane: LANES[laneIdx],
        laneIdx,
        laneTarget: LANES[laneIdx],
        laneVel: 0,
        homeIdx: laneIdx,
        slot: i,
        seed: 60142 + (laneIdx * PER_LANE + i) * 7919,
        speed: LANE_SPEEDS[laneIdx],
        halfLen: built.halfLen,
        halfW: built.halfW,
        wobble: rand() * TAU,
        jolt: 0,
        laneKick: 0,
        hitCooldown: 0,
        clean: true,
        tailMat,
        indL,
        indR,
        braking: false,
        prevDelta: mod(s + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2,
      });
    }
  }

  const flow = createLaneFlow(cars);

  return {
    cars,

    // Put the traffic back on its marks for a new run. `offsets` (one per
    // car, in road units) shifts the layout for the daily challenge; other
    // modes pass none, so every run starts with the same traffic.
    reset(offsets) {
      flow.reset();
      for (let i = 0; i < cars.length; i++) {
        const t = cars[i];
        let s = mod(t.baseS + (offsets ? offsets[i] || 0 : 0), TRACK_LEN);
        // Keep the start line clear, so no car sits on the player at the start.
        if (s < 45) s = t.baseS;
        t.s = s;
        t.hitCooldown = 0;
        t.jolt = 0;
        t.laneKick = 0;
        t.clean = true;
      }
    },

    // Night runs 0 .. 1: lamps brighten and the headlight pools come on.
    // Live weather sets how much the beams glow in rain, dust or snow.
    setNight(v, wet = 0) {
      const n = Math.min(1, Math.max(0, v));
      M.head.emissiveIntensity = 0.55 + 2.65 * n;
      const tail = 1.5 + 1.9 * n;
      for (const t of cars) t.tailMat.emissiveIntensity = tail * (t.braking ? 1.9 : 1);
      const w = weatherNow();
      const glow = w.kind === 'dust' ? 0.45 * w.strength : w.kind === 'snow' ? 0.4 * w.strength : 0.35 * w.wet;
      beamMat.opacity = 0.4 * n * (1 + glow);
      const on = n > 0.01;
      if (on !== beamsOn) {
        beamsOn = on;
        for (const t of cars) t.beam.visible = on;
      }
    },

    advance(dt) {
      time += dt;
      flow.advance(dt);
      for (const t of cars) {
        t.jolt = Math.max(0, t.jolt - dt * 2.4);
        if (t.laneKick !== 0) {
          t.laneKick *= Math.exp(-dt * 4.5);
          if (Math.abs(t.laneKick) < 0.002) t.laneKick = 0;
        }
      }
    },

    place(playerPos) {
      const baseY = elevationAt(playerPos);
      for (const t of cars) {
        const d = mod(t.s - playerPos, TRACK_LEN);
        if (d > VISIBLE - 8 || d < 0.05) {
          t.root.visible = false;
          continue;
        }
        const wob = t.jolt;
        const slope = (elevationAt(t.s + 1.8) - elevationAt(t.s - 1.8)) / 3.6;
        const dx = (sampleX(d + 1.4) - sampleX(d - 1.4)) / 2.8;
        t.root.visible = true;
        t.root.position.set(
          sampleX(d) + (t.lane + t.laneKick) * ROAD_HALF,
          elevationAt(t.s) - baseY + ROAD_Y + 0.006,
          -d
        );
        t.root.rotation.set(
          Math.atan(slope),
          -Math.atan(dx) - clamp(t.laneVel * 0.07, -0.1, 0.1) + Math.sin(time * 26 + t.wobble) * 0.16 * wob,
          Math.sin(time * 21 + t.wobble) * 0.07 * wob
        );
      }
    },
  };
}
