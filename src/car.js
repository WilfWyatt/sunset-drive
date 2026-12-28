import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePixelPaint, shadeModel } from './pixelpaint.js';

/* ------------------------------------------------------------------ */
/*  Choices shown in the start menu                                    */
/* ------------------------------------------------------------------ */

// Each body has its own handling numbers. Speeds are in road units per
// second, and one road unit is 4 km/h. A Sprint gate is 167 units away, so
// a top speed of 46 covers it in about 3.6 seconds.
export const CAR_TYPES = [
  {
    id: 'coupe',
    name: 'Coupe',
    note: 'Fastback. Balanced speed, grip and steering.',
    handling: {
      maxSpeed: 46, // top speed (184 km/h)
      accel: 17, // engine push
      brake: 36, // braking bite
      steer: 1.9, // steering rate at full grip
      centrif: 0.5, // how hard bends push the car out
      gripLow: 11, // tyre grip near walking pace
      gripHigh: 4, // tyre grip at top speed
      slideDrag: 3, // speed lost per second in a full slide
    },
  },
  {
    id: 'gt',
    name: 'GT',
    note: 'Rear wing. Fastest, best grip, heavy steering.',
    handling: {
      maxSpeed: 48, // top speed (192 km/h)
      accel: 15, // slow off the line
      brake: 38, // strong brakes
      steer: 1.6, // long nose and wide tyres: heavier wheel
      centrif: 0.46,
      gripLow: 10,
      gripHigh: 4.6, // sticks hard at speed
      slideDrag: 2.4,
    },
  },
  {
    id: 'muscle',
    name: 'Muscle',
    note: 'Big engine. Hard launch, loose tail.',
    handling: {
      maxSpeed: 44, // top speed (176 km/h)
      accel: 22, // strongest launch
      brake: 32, // heavy car, so it stops slower
      steer: 1.8,
      centrif: 0.54, // heavy car, so it bends push it wider
      gripLow: 9,
      gripHigh: 3.2, // loose rear at speed
      slideDrag: 3.4, // slides scrub more speed
    },
  },
];

// Handling numbers for the chosen body.
export function carHandling(typeId) {
  const type = CAR_TYPES.find((t) => t.id === typeId);
  return (type || CAR_TYPES[0]).handling;
}

export const CAR_COLORS = [
  { name: 'Sunset Red', hex: 0xe12a1c },
  { name: 'Tangerine', hex: 0xff7a1f },
  { name: 'Sunburst', hex: 0xf2bf2c },
  { name: 'Ocean Blue', hex: 0x2264d4 },
  { name: 'Lagoon', hex: 0x1aae9a },
  { name: 'Midnight', hex: 0x2a3142 },
  { name: 'Pearl', hex: 0xeeeae0 },
];

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

// Side profile (z forward, y up) extruded across the car, with soft edges.
// The nose points toward -z; the camera behind the car sees the +z end.
// The bevel expands the outline by `bevel` on every side, so the finished
// body is `bevel` larger than the points in the profile.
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
    bevelSegments: 4,
    curveSegments: 4,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(depth / 2, 0, 0);
  return new THREE.Mesh(geo, mat);
}

function addQuad(parent, pts, mat) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  parent.add(mesh);
  return mesh;
}

// Rear window lies on the slope between the roof and the rear deck.
// `lift` keeps it just above the bevelled cabin surface.
function addRearGlass(parent, glass, topZ, topY, bottomZ, bottomY, width, lift) {
  const dz = bottomZ - topZ;
  const dy = topY - bottomY;
  const slope = Math.atan2(dy, dz);
  return addMesh(
    parent,
    new THREE.PlaneGeometry(width, Math.hypot(dz, dy) - 0.05),
    glass,
    0,
    (topY + bottomY) / 2 + Math.cos(slope) * lift,
    (topZ + bottomZ) / 2 + Math.sin(slope) * lift,
    -(Math.PI / 2 - slope)
  );
}

// Windscreen lies on the slope between the hood and the roof. The nose
// points toward -z, so the bottom of the glass sits at the smaller z and
// the top meets the roof at the larger z. `lift` keeps it just above the
// bevelled cabin surface.
function addWindscreen(parent, glass, bottomZ, bottomY, topZ, topY, width, lift) {
  const dz = topZ - bottomZ;
  const dy = topY - bottomY;
  const len = Math.hypot(dz, dy);
  return addMesh(
    parent,
    new THREE.PlaneGeometry(width, len - 0.06),
    glass,
    0,
    (topY + bottomY) / 2 + (dz / len) * lift,
    (topZ + bottomZ) / 2 - (dy / len) * lift,
    Math.atan2(dz, dy)
  );
}

