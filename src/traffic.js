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
import { makePixelPaint, shadeModel } from './pixelpaint.js';
import { LANES, LANE_SPEEDS, createLaneFlow } from './laneflow.js';
import { weatherNow } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Slow traffic                                                       */
/* ------------------------------------------------------------------ */

const PER_LANE = 4;
const BASE_S = [118, 286, 202];
// Slot 0 of each lane is the fast car in Sprint, so it stays a small car.
const KIND_POOL = [
  ['pickup', 'bus', 'hatch', 'truck'],
  ['hatch', 'bike', 'van', 'bike'],
  ['van', 'truck', 'pickup', 'bus'],
];
const PAINT_POOL = [
  [8, 7, 4, 9],
  [0, 11, 3, 7],
  [1, 10, 2, 6],
];
const PAINT_COLORS = [
  0xe9b62c, 0x3f6fc0, 0xece6d6, 0x2f9c88, 0x7e6ab2, 0xcdd5dd, 0x6f8f4a, 0xc8402f, 0xe28a2e, 0x28466e,
  0x9a6b4f, 0x4fa3c7,
];

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);
const WHEEL_GEOS = new Map();
const HUB_GEOS = new Map();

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

function makeMaterials(env) {
  const standard = (opts) => new THREE.MeshStandardMaterial({ envMap: env, ...opts });
  return {
    paint: PAINT_COLORS.map((hex) =>
      standard({
        map: makePixelPaint(hex),
        color: 0xffffff,
        metalness: 0,
        roughness: 0.62,
        envMapIntensity: 0.18,
      })
    ),
    glass: standard({ color: 0x16273a, metalness: 0.3, roughness: 0.1, envMapIntensity: 0.9, side: THREE.DoubleSide }),
    tire: new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.95, metalness: 0 }),
    hub: standard({ color: 0xc6ccd4, metalness: 0.5, roughness: 0.42, envMapIntensity: 0.6 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.82, metalness: 0.08 }),
    chrome: standard({ color: 0xdfe3e9, metalness: 0.7, roughness: 0.26, envMapIntensity: 0.9 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf1ecdc, roughness: 0.62, metalness: 0 }),
    cargo: standard({
      map: makePixelPaint(0xe7e2d8),
      color: 0xffffff,
      metalness: 0,
      roughness: 0.6,
      envMapIntensity: 0.18,
    }),
    head: new THREE.MeshStandardMaterial({
      color: 0xd8d0b4,
      emissive: 0xffe6b0,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.05,
    }),
    shadow: new THREE.MeshBasicMaterial({
      map: makeShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  };
}

function box(g, mat, w, h, d, x, y, z, rx = 0, ry = 0) {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  g.add(m);
  return m;
}

// Side profile (z forward, y up) extruded across the car, with soft edges.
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
// `lift` keeps the pane just above the bevelled paint.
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
  const key = `${r}:${w}`;
  let tire = WHEEL_GEOS.get(key);
  if (!tire) {
    tire = new THREE.CylinderGeometry(r, r, w, 16);
    WHEEL_GEOS.set(key, tire);
  }
  let hub = HUB_GEOS.get(key);
  if (!hub) {
    hub = new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.03, 12);
    HUB_GEOS.set(key, hub);
  }
  const x = flank + 0.03 - w / 2;
  const archR = r + 0.075;
  const span = Math.PI * 0.62;
  for (const sx of [-1, 1]) {
    for (const z of axles) {
      const t = new THREE.Mesh(tire, M.tire);
      t.position.set(sx * x, r, z);
      t.rotation.z = Math.PI / 2;
      g.add(t);
      const h = new THREE.Mesh(hub, M.hub);
      h.position.set(sx * x, r, z);
      h.rotation.z = Math.PI / 2;
      g.add(h);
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
  }
}

function addShadow(g, M, halfW, halfL) {
  const s = new THREE.Mesh(UNIT_PLANE, M.shadow);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.025;
  s.scale.set(halfW * 2 + 0.7, halfL * 2 + 0.8, 1);
  s.renderOrder = 2;
  g.add(s);
}

function addPlate(g, M, y, z) {
  box(g, M.plate, 0.42, 0.13, 0.025, 0, y, z);
}

