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
  'src/car.js',
  [
  [fix(`  addMesh(g, new THREE.BoxGeometry(1.4, 0.26, 0.06), M.gloss, 0, 0.71, 2.13);`), fix(`  addMesh(g, new THREE.BoxGeometry(1.44, 0.26, 0.06), M.gloss, 0, 0.71, 2.13);`)],
  [fix(`  addMesh(g, new THREE.BoxGeometry(1.46, 0.13, 0.14), M.trim, 0, 0.3, 2.07);
  for (const x of [-0.34, -0.12, 0.12, 0.34]) {
    addMesh(g, new THREE.BoxGeometry(0.025, 0.1, 0.16), M.trim, x, 0.295, 2.07);
  }
  for (const s of [-1, 1]) addExhaust(g, s * 0.44, 0.3, 2.17, 0.055, 0.16, M);

  // Lip spoiler and its brake light.
  const lip = -0.16;
  addMesh(g, new THREE.BoxGeometry(1.36, 0.065, 0.3), paint, 0, 1.055, 1.97, lip);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.045, 0.105, 0.34), M.trim, s * 0.71, 1.055, 1.97, lip);
  }
  addMesh(g, new THREE.BoxGeometry(0.5, 0.028, 0.035), M.brake, 0, 1.112, 2.083, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.79, 0.99, -0.34, s, paint, M.trim);`), fix(`  addMesh(g, new THREE.BoxGeometry(1.5, 0.13, 0.14), M.trim, 0, 0.3, 2.07);
  for (const x of [-0.34, -0.12, 0.12, 0.34]) {
    addMesh(g, new THREE.BoxGeometry(0.025, 0.1, 0.16), M.trim, x, 0.295, 2.07);
  }
  for (const s of [-1, 1]) addExhaust(g, s * 0.46, 0.3, 2.17, 0.055, 0.16, M);

  // Sharp lip spoiler and its brake light.
  const lip = -0.26;
  addMesh(g, new THREE.BoxGeometry(1.44, 0.05, 0.34), paint, 0, 1.075, 1.93, lip);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.13, 0.38), M.trim, s * 0.75, 1.075, 1.93, lip);
  }
  addMesh(g, new THREE.BoxGeometry(0.5, 0.026, 0.035), M.brake, 0, 1.123, 2.1, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.8, 0.99, -0.22, s, paint, M.trim);`)],
  [fix(`  addDoorSeams(g, M, 0.88, [-0.3, 0.64], 0.37, 0.86);
  addSideVents(g, M, 0.88, -0.52, 0.56, 0.16, 3, 0.06);`), fix(`  addDoorSeams(g, M, 0.9, [-0.14, 0.72], 0.37, 0.88);
  addSideVents(g, M, 0.9, -0.38, 0.55, 0.16, 3, 0.06);`)],
  [fix(`        [-2.08, 0.3], [-2.14, 0.48], [-2.04, 0.62], [-1.55, 0.68], [-0.66, 0.76],
        [0.22, 0.82], [1.3, 0.86], [1.94, 0.84], [2.06, 0.66], [2.04, 0.36],
        [1.76, 0.24], [-1.72, 0.24],
      ],
      1.86,`), fix(`        [-2.08, 0.29], [-2.14, 0.44], [-2.1, 0.58], [-1.94, 0.66], [-1.55, 0.71],
        [-1.05, 0.76], [-0.52, 0.81], [0.2, 0.86], [1.0, 0.9], [1.62, 0.92],
        [1.94, 0.9], [2.06, 0.76], [2.06, 0.52], [1.98, 0.34], [1.74, 0.23],
        [-1.74, 0.23],
      ],
      1.9,`)],
  [fix(`        [-0.84, 0.8], [-0.22, 1.1], [0.4, 1.14], [1.52, 0.88], [1.32, 0.8], [-0.55, 0.76],
      ],
      1.3,
      0.06,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.4, 1.14, 1.52, 0.88, 1.04, 0.074);
  addWindscreen(g, M.glass, -0.84, 0.8, -0.22, 1.1, 1.04, 0.074);
  addSideGlass(g, 0.654, [[-0.52, 0.86], [-0.14, 1.07], [0.36, 1.1], [1.04, 0.89]], M.glass);

  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.75, 0.58, 1.2).scale.set(0.33, 0.31, 0.92);
    addMesh(g, haunch, paint, s * 0.75, 0.57, -1.36).scale.set(0.28, 0.29, 0.82);`), fix(`        [-0.68, 0.82], [-0.08, 1.04], [0.52, 1.07], [1.58, 0.9], [1.38, 0.82], [-0.38, 0.78],
      ],
      1.32,
      0.06,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.52, 1.07, 1.58, 0.9, 1.08, 0.074);
  addWindscreen(g, M.glass, -0.68, 0.82, -0.08, 1.04, 1.08, 0.074);
  addSideGlass(g, 0.664, [[-0.38, 0.87], [0.02, 1.02], [0.5, 1.04], [1.12, 0.9]], M.glass);

  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.78, 0.59, 1.24).scale.set(0.37, 0.34, 0.95);
    addMesh(g, haunch, paint, s * 0.78, 0.6, -1.38).scale.set(0.31, 0.36, 0.84);
    addArch(g, M, s * 1.06, 1.26, 0.46, 0.038);
    addArch(g, M, s * 0.99, -1.36, 0.45, 0.038);`)],
  [fix(`  addMesh(g, new THREE.BoxGeometry(1.38, 0.26, 0.06), M.gloss, 0, 0.7, 2.18);`), fix(`  addMesh(g, new THREE.BoxGeometry(1.42, 0.26, 0.06), M.gloss, 0, 0.7, 2.18);`)],
  [fix(`  // Big rear wing.
  const tilt = -0.12;
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.065, 0.36, 0.22), M.trim, s * 0.58, 1.16, 1.92);
    addMesh(g, new THREE.BoxGeometry(0.055, 0.22, 0.54), M.trim, s * 0.955, 1.36, 2.0, tilt);
  }
  addMesh(g, new THREE.BoxGeometry(1.96, 0.06, 0.48), paint, 0, 1.36, 2.0, tilt);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.024, 0.04), M.brake, 0, 1.42, 2.186, tilt);

  for (const s of [-1, 1]) addMirror(g, s * 0.77, 0.94, -0.44, s, paint, M.trim);`), fix(`  // Big rear wing, with a sharper tilt and swept endplates.
  const tilt = -0.2;
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.065, 0.42, 0.24), M.trim, s * 0.58, 1.16, 1.93);
    addMesh(g, new THREE.BoxGeometry(0.045, 0.26, 0.62), M.trim, s * 0.985, 1.38, 2.02, tilt);
  }
  addMesh(g, new THREE.BoxGeometry(2.0, 0.045, 0.5), paint, 0, 1.38, 2.02, tilt);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.022, 0.04), M.brake, 0, 1.449, 2.212, tilt);

  for (const s of [-1, 1]) addMirror(g, s * 0.79, 0.94, -0.34, s, paint, M.trim);`)],
  [fix(`  addDoorSeams(g, M, 0.93, [-0.4, 0.8], 0.36, 0.82);
  addSideVents(g, M, 0.93, -0.56, 0.46, 0.18, 3, 0.06);`), fix(`  addDoorSeams(g, M, 0.95, [-0.28, 0.86], 0.36, 0.86);
  addSideVents(g, M, 0.95, -0.46, 0.47, 0.18, 3, 0.06);`)],
  [fix(`        [-2.0, 0.34], [-2.06, 0.6], [-1.98, 0.82], [-1.48, 0.88], [-0.6, 0.94],
        [0.3, 0.98], [1.32, 1.0], [1.92, 0.98], [2.04, 0.78], [2.02, 0.4],
        [1.74, 0.28], [-1.62, 0.28],
      ],
      1.86,
      0.075,
      paint
    )
  );
  g.add(
    extrude(
      [
        [-0.76, 0.92], [-0.34, 1.28], [0.48, 1.31], [1.2, 1.02], [1.02, 0.92], [-0.5, 0.88],
      ],
      1.48,
      0.055,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.48, 1.31, 1.2, 1.02, 1.14, 0.069);
  addWindscreen(g, M.glass, -0.76, 0.92, -0.34, 1.28, 1.12, 0.069);
  addSideGlass(g, 0.744, [[-0.46, 0.99], [-0.18, 1.24], [0.42, 1.26], [0.94, 1.02]], M.glass);

  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.69, 0.64, 1.24).scale.set(0.33, 0.37, 0.92);
    addMesh(g, haunch, paint, s * 0.69, 0.62, -1.32).scale.set(0.28, 0.33, 0.8);`), fix(`        [-2.0, 0.34], [-2.06, 0.5], [-2.03, 0.68], [-1.94, 0.82], [-1.5, 0.87],
        [-0.95, 0.92], [-0.48, 0.95], [0.3, 0.98], [1.1, 1.01], [1.66, 1.03],
        [1.94, 1.0], [2.06, 0.86], [2.05, 0.56], [2.0, 0.38], [1.76, 0.27],
        [-1.62, 0.27],
      ],
      1.9,
      0.08,
      paint
    )
  );
  g.add(
    extrude(
      [
        [-0.66, 0.94], [-0.28, 1.21], [0.5, 1.24], [1.26, 1.0], [1.06, 0.92], [-0.44, 0.9],
      ],
      1.5,
      0.055,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.5, 1.24, 1.26, 1.0, 1.16, 0.069);
  addWindscreen(g, M.glass, -0.66, 0.94, -0.28, 1.21, 1.14, 0.069);
  addSideGlass(g, 0.754, [[-0.44, 0.99], [-0.14, 1.17], [0.44, 1.19], [0.96, 1.02]], M.glass);

  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.72, 0.66, 1.24).scale.set(0.38, 0.4, 0.95);
    addMesh(g, haunch, paint, s * 0.72, 0.64, -1.32).scale.set(0.32, 0.36, 0.84);
    addArch(g, M, s * 1.06, 1.26, 0.46, 0.04);
    addArch(g, M, s * 0.99, -1.32, 0.46, 0.04);`)],
  [fix(`  addMesh(g, new THREE.BoxGeometry(1.28, 0.26, 0.06), M.gloss, 0, 0.755, 2.14);`), fix(`  addMesh(g, new THREE.BoxGeometry(1.34, 0.26, 0.06), M.gloss, 0, 0.755, 2.14);`)],
  [fix(`  // Ducktail spoiler and its brake light.
  const lip = -0.2;
  addMesh(g, new THREE.BoxGeometry(1.42, 0.06, 0.24), paint, 0, 1.125, 1.99, lip);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.045, 0.1, 0.27), M.trim, s * 0.715, 1.125, 1.99, lip);
  }
  addMesh(g, new THREE.BoxGeometry(0.54, 0.026, 0.035), M.brake, 0, 1.184, 2.07, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.88, 1.06, -0.4, s, paint, M.trim);`), fix(`  // Sharp ducktail spoiler and its brake light.
  const lip = -0.3;
  addMesh(g, new THREE.BoxGeometry(1.46, 0.05, 0.28), paint, 0, 1.12, 1.98, lip);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.13, 0.31), M.trim, s * 0.74, 1.12, 1.98, lip);
  }
  addMesh(g, new THREE.BoxGeometry(0.54, 0.026, 0.035), M.brake, 0, 1.161, 2.11, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.9, 1.05, -0.28, s, paint, M.trim);`)],
  [fix(`  addMesh(g, new THREE.BoxGeometry(0.56, 0.085, 0.66), paint, 0, 1.01, -0.92, -0.068);
  addMesh(g, new THREE.BoxGeometry(0.44, 0.055, 0.04), M.gloss, 0, 1.012, -1.252, -0.068);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.93, [-0.32, 0.6], 0.38, 0.9);
  addSideVents(g, M, 0.93, -0.44, 0.62, 0.18, 2, 0.08);

  // Rear badge between the lamp clusters.
  addBadge(g, M, 0, 0.77, 2.172, 0.2, 0.05);

  addGlow(g, M, 0.74, 2.28);`), fix(`  addMesh(g, new THREE.BoxGeometry(0.56, 0.085, 0.66), paint, 0, 1.03, -0.96, -0.088);
  addMesh(g, new THREE.BoxGeometry(0.44, 0.055, 0.04), M.gloss, 0, 1.0, -1.288, -0.088);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.95, [-0.22, 0.72], 0.38, 0.9);
  addSideVents(g, M, 0.95, -0.36, 0.63, 0.18, 2, 0.08);

  // Rear badge between the lamp clusters.
  addBadge(g, M, 0, 0.77, 2.172, 0.2, 0.05);

  addGlow(g, M, 0.74, 2.28);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Roadster                                                           */
/* ------------------------------------------------------------------ */

function buildRoadster(M) {
  const g = new THREE.Group();
  const paint = M.paint;

  // Long bonnet, low tail and an open two-seat cabin.
  g.add(
    extrude(
      [
        [-2.0, 0.28], [-2.06, 0.42], [-2.0, 0.58], [-1.74, 0.66], [-1.24, 0.71],
        [-0.72, 0.76], [-0.44, 0.79], [0.2, 0.82], [0.95, 0.85], [1.5, 0.88],
        [1.82, 0.87], [2.0, 0.76], [2.02, 0.52], [1.96, 0.32], [1.7, 0.24],
        [-1.66, 0.24],
      ],
      1.78,
      0.08,
      paint
    )
  );

  // Sculpted haunches over the wheels, with painted arch lips.
  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.68, 0.62, 1.22).scale.set(0.33, 0.33, 0.9);
    addMesh(g, haunch, paint, s * 0.68, 0.6, -1.3).scale.set(0.28, 0.3, 0.78);
    addArch(g, M, s * 0.95, 1.25, 0.43, 0.034);
    addArch(g, M, s * 0.89, -1.3, 0.43, 0.034);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.78, 1.25, 0.37, 0.32, s, M, 'roadster');
    addWheel(g, s * 0.75, -1.3, 0.37, 0.32, s, M, 'roadster');
  }

  // Open cockpit: a dark tub, two seats with headrests, a wheel and a dash.
  addMesh(g, new THREE.BoxGeometry(1.14, 0.06, 1.36), M.trim, 0, 0.93, 0.2);
  addMesh(g, new THREE.BoxGeometry(1.04, 0.1, 0.18), M.gloss, 0, 0.975, -0.42);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.4, 0.09, 0.46), M.gloss, s * 0.28, 0.98, 0.28);
    addMesh(g, new THREE.BoxGeometry(0.4, 0.34, 0.1), M.trim, s * 0.28, 1.09, 0.56, -0.12);
    addMesh(g, new THREE.BoxGeometry(0.19, 0.12, 0.09), M.trim, s * 0.28, 1.27, 0.53, -0.12);
    addRollHoop(g, M, s * 0.3, 0.93, 0.78, 0.2);
  }
  // Steering wheel on the left.
  addMesh(g, new THREE.TorusGeometry(0.13, 0.022, 8, 20), M.gloss, -0.3, 1.03, -0.26, -0.5);
  addMesh(g, new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), M.trim, -0.3, 0.97, -0.22, 0.9);

  // Low rake windscreen with a chrome frame.
  addWindscreen(g, M.glass, -0.48, 0.88, -0.28, 1.16, 1.08, 0);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.035, 0.35, 0.035), M.chrome, s * 0.55, 1.02, -0.38, 0.62);
  }
  addMesh(g, new THREE.BoxGeometry(1.14, 0.035, 0.035), M.chrome, 0, 1.16, -0.28);

  // Twin speedster fairings behind the seats.
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.27, 0.9, 1.06).scale.set(0.27, 0.16, 0.4);
  }

  // Rear: round lamps with chrome rings, a chrome bumper and twin exhausts.
  addMesh(g, new THREE.BoxGeometry(1.34, 0.22, 0.06), M.gloss, 0, 0.66, 2.12);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.TorusGeometry(0.082, 0.016, 8, 22), M.chrome, s * 0.46, 0.67, 2.152);
    addMesh(g, new THREE.CircleGeometry(0.071, 22), M.tail, s * 0.46, 0.67, 2.156);
    addMesh(g, new THREE.BoxGeometry(0.16, 0.022, 0.03), M.white, s * 0.46, 0.57, 2.152);
  }
  addMesh(g, new THREE.BoxGeometry(1.56, 0.07, 0.09), M.chrome, 0, 0.46, 2.08);
  addPlate(g, 0.46, 2.13, M);
  for (const s of [-1, 1]) addExhaust(g, s * 0.42, 0.28, 2.12, 0.055, 0.16, M);

  // Small ducktail lip and its brake light.
  const lip = -0.24;
  addMesh(g, new THREE.BoxGeometry(1.26, 0.045, 0.24), paint, 0, 0.99, 1.9, lip);
  addMesh(g, new THREE.BoxGeometry(0.46, 0.024, 0.035), M.brake, 0, 1.022, 2.03, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.72, 0.98, -0.28, s, paint, M.trim);

  // Front: round headlights with chrome rings, an oval grille with a badge.
  for (const s of [-1, 1]) addRoundLamp(g, M, s * 0.55, 0.54, -2.075, 0.085, 0.3);
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.18, 0.05, 22), M.chrome, 0, 0.5, -2.09, Math.PI / 2 + 0.3).scale.set(1.5, 1, 0.6);
  addMesh(g, new THREE.CylinderGeometry(0.15, 0.15, 0.055, 22), M.gloss, 0, 0.5, -2.1, Math.PI / 2 + 0.3).scale.set(1.5, 1, 0.62);
  addBadge(g, M, 0, 0.5, -2.14, 0.16, 0.045);
  addMesh(g, new THREE.BoxGeometry(0.86, 0.06, 0.07), M.gloss, 0, 0.34, -2.09, 0.3);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.89, [-0.12, 0.64], 0.35, 0.8);
  addSideVents(g, M, 0.89, -0.4, 0.5, 0.16, 3, 0.055);

  addGlow(g, M, 0.64, 2.2);`)],
  [fix(`  const builders = { coupe: buildCoupe, gt: buildGT, muscle: buildMuscle };`), fix(`  const builders = { coupe: buildCoupe, gt: buildGT, muscle: buildMuscle, roadster: buildRoadster };`)],
  ]
);

