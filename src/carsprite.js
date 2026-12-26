import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Pixel-art car sprites                                              */
/* ------------------------------------------------------------------ */

// Every car is drawn pixel by pixel in code. Each body has a straight rear
// view and the player cars also have a turned right view, drawn from the
// rear-right corner with the nose pointing right. The left view is the
// right view flipped. Nothing is loaded from image files.
//
// World units for one sprite pixel. A 128-pixel-wide car is about 2.05
// units wide, close to the old models, so the camera framing stays.
export const PX = 0.016;

// Shade sets shared by every car. Light comes from the upper left, as for
// the trees and bushes.
const DARK = {
  out: '#080a10',
  deep: '#11141d',
  mid: '#1b2030',
  lit: '#2a3347',
  hi: '#404b63',
};

const CHROME = {
  out: '#364152',
  deep: '#78859a',
  mid: '#b3bfcd',
  lit: '#e3eaf2',
  hi: '#ffffff',
};

const GLASS = ['#0f2036', '#17304c', '#224468', '#335b84', '#4f7aa3'];
const GLINT = '#8fb6d4';
const PLATE = { edge: '#1b2029', bg: '#efe8d4', shade: '#c5bea9', ink: '#2a3040', red: '#d9462a' };
const LENS_OFF = '#5e110d';
const LENS_DIM = '#3e0b08';
const REVERSE = '#d6d2c5';

// Paint palette from one colour: hard bands from highlight to outline, in
// the same style as the tree palettes.
export function paintPalette(hex) {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const mix = (tr, tg, tb, t) => {
    const rr = Math.round(r + (tr - r) * t);
    const gg = Math.round(g + (tg - g) * t);
    const bb = Math.round(b + (tb - b) * t);
    return 'rgb(' + rr + ',' + gg + ',' + bb + ')';
  };
  return {
    out: mix(10, 8, 20, 0.8),
    deep: mix(14, 10, 26, 0.52),
    shade: mix(20, 12, 30, 0.27),
    base: mix(r, g, b, 0),
    light: mix(255, 240, 214, 0.22),
    hi: mix(255, 248, 228, 0.52),
  };
}

/* ------------------------------------------------------------------ */
/*  Pixel grid                                                         */
/* ------------------------------------------------------------------ */

// A sprite is drawn into an indexed pixel grid. The same drawing also
// fills a second grid with the lamp pixels, so the lamp overlay always
// lines up with the body.
class Sprite {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
    this.glow = new Array(w * h).fill(null);
  }

  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }

  setGlow(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.glow[y * this.w + x] = c;
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y * this.w + x];
  }

  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        this.set(x + i, y + j, typeof c === 'function' ? c(x + i, y + j) : c);
      }
    }
  }

  // Draw a rectangle and its mirror image across the centre line.
  sym(x, y, w, h, c) {
    this.rect(x, y, w, h, c);
    this.rect(this.w - x - w, y, w, h, c);
  }

  hline(x0, x1, y, c) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }

  vline(x, y0, y1, c) {
    if (y0 > y1) [y0, y1] = [y1, y0];
    for (let y = y0; y <= y1; y++) this.set(x, y, c);
  }

  // Bresenham line.
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  // Scanline polygon fill. Pixels are set when their centre is inside.
  // Runs `fn(x, y, inside)` for every pixel inside the polygon.
  scan(pts, fn) {
    let y0 = this.h - 1;
    let y1 = 0;
    for (const p of pts) {
      y0 = Math.min(y0, Math.floor(p[1]));
      y1 = Math.max(y1, Math.ceil(p[1]));
    }
    y0 = Math.max(0, y0);
    y1 = Math.min(this.h - 1, y1);
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) {
          fn(x, y);
        }
      }
    }
  }

  poly(pts, c) {
    this.scan(pts, (x, y) => this.set(x, y, typeof c === 'function' ? c(x, y) : c));
  }

  // Filled polygon that also writes the lamp overlay.
  polyLamp(pts, lens, glow = '#ffffff') {
    this.scan(pts, (x, y) => {
      this.set(x, y, lens);
      this.setGlow(x, y, glow);
    });
  }

  // A rectangular lamp: the lens goes into the body, the glow into the
  // lamp overlay. The overlay is white so the material colour tints it.
  lamp(x, y, w, h, lens, glow = '#ffffff') {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const X = x + i;
        const Y = y + j;
        this.set(X, Y, lens);
        this.setGlow(X, Y, glow);
      }
    }
  }

  lampSym(x, y, w, h, lens, glow) {
    this.lamp(x, y, w, h, lens, glow);
    this.lamp(this.w - x - w, y, w, h, lens, glow);
  }

  // Filled ellipse. cx and cy are in pixel corner units.
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
      }
    }
  }

  // Filled ellipse that also writes the lamp overlay.
  lampEllipse(cx, cy, rx, ry, lens, glow = '#ffffff') {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          this.set(x, y, lens);
          this.setGlow(x, y, glow);
        }
      }
    }
  }

  // 1-pixel arc, angles in radians (0 = right, PI/2 = down).
  arc(cx, cy, rx, ry, a0, a1, c) {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) * 2));
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      this.set(Math.round(cx + Math.cos(a) * rx - 0.5), Math.round(cy + Math.sin(a) * ry - 0.5), c);
    }
  }

  // Hard 1-pixel outline around the whole silhouette.
  outline(c) {
    const add = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.px[y * this.w + x]) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push(x, y);
      }
    }
    for (let i = 0; i < add.length; i += 2) this.px[add[i + 1] * this.w + add[i]] = c;
  }

  // Mirror the sprite left to right.
  flip() {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < Math.floor(this.w / 2); x++) {
        const a = y * this.w + x;
        const b = y * this.w + (this.w - 1 - x);
        [this.px[a], this.px[b]] = [this.px[b], this.px[a]];
        [this.glow[a], this.glow[b]] = [this.glow[b], this.glow[a]];
      }
    }
    return this;
  }

  toCanvas(pixels) {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d');
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = pixels[y * this.w + x];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
}

function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}

/* ------------------------------------------------------------------ */
/*  Shared drawing helpers                                             */
/* ------------------------------------------------------------------ */

// Glass pane with a top-to-bottom shade ramp, a dark right side and two
// diagonal glints. Rows run from y0 (top) to y1 (bottom).
function windowPane(s, x0, y0, x1, y1, taper = 0) {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / (y1 - y0 || 1);
    const inset = Math.round(taper * (1 - t));
    const a = x0 + inset;
    const b = x1 - inset;
    const c = t < 0.24 ? GLASS[3] : t < 0.55 ? GLASS[2] : t < 0.82 ? GLASS[1] : GLASS[2];
    for (let x = a; x <= b; x++) s.set(x, y, c);
    for (let x = Math.max(a, b - 3); x <= b; x++) s.set(x, y, GLASS[1]);
  }
  const h = y1 - y0;
  const w = x1 - x0;
  // main glint
  const gx = x0 + Math.round(w * 0.2);
  for (let i = 2; i < h - 1; i++) {
    const y = y0 + i;
    const x = gx + Math.round(i * 0.55);
    if (x + 1 < x1 - 3) {
      s.set(x, y, GLINT);
      s.set(x + 1, y, GLASS[4]);
    }
  }
  // faint second glint on the right
  const g2 = x0 + Math.round(w * 0.7);
  for (let i = 2; i < h - 2; i++) {
    const y = y0 + i;
    const x = g2 + Math.round(i * 0.4);
    if (x < x1 - 4) s.set(x, y, GLASS[4]);
  }
}

