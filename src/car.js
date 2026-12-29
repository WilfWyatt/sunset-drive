import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePixelPaint, shadeModel, stripeHex } from './pixelpaint.js';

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
  {
    id: 'roadster',
    name: 'Roadster',
    note: 'Open top. Light and sharp, quick steering.',
    handling: {
      maxSpeed: 45, // top speed (180 km/h)
      accel: 19, // light body, brisk launch
      brake: 34, // light car, so it stops well
      steer: 2.1, // lightest and quickest wheel
      centrif: 0.5,
      gripLow: 11.5,
      gripHigh: 4.2,
      slideDrag: 2.8,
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
// on the GT, five wide chrome spokes on the Muscle and eight thin wire spokes
// on the Roadster. Spokes, lips and dishes use the wheel-only rim
// materials, so the garage rim choice leaves bumpers and badges alone.
function addWheel(parent, x, z, radius, width, side, M, style = 'coupe') {
  // Each wheel is a group with its origin at the wheel centre, so it can
  // roll with the road and the rear pair can lock under the handbrake.
  const wheel = new THREE.Group();
  wheel.position.set(x, radius, z);
  wheel.userData.wheel = { rear: z > 0, radius };
  addMesh(wheel, new THREE.CylinderGeometry(radius, radius, width, 28), M.rubber, 0, 0, 0, 0, 0, Math.PI / 2);

  const faceX = side * (width / 2 + 0.008);
  const spoke = (mat, len, wid, xOff, yOff, zOff, a) =>
    addMesh(wheel, new THREE.BoxGeometry(0.02, len, wid), mat, faceX + side * xOff, yOff, zOff, a);

  if (style === 'gt') {
    // Deep dish, chrome lip, six split spokes and a chrome centre cap.
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.64, radius * 0.68, 0.03, 24), M.spokeDark, faceX, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.022, 24), M.rim, faceX + side * 0.008, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.TorusGeometry(radius * 0.68, radius * 0.05, 8, 28), M.spoke, faceX + side * 0.012, 0, 0, 0, Math.PI / 2, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26;
      for (const off of [-0.055, 0.055]) {
        spoke(M.spokeDark, radius * 0.5, 0.034, 0.02, Math.cos(a) * radius * 0.42 - Math.sin(a) * off, Math.sin(a) * radius * 0.42 + Math.cos(a) * off, a);
      }
    }
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, 0.04, 16), M.spoke, faceX + side * 0.02, 0, 0, 0, 0, Math.PI / 2);
  } else if (style === 'muscle') {
    // Five wide chrome spokes on a dark dish, with a chrome lip and cap.
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.66, radius * 0.7, 0.03, 24), M.spokeDark, faceX, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.022, 24), M.dish, faceX + side * 0.008, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.TorusGeometry(radius * 0.68, radius * 0.055, 8, 28), M.spoke, faceX + side * 0.012, 0, 0, 0, Math.PI / 2, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      spoke(M.spoke, radius * 0.62, 0.075, 0.02, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3, a);
    }
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, 0.05, 16), M.spoke, faceX + side * 0.022, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, 0.06, 14), M.spokeDark, faceX + side * 0.024, 0, 0, 0, 0, Math.PI / 2);
  } else if (style === 'roadster') {
    // Classic wire wheel: eight thin chrome spokes, a chrome rim and hub.
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.66, radius * 0.7, 0.03, 24), M.spokeDark, faceX, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.02, 24), M.dish, faceX + side * 0.008, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.TorusGeometry(radius * 0.68, radius * 0.045, 8, 28), M.spoke, faceX + side * 0.012, 0, 0, 0, Math.PI / 2, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      spoke(M.spoke, radius * 0.56, 0.028, 0.02, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34, a);
    }
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.2, radius * 0.22, 0.05, 16), M.spoke, faceX + side * 0.022, 0, 0, 0, 0, Math.PI / 2);
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.08, radius * 0.1, 0.065, 12), M.spokeDark, faceX + side * 0.025, 0, 0, 0, 0, Math.PI / 2);
  } else {
    // Coupe: five slim dark spokes on a bright dish.
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, 0.018, 24), M.rim, faceX, 0, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      spoke(M.spokeDark, radius * 0.42, 0.07, 0.015, Math.cos(a) * radius * 0.4, Math.sin(a) * radius * 0.4, a);
    }
    addMesh(wheel, new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.03, 16), M.spokeDark, faceX + side * 0.008, 0, 0, 0, 0, Math.PI / 2);
  }

  parent.add(wheel);
  return wheel;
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