// Amber indicator lamps on the four corners. The left lamps use M.indL and
// the right lamps use M.indR, so each side can blink on its own.
function addIndicators(g, M, halfW, halfL, yRear, yFront = yRear) {
  const x = halfW - 0.09;
  for (const s of [-1, 1]) {
    const mat = s < 0 ? M.indL : M.indR;
    box(g, mat, 0.075, 0.15, 0.06, s * x, yRear, halfL + 0.015);
    box(g, mat, 0.075, 0.15, 0.06, s * x, yFront, -halfL + 0.005);
  }
}

/* ------------------------------------------------------------------ */
/*  Traffic cars (nose toward -z, rear toward +z)                      */
/* ------------------------------------------------------------------ */

// A small hatchback: rounded nose, short bonnet, raked windscreen and a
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
  addShadow(g, M, flank, halfL);
  return { group: g, halfLen: halfL, halfW };
}

// A city bus: tall slab body, large raked windscreen, a band of side windows
// with paint pillars, a roof air unit and two axles.
function buildBus(M, paint) {
  const g = new THREE.Group();
  const L = 8.6;
  const W = 2.32;
  const halfL = L / 2;
  const halfW = W / 2;
  const flank = halfW;

  g.add(
    extrude(
      [
        [-4.21, 0.42], [-4.21, 0.68], [-4.17, 0.95], [-4.0, 1.1], [-3.82, 1.16],
        [-3.5, 2.98], [-3.3, 3.08], [3.82, 3.08], [4.08, 3.0], [4.21, 2.72],
        [4.21, 0.56], [4.1, 0.4], [-4.05, 0.36],
      ],
      W,
      0.09,
      paint
    )
  );
  addWindscreen(g, M, -3.82, 1.18, -3.5, 2.95, 1.9, 0.1);

  for (const s of [-1, 1]) {
    box(g, M.glass, 0.035, 0.78, 6.1, s * (flank + 0.004), 2.32, 0.45);
    for (const z of [-2.2, -1.25, -0.3, 0.65, 1.6, 2.55, 3.45]) {
      box(g, paint, 0.05, 0.86, 0.11, s * (flank + 0.02), 2.32, z);
    }
    box(g, M.trim, 0.04, 0.1, 6.6, s * (flank + 0.012), 1.2, 0.1);
  }
  // Tall folding door on the right, in front of the window band.
  box(g, M.glass, 0.035, 1.72, 0.72, flank + 0.004, 1.52, -2.98);
  box(g, M.trim, 0.03, 1.84, 0.05, flank + 0.03, 1.52, -2.6);
  box(g, M.trim, 0.03, 1.84, 0.05, flank + 0.03, 1.52, -3.36);

  // Roof: route board at the front, air unit and hatches.
  box(g, M.trim, 1.5, 0.2, 0.56, 0, 3.2, -3.3);
  box(g, M.plate, 1.3, 0.1, 0.03, 0, 3.2, -3.59);
  box(g, M.trim, 1.4, 0.18, 2.4, 0, 3.24, 1.0);
  for (const z of [-0.9, 3.0]) box(g, M.trim, 0.66, 0.06, 0.66, 0, 3.18, z);

  // Lamps, bumpers, grille and rear window.
  for (const s of [-1, 1]) {
    box(g, M.head, 0.36, 0.2, 0.08, s * (flank - 0.3), 0.82, -4.27);
    box(g, M.tail, 0.2, 0.46, 0.07, s * (flank - 0.22), 1.35, 4.27);
  }
  box(g, M.trim, W * 0.98, 0.22, 0.16, 0, 0.54, 4.24);
  box(g, M.trim, W * 0.98, 0.22, 0.16, 0, 0.52, -4.24);
  box(g, M.trim, 1.0, 0.26, 0.06, 0, 0.8, -4.29);
  box(g, M.chrome, 0.3, 0.06, 0.03, 0, 0.8, -4.32);
  box(g, M.glass, 1.5, 0.62, 0.04, 0, 2.62, 4.28);
  addPlate(g, M, 0.62, 4.33);
  addIndicators(g, M, flank, halfL, 1.75, 0.98);
  addMirror(g, paint, M, flank + 0.22, 2.3, -3.5);

  addWheels(g, M, paint, flank, [-2.62, 2.55], 0.5, 0.32);
  addShadow(g, M, flank, halfL);
  return { group: g, halfLen: halfL, halfW };
}