// Rear tyre seen from behind: rounded dark block with sidewall shading.
// side = 1 for the left tyre, -1 for the right tyre.
function tyreRear(s, x, y, w, h, side) {
  s.rect(x, y + 1, w, h - 1, DARK.deep);
  s.rect(x + 1, y, w - 2, h, DARK.deep);
  const ox = side === 1 ? x : x + w - 4;
  const ix = side === 1 ? x + w - 3 : x;
  s.rect(ox, y + 2, 4, h - 3, DARK.out);
  s.rect(ix, y + 2, 3, h - 2, DARK.out);
  // top shoulder and tread highlights
  s.hline(x + 2, x + w - 3, y, DARK.lit);
  s.rect(x + 2, y + 1, w - 4, 2, DARK.mid);
  // sidewall ring highlight
  const cx = side === 1 ? x + w * 0.55 : x + w * 0.45;
  s.arc(cx, y + h * 0.5, w * 0.33, h * 0.34, -2.3, -0.9, DARK.lit);
  // tread notches on the outer band
  for (let j = y + 8; j < y + h - 5; j += 6) s.rect(ox + 1, j, 2, 2, DARK.deep);
  // cut the bottom outer corner
  const bx = side === 1 ? x + w - 1 : x;
  const b2 = side === 1 ? x + w - 2 : x + 1;
  s.set(bx, y + h - 1, null);
  s.set(b2, y + h - 1, null);
  s.set(bx, y + h - 2, null);
}

// Two exhaust tips: a chrome ring with a dark throat.
function exhaust(s, x, y, w = 9, h = 6) {
  s.rect(x + 1, y, w - 2, h, CHROME.deep);
  s.rect(x, y + 1, w, h - 2, CHROME.deep);
  s.hline(x + 2, x + w - 3, y, CHROME.lit);
  s.hline(x + 1, x + w - 2, y + 1, CHROME.mid);
  s.hline(x + 1, x + w - 2, y + h - 1, CHROME.out);
  s.rect(x + 2, y + 2, w - 4, h - 3, DARK.out);
  s.hline(x + 2, x + w - 3, y + 2, DARK.mid);
}

function exhaustSym(s, x, y, w = 9, h = 6) {
  exhaust(s, x, y, w, h);
  exhaust(s, s.w - x - w, y, w, h);
}

// A small number plate with a dark border, a red roundel and block marks.
function plate(s, x, y, w = 36, h = 11) {
  s.rect(x, y, w, h, PLATE.edge);
  s.rect(x + 1, y + 1, w - 2, h - 2, PLATE.bg);
  s.hline(x + 2, x + w - 3, y + 1, '#fbf6e6');
  s.hline(x + 2, x + w - 3, y + h - 2, PLATE.shade);
  // red roundel
  s.rect(x + 3, y + 3, 4, 4, PLATE.red);
  s.rect(x + 4, y + 4, 2, 2, '#f3a48c');
  // letter marks
  const tx = x + 10;
  const tw = w - 14;
  for (let i = 0; i < tw; i++) {
    if (i % 4 === 0 || i % 4 === 1) s.rect(tx + i, y + 3, 2, 5, PLATE.ink);
    else if (i % 4 === 2) s.rect(tx + i, y + 3, 1, 3, PLATE.shade);
  }
}

// Door mirror seen from behind: painted housing, glass face and a stalk.
function mirrorRear(s, x, y, p) {
  s.rect(x + 1, y, 11, 9, p.base);
  s.hline(x + 2, x + 10, y, p.light);
  s.hline(x + 1, x + 11, y + 8, p.shade);
  s.vline(x + 1, y + 1, y + 7, p.light);
  s.vline(x + 11, y + 1, y + 7, p.shade);
  s.rect(x + 2, y + 2, 9, 4, GLASS[2]);
  s.hline(x + 3, x + 9, y + 2, GLASS[4]);
  s.rect(x + 4, y + 9, 4, 5, DARK.mid);
  s.vline(x + 4, y + 9, y + 13, DARK.lit);
}

// Round tail lamp with a chrome bezel.
function lampDisc(s, cx, cy, r, lens, glow = '#ffffff', rim = true) {
  if (rim) {
    s.ellipse(cx, cy, r + 1.6, r + 1.6, CHROME.mid);
    s.arc(cx, cy, r + 1.6, r + 1.6, -2.7, -0.4, CHROME.lit);
    s.arc(cx, cy, r + 1.6, r + 1.6, 2.6, 0.5, CHROME.out);
  }
  s.lampEllipse(cx, cy, r, r, lens, glow);
  s.set(Math.round(cx - r * 0.4), Math.round(cy - r * 0.45), '#ff9a86');
}

/* ------------------------------------------------------------------ */
/*  Player cars: rear view                                             */
/* ------------------------------------------------------------------ */

