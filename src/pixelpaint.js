import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Pixel-art paint for the cars                                       */
/* ------------------------------------------------------------------ */

// The car bodies stay 3D and keep every panel. Only the paint changes: each
// colour is painted with a palette texture in which the shade steps run from
// dark at the bottom to light at the top, with a one-pixel checker step
// between two steps. The paint meshes read that texture by height, so the
// bands wrap the car like pixel-art shading: deep shadow under the sills,
// shade on the lower body, the body colour, then light and highlight on the
// cabin, roof and wings.
//
// The player cars also use the texture columns, which run along the car
// length: a side stripe through the lower body and a dark two-tone roof over
// the cabin. The width still runs the same all the way across, so the stripe
// and roof wrap the car cleanly.

export const SHADE_PERIOD = 1.5; // road units of car height the texture covers

const W = 48; // texture width in pixels (columns along the car length)
const H = 32; // texture height in pixels
const Z_MIN = -2.4; // rear-most car point the columns cover
const Z_MAX = 2.4; // front-most car point the columns cover

function col(z) {
  return Math.round(((z - Z_MIN) / (Z_MAX - Z_MIN)) * W);
}

/* ----------------------------- palette ---------------------------- */

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = h / 6;
    if (h < 0) h += 1;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 1) + 1) % 1;
  s = Math.min(1, Math.max(0, s));
  l = Math.min(1, Math.max(0, l));
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

// Five shade steps from dark to bright, built from the chosen body colour.
// The steps shrink on very light and very dark colours, so a cream car
// keeps soft cream shadows and a dark car keeps its own colour.
export function paintPalette(hex) {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const drop = Math.min(0.24, (1 - l) * 1.1, l * 0.55);
  const lift = Math.min(0.22, (1 - l) * 0.9);
  const c = (dh, ds, nl) => hslToRgb(h + dh, s + ds, nl);
  return [
    c(-0.03, 0.06, l - drop), // 0: deep shadow
    c(-0.015, 0.03, l - drop * 0.5), // 1: shade
    c(0, 0, l), // 2: body colour
    c(0.02, -0.02, l + lift * 0.55), // 3: light
    c(0.035, -0.08, Math.min(0.97, l + lift)), // 4: highlight
  ];
}

/* ----------------------------- texture ---------------------------- */

// Rows from the bottom of the car up: [row count, colour, other colour].
// A row with two colours is the checker step between two shade bands.
const ROW_PLAN = [
  [6, 0], // deep shadow: sills, bumper bottoms
  [1, 0, 1], // checker step
  [5, 1], // shade: lower body
  [1, 1, 2], // checker step
  [7, 2], // body colour: main panels
  [1, 2, 3], // checker step
  [5, 3], // light: cabin, spoiler
  [1, 3, 4], // checker step
  [5, 4], // highlight: roof, wing, top edges
];

const css = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

function drawShade(g, colors) {
  let row = 0; // 0 is the bottom row (lowest part of the car)
  for (const [count, a, b] of ROW_PLAN) {
    for (let i = 0; i < count; i++) {
      const cy = H - 1 - row; // canvas row (0 at the top)
      if (b === undefined) {
        g.fillStyle = css(colors[a]);
        g.fillRect(0, cy, W, 1);
      } else {
        for (let x = 0; x < W; x++) {
          g.fillStyle = css(colors[(x + row) % 2 === 0 ? a : b]);
          g.fillRect(x, cy, 1, 1);
        }
      }
      row++;
    }
  }
}

// Extra paint for the player cars: a side stripe along the lower body and a
// roof colour over the cabin. Both follow the columns, so they start and
// stop along the length of the car. The look picked in the garage decides
// which stripe and roof are drawn.
const STRIPE_Z = [-1.6, 1.8];
const ROOF_Z = [-0.9, 1.55];
const STRIPE_ROWS = [9, 10];
const ROOF_START_ROW = 21; // about y 1.0, above the bonnet and boot