// Side windows: one quad on each flank, following the cabin outline.
function addSideGlass(parent, x, pts, glass) {
  for (const side of [1, -1]) {
    addQuad(parent, pts.map(([z, y]) => [side * x, y, z]), glass);
  }
}

function addMirror(parent, x, y, z, side, paint, trim) {
  addMesh(parent, new THREE.BoxGeometry(0.15, 0.07, 0.11), paint, x, y, z);
  addMesh(parent, new THREE.BoxGeometry(0.1, 0.028, 0.055), trim, x - side * 0.085, y - 0.03, z);
}

function addExhaust(parent, x, y, tipZ, radius, len, M) {
  addMesh(parent, new THREE.CylinderGeometry(radius, radius, len, 16), M.chrome, x, y, tipZ - len / 2, Math.PI / 2);
  addMesh(parent, new THREE.CircleGeometry(radius * 0.78, 16), M.trim, x, y, tipZ + 0.002);
}

function addPlate(parent, y, z, M) {
  addMesh(parent, new THREE.BoxGeometry(0.5, 0.17, 0.02), M.trim, 0, y, z);
  addMesh(parent, new THREE.PlaneGeometry(0.44, 0.125), M.plate, 0, y, z + 0.012);
}

function addGlow(parent, M, y, z) {
  const glow = addMesh(parent, new THREE.PlaneGeometry(2.9, 1.25), M.glow, 0, y, z);
  glow.renderOrder = 6;
  return glow;
}

// Tyre and rim. The camera only sees the outer rim face. Each body has its
// own rim: five slim spokes on the Coupe, six split spokes with a chrome lip
// on the GT, and five wide chrome spokes on the Muscle.
function addWheel(parent, x, z, radius, width, side, M, style = 'coupe') {
  addMesh(parent, new THREE.CylinderGeometry(radius, radius, width, 28), M.rubber, x, radius, z, 0, 0, Math.PI / 2);

  const faceX = x + side * (width / 2 + 0.008);
  const spoke = (mat, len, wid, xOff, yOff, zOff, a) =>
    addMesh(parent, new THREE.BoxGeometry(0.02, len, wid), mat, faceX + side * xOff, radius + yOff, z + zOff, a);

  if (style === 'gt') {
    // Deep dish, chrome lip, six split spokes and a chrome centre cap.
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.64, radius * 0.68, 0.03, 24), M.trim, faceX, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.022, 24), M.rim, faceX + side * 0.008, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.TorusGeometry(radius * 0.68, radius * 0.05, 8, 28), M.chrome, faceX + side * 0.012, radius, z, 0, Math.PI / 2, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26;
      for (const off of [-0.055, 0.055]) {
        spoke(M.trim, radius * 0.5, 0.034, 0.02, Math.cos(a) * radius * 0.42 - Math.sin(a) * off, Math.sin(a) * radius * 0.42 + Math.cos(a) * off, a);
      }
    }
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, 0.04, 16), M.chrome, faceX + side * 0.02, radius, z, 0, 0, Math.PI / 2);
  } else if (style === 'muscle') {
    // Five wide chrome spokes on a dark dish, with a chrome lip and cap.
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.66, radius * 0.7, 0.03, 24), M.trim, faceX, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.022, 24), M.dish, faceX + side * 0.008, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.TorusGeometry(radius * 0.68, radius * 0.055, 8, 28), M.chrome, faceX + side * 0.012, radius, z, 0, Math.PI / 2, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      spoke(M.chrome, radius * 0.62, 0.075, 0.02, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3, a);
    }
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, 0.05, 16), M.chrome, faceX + side * 0.022, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, 0.06, 14), M.trim, faceX + side * 0.024, radius, z, 0, 0, Math.PI / 2);
  } else {
    // Coupe: five slim dark spokes on a bright dish.
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, 0.018, 24), M.rim, faceX, radius, z, 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      spoke(M.trim, radius * 0.42, 0.07, 0.015, Math.cos(a) * radius * 0.4, Math.sin(a) * radius * 0.4, a);
    }
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.03, 16), M.trim, faceX + side * 0.008, radius, z, 0, 0, Math.PI / 2);
  }
}