function drawCoupeRear(s, p) {
  // Tyres at the lower corners.
  tyreRear(s, 2, 62, 20, 28, 1);
  tyreRear(s, 106, 62, 20, 28, -1);

  // Door mirrors.
  mirrorRear(s, 0, 29, p);
  mirrorRear(s, 115, 29, p);

  // Roof and pillars.
  s.poly([[39, 4], [88, 4], [93, 8], [99, 21], [105, 43], [22, 43], [28, 21], [34, 8]], (x, y) => {
    if (y <= 6) return p.hi;
    if (y <= 9) return p.light;
    return x < 62 ? p.light : p.shade;
  });
  s.hline(43, 84, 4, p.hi);
  s.hline(41, 86, 5, p.hi);
  s.line(32, 15, 25, 42, p.shade);
  s.line(95, 15, 102, 42, p.shade);

  // Rear window.
  windowPane(s, 35, 12, 92, 37, 6);
  s.hline(41, 86, 11, p.out);
  s.hline(39, 88, 12, p.deep);
  s.hline(35, 92, 38, p.deep);

  // Trunk, haunches and body sides.
  s.poly([[17, 42], [110, 42], [116, 47], [121, 58], [121, 72], [112, 81], [16, 81], [6, 72], [6, 58], [11, 47]], (x, y) => {
    if (y <= 45) return p.light;
    if (y >= 75) return p.shade;
    return p.base;
  });
  // shoulder highlights and crease lines
  s.hline(20, 52, 45, p.hi);
  s.hline(76, 108, 45, p.light);
  s.hline(12, 26, 50, p.light);
  s.hline(101, 116, 50, p.shade);
  s.rect(7, 60, 3, 11, p.light);
  s.rect(118, 60, 3, 11, p.shade);
  s.hline(9, 21, 63, p.shade);
  s.hline(106, 119, 63, p.shade);

  // Lip spoiler with its brake lamp.
  s.poly([[22, 37], [105, 37], [108, 42], [19, 42]], (x, y) => {
    if (y <= 38) return p.hi;
    if (y <= 39) return p.light;
    if (y <= 40) return p.base;
    return p.shade;
  });
  s.rect(20, 39, 3, 4, p.deep);
  s.rect(105, 39, 3, 4, p.deep);
  s.lamp(54, 38, 20, 3, LENS_OFF, '#ffffff');
  s.lamp(54, 40, 20, 1, LENS_DIM, '#c8c8c8');

  // Rear fascia panel.
  s.rect(22, 48, 84, 19, '#1b202b');
  s.hline(22, 105, 48, '#2d3445');
  s.hline(22, 105, 66, '#10141d');
  s.rect(22, 48, 2, 19, '#252c3c');
  s.rect(104, 48, 2, 19, '#141923');

  // Slim lamp bars with reverse lamps below.
  for (const sx of [29, 71]) {
    s.hline(sx, sx + 26, 51, '#39445a');
    s.lamp(sx, 52, 27, 5, LENS_OFF, '#ffffff');
    s.lamp(sx, 52, 27, 1, LENS_DIM, '#b8b8b8');
    s.lamp(sx, 57, 27, 2, LENS_DIM, '#c8c8c8');
    s.hline(sx, sx + 26, 59, '#11151e');
  }
  s.lamp(59, 53, 10, 3, LENS_OFF, '#ffffff');
  s.lamp(59, 56, 10, 1, LENS_DIM, '#c8c8c8');
  s.rect(30, 61, 12, 3, REVERSE);
  s.rect(35, 61, 1, 3, '#9d9a90');
  s.rect(86, 61, 12, 3, REVERSE);
  s.rect(90, 61, 1, 3, '#9d9a90');

  // Bumper with twin exhausts, then the plate over it.
  s.poly([[12, 76], [115, 76], [109, 86], [18, 86]], (x, y) => {
    if (y <= 77) return DARK.lit;
    if (y >= 85) return DARK.deep;
    return DARK.mid;
  });
  s.hline(16, 111, 76, DARK.lit);
  s.hline(20, 107, 86, DARK.out);
  exhaust(s, 23, 78, 10, 6);
  exhaust(s, 95, 78, 10, 6);
  plate(s, 46, 65, 36, 11);
  s.rect(26, 88, 76, 2, DARK.out);

  s.outline(p.out);
}

function drawGTRear(s, p) {
  // Wide tyres.
  tyreRear(s, 2, 58, 21, 29, 1);
  tyreRear(s, 105, 58, 21, 29, -1);

  // Door mirrors.
  mirrorRear(s, 0, 25, p);
  mirrorRear(s, 115, 25, p);

  // Cabin under the wing.
  s.poly([[42, 4], [85, 4], [90, 8], [97, 24], [101, 41], [27, 41], [31, 24], [38, 8]], (x, y) => {
    if (y <= 6) return p.hi;
    if (y <= 9) return p.light;
    return x < 62 ? p.light : p.shade;
  });
  s.hline(45, 82, 4, p.hi);
  s.hline(44, 84, 5, p.hi);
  windowPane(s, 38, 12, 89, 35, 5);
  s.hline(43, 84, 11, p.out);
  s.hline(38, 89, 36, p.deep);

  // Body and big haunches.
  s.poly([[18, 40], [109, 40], [116, 45], [121, 55], [121, 69], [113, 79], [15, 79], [6, 69], [6, 55], [11, 45]], (x, y) => {
    if (y <= 43) return p.light;
    if (y >= 72) return p.shade;
    return p.base;
  });
  s.hline(22, 54, 43, p.hi);
  s.hline(74, 108, 43, p.light);
  s.rect(7, 57, 3, 12, p.light);
  s.rect(118, 57, 3, 12, p.shade);
  s.hline(10, 22, 61, p.shade);
  s.hline(105, 118, 61, p.shade);

  // Rear wing: struts, main plane and end plates.
  s.rect(35, 16, 7, 27, (x, y) => (x === 35 ? DARK.lit : x === 41 ? DARK.out : DARK.mid));
  s.rect(86, 16, 7, 27, (x, y) => (x === 86 ? DARK.mid : x === 92 ? DARK.out : DARK.deep));
  s.poly([[8, 9], [119, 9], [124, 15], [3, 15]], (x, y) => {
    if (y <= 10) return p.hi;
    if (y <= 12) return p.light;
    if (y === 13) return p.base;
    return p.shade;
  });
  s.rect(1, 7, 9, 17, (x, y) => (y <= 8 ? p.hi : y <= 10 ? p.light : y >= 21 ? p.shade : p.base));
  s.rect(118, 7, 9, 17, (x, y) => (y <= 8 ? p.hi : y <= 10 ? p.light : y >= 21 ? p.shade : p.base));
  s.vline(1, 8, 22, p.light);
  s.vline(126, 8, 22, p.shade);
  // brake lamp strip on the wing
  s.lamp(52, 11, 24, 3, LENS_OFF, '#ffffff');
  s.lamp(52, 13, 24, 1, LENS_DIM, '#c8c8c8');

  // Rear fascia with four round lamps.
  s.rect(23, 45, 82, 19, '#1b202b');
  s.hline(23, 104, 45, '#2d3445');
  s.hline(23, 104, 63, '#10141d');
  s.rect(23, 45, 2, 19, '#252c3c');
  s.rect(103, 45, 2, 19, '#141923');
  for (const cx of [35, 51, 77, 93]) {
    lampDisc(s, cx + 0.5, 53.5, 5.6, LENS_OFF, '#ffffff');
    s.rect(cx - 4, 57, 9, 1, LENS_DIM);
  }
  s.rect(30, 59, 8, 2, REVERSE);
  s.rect(90, 59, 8, 2, REVERSE);

  // Bumper, four exhausts and plate.
  s.poly([[12, 74], [116, 74], [111, 84], [17, 84]], (x, y) => {
    if (y <= 75) return DARK.lit;
    if (y >= 83) return DARK.deep;
    return DARK.mid;
  });
  s.hline(16, 111, 74, DARK.lit);
  s.hline(21, 107, 84, DARK.out);
  for (const ex of [21, 35, 84, 98]) exhaust(s, ex, 76, 9, 6);
  plate(s, 46, 64, 36, 11);
  s.rect(26, 86, 76, 2, DARK.out);

  s.outline(p.out);
}

