import * as THREE from 'three';
import rearUrl from '../sprites/incoming/rear_facing_136x204.png';
import leftUrl from '../sprites/incoming/left_facing_136x204.png';
import rightUrl from '../sprites/incoming/right_facing_136x204.png';

/* ------------------------------------------------------------------ */
/*  Pixel-art car sprites                                              */
/* ------------------------------------------------------------------ */

// World units for one sprite pixel. A 60-pixel-wide car is about 2.1
// units wide, close to the old 3D models, so the camera framing stays.
export const PX = 0.034;

// The three sheets are 136 x 204: 2 columns x 3 rows of 68 px cells.
// Cell order on every sheet: coupe, gt / muscle, hatch / van, pickup.
const CELL = 68;
const COLS = 2;
const CAR_IDS = ['coupe', 'gt', 'muscle', 'hatch', 'van', 'pickup'];

/* ------------------------------------------------------------------ */
/*  Import clean-up                                                    */
/* ------------------------------------------------------------------ */

// Paint colour baked into each body on the sheets. The hue range, minimum
// saturation and minimum brightness pick out the paint pixels; the last two
// numbers are the paint's own saturation and brightness, used to scale a
// new colour's shade.
const PAINT = {
  coupe: { hue: [335, 30], sMin: 0.3, vMin: 0.18, s: 0.913, v: 0.898 },
  gt: { hue: [185, 250], sMin: 0.3, vMin: 0.45, s: 0.971, v: 0.8 },
  muscle: { hue: [12, 48], sMin: 0.4, vMin: 0.18, s: 0.883, v: 0.973 },
  hatch: { hue: [25, 65], sMin: 0.18, vMin: 0.35, s: 0.82, v: 0.97 },
  van: { hue: [15, 65], sMin: 0.03, vMin: 0.55, s: 0.09, v: 0.97 },
  pickup: { hue: [240, 310], sMin: 0.15, vMin: 0.25, s: 0.42, v: 0.72 },
};

// Tail lamp pixels on the sheets, as [x0, y0, x1, y1, gate] boxes in cell
// pixels. The gate keeps only lamp pixels inside the box:
//   n  any pixel not dark (white and red lamp on the Coupe)
//   r  red pixels
//   g  red or grey pixels (the round lamps on the GT, with pale rims)
const LAMPS = {
  rear: {
    coupe: [[22, 37, 30, 41, 'n'], [48, 37, 56, 41, 'n']],
    gt: [[19, 35, 24, 39, 'g'], [27, 35, 32, 39, 'g'], [36, 35, 41, 39, 'g'], [44, 35, 49, 39, 'g'], [29, 21, 39, 22, 'r']],
    muscle: [[20, 34, 22, 39, 'r'], [24, 34, 26, 39, 'r'], [27, 34, 29, 39, 'r'], [47, 34, 50, 39, 'r'], [51, 34, 53, 39, 'r'], [54, 34, 56, 39, 'r']],
    hatch: [[13, 34, 17, 41, 'r'], [52, 34, 55, 41, 'r']],
    van: [[19, 39, 22, 47, 'r'], [53, 39, 56, 47, 'r']],
    pickup: [[8, 36, 13, 43, 'r'], [55, 36, 60, 43, 'r']],
  },
  left: {
    coupe: [[31, 38, 39, 42, 'n'], [52, 38, 59, 42, 'n']],
    gt: [[32, 35, 36, 39, 'g'], [39, 35, 43, 39, 'g'], [46, 35, 50, 39, 'g'], [52, 35, 56, 39, 'g']],
    muscle: [[30, 35, 32, 40, 'r'], [33, 35, 35, 40, 'r'], [36, 35, 38, 40, 'r'], [52, 34, 54, 40, 'r'], [55, 34, 60, 40, 'r']],
    hatch: [[31, 34, 35, 40, 'r'], [59, 33, 63, 40, 'r']],
    van: [[26, 35, 34, 47, 'r'], [57, 34, 62, 45, 'r']],
    pickup: [[28, 35, 35, 43, 'r'], [58, 33, 63, 41, 'r']],
  },
  right: {
    coupe: [[8, 37, 17, 42, 'n'], [31, 37, 40, 42, 'n']],
    gt: [[19, 35, 24, 39, 'g'], [26, 35, 30, 39, 'g'], [32, 35, 36, 39, 'g'], [38, 35, 43, 39, 'g']],
    muscle: [[10, 33, 12, 39, 'r'], [13, 33, 15, 39, 'r'], [16, 33, 18, 39, 'r'], [34, 34, 37, 40, 'r'], [38, 34, 40, 40, 'r'], [41, 34, 43, 40, 'r']],
    hatch: [[14, 33, 17, 38, 'r'], [41, 34, 44, 40, 'r']],
    van: [[13, 34, 16, 43, 'r'], [41, 36, 45, 45, 'r']],
    pickup: [[12, 34, 15, 39, 'r'], [42, 35, 46, 40, 'r']],
  },
};

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load sprite sheet'));
    img.src = url;
  });
}