// Front headlight: dark housing with a bright lens that glows at night.
function addHeadlight(parent, M, x, y, z, w, h, rx = 0, ry = 0) {
  addMesh(parent, new THREE.BoxGeometry(w + 0.06, h + 0.05, 0.07), M.trim, x, y, z + 0.015, rx, ry);
  addMesh(parent, new THREE.BoxGeometry(w, h, 0.06), M.head, x, y, z - 0.005, rx, ry);
}

// Round headlight for the Muscle: chrome ring around a glass lens.
function addRoundLamp(parent, M, x, y, z, r, rx = 0) {
  addMesh(parent, new THREE.CylinderGeometry(r + 0.022, r + 0.022, 0.06, 20), M.chrome, x, y, z + 0.01, Math.PI / 2 + rx);
  addMesh(parent, new THREE.CylinderGeometry(r, r, 0.07, 20), M.head, x, y, z - 0.01, Math.PI / 2 + rx);
}

// Door seams and a small chrome handle on each flank.
function addDoorSeams(parent, M, halfW, zs, y0, y1) {
  for (const s of [-1, 1]) {
    for (const z of zs) {
      addMesh(parent, new THREE.BoxGeometry(0.012, y1 - y0, 0.024), M.seam, s * (halfW + 0.004), (y0 + y1) / 2, z);
    }
    addMesh(parent, new THREE.BoxGeometry(0.03, 0.042, 0.16), M.chrome, s * (halfW + 0.01), y1 - 0.095, zs[1] - 0.21);
  }
}

// Stack of dark side-vent slats on each flank.
function addSideVents(parent, M, halfW, z, y, len, count, gap) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      addMesh(parent, new THREE.BoxGeometry(0.018, 0.032, len), M.gloss, s * (halfW + 0.005), y + i * gap, z);
    }
  }
}

// Small chrome badge on a face (front grille or rear panel).
function addBadge(parent, M, x, y, z, w = 0.16, h = 0.045) {
  addMesh(parent, new THREE.BoxGeometry(w, h, 0.025), M.chrome, x, y, z);
}

/* ------------------------------------------------------------------ */
/*  Shared materials                                                   */
/* ------------------------------------------------------------------ */

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.save();
  g.translate(128, 64);
  g.scale(1, 0.5);
  const gr = g.createRadialGradient(0, 0, 4, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255, 120, 70, 0.95)');
  gr.addColorStop(0.22, 'rgba(255, 64, 32, 0.6)');
  gr.addColorStop(0.55, 'rgba(255, 36, 18, 0.2)');
  gr.addColorStop(1, 'rgba(255, 30, 15, 0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, 128, 0, TAU);
  g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(10,14,24,0.55)');
  gr.addColorStop(0.6, 'rgba(10,14,24,0.32)');
  gr.addColorStop(1, 'rgba(10,14,24,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = '#f3eedc';
  g.fillRect(0, 0, 256, 72);
  g.strokeStyle = '#1f2a3a';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 248, 64);
  g.fillStyle = '#e8452a';
  g.beginPath();
  g.arc(36, 36, 13, 0, TAU);
  g.fill();
  g.fillStyle = '#f3eedc';
  g.beginPath();
  g.arc(36, 36, 6.5, 0, TAU);
  g.fill();
  g.fillStyle = '#1f2a3a';
  g.font = '900 36px Arial Black, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SUNSET', 142, 38);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeMaterials(env) {
  const physical = (opts) => new THREE.MeshPhysicalMaterial({ envMap: env, ...opts });
  const standard = (opts) => new THREE.MeshStandardMaterial({ envMap: env, ...opts });
  return {
    // Pixel-art paint: a palette texture in shade bands that follow the
    // height of the car, drawn with hard pixel edges on a matte body. The
    // player cars add a side stripe and a two-tone roof along the length.
    // A light touch of sky reflection keeps it part of the scene.
    paint: standard({
      map: makePixelPaint(CAR_COLORS[0].hex, true),
      color: 0xffffff,
      metalness: 0,
      roughness: 0.62,
      envMapIntensity: 0.18,
    }),
    glass: physical({
      color: 0x0b1726,
      metalness: 0.25,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.2,
      side: THREE.DoubleSide,
    }),
    trim: new THREE.MeshStandardMaterial({ color: 0x13161d, roughness: 0.78, metalness: 0.1 }),
    gloss: standard({ color: 0x0c1017, roughness: 0.24, metalness: 0.45, envMapIntensity: 0.7 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.94, metalness: 0 }),
    rim: standard({ color: 0xd6dae1, roughness: 0.34, metalness: 0.55, envMapIntensity: 0.8 }),
    dish: standard({ color: 0x3c424c, roughness: 0.45, metalness: 0.5, envMapIntensity: 0.5 }),
    chrome: standard({ color: 0xe6e9ef, roughness: 0.22, metalness: 0.75, envMapIntensity: 1, side: THREE.DoubleSide }),
    plate: new THREE.MeshStandardMaterial({ map: makePlateTexture(), roughness: 0.55, metalness: 0 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf3eedc, roughness: 0.5, metalness: 0 }),
    head: new THREE.MeshStandardMaterial({
      color: 0xdde5ea,
      emissive: 0xffe9b8,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.15,
    }),
    seam: new THREE.MeshBasicMaterial({ color: 0x0d1016, transparent: true, opacity: 0.55, depthWrite: false }),
    tail: new THREE.MeshStandardMaterial({
      color: 0x5e0f0b,
      emissive: 0xff2416,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.1,
    }),
    brake: new THREE.MeshStandardMaterial({
      color: 0x2c0705,
      emissive: 0xff2a18,
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.1,
    }),
    // The glow card is a flat textured plane, not a car part. The ghost car
    // skips it (see buildGhost in ghost.js).
    glow: new THREE.MeshBasicMaterial({
      map: makeGlowTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      userData: { ghostSkip: true },
    }),
  };
}

