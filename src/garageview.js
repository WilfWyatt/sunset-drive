import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Garage view: frame the car in the space above the phone menu sheet */
/* ------------------------------------------------------------------ */

// Local box of each car body, worked out once from its meshes. The box is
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
// menu sheet on a tall phone. `free` is the height in pixels above the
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
  measure(s, lookY);
}
