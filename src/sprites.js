import * as THREE from 'three';
import { mulberry32 } from './track.js';

function pixel(g, x, y, color, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

// Each sprite gets its own small canvas. Nearest filtering keeps the pixels
// hard and square; mipmaps stop far trees from flickering.
function spriteTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  return { tex, w, h };
}

// Paint one pixel of a shape: dark outline on the edge, banded shade inside.
function paintShape(g, x, y, inside, pal, shade) {
  if (!inside(x, y)) return;
  const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
  if (edge) {
    pixel(g, x, y, pal.out);
    return;
  }
  const i = Math.max(0, Math.min(pal.shades.length - 1, shade(x, y) | 0));
  pixel(g, x, y, pal.shades[i]);
}

function trunk(g, cx, top, bottom, half, cols) {
  for (let y = top; y <= bottom; y++) {
    const flare = y > bottom - 2 ? 1 : 0;
    const x0 = cx - half - flare;
    const x1 = cx + half - 1 + flare;
    for (let x = x0; x <= x1; x++) {
      pixel(g, x, y, x === x0 ? cols[1] : x === x1 ? cols[2] : cols[0]);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Trees, pines and bushes                                            */
/* ------------------------------------------------------------------ */

const TREE_TRUNK = ['#7a5233', '#9a6c45', '#563520'];

function roundTree(seed, pal, top) {
  const W = 28;
  const H = 40;
  const cx = 14;
  const cy = 15;
  return spriteTexture(W, H, (g) => {
    const r = mulberry32(seed);
    const n = new Float32Array(W * H);
    for (let i = 0; i < n.length; i++) n[i] = r() - 0.5;
    const blobs = top
      ? [[-5.4, 2, 7, 7.4], [5.4, 2.2, 6.8, 7], [0, -2.5, 8, 8.6], [0, 6, 8.5, 6.4]]
      : [[-5, 2.6, 6.8, 7.2], [5.6, 2.4, 6.4, 6.8], [1, -2, 8.4, 9.2], [-1.5, 6.5, 7.6, 6]];
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      const wob = 1 + n[y * W + x] * 0.24;
      for (const [bx, by, rx, ry] of blobs) {
        const dx = (x + 0.5 - cx - bx) / rx;
        const dy = (y + 0.5 - cy - by) / ry;
        if (dx * dx + dy * dy < wob) return true;
      }
      return false;
    };
    trunk(g, cx, 26, H - 1, 2, TREE_TRUNK);
    for (let y = 0; y < 30; y++) {
      for (let x = 0; x < W; x++) {
        paintShape(g, x, y, inside, pal, (px, py) => {
          return (cx - px) * 0.14 + (cy + 1 - py) * 0.3 + n[py * W + px] * 2.2 + 1.2;
        });
      }
    }
  });
}

function pineTree(seed, pal) {
  const W = 24;
  const H = 46;
  const cx = 12;
  return spriteTexture(W, H, (g) => {
    const r = mulberry32(seed);
    trunk(g, cx, 38, H - 1, 2, ['#70492d', '#8d603c', '#4f311c']);
    const n = new Float32Array(W * H);
    for (let i = 0; i < n.length; i++) n[i] = r() - 0.5;
    for (let t = 3; t >= 0; t--) {
      const apex = 1 + t * 8.5;
      const base = apex + 14;
      const half = 4.2 + t * 2.15;
      const inside = (x, y) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return false;
        const rel = (y + 0.5 - apex) / (base - apex);
        if (rel < 0 || rel > 1.15) return false;
        const skirt = base - (x % 3 === 0 ? 1.6 : 0) - (t % 2 ? 0.9 : 0);
        if (y + 0.5 > skirt) return false;
        return Math.abs(x + 0.5 - cx) <= half * rel * (1 + n[y * W + x] * 0.14);
      };
      for (let y = 0; y < Math.min(H, Math.ceil(base) + 1); y++) {
        for (let x = 0; x < W; x++) {
          paintShape(g, x, y, inside, pal, (px, py) => {
            const rel = (py + 0.5 - apex) / (base - apex);
            const side = (cx - (px + 0.5)) / (half * Math.max(0.25, rel));
            return 1.5 + side * 1.5 + (1 - rel) * 1.1 + n[py * W + px] * 2;
          });
        }
      }
    }
  });
}

function bush(seed, pal) {
  const W = 20;
  const H = 12;
  const cx = 10;
  const cy = 7;
  return spriteTexture(W, H, (g) => {
    const r = mulberry32(seed);
    const n = new Float32Array(W * H);
    for (let i = 0; i < n.length; i++) n[i] = r() - 0.5;
    const blobs = [[-4.2, 2.6, 4.8, 4.2], [3.8, 2.8, 4.4, 4], [0, -0.4, 5, 5.4]];
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      if (y + 0.5 > H - 0.4) return false;
      const wob = 1 + n[y * W + x] * 0.25;
      for (const [bx, by, rx, ry] of blobs) {
        const dx = (x + 0.5 - cx - bx) / rx;
        const dy = (y + 0.5 - cy - by) / ry;
        if (dx * dx + dy * dy < wob) return true;
      }
      return false;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        paintShape(g, x, y, inside, pal, (px, py) => {
          return 1.2 + (cx - px) * 0.2 + (cy - py) * 0.4 + n[py * W + px] * 2;
        });
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/*  Desert cacti, rocks and scrub                                      */
/* ------------------------------------------------------------------ */

// Saguaro cactus: a tall column with one arm on each side. The shape is a
// union of capsules, so the arms and the column have rounded tips.
function cactus(seed, pal, tall) {
  const W = 24;
  const H = tall ? 50 : 42;
  const r = mulberry32(seed);
  const n = new Float32Array(W * H);
  for (let i = 0; i < n.length; i++) n[i] = r() - 0.5;
  const cx = 12;
  const base = H - 1.5;
  const top = tall ? 5.5 : 8;
  const armY = tall ? [21, 27] : [19, 24];
  const cap = (x, y, x0, y0, x1, y1, rad) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    return (x - px) * (x - px) + (y - py) * (y - py) <= rad * rad;
  };
  return spriteTexture(W, H, (g) => {
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      const px = x + 0.5;
      const py = y + 0.5;
      const wob = 1 + n[y * W + x] * 0.06;
      if (cap(px, py, cx, top + 2.2, cx, base - 1, 2.9 * wob)) return true;
      // Left arm: out from the column, then up.
      if (cap(px, py, 4.2, armY[0], cx, armY[0], 2.1 * wob)) return true;
      if (cap(px, py, 4.2, armY[0] - 6.5, 4.2, armY[0], 2.1 * wob)) return true;
      // Right arm: a little higher, on the other side.
      if (cap(px, py, cx, armY[1], 19.8, armY[1], 2.1 * wob)) return true;
      if (cap(px, py, 19.8, armY[1] - 6, 19.8, armY[1], 2.1 * wob)) return true;
      return false;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!inside(x, y)) continue;
        paintShape(g, x, y, inside, pal, (px, py) => {
          // A dark rib every three pixels runs up the column.
          const rib = Math.abs(px + 0.5 - cx) % 3 < 0.5 ? -0.7 : 0;
          return 1.6 + (cx - px) * 0.2 + (base - py) * 0.015 + rib + n[py * W + px] * 1.6;
        });
      }
    }
  });
}

