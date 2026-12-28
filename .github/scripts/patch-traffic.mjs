// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';

const BT = String.fromCharCode(96);
const D = String.fromCharCode(36);
const DQ = String.fromCharCode(34);
const BS = String.fromCharCode(92);

// Backticks, dollar signs, double quotes and backslashes in the patched
// code are kept as placeholder characters here and swapped back, so this
// script has no literal quote or backslash.
function fix(s) {
  return s
    .replaceAll(String.fromCharCode(167), BT)
    .replaceAll(String.fromCharCode(164), D)
    .replaceAll(String.fromCharCode(182), DQ)
    .replaceAll(String.fromCharCode(166), BS);
}

function patch(file, pairs) {
  let text = readFileSync(file, 'utf8');
  for (const [before, after] of pairs) {
    const at = text.indexOf(before);
    if (at < 0) throw new Error('Missing block in ' + file + ': ' + before.slice(0, 70));
    if (text.indexOf(before, at + 1) >= 0) throw new Error('Block is not unique in ' + file + ': ' + before.slice(0, 70));
    text = text.slice(0, at) + after + text.slice(at + before.length);
  }
  writeFileSync(file, text);
}

patch(
  'README.md',
  [
  [fix(`Slow cars, vans and pickups drive in all three lanes. They are slower than you, so weave past them. Cars blink an amber indicator, then change lanes slowly. Their brake lights glow when they slow for traffic.`), fix(`Slow cars, vans and pickups drive in all three lanes. Each is a rounded 3D model with slanted screens, glass, painted arch lips and bumpers: the hatch has a raked windscreen and hatch screen, the van has a short bonnet, a deeply raked windscreen, a roof rack and split rear doors, and the pickup has an open cargo bed with rails. They are slower than you, so weave past them. Cars blink an amber indicator, then change lanes slowly. Their brake lights glow when they slow for traffic.`)],
  ]
);

patch(
  'src/garageview.js',
  [
  [fix(`// Aim the garage camera so the car sits in the free space above the menu
// sheet on a tall phone. §free§ is the height in pixels above the sheet.
export function aimGarage(camera, cam, h, free) {
  cam.gScale = Math.min(0.95, Math.max(0.62, free / 330));
  const wantNdc = 1 - ((free * 0.5) / h) * 2;
  const goal = new THREE.Vector3(0, 0.8, 0.2);
  for (let i = 0; i < 2; i++) {
    camera.fov = cam.gFov;
    camera.updateProjectionMatrix();
    camera.position.set(cam.gPos[0], cam.gPos[1], cam.gPos[2]);
    camera.lookAt(cam.gLook[0], cam.gLook[1], cam.gLook[2]);
    camera.updateMatrixWorld();
    const p = goal.clone().project(camera);
    const dist = camera.position.distanceTo(goal);
    const perNdc = 2 * Math.tan((cam.gFov * Math.PI) / 360) * dist;
    cam.gLook[1] += (p.y - wantNdc) * perNdc;
  }`), fix(`// Local box of each car body, worked out once from its meshes. The box is
// in car-root space, so it is the same for every body and colour.
const boxes = new WeakMap();

function modelBox(car) {
  for (const child of car.children) {
    if (!child.isGroup || !child.visible) continue;
    if (boxes.has(child)) return boxes.get(child);
    const box = new THREE.Box3();
    const part = new THREE.Box3();
    const mat = new THREE.Matrix4();
    child.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      o.updateMatrix();
      mat.copy(o.matrix);
      let p = o.parent;
      while (p && p !== child) {
        p.updateMatrix();
        mat.premultiply(p.matrix);
        p = p.parent;
      }
      part.copy(o.geometry.boundingBox).applyMatrix4(mat);
      box.union(part);
    });
    boxes.set(child, box);
    return box;
  }
  return null;
}

// Aim the garage camera so the whole car sits in the free strip above the
// menu sheet on a tall phone. §free§ is the height in pixels above the
// sheet. The camera stays where it is; the car scale and the look height
// are set so the car fills the strip with a small margin. Each corner of
// the car box is swept around a full circle, so the fit also holds while
// the car is spun by a drag.
export function aimGarage(camera, cam, h, free, car) {
  const top = 10;
  const bottom = Math.max(top + 40, free - 10);
  const avail = bottom - top;
  const mid = (top + bottom) / 2;

  const box = car ? modelBox(car) : null;
  const pts = [];
  if (box && !box.isEmpty()) {
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const r = Math.hypot(x, z);
          const a0 = Math.atan2(z, x);
          for (let i = 0; i < 16; i++) {
            const a = a0 + (i / 16) * Math.PI * 2;
            pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
          }
        }
      }
    }
  } else {
    // Safe fallback if the car model is not there yet.
    for (const [r, y] of [[2.4, 0], [2.2, 1.5]]) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
    }
  }

  const floorY = car ? car.position.y : 0.035;
  const centerZ = car ? car.position.z : 0.2;
  const v = new THREE.Vector3();

  function measure(s, lookY) {
    camera.fov = cam.gFov;
    camera.updateProjectionMatrix();
    camera.position.set(cam.gPos[0], cam.gPos[1], cam.gPos[2]);
    camera.lookAt(cam.gLook[0], lookY, cam.gLook[2]);
    camera.updateMatrixWorld();
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, y, z] of pts) {
      v.set(x * s, floorY + y * s, centerZ + z * s).project(camera);
      const py = (1 - v.y) * 0.5 * h;
      if (py < lo) lo = py;
      if (py > hi) hi = py;
    }
    return { lo, hi };
  }

  let s = Math.min(0.95, Math.max(0.3, cam.gScale || 0.95));
  let lookY = cam.gLook[1];
  let m = measure(s, lookY);
  for (let i = 0; i < 6; i++) {
    // Recenter: move the look height until the middle of the car sits in
    // the middle of the strip. The two probes give pixels per look unit.
    const d = 0.1;
    const m2 = measure(s, lookY + d);
    const per = ((m2.lo + m2.hi) - (m.lo + m.hi)) / (2 * d);
    if (Math.abs(per) > 0.001) lookY += (mid - (m.lo + m.hi) / 2) / per;
    m = measure(s, lookY);
    // Rescale so the tall car fills the strip.
    const fit = avail / Math.max(1, m.hi - m.lo);
    const next = Math.min(0.95, Math.max(0.3, s * fit));
    if (Math.abs(next - s) < 0.003) {
      s = next;
      m = measure(s, lookY);
      break;
    }
    s = next;
    m = measure(s, lookY);
  }
  // Final recenter after the last scale change.
  const d = 0.1;
  const m2 = measure(s, lookY + d);
  const per = ((m2.lo + m2.hi) - (m.lo + m.hi)) / (2 * d);
  if (Math.abs(per) > 0.001) lookY += (mid - (m.lo + m.hi) / 2) / per;

  cam.gScale = s;
  cam.gLook[1] = lookY;
  measure(s, lookY);`)],
  ]
);

