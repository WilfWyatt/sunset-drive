import * as THREE from 'three';
import {
  BARRIER_LAT,
  BARRIER_MIN_CURVE,
  COURSES,
  DEFAULT_COURSE,
  GROUND_Y,
  J0,
  ROAD_HALF,
  ROAD_Y,
  SCOUNT,
  SEG_LEN,
  SHOULDER,
  TRACK_LEN,
  VISIBLE,
  xs,
  ys,
  curveFor,
  elevationAt,
  mod,
  mulberry32,
  sampleX,
} from './track.js';

/* ------------------------------------------------------------------ */
/*  Pixel-art drawing helpers                                          */
/* ------------------------------------------------------------------ */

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
function rock(seed, pal) {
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
const SPRITE_H = {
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
  speed: 2.35,
  route: 1.85,
  curveL: 2.5,
  curveR: 2.5,
  chevL: 1.35,
  chevR: 1.35,
};
const TREE_KINDS = ['round1', 'round2', 'gold', 'pine1', 'pine2'];
const BUSH_KINDS = ['bush1', 'bush2'];

// Speed signs sit on straights: [position on the loop, side (-1 left, 1 right)].
const SPEED_SIGNS = {
  hills: [[442, -1], [812, 1], [1272, -1], [1602, 1], [1922, -1]],
  desert: [[64, 1], [672, -1], [1190, 1], [1946, -1]],
};

// Fixed seed for the roadside layout of each course.
const SET_SEEDS = { hills: 51807, desert: 64921 };

function makeSprites() {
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
    speed: speedSign(),
    route: routeSign(),
    curveL: curveSign(-1),
    curveR: curveSign(1),
    chevL: chevronSign(-1),
    chevR: chevronSign(1),
  };
}

// Build the roadside list for one course: plants and rocks, signs on the
// straights, bend warnings before each curve and chevrons on the outside of
// each bend. The layout comes from the course's own bends.
function placeItems(course, r) {
  const edge = ROAD_HALF + SHOULDER;
  const items = [];
  const add = (kind, s, lat, scale, y = 0) => {
    items.push({ kind, s: mod(s, TRACK_LEN), lat, h: SPRITE_H[kind] * scale, y });
  };
  const pick = (list) => list[(r() * list.length) | 0];
  const desert = course.terrain === 'desert';

  let s = 8;
  while (s < TRACK_LEN - 6) {
    for (const side of [-1, 1]) {
      if (desert) {
        // Sparse rows: cacti and boulders near the road, dry scrub at the
        // edge, and cacti, boulders and scrub far out on the sand.
        if (r() < 0.5) {
          add(pick(['cactus1', 'cactus2', 'cactus2']), s + (r() - 0.5) * 4, side * (edge + 2.6 + r() * 2.4), 0.72 + r() * 0.35);
        }
        if (r() < 0.4) {
          add(pick(['rock1', 'rock2', 'cactus2']), s + 2 + (r() - 0.5) * 5, side * (edge + 6 + r() * 5.5), 0.85 + r() * 0.5);
        }
        if (r() < 0.46) {
          add(pick(['rock1', 'rock2', 'rock1', 'cactus2', 'scrub1', 'scrub2']), s + (r() - 0.5) * 7, side * (edge + 12 + r() * 20), 1.0 + r() * 0.55);
        }
        if (r() < 0.24) {
          add(pick(['scrub1', 'scrub2']), s + (r() - 0.5) * 5, side * (edge + 1.8 + r() * 0.8), 0.8 + r() * 0.5);
        }
      } else {
        // Three rows of trees on each side, plus low bushes at the road edge.
        if (r() < 0.8) {
          add(TREE_KINDS[(r() * TREE_KINDS.length) | 0], s + (r() - 0.5) * 4, side * (edge + 2.3 + r() * 1.9), 0.68 + r() * 0.32);
        }
        if (r() < 0.66) {
          add(TREE_KINDS[(r() * TREE_KINDS.length) | 0], s + 2 + (r() - 0.5) * 5, side * (edge + 4.8 + r() * 4.6), 0.88 + r() * 0.38);
        }
        if (r() < 0.56) {
          add(TREE_KINDS[(r() * TREE_KINDS.length) | 0], s + (r() - 0.5) * 7, side * (edge + 10 + r() * 17), 1.02 + r() * 0.46);
        }
        if (r() < 0.16) {
          add(BUSH_KINDS[(r() * BUSH_KINDS.length) | 0], s + (r() - 0.5) * 5, side * (edge + 1.8 + r() * 0.7), 0.8 + r() * 0.45);
        }
      }
    }
    s += desert ? 7 + r() * 7 : 6 + r() * 6;
  }

  // Signs on the straights.
  add('route', 22, edge + 1.0, 1);
  for (const [at, side] of SPEED_SIGNS[course.id] || []) {
    add('speed', at, side * (edge + 0.95), 1);
  }

  // Bend warning signs sit before each curve. Chevron boards run along the
  // outside barrier of the bend and point the way through the turn. Each
  // course reads its own bends here, so the sign layout matches the road.
  for (const c of course.curves) {
    const out = c.amount > 0 ? -1 : 1;
    add(c.amount > 0 ? 'curveR' : 'curveL', c.start - 34, out * (edge + 1.0), 1);
    const chev = c.amount > 0 ? 'chevR' : 'chevL';
    for (let cs = c.start + 4; cs < c.start + c.len - 4; cs += 15) {
      if (Math.abs(curveFor(course, cs + 1.5)) >= 0.0011) {
        add(chev, cs, out * (edge + 0.22), 0.95, 0.42);
      }
    }
  }
  return items;
}