// Desert boulder: a low lump of rounded rocks with the same banded shading
// as the bushes, in warm stone colours.
function rock(seed, pal, cap = null) {
  const W = 32;
  const H = 18;
  const cx = 16;
  const cy = 11;
  return spriteTexture(W, H, (g) => {
    const r = mulberry32(seed);
    const n = new Float32Array(W * H);
    for (let i = 0; i < n.length; i++) n[i] = r() - 0.5;
    const blobs = [[-6.5, 1.4, 8.6, 6], [4.5, 2, 8.2, 5.4], [0.5, -1.6, 9.4, 6]];
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      if (y + 0.5 > H - 0.6) return false;
      const wob = 1 + n[y * W + x] * 0.22;
      for (const [bx, by, rx, ry] of blobs) {
        const dx = (x + 0.5 - cx - bx) / rx;
        const dy = (y + 0.5 - cy - by) / ry;
        if (dx * dx + dy * dy < wob) return true;
      }
      return false;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        paintShape(g, x, y, inside, pal, (px, py) => {
          return 1.3 + (cx - px) * 0.22 + (cy + 1 - py) * 0.55 + n[py * W + px] * 2.2;
        });
      }
    }
    // Optional snow cap over the top of the rock.
    if (cap) {
      for (let y = 0; y < Math.floor(H * 0.46); y++) {
        for (let x = 0; x < W; x++) {
          if (!inside(x, y)) continue;
          const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
          pixel(g, x, y, edge ? pal.out : y < H * 0.2 ? cap[0] : cap[1]);
        }
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/*  Forestry and tundra props                                          */
/* ------------------------------------------------------------------ */

// A stacked pile of cut logs, for the logging side of Forest Road.
function logPile() {
  const W = 50;
  const H = 24;
  return spriteTexture(W, H, (g) => {
    const drawLog = (x, y, w, h) => {
      const rad = h / 2;
      const cx = x + w - rad;
      const cy = y + rad;
      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          if (px >= cx) {
            const dx = px + 0.5 - cx;
            const dy = py + 0.5 - cy;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > rad - 0.5) continue;
            if (d > rad - 1.6) pixel(g, px, py, '#3c2616');
            else if (d > rad - 3.1) pixel(g, px, py, '#c48d52');
            else if (d > 1.4) pixel(g, px, py, '#e0ad70');
            else pixel(g, px, py, '#8a5c30');
          } else {
            const edge = py === y || py === y + h - 1;
            const top = py < y + 2;
            const bot = py > y + h - 3;
            pixel(g, px, py, edge ? '#3c2616' : top ? '#a66c3c' : bot ? '#6d4525' : '#8a5a32');
            if ((px + py) % 7 === 0 && !edge) pixel(g, px, py, '#77502c');
          }
        }
      }
    };
    drawLog(0, 12, 17, 12);
    drawLog(16, 12, 17, 12);
    drawLog(32, 12, 18, 12);
    drawLog(8, 0, 17, 12);
    drawLog(24, 0, 18, 12);
  });
}