// Painted wheel arch lip: a short ring over the top of a wheel on the flank.
function addArch(parent, M, x, z, radius, tube) {
  const span = Math.PI * 0.64; // only the top arc, so the ends end in the haunch
  const arch = addMesh(parent, new THREE.TorusGeometry(radius, tube, 8, 24, span), M.paint, x, radius - 0.04, z, 0, Math.PI / 2, (Math.PI - span) / 2);
  arch.scale.x = 1.1; // a little longer over the wheel than it is tall
  return arch;
}

// Chrome roll hoop behind a seat: a half ring standing across the car.
function addRollHoop(parent, M, x, y, z, r) {
  addMesh(parent, new THREE.TorusGeometry(r, 0.028, 8, 20, Math.PI), M.chrome, x, y, z);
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
    // Wheel-only materials: bright spokes and lips, and dark spokes, hubs
    // and dishes. Rim choices in the garage recolour these four rims.
    spoke: standard({ color: 0xe6e9ef, roughness: 0.22, metalness: 0.75, envMapIntensity: 1, side: THREE.DoubleSide }),
    spokeDark: standard({ color: 0x13161d, roughness: 0.78, metalness: 0.1, envMapIntensity: 0.35 }),
    // Twin racing stripes. They stay hidden unless chosen; the ghost car
    // drops them with the other skipped parts.
    stripe: standard({ color: 0xf3eedc, roughness: 0.62, metalness: 0, envMapIntensity: 0.18, userData: { ghostSkip: true } }),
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

// Rim choices from the garage: bright spokes and lips, dark spokes and
// dishes, the rim face and the dish centre.
const RIM_STYLES = {
  stock: { spoke: 0xe6e9ef, dark: 0x13161d, face: 0xd6dae1, dish: 0x3c424c },
  black: { spoke: 0x30343d, dark: 0x0c0e13, face: 0x3a3f49, dish: 0x14161b },
  gold: { spoke: 0xdfae45, dark: 0x3a2c12, face: 0xd9a53a, dish: 0x4a3a1a },
  white: { spoke: 0xf2f0e6, dark: 0x2a2d34, face: 0xe8e6da, dish: 0x44474e },
};

// Window tint choices: glass colour, metalness and roughness.
const TINT_STYLES = {
  smoke: { color: 0x0b1726, metalness: 0.25, roughness: 0.06 },
  dark: { color: 0x04070c, metalness: 0.35, roughness: 0.04 },
  blue: { color: 0x17406e, metalness: 0.5, roughness: 0.05 },
  gold: { color: 0x7a5c24, metalness: 0.6, roughness: 0.05 },
};

function applyRimStyle(M, id) {
  const r = RIM_STYLES[id] || RIM_STYLES.stock;
  M.spoke.color.setHex(r.spoke);
  M.spokeDark.color.setHex(r.dark);
  M.rim.color.setHex(r.face);
  M.dish.color.setHex(r.dish);
}

function applyTint(M, id) {
  const t = TINT_STYLES[id] || TINT_STYLES.smoke;
  M.glass.color.setHex(t.color);
  M.glass.metalness = t.metalness;
  M.glass.roughness = t.roughness;
}

// Twin racing stripes: two thin strips that follow the top of the body.
// Heights come from the paint meshes themselves, so the strips sit just on
// the bonnet, roof, boot and spoilers of every body. A height jump (over a
// window) starts a new strip. Only the player car builds them; rivals and
// the ghost use other bodies and never show stripes.
function addTwinStripes(model, M) {
  model.updateMatrixWorld(true);
  const tops = [];
  model.traverse((o) => {
    if (o.isMesh && o.material === M.paint) tops.push(o);
  });
  const gap = 0.19; // centre of each strip from the car centre line
  const half = 0.078;
  const lift = 0.012;
  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const count = 48;
  for (const side of [-1, 1]) {
    const x = side * gap;
    let open = false;
    let prevZ = 0;
    let prevY = 0;
    for (let i = 0; i <= count; i++) {
      const z = Math.round((-1.86 + i * 0.08) * 100) / 100;
      origin.set(x, 4, z);
      ray.set(origin, down);
      const hits = ray.intersectObjects(tops, false);
      const hit = hits.length ? hits[0].point.y : NaN;
      if (!Number.isFinite(hit)) {
        open = false;
        continue;
      }
      if (open && Math.abs(hit - prevY) <= 0.09) {
        addQuad(
          model,
          [[x + half, prevY + lift, prevZ], [x - half, prevY + lift, prevZ], [x - half, hit + lift, z], [x + half, hit + lift, z]],
          M.stripe
        );
      }
      open = true;
      prevZ = z;
      prevY = hit;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Coupe                                                              */
/* ------------------------------------------------------------------ */

function buildCoupe(M) {
  const g = new THREE.Group();
  const paint = M.paint;

  g.add(
    extrude(
      [
        [-1.98, 0.3], [-2.03, 0.46], [-1.98, 0.62], [-1.72, 0.7], [-1.3, 0.75],
        [-0.78, 0.81], [-0.5, 0.85], [0.25, 0.9], [1.05, 0.94], [1.6, 0.97],
        [1.9, 0.95], [2.02, 0.82], [2.03, 0.58], [1.98, 0.38], [1.72, 0.26],
        [-1.64, 0.26],
      ],
      1.8,
      0.09,
      paint
    )
  );
  g.add(
    extrude(
      [
        [-0.56, 0.86], [0.04, 1.13], [0.62, 1.16], [1.44, 0.95], [1.28, 0.86], [-0.26, 0.83],
      ],
      1.38,
      0.055,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.62, 1.16, 1.44, 0.95, 1.1, 0.069);
  addWindscreen(g, M.glass, -0.56, 0.86, 0.04, 1.13, 1.1, 0.069);
  addSideGlass(g, 0.694, [[-0.26, 0.91], [0.1, 1.1], [0.6, 1.12], [1.04, 0.96]], M.glass);

  // Sculpted haunches over the wheels, with painted arch lips.
  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.7, 0.63, 1.22).scale.set(0.34, 0.34, 0.92);
    addMesh(g, haunch, paint, s * 0.7, 0.61, -1.32).scale.set(0.29, 0.31, 0.78);
    addArch(g, M, s * 1.075, 1.25, 0.43, 0.036);
    addArch(g, M, s * 1.025, -1.3, 0.43, 0.036);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.895, 1.25, 0.37, 0.32, s, M);
    addWheel(g, s * 0.845, -1.3, 0.37, 0.32, s, M);
  }

  // Rear fascia with a slim light bar.
  addMesh(g, new THREE.BoxGeometry(1.44, 0.26, 0.06), M.gloss, 0, 0.71, 2.13);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.47, 0.075, 0.04), M.tail, s * 0.4, 0.725, 2.18);
    addMesh(g, new THREE.BoxGeometry(0.18, 0.02, 0.03), M.white, s * 0.4, 0.652, 2.176);
  }
  addMesh(g, new THREE.BoxGeometry(0.34, 0.028, 0.035), M.tail, 0, 0.725, 2.178);
  addPlate(g, 0.48, 2.125, M);

  addMesh(g, new THREE.BoxGeometry(1.5, 0.13, 0.14), M.trim, 0, 0.3, 2.07);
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

  for (const s of [-1, 1]) addMirror(g, s * 0.8, 0.99, -0.22, s, paint, M.trim);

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
  addDoorSeams(g, M, 0.9, [-0.14, 0.72], 0.37, 0.88);
  addSideVents(g, M, 0.9, -0.38, 0.55, 0.16, 3, 0.06);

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
        [-2.08, 0.29], [-2.14, 0.44], [-2.1, 0.58], [-1.94, 0.66], [-1.55, 0.71],
        [-1.05, 0.76], [-0.52, 0.81], [0.2, 0.86], [1.0, 0.9], [1.62, 0.92],
        [1.94, 0.9], [2.06, 0.76], [2.06, 0.52], [1.98, 0.34], [1.74, 0.23],
        [-1.74, 0.23],
      ],
      1.9,
      0.1,
      paint
    )
  );
  g.add(
    extrude(
      [
        [-0.68, 0.82], [-0.08, 1.04], [0.52, 1.07], [1.58, 0.9], [1.38, 0.82], [-0.38, 0.78],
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
    addArch(g, M, s * 1.185, 1.26, 0.46, 0.038);
    addArch(g, M, s * 1.125, -1.36, 0.45, 0.038);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.975, 1.26, 0.4, 0.38, s, M, 'gt');
    addWheel(g, s * 0.915, -1.36, 0.4, 0.38, s, M, 'gt');
  }

  // Rear fascia with four round lamps.
  addMesh(g, new THREE.BoxGeometry(1.42, 0.26, 0.06), M.gloss, 0, 0.7, 2.18);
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

  // Big rear wing, with a sharper tilt and swept endplates.
  const tilt = -0.2;
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.065, 0.42, 0.24), M.trim, s * 0.58, 1.16, 1.93);
    addMesh(g, new THREE.BoxGeometry(0.045, 0.26, 0.62), M.trim, s * 0.985, 1.38, 2.02, tilt);
  }
  addMesh(g, new THREE.BoxGeometry(2.0, 0.045, 0.5), paint, 0, 1.38, 2.02, tilt);
  addMesh(g, new THREE.BoxGeometry(0.56, 0.022, 0.04), M.brake, 0, 1.449, 2.212, tilt);

  for (const s of [-1, 1]) addMirror(g, s * 0.79, 0.94, -0.34, s, paint, M.trim);

  // Front end: slim angled headlights, dark grille with a chrome badge,
  // a wide lower intake and a dark front splitter.
  for (const s of [-1, 1]) addHeadlight(g, M, s * 0.63, 0.555, -2.195, 0.34, 0.085, 0.6);
  addMesh(g, new THREE.BoxGeometry(0.52, 0.07, 0.085), M.trim, 0, 0.555, -2.21, 0.6);
  addBadge(g, M, 0, 0.555, -2.245, 0.14, 0.04);
  addMesh(g, new THREE.BoxGeometry(1.26, 0.11, 0.09), M.trim, 0, 0.375, -2.2, 0.35);
  addMesh(g, new THREE.BoxGeometry(1.62, 0.035, 0.18), M.gloss, 0, 0.285, -2.2, 0.08);

  // Door seams, handles and side vents.
  addDoorSeams(g, M, 0.95, [-0.28, 0.86], 0.36, 0.86);
  addSideVents(g, M, 0.95, -0.46, 0.47, 0.18, 3, 0.06);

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
        [-2.0, 0.34], [-2.06, 0.5], [-2.03, 0.68], [-1.94, 0.82], [-1.5, 0.87],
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
    addArch(g, M, s * 1.135, 1.26, 0.46, 0.04);
    addArch(g, M, s * 1.075, -1.32, 0.46, 0.04);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.935, 1.26, 0.4, 0.36, s, M, 'muscle');
    addWheel(g, s * 0.875, -1.32, 0.4, 0.36, s, M, 'muscle');
  }

  // Rear panel with three vertical lamps on each side, plus a chrome bumper.
  addMesh(g, new THREE.BoxGeometry(1.34, 0.26, 0.06), M.gloss, 0, 0.755, 2.14);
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

  // Sharp ducktail spoiler and its brake light.
  const lip = -0.3;
  addMesh(g, new THREE.BoxGeometry(1.46, 0.05, 0.28), paint, 0, 1.12, 1.98, lip);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.13, 0.31), M.trim, s * 0.74, 1.12, 1.98, lip);
  }
  addMesh(g, new THREE.BoxGeometry(0.54, 0.026, 0.035), M.brake, 0, 1.161, 2.11, lip);

  for (const s of [-1, 1]) addMirror(g, s * 0.9, 1.05, -0.28, s, paint, M.trim);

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
  addMesh(g, new THREE.BoxGeometry(0.56, 0.085, 0.66), paint, 0, 1.03, -0.96, -0.088);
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
    addArch(g, M, s * 1.045, 1.25, 0.43, 0.034);
    addArch(g, M, s * 0.995, -1.3, 0.43, 0.034);
  }

  for (const s of [-1, 1]) {
    addWheel(g, s * 0.865, 1.25, 0.37, 0.32, s, M, 'roadster');
    addWheel(g, s * 0.815, -1.3, 0.37, 0.32, s, M, 'roadster');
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

  addGlow(g, M, 0.64, 2.2);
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

  const builders = { coupe: buildCoupe, gt: buildGT, muscle: buildMuscle, roadster: buildRoadster };
  const models = {};
  for (const type of CAR_TYPES) {
    let model = builders[type.id](M);
    shadeModel(model, M.paint);
    if (!opts.compact) addTwinStripes(model, M);
    if (opts.compact) model = compactModel(model);
    model.visible = false;
    models[type.id] = model;
    root.add(model);
  }

  // Stripe parts per body, so setStyle shows them on the chosen car only.
  const stripeParts = {};
  for (const id of Object.keys(models)) {
    stripeParts[id] = [];
    models[id].traverse((o) => {
      if (o.isMesh && o.material === M.stripe) stripeParts[id].push(o);
    });
  }

  // Wheels of the player car: groups that roll with the road. Compact models
  // (rivals and the ghost) merge their parts, so they have none.
  const wheels = [];
  for (const id of Object.keys(models)) {
    models[id].traverse((o) => {
      if (o.userData && o.userData.wheel) wheels.push({ group: o, body: id, rear: o.userData.wheel.rear, radius: o.userData.wheel.radius });
    });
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
  let rearLocked = false;
  root.brakeLevel = 0; // read by the wet road, to mirror the brake lamps

  // Paint, rims, glass and stripes for one car. `look` holds the parts
  // picked in the garage: stripes, roof, rims and tint. Missing parts fall
  // back to the standard look.
  root.setStyle = (typeId, colorHex, look) => {
    const style = look || {};
    for (const id of Object.keys(models)) models[id].visible = id === typeId;
    M.paint.map.userData.setBase(colorHex, style);
    applyRimStyle(M, style.rims);
    applyTint(M, style.tint);
    const twin = style.stripes === 'twin';
    M.stripe.color.setHex(stripeHex(colorHex, style.roof));
    for (const id of Object.keys(stripeParts)) {
      for (const m of stripeParts[id]) m.visible = twin && id === typeId;
    }
  };

  root.setBrake = (on) => {
    brakeTarget = on ? 1 : 0;
  };

  // Handbrake: the rear wheels lock and stop turning.
  root.setHandbrake = (on) => {
    rearLocked = Boolean(on);
  };

  // Night runs 0 .. 1. The running lamps come on, and braking glows more.
  root.setNight = (v) => {
    nightTarget = v;
  };

  // dt in seconds, roll in road units travelled since the last frame. The
  // wheels turn with the road; locked rear wheels stay still.
  root.update = (dt, roll = 0) => {
    if (roll !== 0) {
      for (const w of wheels) {
        if (!models[w.body].visible) continue;
        if (rearLocked && w.rear) continue;
        w.group.rotation.x -= roll / w.radius;
      }
    }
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
