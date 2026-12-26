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
import { PX, trafficSprite } from './carsprite.js';

/* ------------------------------------------------------------------ */
/*  Slow traffic                                                       */
/* ------------------------------------------------------------------ */

// Lanes are in road half-widths: left, centre, right.
const LANES = [-0.64, 0, 0.64];
// Each lane keeps one slow speed so cars in the same lane never bunch up.
const LANE_SPEEDS = [11.5, 13.2, 10.5]; // road units per second (42 to 53 km/h)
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

// Body sizes, used for the crash test and the wet-road streaks.
const KINDS = {
  hatch: { halfLen: 1.8, halfW: 0.87 },
  van: { halfLen: 2.45, halfW: 0.97 },
  pickup: { halfLen: 2.35, halfW: 0.95 },
};

const TAIL_OFF = new THREE.Color(0x6e1310);
const TAIL_ON = new THREE.Color(0xff2a18);
const mix = (a, b, t) => a + (b - a) * t;

const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);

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
export function buildTraffic(scene) {
  // Every traffic car is a flat pixel-art sprite, like the trees: a body
  // plane and a lamp overlay plane just in front of it. Body materials are
  // shared per kind and paint colour; the lamp overlay is shared per kind.
  const bodyMats = new Map();
  const bodyList = [];
  const lampMats = {};
  const shadowMat = new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false });

  function bodyMaterial(kind, paintIdx) {
    const key = kind + ':' + paintIdx;
    let mat = bodyMats.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ map: trafficSprite(kind, PAINT_COLORS[paintIdx]).body, alphaTest: 0.5 });
      bodyMats.set(key, mat);
      bodyList.push(mat);
    }
    return mat;
  }

  function lampMaterial(kind) {
    if (!lampMats[kind]) {
      lampMats[kind] = new THREE.MeshBasicMaterial({
        map: trafficSprite(kind, PAINT_COLORS[0]).lamp,
        transparent: true,
        depthWrite: false,
      });
    }
    return lampMats[kind];
  }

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
      const paintIdx = PAINT_POOL[laneIdx][i];
      const size = KINDS[kind];
      const spr = trafficSprite(kind, PAINT_COLORS[paintIdx]);
      const w = spr.w * PX;
      const h = spr.h * PX;

      const root = new THREE.Group();

      // Sprite planes with the origin at the bottom centre, so the car
      // stands on the road.
      const bodyMesh = new THREE.Mesh(UNIT_PLANE, bodyMaterial(kind, paintIdx));
      bodyMesh.scale.set(w, h, 1);
      bodyMesh.position.y = h / 2;
      const lampMesh = new THREE.Mesh(UNIT_PLANE, lampMaterial(kind));
      lampMesh.scale.set(w, h, 1);
      lampMesh.position.set(0, h / 2, 0.012);
      lampMesh.renderOrder = 1;
      root.add(bodyMesh, lampMesh);

      // Soft shadow under the car.
      const shadow = new THREE.Mesh(UNIT_PLANE, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      shadow.scale.set(size.halfW * 2 + 0.7, size.halfLen * 2 + 0.8, 1);
      shadow.renderOrder = 2;
      root.add(shadow);

      root.visible = false;
      scene.add(root);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 0.055, -size.halfLen - 0.05);
      beam.renderOrder = 3;
      beam.visible = false;
      root.add(beam);

      const s = mod(BASE_S[laneIdx] + i * (TRACK_LEN / PER_LANE) + (rand() - 0.5) * 50, TRACK_LEN);
      cars.push({
        root,
        beam,
        kind,
        s,
        lane: LANES[laneIdx],
        speed: LANE_SPEEDS[laneIdx],
        halfLen: size.halfLen,
        halfW: size.halfW,
        wobble: rand() * TAU,
        jolt: 0,
        laneKick: 0,
        hitCooldown: 0,
        clean: true,
        prevDelta: mod(s + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2,
      });
    }
  }

  const tailColor = new THREE.Color();

  return {
    cars,

    // Night runs 0 .. 1: lamps brighten and the headlight pools come on.
    // Wet runs 0 .. 1 with the rain: the pools shine brighter on the wet road.
    // `tint` is the dusk shade multiplier, the same one the trees use.
    setNight(v, wet = 0, tint = null) {
      const n = clamp(v, 0, 1);
      if (tint) for (const mat of bodyList) mat.color.copy(tint);
      tailColor.copy(TAIL_OFF).lerp(TAIL_ON, mix(0.55, 1, n)).multiplyScalar(mix(1.0, 1.4, n));
      for (const kind of Object.keys(lampMats)) lampMats[kind].color.copy(tailColor);
      beamMat.opacity = 0.4 * n * (1 + 0.35 * wet);
      const on = n > 0.01;
      if (on !== beamsOn) {
        beamsOn = on;
        for (const t of cars) t.beam.visible = on;
      }
    },

    advance(dt) {
      time += dt;
      for (const t of cars) {
        t.s = mod(t.s + t.speed * dt, TRACK_LEN);
        t.hitCooldown = Math.max(0, t.hitCooldown - dt);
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
          -Math.atan(dx) + Math.sin(time * 26 + t.wobble) * 0.16 * wob,
          Math.sin(time * 21 + t.wobble) * 0.07 * wob
        );
      }
    },
  };
}