// A cut tree stump with a pale ringed top.
function stump() {
  const W = 18;
  const H = 12;
  return spriteTexture(W, H, (g) => {
    for (let y = 5; y < H; y++) {
      for (let x = 2; x < W - 2; x++) {
        const edge = x === 2 || x === W - 3;
        pixel(g, x, y, edge ? '#3c2616' : x % 3 === 0 ? '#6d4525' : '#8a5a32');
      }
    }
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - 9) / 7;
        const dy = (y + 0.5 - 4.2) / 3;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        if (d > 0.78) pixel(g, x, y, '#3c2616');
        else if (d > 0.5) pixel(g, x, y, '#c48d52');
        else if (d > 0.22) pixel(g, x, y, '#dbaa6d');
        else pixel(g, x, y, '#b07a40');
      }
    }
  });
}

// Red and white snow marker pole, for the edge of Frozen Tundra.
function snowMarker() {
  return spriteTexture(10, 40, (g) => {
    for (let y = 3; y < 40; y++) {
      const band = Math.floor((y - 3) / 5) % 2;
      pixel(g, 4, y, band === 0 ? '#e5562c' : '#f4f4f0', 2, 1);
      pixel(g, 6, y, '#9b9b94', 1, 1);
    }
    pixel(g, 3, 2, '#2c2f36', 4, 2);
    pixel(g, 4, 0, '#ffd35c', 2, 2);
  });
}