// Stripe colour for a body paint: cream on darker paints, dark on brighter
// paints. A black or cream roof wins, so the twin racing stripes stand out
// on the roof as well as on the bonnet.
export function stripeHex(hex, roof) {
  const [, , l] = rgbToHsl(...hexToRgb(hex));
  let cream = l <= 0.52;
  if (roof === 'black') cream = true;
  else if (roof === 'cream') cream = false;
  return cream ? 0xf3eedc : 0x1e222c;
}

function drawDetails(g, colors, look) {
  const [h, s, l] = rgbToHsl(...colors[2]);
  const stripes = look.stripes || 'side';
  const roof = look.roof || 'dark';

  // Side stripe: cream on darker paints, dark on brighter paints. The twin
  // racing stripes sit on the body as 3D strips instead, so the side stays
  // plain with them.
  if (stripes === 'side') {
    const stripe = l > 0.52 ? [30, 34, 44] : [243, 238, 220];
    const sx0 = col(STRIPE_Z[0]);
    const sx1 = col(STRIPE_Z[1]);
    g.fillStyle = css(stripe);
    for (const row of STRIPE_ROWS) g.fillRect(sx0, H - 1 - row, sx1 - sx0, 1);
  }

  // Roof colour. 'body' leaves the roof in the normal body shades.
  if (roof === 'body') return;
  let roofA;
  let roofB;
  if (roof === 'cream') {
    roofA = [222, 211, 186];
    roofB = [250, 246, 233];
  } else if (roof === 'black') {
    roofA = [18, 20, 25];
    roofB = [40, 43, 51];
  } else {
    // Dark two-tone: a dark tone of the body colour, lighter on the very top.
    roofA = hslToRgb(h + 0.01, s * 0.3, Math.max(0.07, l * 0.22));
    roofB = hslToRgb(h + 0.01, s * 0.26, Math.max(0.13, l * 0.22 + 0.06));
  }
  const rx0 = col(ROOF_Z[0]);
  const rx1 = col(ROOF_Z[1]);
  for (let row = ROOF_START_ROW; row < H; row++) {
    g.fillStyle = css(row >= 27 ? roofB : roofA);
    g.fillRect(rx0, H - 1 - row, rx1 - rx0, 1);
  }
}

// Returns a paint texture for one body colour. `detail` adds the side stripe
// and the roof colour (player cars); traffic cars leave it off.
// tex.userData.setBase(hex, look) repaints the same texture in another
// colour or with another look (used when the car is resprayed).
export function makePixelPaint(hex, detail = false) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapNearestFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.detail = detail;
  tex.userData.setBase = (nextHex, look) => {
    const pal = paintPalette(nextHex);
    drawShade(g, pal);
    if (detail) drawDetails(g, pal, look || {});
    tex.needsUpdate = true;
  };
  tex.userData.setBase(hex);
  return tex;
}

/* ------------------------------ UVs ------------------------------- */

// Re-map the UVs of one paint mesh so the texture follows the height of
// the car: each vertex reads the texture row that matches its height. With
// `detail`, the other axis follows the length of the car (z), so the side
// stripe and the roof cover the right part of the body.
// Call it after the mesh has its final position, rotation and scale.
export function shadeByHeight(mesh, detail = false) {
  mesh.updateMatrix();
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
    const u = detail ? Math.min(1, Math.max(0, (p.z - Z_MIN) / (Z_MAX - Z_MIN))) : 0.5;
    uv.setXY(i, u, Math.min(1, Math.max(0, p.y / SHADE_PERIOD)));
  }
  uv.needsUpdate = true;
  mesh.geometry = geo;
}

// Apply the height-based paint UVs to every mesh of `root` whose material
// is `mats` (one material or a list of them). The texture decides whether
// the columns along the car length have paint details.
export function shadeModel(root, mats) {
  const list = Array.isArray(mats) ? mats : [mats];
  const detail = list.some((m) => m.map && m.map.userData.detail);
  root.traverse((o) => {
    if (!o.isMesh || !list.includes(o.material)) return;
    shadeByHeight(o, detail);
  });
}
