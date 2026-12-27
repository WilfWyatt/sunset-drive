import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Pixel-art paint for the cars                                       */
/* ------------------------------------------------------------------ */

// The car bodies stay 3D and keep every panel. Only the paint changes: each
// colour is painted with a tall, narrow palette texture in which the shade
// steps run from dark at the bottom to light at the top, with a one-pixel
// checker step between two steps. The paint meshes read that texture by
// height, so the bands wrap the car like pixel-art shading: deep shadow
// under the sills, shade on the lower body, the body colour, then light
// and highlight on the cabin, roof and wings. No patches, no blocks.

export const SHADE_PERIOD = 1.5; // road units of car height the texture covers

const W = 4; // texture width in pixels (the rows are the same all the way across)
const H = 32; // texture height in pixels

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

// Returns a paint texture for one body colour. tex.userData.setBase(hex)
// repaints the same texture in another colour (used when the car is resprayed).
export function makePixelPaint(hex) {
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
  tex.userData.setBase = (nextHex) => {
    drawShade(g, paintPalette(nextHex));
    tex.needsUpdate = true;
  };
  tex.userData.setBase(hex);
  return tex;
}

/* ------------------------------ UVs ------------------------------- */

// Re-map the UVs of one paint mesh so the texture follows the height of
// the car: each vertex reads the texture row that matches its height.
// Call it after the mesh has its final position, rotation and scale.
export function shadeByHeight(mesh) {
  mesh.updateMatrix();
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
    uv.setXY(i, 0.5, Math.min(1, Math.max(0, p.y / SHADE_PERIOD)));
  }
  uv.needsUpdate = true;
  mesh.geometry = geo;
}

// Apply the height-based paint UVs to every mesh of `root` whose material
// is `mats` (one material or a list of them).
export function shadeModel(root, mats) {
  const list = Array.isArray(mats) ? mats : [mats];
  root.traverse((o) => {
    if (!o.isMesh || !list.includes(o.material)) return;
    shadeByHeight(o);
  });
}