const TAIL_OFF = new THREE.Color(0x5e0f0b);
const TAIL_ON = new THREE.Color(0xff3b22);
const BAR_OFF = new THREE.Color(0x2c0705);
const BAR_ON = new THREE.Color(0xff4a2a);

/* ------------------------------------------------------------------ */
/*  Coupe                                                              */
/* ------------------------------------------------------------------ */

function buildCoupe(M) {
  const g = new THREE.Group();
  const paint = M.paint;

  g.add(
    extrude(
      [
        [-1.96, 0.32], [-2.02, 0.5], [-1.92, 0.66], [-1.42, 0.74], [-0.62, 0.82],
        [0.3, 0.88], [1.35, 0.92], [1.94, 0.88], [2.02, 0.68], [2.0, 0.38],
        [1.72, 0.26], [-1.62, 0.26],
      ],
      1.76,
      0.09,
      paint
    )
  );
  g.add(
    extrude(
      [
        [-0.72, 0.84], [-0.1, 1.2], [0.5, 1.23], [1.38, 0.94], [1.22, 0.84], [-0.42, 0.8],
      ],
      1.36,
      0.055,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.5, 1.23, 1.38, 0.94, 1.08, 0.069);
  addWindscreen(g, M.glass, -0.72, 0.84, -0.1, 1.2, 1.08, 0.069);
  addSideGlass(g, 0.684, [[-0.42, 0.9], [-0.04, 1.17], [0.48, 1.19], [0.95, 0.96]], M.glass);

  // Sculpted haunches over the wheels.
  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.67, 0.62, 1.2).scale.set(0.3, 0.31, 0.86);
    addMesh(g, haunch, paint, s * 0.67, 0.6, -1.32).scale.set(0.25, 0.29, 0.74);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.8, 1.25, 0.37, 0.32, s, M);
    addWheel(g, s * 0.77, -1.3, 0.37, 0.32, s, M);
  }

  // Rear fascia with a slim light bar.
  addMesh(g, new THREE.BoxGeometry(1.4, 0.26, 0.06), M.gloss, 0, 0.71, 2.13);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.47, 0.075, 0.04), M.tail, s * 0.4, 0.725, 2.18);
    addMesh(g, new THREE.BoxGeometry(0.18, 0.02, 0.03), M.white, s * 0.4, 0.652, 2.176);
  }
  addMesh(g, new THREE.BoxGeometry(0.34, 0.028, 0.035), M.tail, 0, 0.725, 2.178);
  addPlate(g, 0.48, 2.125, M);

  addMesh(g, new THREE.BoxGeometry(1.46, 0.13, 0.14), M.trim, 0, 0.3, 2.07);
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

  for (const s of [-1, 1]) addMirror(g, s * 0.79, 0.99, -0.34, s, paint, M.trim);

  // Front end: slim headlights, dark grille with a chrome badge, lower
  // intake and small round fog lamps.
  for (const s of [-1, 1]) {
    addHeadlight(g, M, s * 0.55, 0.59, -2.05, 0.38, 0.12, 0.5);
    addRoundLamp(g, M, s * 0.66, 0.4, -2.075, 0.052, 0.3);
  }
  addMesh(g, new THREE.BoxGeometry(0.42, 0.075, 0.07), M.trim, 0, 0.59, -2.06, 0.5);
  addBadge(g, M, 0, 0.59, -2.09, 0.14, 0.04);
  addMesh(g, new THREE.BoxGeometry(1.04, 0.075, 0.085), M.trim, 0, 0.4, -2.07, 0.3);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.88, [-0.3, 0.64], 0.37, 0.86);
  addSideVents(g, M, 0.88, -0.52, 0.56, 0.16, 3, 0.06);

  // Rear badge on the lamp panel.
  addBadge(g, M, 0, 0.665, 2.172);

  addGlow(g, M, 0.69, 2.27);
  return g;
}

