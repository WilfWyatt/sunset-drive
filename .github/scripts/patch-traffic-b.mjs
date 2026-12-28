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
  'src/traffic.js',
  [
  [fix(`    glass: standard({ color: 0x16273a, metalness: 0.3, roughness: 0.1, envMapIntensity: 0.9 }),`), fix(`    glass: standard({ color: 0x16273a, metalness: 0.3, roughness: 0.1, envMapIntensity: 0.9, side: THREE.DoubleSide }),`)],
  [fix(`// Glass pane on a flat front or rear face. §face§ is 1 for the rear (+z)
// and -1 for the front (-z). The pane sits just outside the face, even when
// it is tilted, so the paint never hides it.
function glassPane(g, M, w, h, x, y, z, tilt, face) {
  const out = Math.abs(Math.sin(tilt)) * (h / 2) + 0.024;
  return box(g, M.glass, w, h, 0.028, x, y, z + face * out, tilt);
}

function addWheels(g, M, halfW, halfL, r, w) {
  const key = §¤{r}:¤{w}§;
  let tire = WHEEL_GEOS.get(key);
  if (!tire) {
    tire = new THREE.CylinderGeometry(r, r, w, 14);`), fix(`// Side profile (z forward, y up) extruded across the car, with soft edges.
// The nose points toward -z; the rear faces the chase camera. The bevel
// makes the finished body larger than the outline on every side.
function extrude(profile, width, bevel, mat) {
  const shape = new THREE.Shape();
  profile.forEach(([z, y], i) => {
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();
  const depth = width - 2 * bevel;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 3,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(depth / 2, 0, 0);
  return new THREE.Mesh(geo, mat);
}

// Sloped glass panes. The windscreen runs from its lower point at the nose
// up to the roof; the rear screen runs from the roof down to the tail.
// §lift§ keeps the pane just above the bevelled paint.
function addWindscreen(g, M, bottomZ, bottomY, topZ, topY, width, lift) {
  const dz = topZ - bottomZ;
  const dy = topY - bottomY;
  const len = Math.hypot(dz, dy);
  return box(g, M.glass, width, len - 0.06, 0.03, 0, (topY + bottomY) / 2 + (dz / len) * lift, (topZ + bottomZ) / 2 - (dy / len) * lift, Math.atan2(dz, dy));
}

function addRearScreen(g, M, topZ, topY, bottomZ, bottomY, width, lift) {
  const dz = bottomZ - topZ;
  const dy = topY - bottomY;
  const len = Math.hypot(dz, dy);
  return box(g, M.glass, width, len - 0.06, 0.03, 0, (topY + bottomY) / 2 + (dz / len) * lift, (topZ + bottomZ) / 2 + (dy / len) * lift, -(Math.PI / 2 - Math.atan2(dy, dz)));
}

// Side windows: one glass quad on each flank of the cabin.
function addSideGlass(g, M, x, pts) {
  for (const side of [1, -1]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([z, y]) => [side * x, y, z]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, M.glass));
  }
}

// Wheels with chrome hub caps and painted arch lips over the top. The outer
// wheel face sits just proud of the body flank, so the whole wheel shows.
function addWheels(g, M, paint, flank, axles, r, w) {
  const key = §¤{r}:¤{w}§;
  let tire = WHEEL_GEOS.get(key);
  if (!tire) {
    tire = new THREE.CylinderGeometry(r, r, w, 16);`)],
  [fix(`  const x = halfW + w / 2 - 0.06;
  for (const sx of [-1, 1]) {
    for (const z of [-halfL + 0.8, halfL - 0.8]) {`), fix(`  const x = flank + 0.03 - w / 2;
  const archR = r + 0.075;
  const span = Math.PI * 0.62;
  for (const sx of [-1, 1]) {
    for (const z of axles) {`)],
  [fix(`      g.add(h);
    }
  }`), fix(`      g.add(h);
      // Painted arch lip that follows the top of the wheel.
      const arch = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.03, 6, 20, span), paint);
      arch.position.set(sx * (flank + 0.05), archR - 0.05, z);
      arch.rotation.set(0, Math.PI / 2, (Math.PI - span) / 2);
      arch.scale.x = 1.12;
      g.add(arch);
    }
  }
}

// Small body-colour door mirror on a dark base.
function addMirror(g, paint, M, x, y, z) {
  for (const s of [-1, 1]) {
    box(g, paint, 0.14, 0.09, 0.09, s * x, y, z);
    box(g, M.trim, 0.08, 0.028, 0.05, s * (x - 0.1), y - 0.03, z);
  }`)],
  [fix(`function addIndicators(g, M, halfW, halfL, y) {
  const x = halfW - 0.04;
  for (const s of [-1, 1]) {
    const mat = s < 0 ? M.indL : M.indR;
    box(g, mat, 0.075, 0.15, 0.055, s * x, y, halfL + 0.03);
    box(g, mat, 0.075, 0.15, 0.055, s * x, y, -halfL - 0.03);`), fix(`function addIndicators(g, M, halfW, halfL, yRear, yFront = yRear) {
  const x = halfW - 0.09;
  for (const s of [-1, 1]) {
    const mat = s < 0 ? M.indL : M.indR;
    box(g, mat, 0.075, 0.15, 0.06, s * x, yRear, halfL + 0.015);
    box(g, mat, 0.075, 0.15, 0.06, s * x, yFront, -halfL + 0.005);`)],
  [fix(`function buildHatch(M, paint) {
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
  addShadow(g, M, halfW, halfL);`), fix(`// A small hatchback: rounded nose, short bonnet, raked windscreen and a
// steep hatch screen down to the tail.
function buildHatch(M, paint) {
  const g = new THREE.Group();
  const L = 3.6;
  const W = 1.74;
  const halfL = L / 2;
  const halfW = W / 2;
  const flank = halfW;

  g.add(
    extrude(
      [
        [-1.7, 0.28], [-1.73, 0.42], [-1.7, 0.58], [-1.56, 0.68], [-1.26, 0.76],
        [-0.86, 0.82], [-0.55, 0.86], [0.2, 0.9], [1.0, 0.94], [1.46, 0.95],
        [1.64, 0.91], [1.73, 0.78], [1.73, 0.52], [1.68, 0.34], [1.5, 0.25],
        [-1.5, 0.25],
      ],
      W,
      0.07,
      paint
    )
  );
  // Cabin set toward the rear, with slanted screens.
  g.add(
    extrude(
      [
        [-0.56, 0.86], [-0.08, 1.34], [0.55, 1.36], [1.64, 0.94], [1.5, 0.86], [-0.38, 0.83],
      ],
      1.32,
      0.05,
      paint
    )
  );
  addWindscreen(g, M, -0.56, 0.86, -0.08, 1.34, 1.02, 0.064);
  addRearScreen(g, M, 0.55, 1.36, 1.64, 0.94, 1.02, 0.064);
  addSideGlass(g, M, 0.666, [[-0.36, 0.9], [-0.02, 1.26], [0.5, 1.28], [1.05, 1.12]]);

  // Lamps, grille and bumpers.
  for (const s of [-1, 1]) {
    box(g, M.tail, 0.24, 0.28, 0.06, s * (flank - 0.28), 0.68, 1.79);
    box(g, M.head, 0.3, 0.13, 0.06, s * (flank - 0.27), 0.54, -1.79);
  }
  box(g, M.trim, W * 0.99, 0.14, 0.1, 0, 0.33, 1.78);
  box(g, M.trim, W * 0.99, 0.14, 0.1, 0, 0.33, -1.77);
  box(g, M.trim, 0.72, 0.1, 0.05, 0, 0.55, -1.79);
  box(g, M.trim, 0.92, 0.075, 0.05, 0, 0.44, -1.795);
  box(g, M.trim, 0.3, 0.05, 0.045, 0, 0.8, 1.81);
  box(g, M.chrome, 0.16, 0.045, 0.03, 0, 0.68, 1.82);
  addPlate(g, M, 0.5, 1.81);
  addIndicators(g, M, flank, halfL, 0.53);

  // Door handles and mirrors.
  for (const s of [-1, 1]) {
    box(g, M.trim, 0.022, 0.035, 0.12, s * (flank + 0.012), 0.78, 0.5);
    box(g, M.trim, 0.022, 0.035, 0.12, s * (flank + 0.012), 0.78, -0.08);
  }
  addMirror(g, paint, M, flank + 0.07, 0.95, -0.42);

  addWheels(g, M, paint, flank, [-1.18, 1.2], 0.31, 0.22);
  addShadow(g, M, flank, halfL);
  return { group: g, halfLen: halfL, halfW };
}

// A panel van: one tall body with a stubby bonnet, a deeply raked
// windscreen and a slightly slanted roof tail.
function buildVan(M, paint) {
  const g = new THREE.Group();
  const L = 4.9;
  const W = 1.94;
  const halfL = L / 2;
  const halfW = W / 2;
  const flank = halfW;

  g.add(
    extrude(
      [
        [-2.3, 0.3], [-2.37, 0.46], [-2.33, 0.66], [-2.2, 0.8], [-2.04, 0.88],
        [-1.86, 0.96], [-1.34, 1.84], [-1.18, 1.92], [1.98, 1.94], [2.2, 1.88],
        [2.37, 1.7], [2.37, 0.52], [2.3, 0.32], [-2.21, 0.26],
      ],
      W,
      0.08,
      paint
    )
  );
  addWindscreen(g, M, -1.86, 0.96, -1.34, 1.84, 1.56, 0.094);
  addSideGlass(g, M, flank + 0.006, [[-1.72, 1.16], [-1.44, 1.64], [-0.5, 1.7], [-0.5, 1.14]]);

  // Split rear doors with glass panes and a centre seam.
  for (const s of [-1, 1]) {
    box(g, M.glass, 0.6, 0.44, 0.03, s * 0.42, 1.42, 2.455);
    box(g, M.tail, 0.16, 0.42, 0.06, s * (flank - 0.24), 0.92, 2.44);
    box(g, M.head, 0.28, 0.17, 0.07, s * (flank - 0.3), 0.7, -2.4);
  }
  box(g, M.trim, 0.05, 0.9, 0.04, 0, 1.21, 2.452);
  box(g, M.trim, 0.16, 0.05, 0.045, -0.24, 0.9, 2.46);
  box(g, M.trim, 0.72, 0.14, 0.06, 0, 0.72, -2.41);
  box(g, M.chrome, 0.14, 0.05, 0.03, 0, 0.72, -2.445);

  // Bumpers, lower intake, plate and a short rub strip between the axles.
  box(g, M.trim, W * 0.97, 0.16, 0.12, 0, 0.4, 2.43);
  box(g, M.trim, W * 0.97, 0.16, 0.12, 0, 0.42, -2.41);
  box(g, M.trim, 1.2, 0.09, 0.06, 0, 0.56, -2.42);
  addPlate(g, M, 0.64, 2.46);
  addIndicators(g, M, flank, halfL, 0.86, 0.5);
  for (const s of [-1, 1]) {
    box(g, M.trim, 0.018, 0.06, 1.9, s * (flank + 0.006), 0.7, -0.02);
    box(g, M.trim, 0.022, 0.04, 0.13, s * (flank + 0.012), 0.95, -0.62);
  }

  // Roof rack: two side rails and three cross bars.
  for (const s of [-1, 1]) box(g, M.trim, 0.06, 0.06, 3.0, s * 0.66, 2.064, 0.35);
  for (const z of [-0.7, 0.35, 1.4]) box(g, M.trim, 1.34, 0.05, 0.07, 0, 2.06, z);

  addMirror(g, paint, M, flank + 0.15, 1.3, -1.58);
  addWheels(g, M, paint, flank, [-1.58, 1.52], 0.36, 0.24);
  addShadow(g, M, flank, halfL);
  return { group: g, halfLen: halfL, halfW };
}

// A pickup: rounded nose with a sloped bonnet, a cab with slanted screens
// and an open cargo bed with rails and a dark floor.
function buildPickup(M, paint) {
  const g = new THREE.Group();
  const L = 4.7;
  const W = 1.9;
  const halfL = L / 2;
  const halfW = W / 2;
  const flank = halfW;

  g.add(
    extrude(
      [
        [-2.22, 0.34], [-2.27, 0.5], [-2.24, 0.66], [-2.12, 0.8], [-1.9, 0.9],
        [-1.45, 0.96], [-0.7, 1.0], [-0.2, 1.02], [0.6, 1.03], [1.5, 1.03],
        [2.12, 1.03], [2.24, 0.98], [2.27, 0.62], [2.22, 0.36], [-2.16, 0.32],
      ],
      W,
      0.08,
      paint
    )
  );
  // Cab set toward the front, with slanted screens.
  g.add(
    extrude(
      [
        [-0.54, 1.0], [-0.12, 1.5], [0.12, 1.62], [0.82, 1.64], [1.38, 1.08],
        [1.24, 1.0], [-0.36, 0.98],
      ],
      1.62,
      0.055,
      paint
    )
  );
  addWindscreen(g, M, -0.54, 1.0, -0.12, 1.5, 1.3, 0.069);
  addRearScreen(g, M, 0.82, 1.64, 1.38, 1.08, 1.3, 0.069);
  addSideGlass(g, M, 0.816, [[-0.38, 1.1], [-0.02, 1.44], [0.74, 1.5], [1.12, 1.12]]);

  // Cargo bed: dark floor, painted side rails, front rail and tailgate cap.
  box(g, M.trim, 1.36, 0.03, 0.78, 0, 1.125, 1.86);
  for (const s of [-1, 1]) box(g, paint, 0.09, 0.075, 0.84, s * 0.86, 1.14, 1.85);
  box(g, paint, 1.8, 0.075, 0.09, 0, 1.14, 1.47);
  box(g, paint, 1.82, 0.06, 0.12, 0, 1.1, 2.21);

  // Lamps, chrome bumpers, grille and tailgate details.
  for (const s of [-1, 1]) {
    box(g, M.tail, 0.16, 0.28, 0.06, s * (flank - 0.26), 0.84, 2.34);
    box(g, M.head, 0.3, 0.15, 0.06, s * (flank - 0.31), 0.76, -2.24);
  }
  box(g, M.chrome, W * 0.98, 0.14, 0.14, 0, 0.48, 2.31);
  box(g, M.chrome, W * 0.98, 0.14, 0.12, 0, 0.5, -2.33);
  box(g, M.trim, 0.75, 0.18, 0.06, 0, 0.78, -2.25);
  box(g, M.chrome, 0.16, 0.05, 0.03, 0, 0.78, -2.285);
  box(g, M.trim, 0.34, 0.055, 0.05, 0, 0.99, 2.36);
  addPlate(g, M, 0.68, 2.36);
  addIndicators(g, M, flank, halfL, 0.6);

  for (const s of [-1, 1]) {
    box(g, M.trim, 0.022, 0.035, 0.12, s * (flank + 0.012), 0.86, 0.55);
  }
  addMirror(g, paint, M, flank + 0.06, 1.22, -0.28);

  addWheels(g, M, paint, flank, [-1.48, 1.44], 0.35, 0.24);
  addShadow(g, M, flank, halfL);`)],
  ]
);
