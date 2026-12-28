import { readFileSync, writeFileSync } from 'node:fs';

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

patch('src/car.js', [
  [
    `    glow: new THREE.MeshBasicMaterial({
      map: makeGlowTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),`,
    `    // The glow card is a flat textured plane, not a car part. The ghost car
    // skips it (see buildGhost in ghost.js).
    glow: new THREE.MeshBasicMaterial({
      map: makeGlowTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      userData: { ghostSkip: true },
    }),`,
  ],
  [
    `  // Soft shadow under the car.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 5.9),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
  );`,
    `  // Soft shadow under the car. The ghost car skips it, because its pale
  // material would turn the flat plane into a block under the ghost.
  const shadowMat = new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false });
  shadowMat.userData.ghostSkip = true;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 5.9), shadowMat);`,
  ],
]);

patch('src/main.js', [
  [
    `viewBtn.addEventListener('click', () => setView(viewIdx + 1));`,
    `viewBtn.addEventListener('click', () => {
  if (!starting) setView(viewIdx + 1);
});`,
  ],
]);

patch('src/ghost.js', [
  [
    `  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.material = ghostMat;
    o.renderOrder = 1;
  });`,
    `  // The glow card and the soft shadow are flat textured planes, not car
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
  });`,
  ],
]);

patch('src/menu.css', [
  [
    `  gap: 4px;
  pointer-events: auto;
  text-align: center;`,
    `  gap: 4px;
  pointer-events: none;
  text-align: center;`,
  ],
]);