/* ------------------------------------------------------------------ */
/*  GT                                                                 */
/* ------------------------------------------------------------------ */

function buildGT(M) {
  const g = new THREE.Group();
  const paint = M.paint;

  g.add(
    extrude(
      [
        [-2.08, 0.3], [-2.14, 0.48], [-2.04, 0.62], [-1.55, 0.68], [-0.66, 0.76],
        [0.22, 0.82], [1.3, 0.86], [1.94, 0.84], [2.06, 0.66], [2.04, 0.36],
        [1.76, 0.24], [-1.72, 0.24],
      ],
      1.86,
      0.1,
      paint
    )
  );
  g.add(
    extrude(
      [
        [-0.84, 0.8], [-0.22, 1.1], [0.4, 1.14], [1.52, 0.88], [1.32, 0.8], [-0.55, 0.76],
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
    addMesh(g, haunch, paint, s * 0.75, 0.57, -1.36).scale.set(0.28, 0.29, 0.82);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.87, 1.26, 0.4, 0.38, s, M, 'gt');
    addWheel(g, s * 0.83, -1.36, 0.4, 0.38, s, M, 'gt');
  }

  // Rear fascia with four round lamps.
  addMesh(g, new THREE.BoxGeometry(1.38, 0.26, 0.06), M.gloss, 0, 0.7, 2.18);
  for (const s of [-1, 1]) {
    for (const dx of [0.42, 0.67]) {
      addMesh(g, new THREE.TorusGeometry(0.104, 0.016, 8, 24), M.chrome, s * dx, 0.7, 2.224);
      addMesh(g, new THREE.CircleGeometry(0.092, 24), M.tail, s * dx, 0.7, 2.228);
    }
    addMesh(g, new THREE.BoxGeometry(0.16, 0.022, 0.03), M.white, s * 0.55, 0.6, 2.222);
  }
  addPlate(g, 0.5, 2.165, M);

  addMesh(g, new THREE.BoxGeometry(1.46, 0.13, 0.14), M.trim, 0, 0.3, 2.09);
  for (const x of [-0.46, -0.3, 0.3, 0.46]) addExhaust(g, x, 0.3, 2.23, 0.05, 0.16, M);

  // Big rear wing.
  const tilt = -0.12;
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.065, 0.36, 0.22), M.trim, s * 0.58, 1.16, 1.92);
    addMesh(g, new THREE.BoxGeometry(0.055, 0.22, 0.54), M.trim, s * 0.955, 1.36, 2.0, tilt);
  }
  addMesh(g, new THREE.BoxGeometry(1.96, 0.06, 0.48), paint, 0, 1.36, 2.0, tilt);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.024, 0.04), M.brake, 0, 1.42, 2.186, tilt);

  for (const s of [-1, 1]) addMirror(g, s * 0.77, 0.94, -0.44, s, paint, M.trim);

  // Front end: slim angled headlights, dark grille with a chrome badge,
  // a wide lower intake and a dark front splitter.
  for (const s of [-1, 1]) addHeadlight(g, M, s * 0.63, 0.555, -2.195, 0.34, 0.085, 0.6);
  addMesh(g, new THREE.BoxGeometry(0.52, 0.07, 0.085), M.trim, 0, 0.555, -2.21, 0.6);
  addBadge(g, M, 0, 0.555, -2.245, 0.14, 0.04);
  addMesh(g, new THREE.BoxGeometry(1.26, 0.11, 0.09), M.trim, 0, 0.375, -2.2, 0.35);
  addMesh(g, new THREE.BoxGeometry(1.62, 0.035, 0.18), M.gloss, 0, 0.285, -2.2, 0.08);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.93, [-0.4, 0.8], 0.36, 0.82);
  addSideVents(g, M, 0.93, -0.56, 0.46, 0.18, 3, 0.06);

  // Rear badge between the inner round lamps.
  addBadge(g, M, 0, 0.705, 2.212, 0.2, 0.05);

  addGlow(g, M, 0.7, 2.32);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Muscle                                                             */