// Yellow diamond warning sign for a T junction or a crossroads.
function junctionSign(kind) {
  return spriteTexture(28, 38, (g) => {
    const cx = 14;
    const cy = 12;
    pole(g, cx - 2, cy + 11, 38, 4);
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= 28 || y >= 38) return false;
      return Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cy) <= 10.5;
    };
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 28; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        pixel(g, x, y, edge ? INK : SIGN_YELLOW);
      }
    }
    if (kind === 'cross') {
      g.fillStyle = INK;
      g.fillRect(13, 6, 2, 12);
      g.fillRect(8, 11, 12, 2);
    } else {
      g.fillStyle = INK;
      g.fillRect(13, 8, 2, 10);
      g.fillRect(8, 7, 12, 2);
    }
  });
}

// Round hay bale with banded straw and dark twine rings, for Autumn Valley.
function hayBale() {
  const W = 34;
  const H = 20;
  return spriteTexture(W, H, (g) => {
    const inside = (x, y) => {
      const dx = (x + 0.5 - W / 2) / (W / 2 - 1);
      const dy = (y + 0.5 - H / 2) / (H / 2 - 1);
      return dx * dx + dy * dy <= 1;
    };
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        const twine = x === 8 || x === 9 || x === 24 || x === 25;
        const tone = y < 6 ? '#f0cf6a' : y > 13 ? '#b98a34' : '#dcae4a';
        pixel(g, x, y, edge ? '#5c421c' : twine ? '#8a6428' : tone);
      }
    }
  });
}

// Small pumpkin with ribs and a green stem, for Autumn Valley.
function pumpkin() {
  const W = 16;
  const H = 13;
  return spriteTexture(W, H, (g) => {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - 8) / 6.6;
        const dy = (y + 0.5 - 8.2) / (y < 7 ? 5.4 : 4.2);
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const edge = d > 0.78 || y === H - 1;
        const rib = x % 3 === 0;
        pixel(g, x, y, edge ? '#6e3414' : rib ? '#c8531a' : y < 6 ? '#f28b34' : '#e0702a');
      }
    }
    pixel(g, 7, 1, '#4d6b2a', 2, 3);
    pixel(g, 5, 1, '#6f8f3a', 2, 2);
  });
}

/* ------------------------------------------------------------------ */
/*  Road signs                                                         */
/* ------------------------------------------------------------------ */

const GLYPHS = {
  0: ['111', '101', '101', '101', '111'],
  6: ['111', '100', '111', '101', '111'],
  S: ['111', '100', '111', '001', '111'],
  U: ['101', '101', '101', '101', '111'],
  N: ['101', '111', '101', '101', '101'],
  E: ['111', '100', '110', '100', '111'],
  T: ['111', '010', '010', '010', '010'],
  D: ['110', '101', '101', '101', '110'],
  R: ['110', '101', '110', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  V: ['101', '101', '101', '101', '010'],
};

const INK = '#232a35';
const SIGN_WHITE = '#f7f3e6';
const SIGN_YELLOW = '#f6c22b';
const SIGN_GREEN = '#1f7a48';

// Tiny 3 x 5 pixel letters and digits.
function text(g, str, x, y, color, scale = 1) {
  let cx = x;
  for (const ch of str) {
    const rows = GLYPHS[ch] || GLYPHS[' '] || ['000', '000', '000', '000', '000'];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (rows[r][c] === '1') pixel(g, cx + c * scale, y + r * scale, color, scale, scale);
      }
    }
    cx += 4 * scale;
  }
}

function pole(g, x, top, bottom, w = 3) {
  pixel(g, x, top, '#8a919e', w - 1, bottom - top);
  pixel(g, x + w - 1, top, '#5a616e', 1, bottom - top);
}