/* ------------------------------------------------------------------ */
/*  Scenery system                                                     */
/* ------------------------------------------------------------------ */

// Build the sprites and barriers of one course. Both courses are built at
// startup and only the active one is shown and moved.
function buildSet(scene, course, sprites) {
  const items = placeItems(course, mulberry32(SET_SEEDS[course.id] || SET_SEEDS[DEFAULT_COURSE]));

  // One instanced billboard layer for each sprite kind this course uses.
  const layers = [];
  for (const kind of Object.keys(sprites)) {
    const list = items.filter((t) => t.kind === kind);
    if (list.length === 0) continue;
    const sp = sprites[kind];
    const geo = new THREE.PlaneGeometry(sp.w / sp.h, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ map: sp.tex, alphaTest: 0.5 });
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    layers.push({ mesh, mat, items: list });
  }

  const dummy = new THREE.Object3D();
  dummy.position.set(0, -500, 0);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  const hidden = dummy.matrix.clone();

  function updateSprites(pos, tint) {
    const baseY = elevationAt(pos);
    for (const layer of layers) {
      layer.mat.color.copy(tint);
      for (let i = 0; i < layer.items.length; i++) {
        const t = layer.items[i];
        const d = mod(t.s - pos, TRACK_LEN);
        let m = hidden;
        if (d <= VISIBLE) {
          dummy.position.set(sampleX(d) + t.lat, elevationAt(t.s) - baseY + GROUND_Y + t.y, -d);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(t.h);
          dummy.updateMatrix();
          m = dummy.matrix;
        }
        layer.mesh.setMatrixAt(i, m);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const barriers = buildBarriers(scene, course);

  return {
    show(on) {
      for (const layer of layers) layer.mesh.visible = on;
      barriers.setVisible(on);
    },
    update(pos, tint) {
      barriers.update(pos, tint);
      updateSprites(pos, tint);
    },
  };
}

export function buildScenery(scene) {
  const sprites = makeSprites();
  const sets = {};
  for (const course of COURSES) sets[course.id] = buildSet(scene, course, sprites);
  let active = '';

  // Show the scenery of one course and hide every other course.
  function show(id) {
    const next = sets[id] ? id : DEFAULT_COURSE;
    if (next === active) return;
    active = next;
    for (const key of Object.keys(sets)) sets[key].show(key === next);
  }
  show(DEFAULT_COURSE);

  return {
    setCourse(id) {
      show(id);
    },
    update(pos, tint) {
      if (active) sets[active].update(pos, tint);
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Bend barriers                                                      */
/* ------------------------------------------------------------------ */

// Red and white rails on the outside of every bend, built from the same
// look-ahead road samples as the road ribbon.
function buildBarriers(scene, course) {
  const quads = SCOUNT - 1;
  const maxVerts = quads * 2 * 6;
  const posArr = new Float32Array(maxVerts * 3);
  const colArr = new Float32Array(maxVerts * 3);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colArr, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);

  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const LAT = BARRIER_LAT;
  const LOW = 0.16;
  const TOP = 0.68;
  const cLow = new THREE.Color('#3a4150');
  const cRed = new THREE.Color('#e3432e');
  const cWhite = new THREE.Color('#f7f2e8');
  const tLow = new THREE.Color();
  const tRed = new THREE.Color();
  const tWhite = new THREE.Color();

  let o = 0;
  const put = (x, y, z, c) => {
    posArr[o] = x;
    posArr[o + 1] = y;
    posArr[o + 2] = z;
    colArr[o] = c.r;
    colArr[o + 1] = c.g;
    colArr[o + 2] = c.b;
    o += 3;
  };
  const band = (xa, ya, xb, yb, z0, z1, y0, y1, c) => {
    put(xa, ya + y0, z0, c);
    put(xb, yb + y0, z1, c);
    put(xb, yb + y1, z1, c);
    put(xa, ya + y0, z0, c);
    put(xb, yb + y1, z1, c);
    put(xa, ya + y1, z0, c);
  };

  function update(pos, tint) {
    tLow.copy(cLow).multiply(tint);
    tRed.copy(cRed).multiply(tint);
    tWhite.copy(cWhite).multiply(tint);
    o = 0;
    for (let k = 0; k < quads; k++) {
      const j = J0 + k;
      const cap = curveFor(course, pos + (j + 0.5) * SEG_LEN);
      if (Math.abs(cap) < BARRIER_MIN_CURVE) continue;
      const side = cap > 0 ? -1 : 1;
      const g = Math.floor(pos / SEG_LEN) + j;
      const top = mod(Math.floor(g / 2), 2) === 0 ? tRed : tWhite;
      const xa = xs[k] + side * LAT;
      const xb = xs[k + 1] + side * LAT;
      const ya = ys[k] + ROAD_Y;
      const yb = ys[k + 1] + ROAD_Y;
      const z0 = -j * SEG_LEN;
      const z1 = -(j + 1) * SEG_LEN;
      band(xa, ya, xb, yb, z0, z1, 0, LOW, tLow);
      band(xa, ya, xb, yb, z0, z1, LOW, TOP, top);
    }
    geo.setDrawRange(0, o / 3);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  return {
    update,
    setVisible(on) {
      mesh.visible = on;
    },
  };
}