/* ------------------------------------------------------------------ */

function buildMuscle(M) {
  const g = new THREE.Group();
  const paint = M.paint;

  g.add(
    extrude(
      [
        [-2.0, 0.34], [-2.06, 0.6], [-1.98, 0.82], [-1.48, 0.88], [-0.6, 0.94],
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
    addMesh(g, haunch, paint, s * 0.69, 0.62, -1.32).scale.set(0.28, 0.33, 0.8);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.82, 1.26, 0.4, 0.36, s, M, 'muscle');
    addWheel(g, s * 0.78, -1.32, 0.4, 0.36, s, M, 'muscle');
  }

  // Rear panel with three vertical lamps on each side, plus a chrome bumper.
  addMesh(g, new THREE.BoxGeometry(1.28, 0.26, 0.06), M.gloss, 0, 0.755, 2.14);
  for (const s of [-1, 1]) {
    for (const dx of [0.34, 0.46, 0.58]) {
      addMesh(g, new THREE.BoxGeometry(0.075, 0.19, 0.045), M.tail, s * dx, 0.755, 2.19);
    }
  }
  addMesh(g, new THREE.BoxGeometry(1.68, 0.075, 0.09), M.chrome, 0, 0.565, 2.13);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.055, 0.11, 0.05), M.chrome, s * 0.43, 0.565, 2.18);
  }
  addPlate(g, 0.565, 2.18, M);

  addMesh(g, new THREE.BoxGeometry(1.44, 0.1, 0.12), M.trim, 0, 0.305, 2.03);
  for (const s of [-1, 1]) addExhaust(g, s * 0.46, 0.3, 2.19, 0.064, 0.18, M);

  // Ducktail spoiler and its brake light.
  const lip = -0.2;
  addMesh(g, new THREE.BoxGeometry(1.42, 0.06, 0.24), paint, 0, 1.125, 1.99, lip);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.045, 0.1, 0.27), M.trim, s * 0.715, 1.125, 1.99, lip);
  }
  addMesh(g, new THREE.BoxGeometry(0.54, 0.026, 0.035), M.brake, 0, 1.184, 2.07, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.88, 1.06, -0.4, s, paint, M.trim);

  // Front end: four round lamps, dark grille with a chrome badge and a
  // chrome front bumper.
  for (const s of [-1, 1]) {
    addRoundLamp(g, M, s * 0.5, 0.66, -2.09, 0.08, 0.4);
    addRoundLamp(g, M, s * 0.72, 0.66, -2.09, 0.08, 0.4);
  }
  addMesh(g, new THREE.BoxGeometry(0.5, 0.17, 0.08), M.gloss, 0, 0.66, -2.095, 0.4);
  addBadge(g, M, 0, 0.66, -2.142, 0.18, 0.05);
  addMesh(g, new THREE.BoxGeometry(1.54, 0.075, 0.1), M.chrome, 0, 0.43, -2.09, 0.25);

  // Hood scoop that follows the hood line, with a dark mouth.
  addMesh(g, new THREE.BoxGeometry(0.56, 0.085, 0.66), paint, 0, 1.01, -0.92, -0.068);
  addMesh(g, new THREE.BoxGeometry(0.44, 0.055, 0.04), M.gloss, 0, 1.012, -1.252, -0.068);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.93, [-0.32, 0.6], 0.38, 0.9);
  addSideVents(g, M, 0.93, -0.44, 0.62, 0.18, 2, 0.08);

  // Rear badge between the lamp clusters.
  addBadge(g, M, 0, 0.77, 2.172, 0.2, 0.05);

  addGlow(g, M, 0.74, 2.28);
  return g;
}