// A box lorry: painted cab with a raked windscreen, a pale cargo box with
// rear doors, an exhaust stack and three axles.
function buildTruck(M, paint) {
  const g = new THREE.Group();
  const L = 8.6;
  const W = 2.34;
  const halfL = L / 2;
  const halfW = W / 2;
  const flank = halfW;

  g.add(
    extrude(
      [
        [0.75, 1.02], [0.75, 3.34], [0.9, 3.47], [4.02, 3.47], [4.23, 3.3],
        [4.23, 1.2], [4.08, 1.06],
      ],
      W,
      0.06,
      M.cargo
    )
  );
  for (const s of [-1, 1]) {
    box(g, M.cargo, 0.98, 2.06, 0.04, s * 0.52, 2.24, 4.28);
    box(g, M.chrome, 0.05, 0.42, 0.05, s * 0.16, 2.12, 4.31);
    box(g, M.trim, 0.035, 0.08, 3.4, s * (flank + 0.012), 1.35, 2.45);
    box(g, M.trim, 0.035, 0.06, 3.4, s * (flank + 0.012), 3.15, 2.45);
    box(g, M.tail, 0.26, 0.16, 0.07, s * (flank - 0.24), 0.92, 4.26);
  }
  box(g, M.trim, 0.04, 2.14, 0.05, 0, 2.24, 4.29);
  box(g, M.trim, 2.0, 0.14, 0.12, 0, 0.55, 4.2);
  addPlate(g, M, 0.76, 4.3);

  // Chassis, fuel tanks and the exhaust stack in the gap behind the cab.
  box(g, M.trim, 1.9, 0.28, 7.9, 0, 0.8, 0.05);
  for (const s of [-1, 1]) box(g, M.chrome, 0.16, 0.42, 1.3, s * 1.02, 0.72, -0.95);
  box(g, M.chrome, 0.1, 2.1, 0.1, 0.92, 1.75, 0.12);

  // Cab.
  g.add(
    extrude(
      [
        [-4.23, 0.52], [-4.23, 0.8], [-4.18, 1.06], [-4.0, 1.22], [-3.84, 1.28],
        [-3.44, 2.6], [-3.18, 2.7], [-0.48, 2.7], [-0.4, 0.58], [-4.0, 0.46],
      ],
      2.2,
      0.06,
      paint
    )
  );
  addWindscreen(g, M, -3.84, 1.3, -3.44, 2.58, 1.7, 0.08);
  for (const s of [-1, 1]) {
    box(g, M.glass, 0.035, 0.68, 1.2, s * 1.1, 1.95, -2.45);
    box(g, M.glass, 0.035, 0.68, 0.7, s * 1.1, 1.95, -1.25);
    box(g, M.trim, 0.03, 0.04, 0.16, s * 1.11, 1.52, -1.95);
    box(g, M.head, 0.3, 0.2, 0.07, s * (1.1 - 0.26), 0.84, -4.27);
  }
  box(g, M.trim, 1.3, 0.36, 0.06, 0, 0.95, -4.2);
  box(g, M.chrome, 1.34, 0.06, 0.04, 0, 1.0, -4.235);
  box(g, M.chrome, 2.1, 0.22, 0.16, 0, 0.5, -4.21);
  addPlate(g, M, 0.62, -4.31);
  for (const x of [-0.5, 0, 0.5]) box(g, M.head, 0.14, 0.06, 0.08, x, 2.74, -3.3);
  addIndicators(g, M, flank, halfL, 1.12, 0.84);
  addMirror(g, paint, M, 1.24, 2.05, -3.55);

  addWheels(g, M, paint, flank, [-3.2, 2.35, 3.55], 0.48, 0.32);
  addShadow(g, M, flank, halfL);
  return { group: g, halfLen: halfL, halfW };
}