function speedSign() {
  return spriteTexture(28, 36, (g) => {
    pole(g, 12, 19, 36, 4);
    pixel(g, 2, 1, INK, 24, 19);
    pixel(g, 4, 3, SIGN_WHITE, 20, 15);
    text(g, '60', 6, 6, INK, 2);
  });
}

function routeSign() {
  return spriteTexture(56, 30, (g) => {
    pole(g, 10, 19, 30, 3);
    pole(g, 43, 19, 30, 3);
    pixel(g, 1, 1, SIGN_WHITE, 54, 18);
    pixel(g, 2, 2, SIGN_GREEN, 52, 16);
    g.clearRect(1, 1, 1, 1);
    g.clearRect(54, 1, 1, 1);
    g.clearRect(1, 18, 1, 1);
    g.clearRect(54, 18, 1, 1);
    text(g, 'SUNSET DRIVE', 4, 7, '#ffffff', 1);
  });
}

// Yellow diamond bend warning. dir = 1 turns right, -1 turns left.
function curveSign(dir) {
  return spriteTexture(28, 38, (g) => {
    const cx = 14;
    const cy = 12;
    pole(g, cx - 2, cy + 11, 38, 4);
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= 28 || y >= 38) return false;
      return Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cy) <= 10.5;
    };
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 28; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        pixel(g, x, y, edge ? INK : SIGN_YELLOW);
      }
    }
    const put = (x, y, w = 1, h = 1) => pixel(g, dir > 0 ? x : 28 - x - w, y, INK, w, h);
    put(12, 11, 2, 8); // stem
    put(12, 10, 8, 2); // top bar
    put(19, 8, 1, 6); // arrow head
    put(20, 9, 1, 4);
    put(21, 10, 1, 2);
  });
}