// Copy one 68 px cell out of a sheet, with hard transparency.
function readCell(src, index) {
  const ox = (index % COLS) * CELL;
  const oy = Math.floor(index / COLS) * CELL;
  const data = new Uint8ClampedArray(CELL * CELL * 4);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const si = ((oy + y) * src.width + ox + x) * 4;
      const di = (y * CELL + x) * 4;
      data[di] = src.data[si];
      data[di + 1] = src.data[si + 1];
      data[di + 2] = src.data[si + 2];
      data[di + 3] = src.data[si + 3] >= 128 ? 255 : 0;
    }
  }
  return data;
}

// Keep only the largest connected opaque piece, so stray bits drop out.
function largestPiece(data) {
  const seen = new Uint8Array(CELL * CELL);
  let best = null;
  for (let i = 0; i < CELL * CELL; i++) {
    if (seen[i] || data[i * 4 + 3] === 0) continue;
    const stack = [i];
    seen[i] = 1;
    const piece = [];
    while (stack.length) {
      const p = stack.pop();
      piece.push(p);
      const px = p % CELL;
      const py = Math.floor(p / CELL);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= CELL || ny >= CELL) continue;
          const q = ny * CELL + nx;
          if (seen[q] || data[q * 4 + 3] === 0) continue;
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    if (!best || piece.length > best.length) best = piece;
  }
  const keep = new Uint8Array(CELL * CELL);
  if (best) for (const p of best) keep[p] = 1;
  return keep;
}

function lampGate(kind, r, g, b) {
  const mx = Math.max(r, g, b);
  if (kind === 'n') return mx > 0.32;
  const red = r > 0.35 && r > 1.45 * g && r > 1.45 * b;
  if (kind === 'r') return red;
  if (red) return true;
  return mx > 0.35 && (mx - Math.min(r, g, b)) / mx < 0.35;
}

function isLampPixel(rects, x, y, r, g, b) {
  for (const [x0, y0, x1, y1, kind] of rects) {
    if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
    if (lampGate(kind, r, g, b)) return true;
  }
  return false;
}

// Clean one sheet: drop stray pieces, crop each car, put it on its bottom
// centre, and cut out the lamp layer. Returns one entry per car.
function cleanSheet(src, view) {
  const out = {};
  CAR_IDS.forEach((id, index) => {
    const cell = readCell(src, index);
    const keep = largestPiece(cell);
    let minX = CELL;
    let maxX = -1;
    let minY = CELL;
    let maxY = -1;
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        if (!keep[y * CELL + x]) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const px = new Uint8ClampedArray(w * h * 4);
    const lamp = new Uint8ClampedArray(w * h * 4);
    const rects = LAMPS[view][id];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = minX + x;
        const sy = minY + y;
        if (!keep[sy * CELL + sx]) continue;
        const si = (sy * CELL + sx) * 4;
        const di = (y * w + x) * 4;
        const r = cell[si];
        const g = cell[si + 1];
        const b = cell[si + 2];
        px[di] = r;
        px[di + 1] = g;
        px[di + 2] = b;
        px[di + 3] = 255;
        if (isLampPixel(rects, sx, sy, r / 255, g / 255, b / 255)) {
          lamp[di] = 255;
          lamp[di + 1] = 255;
          lamp[di + 2] = 255;
          lamp[di + 3] = 255;
        }
      }
    }
    out[id] = { w, h, px, lamp };
  });
  return out;
}