// A motorbike and rider: narrow wheels, painted tank and jacket, a leaning
// rider with a helmet, a headlamp and a tail lamp.
function buildBike(M, paint) {
  const g = new THREE.Group();
  const halfL = 1.05;
  const halfW = 0.5;

  const tire = new THREE.CylinderGeometry(0.3, 0.3, 0.13, 14);
  const hub = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10);
  for (const z of [-0.68, 0.68]) {
    const t = new THREE.Mesh(tire, M.tire);
    t.position.set(0, 0.3, z);
    t.rotation.z = Math.PI / 2;
    g.add(t);
    const h = new THREE.Mesh(hub, M.hub);
    h.position.set(0, 0.3, z);
    h.rotation.z = Math.PI / 2;
    g.add(h);
  }

  // Engine, frame, exhaust and forks.
  box(g, M.trim, 0.28, 0.32, 0.8, 0, 0.52, 0.02);
  box(g, M.trim, 0.3, 0.08, 0.5, 0, 0.4, 0.45);
  box(g, M.chrome, 0.09, 0.09, 0.72, 0.18, 0.36, 0.36);
  box(g, M.chrome, 0.12, 0.12, 0.3, 0.2, 0.42, 0.72);
  for (const s of [-1, 1]) box(g, M.chrome, 0.035, 0.76, 0.035, s * 0.1, 0.68, -0.58, 0.3);

  // Tank, seat and tail.
  box(g, paint, 0.36, 0.26, 0.62, 0, 0.86, -0.08);
  box(g, paint, 0.28, 0.1, 0.5, 0, 0.99, -0.1);
  box(g, M.trim, 0.3, 0.1, 0.62, 0, 0.93, 0.42);
  box(g, paint, 0.26, 0.14, 0.3, 0, 0.9, 0.8);
  box(g, M.tail, 0.16, 0.07, 0.05, 0, 0.9, 0.96);
  box(g, M.plate, 0.2, 0.11, 0.02, 0, 0.68, 0.98);
  box(g, paint, 0.16, 0.05, 0.46, 0, 0.64, 0.72, -0.3);

  // Front: mudguard, headlamp, bars, speedo and small indicators.
  box(g, paint, 0.16, 0.05, 0.44, 0, 0.63, -0.68, 0.28);
  box(g, M.head, 0.17, 0.15, 0.1, 0, 1.0, -0.72);
  box(g, M.trim, 0.6, 0.045, 0.045, 0, 1.08, -0.46);
  box(g, M.trim, 0.16, 0.1, 0.06, 0, 1.11, -0.56);
  box(g, M.indL, 0.06, 0.06, 0.04, -0.15, 0.96, -0.68);
  box(g, M.indR, 0.06, 0.06, 0.04, 0.15, 0.96, -0.68);
  box(g, M.indL, 0.07, 0.05, 0.04, -0.15, 0.84, 0.96);
  box(g, M.indR, 0.07, 0.05, 0.04, 0.15, 0.84, 0.96);

  // Rider: legs, leaning torso, arms and helmet.
  for (const s of [-1, 1]) {
    box(g, M.trim, 0.12, 0.12, 0.42, s * 0.2, 0.95, 0.08, -0.25);
    box(g, M.trim, 0.1, 0.42, 0.1, s * 0.24, 0.66, -0.12, 0.25);
    box(g, M.trim, 0.1, 0.12, 0.24, s * 0.25, 0.48, -0.02);
    box(g, paint, 0.09, 0.09, 0.62, s * 0.21, 1.3, -0.17, -0.62);
  }
  box(g, paint, 0.4, 0.54, 0.26, 0, 1.34, 0.16, -0.22);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), paint);
  helmet.position.set(0, 1.69, 0.02);
  g.add(helmet);
  box(g, M.glass, 0.22, 0.09, 0.06, 0, 1.7, -0.13);

  addShadow(g, M, 0.42, halfL);
  return { group: g, halfLen: halfL, halfW };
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
export function buildTraffic(scene, env) {
  const M = makeMaterials(env);
  const builders = { hatch: buildHatch, van: buildVan, pickup: buildPickup, bus: buildBus, truck: buildTruck, bike: buildBike };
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
  let shown = true;

  for (let laneIdx = 0; laneIdx < LANES.length; laneIdx++) {
    for (let i = 0; i < PER_LANE; i++) {
      const kind = KIND_POOL[laneIdx][i];
      const paint = M.paint[PAINT_POOL[laneIdx][i]];
      // Each car has its own tail lamps and indicators, so brake lights
      // and blinkers can shine on one car at a time.
      const tailMat = new THREE.MeshStandardMaterial({
        color: 0x6e1310,
        emissive: 0xff2a18,
        emissiveIntensity: 1.5,
        roughness: 0.35,
        metalness: 0.05,
      });
      const indMat = () =>
        new THREE.MeshStandardMaterial({
          color: 0x7a4a10,
          emissive: 0xff9a1c,
          emissiveIntensity: 0,
          roughness: 0.4,
          metalness: 0.05,
        });
      const indL = indMat();
      const indR = indMat();
      const built = builders[kind]({ ...M, tail: tailMat, indL, indR }, paint);
      const root = built.group;
      shadeModel(root, paint);
      root.visible = false;
      scene.add(root);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 0.055, -built.halfLen - 0.05);
      beam.renderOrder = 3;
      beam.visible = false;
      root.add(beam);

      const s = mod(BASE_S[laneIdx] + i * (TRACK_LEN / PER_LANE) + (rand() - 0.5) * 50, TRACK_LEN);
      cars.push({
        root,
        beam,
        kind,
        s,
        baseS: s,
        lane: LANES[laneIdx],
        laneIdx,
        laneTarget: LANES[laneIdx],
        laneVel: 0,
        homeIdx: laneIdx,
        slot: i,
        seed: 60142 + (laneIdx * PER_LANE + i) * 7919,
        speed: LANE_SPEEDS[laneIdx],
        halfLen: built.halfLen,
        halfW: built.halfW,
        wobble: rand() * TAU,
        jolt: 0,
        laneKick: 0,
        hitCooldown: 0,
        clean: true,
        tailMat,
        indL,
        indR,
        braking: false,
        prevDelta: mod(s + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2,
      });
    }
  }

  const flow = createLaneFlow(cars);

  return {
    cars,

    // Put the traffic back on its marks for a new run. `offsets` (one per
    // car, in road units) shifts the layout for the daily challenge; other
    // modes pass none, so every run starts with the same traffic.
    reset(offsets) {
      flow.reset();
      for (let i = 0; i < cars.length; i++) {
        const t = cars[i];
        let s = mod(t.baseS + (offsets ? offsets[i] || 0 : 0), TRACK_LEN);
        // Keep the start line clear, so no car sits on the player at the start.
        if (s < 45) s = t.baseS;
        t.s = s;
        t.hitCooldown = 0;
        t.jolt = 0;
        t.laneKick = 0;
        t.clean = true;
      }
    },

    // Night runs 0 .. 1: lamps brighten and the headlight pools come on.
    // Live weather sets how much the beams glow in rain, dust or snow.
    setNight(v, wet = 0) {
      const n = Math.min(1, Math.max(0, v));
      M.head.emissiveIntensity = 0.55 + 2.65 * n;
      const tail = 1.5 + 1.9 * n;
      for (const t of cars) t.tailMat.emissiveIntensity = tail * (t.braking ? 1.9 : 1);
      const w = weatherNow();
      const glow = w.kind === 'dust' ? 0.45 * w.strength : w.kind === 'snow' ? 0.4 * w.strength : 0.35 * w.wet;
      beamMat.opacity = 0.4 * n * (1 + glow);
      const on = n > 0.01;
      if (on !== beamsOn) {
        beamsOn = on;
        for (const t of cars) t.beam.visible = on;
      }
    },

    advance(dt, fast = null) {
      time += dt;
      flow.advance(dt, fast);
      for (const t of cars) {
        t.jolt = Math.max(0, t.jolt - dt * 2.4);
        if (t.laneKick !== 0) {
          t.laneKick *= Math.exp(-dt * 4.5);
          if (Math.abs(t.laneKick) < 0.002) t.laneKick = 0;
        }
      }
    },

    // Show or hide every traffic car. Drift loops are closed to traffic.
    setVisible(on) {
      shown = Boolean(on);
      if (!shown) {
        for (const t of cars) t.root.visible = false;
      }
    },

    place(playerPos) {
      if (!shown) return;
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
          -Math.atan(dx) - clamp(t.laneVel * 0.07, -0.1, 0.1) + Math.sin(time * 26 + t.wobble) * 0.16 * wob,
          Math.sin(time * 21 + t.wobble) * 0.07 * wob
        );
      }
    },
  };
}