/* ------------------------------------------------------------------ */
/*  Car                                                                */
/* ------------------------------------------------------------------ */

// Merge the parts of a body that share a material into one mesh each. The
// body does not move part by part (only its materials change), so this
// keeps the same look with far fewer draw calls. Used for the race rivals.
function compactModel(model) {
  try {
    const byMat = new Map();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      let entry = byMat.get(o.material);
      if (!entry) {
        entry = { material: o.material, geos: [], order: 0 };
        byMat.set(o.material, entry);
      }
      entry.order = Math.max(entry.order, o.renderOrder);
      o.updateMatrix();
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrix);
      entry.geos.push(g);
    });
    const compact = new THREE.Group();
    for (const entry of byMat.values()) {
      const wantUv = Boolean(entry.material.map);
      const keep = wantUv ? ['position', 'normal', 'uv'] : ['position', 'normal'];
      const list = entry.geos.map((g) => {
        const out = g.index ? g.toNonIndexed() : g;
        for (const name of Object.keys(out.attributes)) {
          if (!keep.includes(name)) out.deleteAttribute(name);
        }
        if (!out.attributes.normal) out.computeVertexNormals();
        if (wantUv && !out.attributes.uv) {
          out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2));
        }
        out.morphAttributes = {};
        return out;
      });
      const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!geo) return model;
      const mesh = new THREE.Mesh(geo, entry.material);
      mesh.renderOrder = entry.order;
      compact.add(mesh);
    }
    return compact;
  } catch {
    /* If anything cannot merge, keep the separate parts. */
    return model;
  }
}

export function buildCar(scene, env, opts = {}) {
  const root = new THREE.Group();
  const M = makeMaterials(env);

  const builders = { coupe: buildCoupe, gt: buildGT, muscle: buildMuscle };
  const models = {};
  for (const type of CAR_TYPES) {
    let model = builders[type.id](M);
    shadeModel(model, M.paint);
    if (opts.compact) model = compactModel(model);
    model.visible = false;
    models[type.id] = model;
    root.add(model);
  }

  // Soft shadow under the car. The ghost car skips it, because its pale
  // material would turn the flat plane into a block under the ghost.
  const shadowMat = new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false });
  shadowMat.userData.ghostSkip = true;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 5.9), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = 2;
  root.add(shadow);

  let brakeTarget = 0;
  let brakeLevel = 0;
  let nightTarget = 0;
  let nightLevel = 0;
  root.brakeLevel = 0; // read by the wet road, to mirror the brake lamps

  root.setStyle = (typeId, colorHex) => {
    for (const id of Object.keys(models)) models[id].visible = id === typeId;
    M.paint.map.userData.setBase(colorHex);
  };

  root.setBrake = (on) => {
    brakeTarget = on ? 1 : 0;
  };

  // Night runs 0 .. 1. The running lamps come on, and braking glows more.
  root.setNight = (v) => {
    nightTarget = v;
  };

  root.update = (dt) => {
    nightLevel += (nightTarget - nightLevel) * Math.min(1, dt * 6);
    if (Math.abs(nightTarget - nightLevel) < 0.002) nightLevel = nightTarget;
    brakeLevel += (brakeTarget - brakeLevel) * Math.min(1, dt * (brakeTarget > brakeLevel ? 26 : 9));
    if (Math.abs(brakeTarget - brakeLevel) < 0.002) brakeLevel = brakeTarget;

    M.tail.color.copy(TAIL_OFF).lerp(TAIL_ON, brakeLevel);
    M.tail.emissiveIntensity = mix(mix(0.5, 2.6, nightLevel), mix(4.2, 5.6, nightLevel), brakeLevel);
    M.brake.color.copy(BAR_OFF).lerp(BAR_ON, brakeLevel);
    M.brake.emissiveIntensity = mix(mix(0, 1.8, nightLevel), mix(4, 5.6, nightLevel), brakeLevel);
    M.glow.opacity = mix(brakeLevel * 0.85, 0.22 + brakeLevel * 0.78, nightLevel);
    M.head.emissiveIntensity = mix(0.45, 3.4, nightLevel);
    root.brakeLevel = brakeLevel;
  };

  root.setStyle(CAR_TYPES[0].id, CAR_COLORS[0].hex);
  scene.add(root);
  return root;
}