patch(
  'src/sound.js',
  [
  [fix(`// and the Muscle is lower with a deeper sub. Loudness stays close across cars.
const ENGINES = {
  coupe: { base: 46, span: 152, gasHz: 9, sub: 0.4, cut: 300, cutSpan: 1500, gasCut: 450, q: 1.1, wave: 'sawtooth', subWave: 'square', trim: 1 },
  gt: { base: 55, span: 166, gasHz: 7, sub: 0.24, cut: 360, cutSpan: 1700, gasCut: 380, q: 0.8, wave: 'sawtooth', subWave: 'sine', trim: 0.94 },
  muscle: { base: 37, span: 136, gasHz: 12, sub: 0.56, cut: 250, cutSpan: 1240, gasCut: 520, q: 1.5, wave: 'sawtooth', subWave: 'square', trim: 1.07 },`), fix(`// the Muscle is lower with a deeper sub, and the Roadster is light and bright.
// Loudness stays close across cars.
const ENGINES = {
  coupe: { base: 46, span: 152, gasHz: 9, sub: 0.4, cut: 300, cutSpan: 1500, gasCut: 450, q: 1.1, wave: 'sawtooth', subWave: 'square', trim: 1 },
  gt: { base: 55, span: 166, gasHz: 7, sub: 0.24, cut: 360, cutSpan: 1700, gasCut: 380, q: 0.8, wave: 'sawtooth', subWave: 'sine', trim: 0.94 },
  muscle: { base: 37, span: 136, gasHz: 12, sub: 0.56, cut: 250, cutSpan: 1240, gasCut: 520, q: 1.5, wave: 'sawtooth', subWave: 'square', trim: 1.07 },
  roadster: { base: 51, span: 160, gasHz: 8, sub: 0.3, cut: 330, cutSpan: 1620, gasCut: 410, q: 0.95, wave: 'sawtooth', subWave: 'triangle', trim: 0.97 },`)],
  ]
);