function drawMuscleRear(s, p) {
  // Tyres.
  tyreRear(s, 2, 64, 20, 30, 1);
  tyreRear(s, 106, 64, 20, 30, -1);

  // Door mirrors.
  mirrorRear(s, 0, 28, p);
  mirrorRear(s, 115, 28, p);

  // Tall cabin.
  s.poly([[37, 4], [90, 4], [95, 8], [101, 22], [106, 43], [21, 43], [27, 22], [33, 8]], (x, y) => {
    if (y <= 6) return p.hi;
    if (y <= 9) return p.light;
    return x < 62 ? p.light : p.shade;
  });
  s.hline(41, 86, 4, p.hi);
  s.hline(39, 88, 5, p.hi);
  s.line(30, 16, 24, 42, p.shade);
  s.line(97, 16, 103, 42, p.shade);
  windowPane(s, 33, 12, 94, 37, 6);
  s.hline(39, 88, 11, p.out);
  s.hline(36, 91, 38, p.deep);

  // Broad body.
  s.poly([[16, 42], [111, 42], [117, 47], [121, 59], [121, 74], [112, 83], [16, 83], [6, 74], [6, 59], [11, 47]], (x, y) => {
    if (y <= 45) return p.light;
    if (y >= 78) return p.shade;
    return p.base;
  });
  s.hline(19, 52, 45, p.hi);
  s.hline(75, 109, 45, p.light);
  s.rect(7, 62, 3, 12, p.light);
  s.rect(118, 62, 3, 12, p.shade);
  s.hline(9, 22, 66, p.shade);
  s.hline(105, 119, 66, p.shade);

  // Ducktail spoiler with its brake lamp.
  s.poly([[21, 36], [106, 36], [110, 42], [17, 42]], (x, y) => {
    if (y <= 37) return p.hi;
    if (y <= 38) return p.light;
    if (y <= 39) return p.base;
    return p.shade;
  });
  s.rect(19, 38, 3, 5, p.deep);
  s.rect(106, 38, 3, 5, p.deep);
  s.lamp(54, 37, 20, 3, LENS_OFF, '#ffffff');
  s.lamp(54, 39, 20, 1, LENS_DIM, '#c8c8c8');

  // Rear panel with three upright lamps on each side.
  s.rect(23, 48, 82, 22, '#1b202b');
  s.hline(23, 104, 48, '#2d3445');
  s.hline(23, 104, 69, '#10141d');
  s.rect(23, 48, 2, 22, '#252c3c');
  s.rect(103, 48, 2, 22, '#141923');
  for (const lx of [29, 39, 49]) {
    for (const x of [lx, 128 - lx - 7]) {
      s.lamp(x, 52, 7, 12, LENS_OFF, '#ffffff');
      s.vline(x + 1, 54, 62, '#7c1810');
      s.lamp(x, 64, 7, 2, LENS_DIM, '#c8c8c8');
    }
  }
  s.rect(28, 66, 13, 3, REVERSE);
  s.rect(87, 66, 13, 3, REVERSE);

  // Chrome bumper with the plate in the middle.
  s.poly([[11, 73], [116, 73], [110, 83], [17, 83]], (x, y) => {
    if (y <= 74) return CHROME.lit;
    if (y <= 78) return y === 75 ? CHROME.hi : CHROME.mid;
    if (y <= 81) return CHROME.deep;
    return CHROME.out;
  });
  s.rect(19, 75, 4, 5, (x, y) => (y === 75 ? CHROME.hi : CHROME.lit));
  s.rect(104, 75, 4, 5, (x, y) => (y === 75 ? CHROME.hi : CHROME.lit));
  plate(s, 46, 69, 36, 12);

  // Dark valance, twin exhausts and the shadow under the car.
  s.poly([[20, 83], [107, 83], [103, 90], [24, 90]], (x, y) => (y <= 84 ? DARK.lit : y >= 88 ? DARK.deep : DARK.mid));
  exhaust(s, 25, 84, 10, 6);
  exhaust(s, 92, 84, 10, 6);
  s.rect(28, 91, 72, 2, DARK.out);

  s.outline(p.out);
}

/* ------------------------------------------------------------------ */
/*  Traffic cars: rear view                                            */
/* ------------------------------------------------------------------ */

function drawHatchRear(s, p) {
  // Tyres.
  tyreRear(s, 1, 66, 19, 28, 1);
  tyreRear(s, 96, 66, 19, 28, -1);

  // Door mirrors.
  mirrorRear(s, 0, 34, p);
  mirrorRear(s, 104, 34, p);

  // Tall hatch cabin.
  s.poly([[22, 4], [94, 4], [98, 8], [105, 26], [110, 46], [6, 46], [11, 26], [18, 8]], (x, y) => {
    if (y <= 6) return p.hi;
    if (y <= 9) return p.light;
    return x < 58 ? p.light : p.shade;
  });
  s.hline(27, 89, 4, p.hi);
  s.hline(25, 91, 5, p.hi);
  windowPane(s, 15, 12, 101, 38, 5);
  s.hline(20, 96, 11, p.out);
  s.hline(15, 101, 39, p.deep);

  // Tailgate and body.
  s.poly([[8, 44], [108, 44], [113, 50], [114, 76], [108, 85], [8, 85], [2, 76], [3, 50]], (x, y) => {
    if (y >= 79) return p.shade;
    return p.base;
  });
  s.hline(12, 48, 46, p.hi);
  s.hline(68, 104, 46, p.light);
  s.rect(3, 58, 3, 14, p.light);
  s.rect(111, 58, 3, 14, p.shade);
  // tailgate handle bar and crease
  s.rect(44, 48, 28, 4, (x, y) => (y === 48 ? DARK.lit : y === 51 ? DARK.out : DARK.mid));
  s.hline(20, 96, 67, p.shade);
  s.hline(20, 96, 68, p.light);

  // Upright tail lamps.
  for (const lx of [8, 94]) {
    const x = lx;
    s.rect(x - 3, 53, 19, 27, '#151a24');
    s.hline(x - 2, x + 14, 54, '#262d3c');
  }
  s.lamp(7, 56, 12, 18, LENS_OFF, '#ffffff');
  s.lamp(7, 72, 12, 3, LENS_DIM, '#c8c8c8');
  s.lamp(97, 56, 12, 18, LENS_OFF, '#ffffff');
  s.lamp(97, 72, 12, 3, LENS_DIM, '#c8c8c8');
  s.rect(8, 59, 3, 11, REVERSE);
  s.rect(105, 59, 3, 11, REVERSE);

  // Plate and dark bumper.
  plate(s, 40, 67, 36, 12);
  s.poly([[6, 80], [110, 80], [104, 91], [12, 91]], (x, y) => {
    if (y <= 81) return DARK.lit;
    if (y >= 90) return DARK.deep;
    return DARK.mid;
  });
  s.hline(10, 106, 80, DARK.lit);
  s.rect(16, 83, 8, 4, DARK.lit);
  s.rect(92, 83, 8, 4, DARK.mid);
  s.rect(22, 92, 72, 2, DARK.out);

  s.outline(p.out);
}

