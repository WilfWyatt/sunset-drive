import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Garage view: frame the car in the space above the phone menu sheet */
/* ------------------------------------------------------------------ */

// Aim the garage camera so the car sits in the free space above the menu
// sheet on a tall phone. `free` is the height in pixels above the sheet.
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
  }
}
