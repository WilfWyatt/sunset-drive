import * as THREE from 'three';
import { mulberry32 } from './track.js';

/* ------------------------------------------------------------------ */
/*  Dust storm: blown sand that hides the far road on Desert Dusk      */
/* ------------------------------------------------------------------ */

// The storm starts at the same point in the run as rain and grows to full
// strength before the sun goes down. Thin streaks of sand blow across the
// view in gusts, and low clouds of grit roll over the road. The volume
// follows the camera, so the storm fills the view wherever the car is.

const STREAKS = 620; // thin sand streaks that blow across the view
const PUFFS = 110; // low clouds of grit over the road
const HALF_W = 22; // half the width of the dust volume around the view
const TOP = 11; // highest streak
const BOTTOM = -1.5; // lowest streak, just under the road
const NEAR = 2.8; // nearest streak, so none fly right onto the lens
const FAR = -38; // furthest streak
const PUFF_FAR = -36; // furthest low cloud
const PUFF_NEAR = -3; // nearest low cloud
const PUFF_LOW = 0.2; // lowest part of a dust cloud, just over the road
const PUFF_HIGH = 4.2; // highest part of a dust cloud

// A thin soft streak stretched along x: a gust of sand seen from the side.
function makeStreakTexture() {
  const W = 64;
  const H = 16;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const dy = (y + 0.5 - H / 2) / 1.6;
    const band = Math.exp(-dy * dy);
    for (let x = 0; x < W; x++) {
      const fx = (x + 0.5) / W;
      const ends = Math.pow(Math.sin(Math.PI * fx), 0.7);
      const a = band * ends;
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

// A round soft blob of grit, for the low dust clouds.
function makePuffTexture() {
  const S = 64;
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

export function createDust(scene) {
  const rand = mulberry32(9257);
  let time = 0;

  // Thin streaks: fast sideways gusts that drift a little up and down.
  const sPos = new Float32Array(STREAKS * 3);
  const sVx = new Float32Array(STREAKS);
  const sVy = new Float32Array(STREAKS);
  const sZ = new Float32Array(STREAKS);
  for (let i = 0; i < STREAKS; i++) {
    const o = i * 3;
    sPos[o] = (rand() * 2 - 1) * HALF_W;
    sPos[o + 1] = BOTTOM + rand() * (TOP - BOTTOM);
    sPos[o + 2] = FAR + rand() * (NEAR - FAR);
    sVx[i] = 16 + rand() * 16; // blow to the left, across the road
    sVy[i] = (rand() * 2 - 1) * 1.6;
    sZ[i] = 5 + rand() * 9;
  }
  const sGeo = new THREE.BufferGeometry();
  const sAttr = new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage);
  sGeo.setAttribute('position', sAttr);
  const sMat = new THREE.PointsMaterial({
    map: makeStreakTexture(),
    color: 0xf0d09c,
    size: 2.9,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const streaks = new THREE.Points(sGeo, sMat);
  streaks.frustumCulled = false;
  streaks.renderOrder = 6;
  streaks.visible = false;
  scene.add(streaks);

  // Low clouds of grit: big, soft, slow, close to the sand.
  const pPos = new Float32Array(PUFFS * 3);
  const pVx = new Float32Array(PUFFS);
  const pZ = new Float32Array(PUFFS);
  for (let i = 0; i < PUFFS; i++) {
    const o = i * 3;
    pPos[o] = (rand() * 2 - 1) * HALF_W;
    pPos[o + 1] = PUFF_LOW + rand() * (PUFF_HIGH - PUFF_LOW);
    pPos[o + 2] = PUFF_FAR + rand() * (PUFF_NEAR - PUFF_FAR);
    pVx[i] = 3.5 + rand() * 6.5;
    pZ[i] = 2 + rand() * 5;
  }
  const pGeo = new THREE.BufferGeometry();
  const pAttr = new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage);
  pGeo.setAttribute('position', pAttr);
  const pMat = new THREE.PointsMaterial({
    map: makePuffTexture(),
    color: 0xe2b27e,
    size: 11,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const puffs = new THREE.Points(pGeo, pMat);
  puffs.frustumCulled = false;
  puffs.renderOrder = 4;
  puffs.visible = false;
  scene.add(puffs);

  const streakSand = new THREE.Color(0xf7ddb0); // warm highlight for the streaks
  const puffSand = new THREE.Color(0xf2d0a0); // warm highlight for the clouds

  // level runs 0 .. 1 with the storm and speed is the car speed in road
  // units. wind is the signed crosswind and gust the live gust strength;
  // both come from weather.js, so the storm surges and eases through the
  // run. The dust takes its colour from the fog, so it matches the haze at
  // every point of the dusk, with a little warm sand mixed in.
  function update(dt, camera, level, speed = 0, wind = 0, gust = 0.8) {
    const on = level > 0.01;
    streaks.visible = on;
    puffs.visible = on;
    if (!on) return;
    time += dt;
    const blow = 0.85 + 0.3 * Math.sin(time * 1.7) + 0.14 * Math.sin(time * 4.1 + 1.3);
    const dir = wind < 0 ? -1 : 1;
    const mag = 0.55 + 0.55 * Math.abs(wind) + 0.35 * gust;
    const move = blow * mag;
    sMat.opacity = 0.62 * level;
    pMat.opacity = 0.3 * level;
    if (scene.fog) {
      sMat.color.copy(scene.fog.color).lerp(streakSand, 0.32);
      pMat.color.copy(scene.fog.color).lerp(puffSand, 0.2);
    }
    streaks.position.set(camera.position.x, 0, 0);
    puffs.position.set(camera.position.x, 0, 0);

    const h = TOP - BOTTOM;
    const w = HALF_W * 2;
    const span = NEAR - FAR;
    for (let i = 0; i < STREAKS; i++) {
      const o = i * 3;
      sPos[o] -= dir * sVx[i] * move * dt;
      if (sPos[o] < -HALF_W) sPos[o] += w;
      sPos[o + 1] += sVy[i] * dt;
      if (sPos[o + 1] > TOP) sPos[o + 1] -= h;
      else if (sPos[o + 1] < BOTTOM) sPos[o + 1] += h;
      sPos[o + 2] += (sZ[i] + speed * 0.35) * dt;
      if (sPos[o + 2] > NEAR) sPos[o + 2] -= span;
    }
    sAttr.needsUpdate = true;

    const pSpan = PUFF_NEAR - PUFF_FAR;
    for (let i = 0; i < PUFFS; i++) {
      const o = i * 3;
      pPos[o] -= dir * pVx[i] * move * dt;
      if (pPos[o] < -HALF_W) pPos[o] += w;
      pPos[o + 2] += (pZ[i] + speed * 0.22) * dt;
      if (pPos[o + 2] > PUFF_NEAR) pPos[o + 2] -= pSpan;
    }
    pAttr.needsUpdate = true;
  }

  return { update, streaks, puffs };
}