function drawVanRear(s, p) {
  // Tyres.
  tyreRear(s, 2, 97, 19, 36, 1);
  tyreRear(s, 115, 97, 19, 36, -1);

  // Door mirrors.
  mirrorRear(s, 0, 56, p);
  mirrorRear(s, 124, 56, p);

  // Roof rack.
  s.rect(28, 2, 80, 5, DARK.deep);
  s.hline(28, 107, 2, DARK.lit);
  s.rect(28, 3, 80, 2, DARK.mid);
  s.rect(36, 7, 7, 5, DARK.mid);
  s.rect(93, 7, 7, 5, DARK.mid);
  s.vline(36, 7, 11, DARK.lit);
  s.vline(93, 7, 11, DARK.lit);

  // Tall box body.
  s.poly([[5, 10], [130, 10], [131, 24], [131, 114], [128, 117], [8, 117], [4, 114], [4, 24]], (x, y) => {
    if (y <= 14) return p.hi;
    if (y <= 19) return p.light;
    if (y >= 108) return p.shade;
    if (x < 12) return p.light;
    if (x > 123) return p.shade;
    return p.base;
  });
  s.hline(10, 125, 10, p.hi);
  s.vline(5, 14, 112, p.light);
  s.vline(130, 22, 116, p.shade);

  // Split rear doors: centre seam, windows and handles.
  s.rect(67, 22, 2, 94, p.out);
  s.vline(66, 22, 116, p.deep);
  s.vline(12, 22, 115, p.shade);
  s.vline(123, 22, 115, p.shade);
  s.hline(12, 123, 21, p.shade);
  windowPane(s, 15, 28, 60, 56, 3);
  windowPane(s, 76, 28, 121, 56, 3);
  s.hline(19, 56, 27, p.out);
  s.hline(80, 117, 27, p.out);
  s.hline(15, 60, 57, p.deep);
  s.hline(76, 121, 57, p.deep);
  s.vline(61, 28, 57, p.deep);
  s.vline(75, 28, 57, p.deep);
  s.rect(50, 66, 9, 6, (x, y) => (y === 66 ? DARK.lit : y === 71 ? DARK.out : DARK.mid));
  s.rect(77, 66, 9, 6, (x, y) => (y === 66 ? DARK.lit : y === 71 ? DARK.out : DARK.mid));

  // Upright tail lamps at the lower corners.
  s.rect(7, 74, 15, 34, '#151a24');
  s.rect(114, 74, 15, 34, '#151a24');
  s.hline(8, 20, 75, '#262d3c');
  s.hline(115, 127, 75, '#262d3c');
  s.lamp(9, 77, 11, 25, LENS_OFF, '#ffffff');
  s.lamp(9, 99, 11, 4, LENS_DIM, '#c8c8c8');
  s.lamp(116, 77, 11, 25, LENS_OFF, '#ffffff');
  s.lamp(116, 99, 11, 4, LENS_DIM, '#c8c8c8');
  s.rect(10, 81, 3, 12, REVERSE);
  s.rect(123, 81, 3, 12, REVERSE);

  // Plate and heavy bumper.
  plate(s, 50, 94, 36, 12);
  s.poly([[8, 114], [128, 114], [122, 127], [14, 127]], (x, y) => {
    if (y <= 115) return DARK.lit;
    if (y >= 126) return DARK.deep;
    return DARK.mid;
  });
  s.hline(12, 126, 114, DARK.lit);
  s.rect(18, 117, 9, 5, DARK.lit);
  s.rect(109, 117, 9, 5, DARK.mid);
  s.rect(22, 128, 92, 2, DARK.out);

  s.outline(p.out);
}

function drawPickupRear(s, p) {
  // Tyres.
  tyreRear(s, 3, 81, 18, 31, 1);
  tyreRear(s, 105, 81, 18, 31, -1);

  // Door mirrors.
  mirrorRear(s, 0, 31, p);
  mirrorRear(s, 114, 31, p);

  // Cabin toward the front, seen above the bed.
  s.poly([[26, 4], [96, 4], [101, 8], [105, 24], [106, 47], [21, 47], [22, 24], [23, 8]], (x, y) => {
    if (y <= 6) return p.hi;
    if (y <= 9) return p.light;
    return x < 63 ? p.light : p.shade;
  });
  s.hline(31, 90, 4, p.hi);
  s.hline(29, 93, 5, p.hi);
  s.line(24, 18, 22, 45, p.light);
  s.line(101, 18, 104, 45, p.shade);
  windowPane(s, 25, 12, 100, 36, 5);
  s.hline(30, 95, 11, p.out);
  s.hline(22, 103, 37, p.deep);
  s.hline(24, 101, 41, p.hi);

  // Cargo bed sides and tailgate.
  s.poly([[6, 47], [120, 47], [124, 55], [124, 88], [117, 96], [9, 96], [2, 88], [2, 55]], (x, y) => {
    if (y <= 50) return p.hi;
    if (y <= 52) return p.hi;
    if (y <= 52) return p.light;
    if (y >= 93) return p.shade;
    return p.base;
  });
  s.hline(10, 116, 47, p.hi);
  s.rect(3, 60, 4, 22, p.light);
  s.rect(119, 60, 4, 22, p.shade);
  // cargo bed inner lip and tailgate
  s.rect(15, 52, 96, 6, (x, y) => (y === 52 ? p.deep : y === 53 ? p.light : p.base));
  s.rect(14, 58, 98, 34, (x, y) => (y === 58 ? p.light : y >= 89 ? p.shade : p.base));
  s.hline(14, 111, 57, p.deep);
  s.hline(14, 111, 91, p.deep);
  s.vline(13, 57, 91, p.deep);
  s.vline(112, 57, 91, p.deep);
  s.hline(26, 100, 70, p.shade);
  s.hline(26, 100, 71, p.light);
  s.rect(53, 63, 20, 5, (x, y) => (y === 63 ? DARK.lit : y === 67 ? DARK.out : DARK.mid));

  // Upright tail lamps on the bed corners.
  s.rect(7, 60, 14, 24, '#151a24');
  s.rect(105, 60, 14, 24, '#151a24');
  s.lamp(9, 62, 10, 17, LENS_OFF, '#ffffff');
  s.lamp(9, 77, 10, 2, LENS_DIM, '#c8c8c8');
  s.lamp(107, 62, 10, 17, LENS_OFF, '#ffffff');
  s.lamp(107, 77, 10, 2, LENS_DIM, '#c8c8c8');
  s.rect(10, 65, 3, 9, REVERSE);
  s.rect(113, 65, 3, 9, REVERSE);

  // Plate, chrome bumper and twin exhausts.
  plate(s, 45, 71, 36, 12);
  s.poly([[8, 98], [118, 98], [114, 107], [12, 107]], (x, y) => {
    if (y <= 99) return CHROME.lit;
    if (y <= 103) return y === 100 ? CHROME.hi : CHROME.mid;
    if (y <= 105) return CHROME.deep;
    return CHROME.out;
  });
  s.rect(14, 100, 4, 5, (x, y) => (y === 100 ? CHROME.hi : CHROME.lit));
  s.rect(108, 100, 4, 5, (x, y) => (y === 100 ? CHROME.hi : CHROME.lit));
  exhaust(s, 21, 100, 10, 6);
  exhaust(s, 95, 100, 10, 6);
  s.rect(24, 108, 78, 2, DARK.out);

  s.outline(p.out);
}

/* ------------------------------------------------------------------ */
/*  Player cars: turned right view (rear-right 3/4)                    */
/* ------------------------------------------------------------------ */

// The left view is this drawing flipped, so only the right view exists.
// In this view the rear face fills the left half of the sprite and the
// right flank sweeps away to the right, with the mirror high on the right.