// Yellow board with black chevrons for the outside of a bend.
function chevronSign(dir) {
  return spriteTexture(20, 18, (g) => {
    pole(g, 3, 11, 18, 2);
    pole(g, 15, 11, 18, 2);
    pixel(g, 0, 0, INK, 20, 11);
    pixel(g, 1, 1, SIGN_YELLOW, 18, 9);
    const put = (x, y, w = 1, h = 1) => pixel(g, dir > 0 ? x : 20 - x - w, y, INK, w, h);
    for (const cx of [6, 13]) {
      for (let i = 0; i < 4; i++) {
        put(cx - 3 + i, 2 + i, 2, 1);
        put(cx - 3 + i, 8 - i, 2, 1);
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/*  Sprite list and placement                                          */
/* ------------------------------------------------------------------ */

// World height of one sprite at scale 1, in world units.
export const SPRITE_H = {
  round1: 6.6,
  round2: 7.0,
  gold: 6.4,
  pine1: 7.8,
  pine2: 8.2,
  bush1: 1.4,
  bush2: 1.4,
  cactus1: 4.8,
  cactus2: 6.0,
  rock1: 2.3,
  rock2: 2.0,
  scrub1: 1.3,
  scrub2: 1.3,
  pine3: 9.2,
  maple1: 6.8,
  maple2: 7.2,
  hay1: 1.5,
  pumpkin1: 0.85,
  fern1: 1.3,
  log1: 1.9,
  stump1: 1.2,
  dwarf1: 3.6,
  snbush1: 1.3,
  snrock1: 2.3,
  marker: 2.6,
  juncT: 2.5,
  juncX: 2.5,
  speed: 2.35,
  route: 1.85,
  curveL: 2.5,
  curveR: 2.5,
  chevL: 1.35,
  chevR: 1.35,
};

export function makeSprites() {
  const green = { out: '#163f2b', shades: ['#215f39', '#2f7c41', '#469648', '#65b150', '#8fd060'] };
  const gold = { out: '#3d371b', shades: ['#535020', '#716f29', '#928f33', '#b3ad42', '#d6cf60'] };
  const deep = { out: '#0f3528', shades: ['#184a35', '#215f43', '#2b754f', '#3a8c5e', '#58a976'] };
  const blue = { out: '#123a43', shades: ['#1b4d56', '#246167', '#2e7676', '#3d8b85', '#5eab9c'] };
  const shrub = { out: '#18422c', shades: ['#246338', '#347d40', '#4c9948', '#6fb556'] };
  const cactusGreen = { out: '#1e4229', shades: ['#2a5c35', '#37763f', '#4a914a', '#62aa57', '#84c56c'] };
  const cactusSage = { out: '#26402a', shades: ['#33553a', '#426d45', '#56874f', '#6fa15d', '#90ba74'] };
  const rockWarm = { out: '#4a3527', shades: ['#6b4e3a', '#8a6a4e', '#a88562', '#c4a077', '#e0be90'] };
  const rockRed = { out: '#452a2c', shades: ['#633c38', '#805246', '#9d6a54', '#b98666', '#d6a882'] };
  const scrubDry = { out: '#4d3b1c', shades: ['#6b5626', '#85702f', '#a08b3a', '#bfa94b', '#dccb6a'] };
  const spruce = { out: '#0b2a22', shades: ['#123a2e', '#1a4a37', '#225c40', '#2e724a', '#47905c'] };
  const fern = { out: '#1b4426', shades: ['#275d33', '#357840', '#4b954c', '#68b05c', '#8ecb74'] };
  const coldTree = { out: '#293b40', shades: ['#3a4f52', '#4c6462', '#617b74', '#7d978c', '#a5bdb0'] };
  const snowBush = { out: '#4a5a66', shades: ['#8296a4', '#9db1bf', '#b9cbd7', '#d8e5ed', '#f3f8fb'] };
  const rockCold = { out: '#354248', shades: ['#4e5e66', '#66777f', '#82939c', '#a1b2ba', '#c3d2d8'] };
  const mapleRed = { out: '#5a2416', shades: ['#8a2f1a', '#b33c1e', '#d4501f', '#e8752a', '#f59a3c'] };
  const mapleGold = { out: '#5c3a18', shades: ['#8a5a1e', '#b37a24', '#d49a2a', '#ecb83c', '#f7d268'] };
  return {
    round1: roundTree(11, green, true),
    round2: roundTree(29, green, false),
    gold: roundTree(47, gold, false),
    pine1: pineTree(63, deep),
    pine2: pineTree(81, blue),
    bush1: bush(97, shrub),
    bush2: bush(113, shrub),
    cactus1: cactus(131, cactusGreen, false),
    cactus2: cactus(149, cactusSage, true),
    rock1: rock(163, rockWarm),
    rock2: rock(181, rockRed),
    scrub1: bush(197, scrubDry),
    scrub2: bush(223, scrubDry),
    pine3: pineTree(211, spruce),
    maple1: roundTree(251, mapleRed, true),
    maple2: roundTree(263, mapleGold, false),
    hay1: hayBale(),
    pumpkin1: pumpkin(),
    fern1: bush(229, fern),
    log1: logPile(),
    stump1: stump(),
    dwarf1: roundTree(233, coldTree, false),
    snbush1: bush(239, snowBush),
    snrock1: rock(241, rockCold, ['#f4f8fb', '#d3e2ec']),
    marker: snowMarker(),
    juncT: junctionSign('t'),
    juncX: junctionSign('cross'),
    speed: speedSign(),
    route: routeSign(),
    curveL: curveSign(-1),
    curveR: curveSign(1),
    chevL: chevronSign(-1),
    chevR: chevronSign(1),
  };
}

// Build the roadside list for one course: plants, rocks and props, signs on
// the straights, junction warnings before side roads, bend warnings before
// each curve and chevrons on the outside of each bend. The layout comes
// from the course's own bends and junctions.