patch(
  'src/menuart.js',
  [
  [fix(`  if (id === 'gt') {`), fix(`  if (id === 'roadster') {
    // Low open-top roadster with a chrome windscreen and roll hoops.
    poly(g, [[10, 47], [10, 42], [16, 40], [42, 39], [58, 34], [80, 34], [98, 39], [112, 40], [116, 43], [116, 47]], ink);
    poly(g, [[13, 45], [13, 43], [17, 41], [43, 41], [59, 36], [79, 36], [97, 41], [111, 41], [113, 44], [113, 45]], hex);
    P(g, 18, 41, 22, 2, light);
    P(g, 62, 36, 16, 2, light);
    P(g, 14, 44, 96, 2, dark);
    // Windscreen, chrome frame and roll hoops.
    poly(g, [[49, 40], [55, 31], [61, 31], [62, 40]], glass);
    P(g, 54, 31, 8, 1, '#d6dde6');
    P(g, 57, 32, 2, 8, '#d6dde6');
    P(g, 68, 31, 2, 5, '#d6dde6');
    P(g, 76, 31, 2, 5, '#d6dde6');
    // Round lights and chrome bumpers.
    P(g, 111, 40, 3, 2, '#ffe6a8');
    P(g, 12, 40, 2, 3, '#e8452a');
    P(g, 108, 44, 5, 2, '#d6dde6');
    P(g, 12, 44, 4, 2, '#d6dde6');
    wheel(g, 36, 48);
    wheel(g, 98, 48);
  } else if (id === 'gt') {`)],
  ]
);