// Wheel and wheel arch seen at an angle. The ellipse is a little taller
// than it is wide; lip is the fender highlight colour.
function wheel34(s, cx, cy, rx, ry, lip) {
  // fender lip highlight above the arch
  s.arc(cx, cy, rx + 2.8, ry + 2.8, -2.6, -0.5, lip);
  s.arc(cx, cy, rx + 3.4, ry + 3.4, -2.3, -0.9, DARK.deep);
  // arch shadow
  s.ellipse(cx, cy, rx + 1.9, ry + 1.9, DARK.out);
  // tyre with a top-left highlight crescent
  s.ellipse(cx, cy, rx, ry, DARK.deep);
  s.ellipse(cx - 0.7, cy - 0.9, rx - 1.2, ry - 1.2, DARK.mid);
  s.ellipse(cx + 0.7, cy + 0.7, rx - 0.9, ry - 0.9, DARK.deep);
  // rim
  const rrx = rx * 0.6;
  const rry = ry * 0.6;
  s.ellipse(cx, cy, rrx, rry, CHROME.deep);
  s.ellipse(cx - 0.6, cy - 0.6, rrx * 0.82, rry * 0.82, CHROME.mid);
  s.ellipse(cx, cy, rrx * 0.46, rry * 0.46, DARK.mid);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - 0.55;
    s.line(cx + Math.cos(a) * rrx * 0.25, cy + Math.sin(a) * rry * 0.25, cx + Math.cos(a) * rrx * 0.95, cy + Math.sin(a) * rry * 0.95, CHROME.deep);
  }
  s.ellipse(cx, cy, rrx * 0.22, rry * 0.22, CHROME.lit);
}

// Door mirror on the corner of the flank: painted shell, glass and stalk.
function mirror34(s, x, y, p) {
  s.rect(x, y, 13, 9, p.base);
  s.hline(x + 1, x + 11, y, p.light);
  s.hline(x, x + 12, y + 8, p.shade);
  s.vline(x, y + 1, y + 7, p.light);
  s.vline(x + 12, y + 1, y + 7, p.shade);
  s.rect(x + 2, y + 2, 9, 4, GLASS[2]);
  s.hline(x + 3, x + 9, y + 2, GLASS[4]);
  s.rect(x - 4, y + 5, 5, 3, DARK.mid);
  s.set(x - 4, y + 5, DARK.lit);
}

function drawCoupeRight(s, p) {
  // Body silhouette: roof dome, rear face on the left, flank on the right.
  s.poly([[8, 76], [9, 60], [10, 44], [14, 30], [22, 18], [34, 11], [44, 7], [58, 5], [74, 5], [90, 8], [102, 13], [110, 20], [116, 28], [123, 36], [127, 46], [128, 60], [127, 74], [122, 82], [116, 86], [12, 86], [8, 81]], p.base);

  // Roof dome and rear window frame.
  s.poly([[10, 40], [14, 30], [22, 18], [34, 11], [44, 7], [58, 5], [74, 5], [90, 8], [102, 13], [110, 20], [114, 27], [106, 27], [98, 25], [92, 34], [90, 40]], (x, y) => {
    if (y < 14) return p.hi;
    if (y < 20) return p.light;
    if (x < 16) return p.light;
    if (x > 84 && y < 30) return p.light;
    return p.base;
  });

  // Right flank: bright shoulder, darker edge and lower corner.
  s.poly([[86, 40], [86, 26], [92, 16], [104, 16], [112, 22], [123, 36], [127, 46], [128, 60], [127, 74], [122, 82], [116, 86], [86, 86]], (x, y) => {
    if (y < 22) return p.hi;
    if (y < 44) return p.light;
    if (x > 123) return p.shade;
    if (y > 70) return p.shade;
    return p.base;
  });

  // Rear face shading: light top and left edge, dark lower and right edge.
  s.rect(10, 40, 76, 46, (x, y) => {
    if (y < 44) return p.light;
    if (x < 14 && y < 80) return p.light;
    if (y > 79) return p.shade;
    if (x > 81 && y > 43) return p.shade;
    return p.base;
  });

  // Rear glass.
  s.poly([[31, 38], [72, 38], [66, 18], [39, 18]], (x, y) => {
    const t = (y - 18) / 20;
    return t < 0.25 ? GLASS[3] : t < 0.6 ? GLASS[2] : t < 0.85 ? GLASS[1] : GLASS[2];
  });
  s.line(45, 21, 51, 36, GLINT);
  s.line(46, 21, 52, 36, GLASS[4]);
  s.line(61, 25, 65, 35, GLASS[4]);
  s.line(31, 38, 39, 18, p.out);
  s.line(32, 38, 40, 18, p.deep);
  s.line(72, 38, 66, 18, p.out);
  s.line(71, 38, 65, 18, p.deep);
  s.hline(39, 66, 17, p.out);
  s.hline(40, 65, 18, p.deep);
  s.hline(31, 72, 39, p.out);
  s.hline(32, 71, 38, p.deep);

  // Side window.
  s.poly([[88, 34], [92, 21], [103, 18], [108, 25], [106, 32]], (x, y) => {
    const t = (y - 18) / 16;
    return t < 0.3 ? GLASS[2] : t < 0.7 ? GLASS[1] : GLASS[2];
  });
  s.line(95, 21, 99, 31, GLINT);
  s.line(96, 21, 100, 31, GLASS[4]);
  s.line(88, 34, 92, 21, p.out);
  s.line(92, 21, 103, 18, p.out);
  s.line(103, 18, 108, 25, p.out);
  s.line(108, 25, 106, 32, p.out);
  s.line(106, 32, 88, 34, p.out);

  // Rear fascia panel with lamps, reverse blocks and centre lamp.
  s.rect(16, 52, 62, 13, '#1b202b');
  s.hline(16, 77, 52, '#2d3445');
  s.hline(16, 77, 64, '#10141d');
  const bar = (x) => {
    s.rect(x, 55, 17, 9, LENS_DIM);
    s.lamp(x, 55, 17, 2, LENS_OFF);
    s.lamp(x, 57, 17, 2, LENS_OFF);
    s.rect(x + 2, 59, 11, 3, REVERSE);
    s.rect(x + 6, 59, 1, 3, '#9d9a90');
    s.hline(x, x + 16, 63, LENS_DIM);
  };
  bar(20);
  bar(60);
  s.rect(43, 56, 11, 7, LENS_DIM);
  s.lamp(43, 56, 11, 3, LENS_OFF);
  s.lamp(43, 62, 11, 1, LENS_DIM, '#c8c8c8');

  // Bumper and exhausts.
  s.poly([[8, 76], [90, 76], [104, 79], [112, 83], [112, 86], [8, 86]], (x, y) => {
    if (y <= 78) return DARK.lit;
    if (y <= 80) return DARK.mid;
    if (y <= 84) return DARK.deep;
    return DARK.out;
  });
  exhaust(s, 18, 79, 10, 6);
  exhaust(s, 66, 79, 10, 6);
  plate(s, 33, 66, 24, 10);

  // Flank crease and door seam.
  s.line(88, 62, 104, 58, p.shade);
  s.line(92, 44, 92, 60, p.shade);

  // Wheels: the front one tucks behind the rear one.
  wheel34(s, 110, 71, 8.2, 13.4, p.light);
  wheel34(s, 99, 75.5, 10, 14.5, p.light);

  mirror34(s, 106, 22, p);
  s.outline(p.out);
}

