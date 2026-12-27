import * as THREE from 'three';
import { clamp, mulberry32, activeCourse } from './track.js';
import { createDust } from './dust.js';

/* ------------------------------------------------------------------ */
/*  Rain: streaks of water falling around the camera                   */
/* ------------------------------------------------------------------ */

// Rain starts a little way into the run and is at full strength before
// the sun goes down, so the road is wet by the time the lights matter.
// The same timer drives the dust storm on Desert Dusk, in place of rain.
const RAIN_START = 0.1; // dusk level where the first drops fall
const RAIN_SPAN = 0.32; // dusk taken to reach full rain

export function rainLevel(dusk) {
  return clamp((dusk - RAIN_START) / RAIN_SPAN, 0, 1);
}

const DROPS = 700;
const HALF_W = 19; // half the width of the rain volume around the camera
const TOP = 15; // highest drop, above the camera
const BOTTOM = -9; // lowest drop, below the camera
const NEAR = 3.4; // nearest drop, so none fall right onto the lens
const FAR = -34; // furthest drop
const FALL_MIN = 24; // slowest drop, units per second
const FALL_MAX = 36; // fastest drop
const WIND = -3.2; // sideways drift, units per second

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

export function createRain(scene) {
  const dust = createDust(scene);
  const rand = mulberry32(7143);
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

  // Drops fall and drift with the wind inside a box that follows the camera.
  // level runs 0 .. 1 with the weather; speed is the car speed, in road
  // units. On Desert Dusk the same level drives the dust storm instead.
  function update(dt, camera, level, speed = 0) {
    const dustOn = activeCourse().id === 'desert';
    dust.update(dt, camera, dustOn ? level : 0, speed);
    const on = !dustOn && level > 0.01;
    points.visible = on;
    if (!on) return;
    mat.opacity = 0.55 * level;
    points.position.set(camera.position.x, camera.position.y, 0);

    const h = TOP - BOTTOM;
    const w = HALF_W * 2;
    const drift = (WIND - speed * 0.04) * dt;
    for (let i = 0; i < DROPS; i++) {
      const o = i * 3;
      pos[o + 1] -= fall[i] * dt;
      if (pos[o + 1] < BOTTOM) pos[o + 1] += h;
      pos[o] += drift;
      if (pos[o] < -HALF_W) pos[o] += w;
      else if (pos[o] > HALF_W) pos[o] -= w;
    }
    posAttr.needsUpdate = true;
  }

  return { update };
}