function readSheet(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}

/* ------------------------------------------------------------------ */
/*  Colour handling                                                    */
/* ------------------------------------------------------------------ */

function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (mx === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h, mx === 0 ? 0 : d / mx, mx];
}

function hsvToRgb(h, s, v) {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0:
      return [v, t, p];
    case 1:
      return [q, v, p];
    case 2:
      return [p, v, t];
    case 3:
      return [p, q, v];
    case 4:
      return [t, p, v];
    default:
      return [v, p, q];
  }
}

// Swap the baked-in paint colour for the chosen one. Paint pixels keep their
// own light and shade, scaled to the new colour. Lamp pixels are left alone.
function recolor(data, lamp, paint, hex) {
  const tr = ((hex >> 16) & 255) / 255;
  const tg = ((hex >> 8) & 255) / 255;
  const tb = (hex & 255) / 255;
  const [th, ts, tv] = rgbToHsv(tr, tg, tb);
  const a = paint.hue[0] / 360;
  const b = paint.hue[1] / 360;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 255 || lamp[i + 3] !== 0) continue;
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const bl = data[i + 2] / 255;
    const [h, s, v] = rgbToHsv(r, g, bl);
    const inHue = a <= b ? h >= a && h <= b : h >= a || h <= b;
    if (!inHue || s <= paint.sMin || v <= paint.vMin) continue;
    const ns = Math.min(1, (s * ts) / paint.s);
    const nv = Math.min(1, (v * tv) / paint.v);
    const [nr, ng, nb] = hsvToRgb(th, ns, nv);
    data[i] = Math.round(nr * 255);
    data[i + 1] = Math.round(ng * 255);
    data[i + 2] = Math.round(nb * 255);
  }
}

/* ------------------------------------------------------------------ */
/*  Textures                                                           */
/* ------------------------------------------------------------------ */

function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}

function makeCanvas(w, h, data) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}

const lampCache = new Map();
const bodyCache = new Map();

function lampTexture(view, id) {
  const key = view + ':' + id;
  let tex = lampCache.get(key);
  if (!tex) {
    const s = sheets[view][id];
    tex = toTexture(makeCanvas(s.w, s.h, s.lamp));
    lampCache.set(key, tex);
  }
  return tex;
}

function bodyTexture(view, id, hex) {
  const key = view + ':' + id + ':' + hex;
  let tex = bodyCache.get(key);
  if (!tex) {
    const s = sheets[view][id];
    const data = new Uint8ClampedArray(s.px);
    recolor(data, s.lamp, PAINT[id], hex);
    tex = toTexture(makeCanvas(s.w, s.h, data));
    bodyCache.set(key, tex);
  }
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Loading the sheets                                                 */
/* ------------------------------------------------------------------ */

const URLS = { rear: rearUrl, left: leftUrl, right: rightUrl };
const sheets = {};
const images = await Promise.all([loadImage(URLS.rear), loadImage(URLS.left), loadImage(URLS.right)]);
sheets.rear = cleanSheet(readSheet(images[0]), 'rear');
sheets.left = cleanSheet(readSheet(images[1]), 'left');
sheets.right = cleanSheet(readSheet(images[2]), 'right');

/* ------------------------------------------------------------------ */
/*  Public helpers                                                     */
/* ------------------------------------------------------------------ */

// `view` is 'rear', 'left' (car turning left) or 'right' (turning right).
export function playerSprite(typeId, colorHex, view = 'rear') {
  const id = sheets.rear[typeId] ? typeId : 'coupe';
  const v = sheets[view] ? view : 'rear';
  const s = sheets[v][id];
  return { body: bodyTexture(v, id, colorHex), lamp: lampTexture(v, id), w: s.w, h: s.h };
}

export function trafficSprite(kind, colorHex) {
  const id = sheets.rear[kind] ? kind : 'hatch';
  const s = sheets.rear[id];
  return { body: bodyTexture('rear', id, colorHex), lamp: lampTexture('rear', id), w: s.w, h: s.h };
}