patch(
  'src/main.js',
  [
  [fix(`    aimGarage(camera, cam, h, free);`), fix(`    aimGarage(camera, cam, h, free, car);`)],
  [fix(`if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, gates, camera, settings, sound, goal, weather: weatherNow() };`), fix(`if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, garageScene, car, gates, camera, settings, sound, goal, weather: weatherNow() };`)],
  ]
);

patch(
  'src/car.js',
  [
  [fix(`    addArch(g, M, s * 1.0, 1.25, 0.43, 0.036);
    addArch(g, M, s * 0.95, -1.3, 0.43, 0.036);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.8, 1.25, 0.37, 0.32, s, M);
    addWheel(g, s * 0.77, -1.3, 0.37, 0.32, s, M);`), fix(`    addArch(g, M, s * 1.075, 1.25, 0.43, 0.036);
    addArch(g, M, s * 1.025, -1.3, 0.43, 0.036);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.895, 1.25, 0.37, 0.32, s, M);
    addWheel(g, s * 0.845, -1.3, 0.37, 0.32, s, M);`)],
  [fix(`    addArch(g, M, s * 1.06, 1.26, 0.46, 0.038);
    addArch(g, M, s * 0.99, -1.36, 0.45, 0.038);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.87, 1.26, 0.4, 0.38, s, M, 'gt');
    addWheel(g, s * 0.83, -1.36, 0.4, 0.38, s, M, 'gt');`), fix(`    addArch(g, M, s * 1.185, 1.26, 0.46, 0.038);
    addArch(g, M, s * 1.125, -1.36, 0.45, 0.038);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.975, 1.26, 0.4, 0.38, s, M, 'gt');
    addWheel(g, s * 0.915, -1.36, 0.4, 0.38, s, M, 'gt');`)],
  [fix(`    addArch(g, M, s * 1.06, 1.26, 0.46, 0.04);
    addArch(g, M, s * 0.99, -1.32, 0.46, 0.04);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.82, 1.26, 0.4, 0.36, s, M, 'muscle');
    addWheel(g, s * 0.78, -1.32, 0.4, 0.36, s, M, 'muscle');`), fix(`    addArch(g, M, s * 1.135, 1.26, 0.46, 0.04);
    addArch(g, M, s * 1.075, -1.32, 0.46, 0.04);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.935, 1.26, 0.4, 0.36, s, M, 'muscle');
    addWheel(g, s * 0.875, -1.32, 0.4, 0.36, s, M, 'muscle');`)],
  [fix(`    addArch(g, M, s * 0.95, 1.25, 0.43, 0.034);
    addArch(g, M, s * 0.89, -1.3, 0.43, 0.034);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.78, 1.25, 0.37, 0.32, s, M, 'roadster');
    addWheel(g, s * 0.75, -1.3, 0.37, 0.32, s, M, 'roadster');`), fix(`    addArch(g, M, s * 1.045, 1.25, 0.43, 0.034);
    addArch(g, M, s * 0.995, -1.3, 0.43, 0.034);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.865, 1.25, 0.37, 0.32, s, M, 'roadster');
    addWheel(g, s * 0.815, -1.3, 0.37, 0.32, s, M, 'roadster');`)],
  ]
);