function drawGTRight(s, p) {
  // Body silhouette.
  s.poly([[14, 80], [15, 58], [16, 42], [20, 30], [28, 20], [40, 13], [52, 9], [66, 7], [80, 8], [92, 12], [102, 17], [110, 24], [118, 30], [126, 35], [132, 44], [135, 54], [135, 68], [132, 76], [126, 82], [118, 86], [16, 86], [14, 82]], p.base);

  // Roof dome and rear window frame.
  s.poly([[16, 42], [20, 30], [28, 20], [40, 13], [52, 9], [66, 7], [80, 8], [92, 12], [102, 17], [110, 24], [114, 30], [106, 30], [98, 28], [94, 36], [94, 42]], (x, y) => {
    if (y < 13) return p.hi;
    if (y < 19) return p.light;
    if (x < 22) return p.light;
    if (x > 88 && y < 30) return p.light;
    return p.base;
  });

  // Right flank.
  s.poly([[94, 42], [94, 26], [98, 18], [108, 20], [116, 28], [126, 35], [132, 44], [135, 54], [135, 68], [132, 76], [126, 82], [118, 86], [94, 86]], (x, y) => {
    if (y < 24) return p.hi;
    if (y < 46) return p.light;
    if (x > 130) return p.shade;
    if (y > 72) return p.shade;
    return p.base;
  });

  // Rear face shading.
  s.rect(14, 42, 82, 44, (x, y) => {
    if (y < 46) return p.light;
    if (x < 18 && y < 82) return p.light;
    if (y > 80) return p.shade;
    if (x > 90 && y > 45) return p.shade;
    return p.base;
  });

  // Rear glass.
  s.poly([[36, 40], [78, 40], [72, 21], [44, 21]], (x, y) => {
    const t = (y - 21) / 19;
    return t < 0.25 ? GLASS[3] : t < 0.6 ? GLASS[2] : t < 0.85 ? GLASS[1] : GLASS[2];
  });
  s.line(50, 24, 56, 38, GLINT);
  s.line(51, 24, 57, 38, GLASS[4]);
  s.line(67, 28, 71, 37, GLASS[4]);
  s.line(36, 40, 44, 21, p.out);
  s.line(37, 40, 45, 21, p.deep);
  s.line(78, 40, 72, 21, p.out);
  s.line(77, 40, 71, 21, p.deep);
  s.hline(44, 72, 20, p.out);
  s.hline(45, 71, 21, p.deep);

  // Side window.
  s.poly([[98, 36], [100, 22], [112, 19], [118, 25], [112, 33]], (x, y) => {
    const t = (y - 19) / 17;
    return t < 0.3 ? GLASS[2] : t < 0.7 ? GLASS[1] : GLASS[2];
  });
  s.line(104, 22, 108, 32, GLINT);
  s.line(105, 22, 109, 32, GLASS[4]);
  s.line(98, 36, 100, 22, p.out);
  s.line(100, 22, 112, 19, p.out);
  s.line(112, 19, 118, 25, p.out);
  s.line(118, 25, 112, 33, p.out);
  s.line(112, 33, 98, 36, p.out);

  // Rear wing: struts, top surface, trailing face, end plates and lamp.
  s.rect(44, 25, 8, 18, DARK.deep);
  s.vline(44, 26, 41, DARK.lit);
  s.rect(80, 25, 8, 18, DARK.deep);
  s.vline(80, 26, 41, DARK.lit);
  s.poly([[34, 16], [46, 11], [70, 10], [92, 12], [110, 16]], (x, y) => (y < 13 ? p.hi : p.light));
  s.rect(28, 16, 94, 9, (x, y) => {
    if (y < 18) return p.hi;
    if (y < 20) return p.light;
    if (y < 23) return p.base;
    return p.shade;
  });
  s.lamp(58, 20, 34, 2, LENS_OFF);
  s.lamp(58, 22, 34, 2, LENS_DIM, '#c8c8c8');
  s.rect(22, 10, 9, 19, (x, y) => (y < 13 ? p.hi : y < 16 ? p.light : y > 25 ? p.shade : p.base));
  s.rect(120, 10, 9, 19, (x, y) => (y < 13 ? p.hi : y < 16 ? p.light : y > 25 ? p.shade : p.base));

  // Rear fascia panel with four round lamps and reverse strips.
  s.rect(22, 48, 66, 19, '#1b202b');
  s.hline(22, 87, 48, '#2d3445');
  s.hline(22, 87, 66, '#10141d');
  for (const cx of [32, 43, 67, 78]) lampDisc(s, cx + 0.5, 56, 4.6, LENS_OFF, '#ffffff');
  s.rect(37, 62, 12, 2, REVERSE);
  s.rect(61, 62, 12, 2, REVERSE);

  // Bumper, exhausts, plate and diffuser.
  s.poly([[15, 74], [96, 74], [110, 78], [118, 82], [118, 86], [15, 86]], (x, y) => {
    if (y <= 76) return DARK.lit;
    if (y <= 78) return DARK.mid;
    if (y <= 82) return DARK.deep;
    return DARK.out;
  });
  for (const ex of [20, 31, 80, 91]) exhaust(s, ex, 78, 9, 5);
  plate(s, 38, 64, 38, 11);
  s.rect(30, 84, 56, 2, DARK.out);

  // Flank crease and door seam.
  s.line(98, 64, 116, 60, p.shade);
  s.line(102, 46, 102, 62, p.shade);

  // Wheels: the front one tucks behind the rear one.
  wheel34(s, 116.5, 70.5, 8.5, 13.5, p.light);
  wheel34(s, 106, 71.5, 10, 14.5, p.light);

  mirror34(s, 118, 22, p);
  s.outline(p.out);
}

