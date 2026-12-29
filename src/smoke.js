import * as THREE from 'three';
import { ROAD_HALF } from './track.js';

/* ------------------------------------------------------------------ */
/*  Tyre smoke: a small pool of soft puffs left behind the rear wheels */
/*  and dark tyre marks laid on the road while the tyres slip or lock  */
/* ------------------------------------------------------------------ */

const MAX_PUFFS = 24;
const PUFF_LIFE = 0.55; // seconds
const PUFF_RISE = 2.6; // height gained per second
const PUFF_BACK = 0.32; // share of the car speed at which puffs drift back

const MAX_MARKS = 72;
const MARK_LIFE = 1.3; // seconds
const MARK_BACK = 0.3; // share of the car speed at which tyre marks drift back
const MARK_W = 0.24; // width of one tyre mark, in world units

function makePuffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255, 250, 240, 0.95)');
  gr.addColorStop(0.45, 'rgba(250, 244, 234, 0.5)');
  gr.addColorStop(1, 'rgba(244, 238, 228, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSmoke(scene) {
  const tex = makePuffTexture();
  const puffs = [];
  for (let i = 0; i < MAX_PUFFS; i++) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    puffs.push({ sprite, mat, life: 0, age: 0, size: 0, alpha: 0, drift: 0 });
  }
  let next = 0;

  // Put a puff at (x, y, z) in the chase view. strength runs 0 .. 1 and
  // drift is a small sideways speed in world units per second.
  function emit(x, y, z, strength, drift = 0) {
    const p = puffs[next];
    next = (next + 1) % MAX_PUFFS;
    const s = Math.min(1, Math.max(0, strength));
    p.life = PUFF_LIFE;
    p.age = 0;
    p.size = 0.85 + 0.5 * s;
    p.alpha = 0.72 * s;
    p.drift = drift;
    p.sprite.position.set(x, y, z);
    p.sprite.scale.set(p.size, p.size, 1);
    p.sprite.visible = true;
  }

  // Dark tyre marks: flat quads on the road that slide back with the road
  // and fade out. Each mark has its own material so it can fade on its own.
  const markGeo = new THREE.PlaneGeometry(1, 1);
  const marks = [];
  for (let i = 0; i < MAX_MARKS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x1c1513,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(markGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 1;
    mesh.visible = false;
    scene.add(mesh);
    marks.push({ mesh, mat, life: 0, age: 0, alpha: 0 });
  }
  let nextMark = 0;

  // Lay one short tyre mark on the road at (x, z). strength runs 0 .. 1 and
  // slope is the road slope under the car, so the mark follows the hill.
  function mark(x, z, len, strength, slope) {
    const m = marks[nextMark];
    nextMark = (nextMark + 1) % MAX_MARKS;
    const s = Math.min(1, Math.max(0, strength));
    m.life = MARK_LIFE;
    m.age = 0;
    m.alpha = 0.5 * s;
    m.mesh.position.set(x, 0.024 - slope * z, z);
    m.mesh.scale.set(MARK_W, Math.max(0.2, len), 1);
    m.mesh.visible = true;
    m.mat.opacity = m.alpha;
  }

  // Puffs rise and drift back behind the car while the road moves on.
  // speed is in road units per second, slide is sideways speed in half-widths.
  function update(dt, speed, slide, slope) {
    const back = speed * PUFF_BACK;
    for (const p of puffs) {
      if (!p.sprite.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.visible = false;
        p.mat.opacity = 0;
        continue;
      }
      const pos = p.sprite.position;
      pos.z += back * dt;
      pos.x += (p.drift - slide * ROAD_HALF) * dt;
      pos.y += (PUFF_RISE - slope * back) * dt;
      const k = p.age / p.life;
      const s = p.size * (1 + 1.6 * k);
      p.sprite.scale.set(s, s, 1);
      p.mat.opacity = p.alpha * (1 - k) * (1 - k);
    }

    // Tyre marks slide back with the road and fade away.
    const markBack = speed * MARK_BACK;
    for (const m of marks) {
      if (!m.mesh.visible) continue;
      m.age += dt;
      if (m.age >= m.life) {
        m.mesh.visible = false;
        m.mat.opacity = 0;
        continue;
      }
      const pos = m.mesh.position;
      pos.z += markBack * dt;
      pos.y -= slope * markBack * dt;
      const k = m.age / m.life;
      m.mat.opacity = m.alpha * (1 - k);
    }
  }

  function clear() {
    for (const p of puffs) {
      p.sprite.visible = false;
      p.mat.opacity = 0;
      p.age = p.life;
    }
    for (const m of marks) {
      m.mesh.visible = false;
      m.mat.opacity = 0;
      m.age = m.life;
    }
  }

  return { emit, mark, update, clear, marks };
}