function drawMuscleRight(s, p) {
  // Body silhouette: tall cabin, ducktail and a long flank.
  s.poly([[8, 80], [9, 64], [10, 48], [14, 34], [22, 22], [34, 13], [48, 9], [64, 8], [80, 9], [94, 12], [106, 17], [114, 24], [122, 32], [131, 39], [136, 48], [138, 60], [137, 74], [133, 82], [127, 86], [120, 90], [12, 90], [8, 86]], p.base);

  // Roof dome and rear window frame.
  s.poly([[10, 46], [14, 34], [22, 22], [34, 13], [48, 9], [64, 8], [80, 9], [94, 12], [106, 17], [114, 24], [118, 31], [108, 31], [100, 29], [96, 36], [96, 46]], (x, y) => {
    if (y < 18) return p.hi;
    if (y < 25) return p.light;
    if (x < 17) return p.light;
    if (x > 88 && y < 32) return p.light;
    return p.base;
  });

  // Right flank.
  s.poly([[96, 46], [96, 30], [100, 18], [112, 17], [120, 27], [131, 37], [136, 48], [138, 60], [137, 74], [133, 82], [127, 86], [120, 90], [96, 90]], (x, y) => {
    if (y < 24) return p.hi;
    if (y < 48) return p.light;
    if (x > 132) return p.shade;
    if (y > 72) return p.shade;
    return p.base;
  });

  // Rear face shading.
  s.rect(10, 46, 88, 44, (x, y) => {
    if (y < 50) return p.light;
    if (x < 14 && y < 84) return p.light;
    if (y > 83) return p.shade;
    if (x > 92 && y > 49) return p.shade;
    return p.base;
  });

  // Rear glass.
  s.poly([[34, 44], [80, 44], [74, 20], [42, 20]], (x, y) => {
    const t = (y - 20) / 24;
    return t < 0.25 ? GLASS[3] : t < 0.6 ? GLASS[2] : t < 0.85 ? GLASS[1] : GLASS[2];
  });
  s.line(48, 23, 54, 41, GLINT);
  s.line(49, 23, 55, 41, GLASS[4]);
  s.line(67, 28, 71, 40, GLASS[4]);
  s.line(34, 44, 42, 20, p.out);
  s.line(35, 44, 43, 20, p.deep);
  s.line(80, 44, 74, 20, p.out);
  s.line(79, 44, 73, 20, p.deep);
  s.hline(42, 74, 19, p.out);
  s.hline(43, 73, 20, p.deep);

  // Side window.
  s.poly([[99, 40], [101, 23], [113, 20], [118, 26], [111, 39]], (x, y) => {
    const t = (y - 20) / 20;
    return t < 0.3 ? GLASS[2] : t < 0.7 ? GLASS[1] : GLASS[2];
  });
  s.line(106, 23, 109, 36, GLINT);
  s.line(107, 23, 110, 36, GLASS[4]);
  s.line(99, 40, 101, 23, p.out);
  s.line(101, 23, 113, 20, p.out);
  s.line(113, 20, 118, 26, p.out);
  s.line(118, 26, 111, 39, p.out);
  s.line(111, 39, 99, 40, p.out);

  // Ducktail spoiler with a strip lamp.
  s.poly([[11, 39], [58, 38], [98, 38], [104, 44], [96, 48], [11, 46]], (x, y) => {
    if (y < 41) return p.hi;
    if (y < 44) return p.light;
    if (y < 46) return p.base;
    return p.shade;
  });
  s.lamp(40, 41, 28, 2, LENS_OFF);
  s.lamp(40, 43, 28, 2, LENS_DIM, '#c8c8c8');

  // Rear panel with six upright lamps and two reverse lamps.
  s.rect(16, 51, 76, 25, '#1b202b');
  s.hline(16, 91, 51, '#2d3445');
  s.hline(16, 91, 75, '#10141d');
  for (const x of [22, 31, 40, 60, 69, 78]) {
    s.rect(x, 55, 7, 16, LENS_DIM);
    s.lamp(x, 55, 7, 5, LENS_OFF);
    s.vline(x, 57, 69, '#ff8a70');
  }
  s.rect(19, 71, 11, 3, REVERSE);
  s.rect(23, 71, 1, 3, '#9d9a90');
  s.rect(78, 71, 11, 3, REVERSE);
  s.rect(82, 71, 1, 3, '#9d9a90');

  // Chrome bumper, valance, exhausts and plate.
  s.poly([[8, 78], [96, 78], [110, 81], [120, 84], [120, 88], [10, 88]], (x, y) => {
    if (y <= 80) return CHROME.lit;
    if (y <= 82) return CHROME.mid;
    if (y <= 84) return CHROME.lit;
    if (y <= 86) return CHROME.mid;
    if (y <= 87) return CHROME.deep;
    return DARK.out;
  });
  s.rect(16, 86, 98, 4, '#1b1e25');
  exhaust(s, 24, 84, 10, 7);
  exhaust(s, 72, 84, 10, 7);
  plate(s, 34, 73, 40, 12);

  // Flank crease, door seam and handle.
  s.line(100, 50, 100, 72, p.shade);
  s.line(102, 66, 122, 62, p.shade);
  s.rect(103, 51, 6, 3, CHROME.lit);
  s.hline(103, 108, 51, CHROME.lit);
  s.hline(103, 108, 53, CHROME.mid);

  // Wheels: the front one tucks behind the rear one.
  wheel34(s, 123, 72.5, 8.8, 13.8, p.light);
  wheel34(s, 110, 76.5, 10.4, 15.4, p.light);

  mirror34(s, 116, 22, p);
  s.outline(p.out);
}

/* ------------------------------------------------------------------ */
/*  Sprite registry                                                    */
/* ------------------------------------------------------------------ */

const PLAYER = {
  coupe: {
    rear: { w: 128, h: 92, draw: drawCoupeRear },
    right: { w: 136, h: 92, draw: drawCoupeRight },
  },
  gt: {
    rear: { w: 128, h: 88, draw: drawGTRear },
    right: { w: 140, h: 88, draw: drawGTRight },
  },
  muscle: {
    rear: { w: 128, h: 96, draw: drawMuscleRear },
    right: { w: 140, h: 96, draw: drawMuscleRight },
  },
};

const TRAFFIC = {
  hatch: { w: 116, h: 96, draw: drawHatchRear },
  van: { w: 136, h: 136, draw: drawVanRear },
  pickup: { w: 126, h: 114, draw: drawPickupRear },
};

const bodyCache = new Map();
const lampCache = new Map();

// Draw one new sprite. The turned left view is the right view flipped.
function drawSprite(view, id, hex) {
  if (view === 'left' || view === 'right') {
    const def = PLAYER[id].right;
    const s = new Sprite(def.w, def.h);
    def.draw(s, paintPalette(hex));
    if (view === 'left') s.flip();
    return s;
  }
  const def = id in PLAYER ? PLAYER[id].rear : TRAFFIC[id];
  const s = new Sprite(def.w, def.h);
  def.draw(s, paintPalette(hex));
  return s;
}

function build(view, id, hex) {
  const key = view + ':' + id + ':' + hex;
  let entry = bodyCache.get(key);
  if (entry) return entry;
  const s = drawSprite(view, id, hex);
  const body = toTexture(s.toCanvas(s.px));
  let lamp = lampCache.get(view + ':' + id);
  if (!lamp) {
    lamp = toTexture(s.toCanvas(s.glow));
    lampCache.set(view + ':' + id, lamp);
  }
  entry = { body, lamp, w: s.w, h: s.h };
  bodyCache.set(key, entry);
  return entry;
}

// `view` is 'rear', 'left' (car turning left) or 'right' (turning right).
export function playerSprite(typeId, colorHex, view = 'rear') {
  const id = typeId in PLAYER ? typeId : 'coupe';
  const v = view === 'left' || view === 'right' ? view : 'rear';
  return build(v, id, colorHex);
}

export function trafficSprite(kind, colorHex) {
  const id = kind in TRAFFIC ? kind : 'hatch';
  return build('rear', id, colorHex);
}
