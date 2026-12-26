import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Pixel-art car sprites                                              */
/* ------------------------------------------------------------------ */

// World units for one sprite pixel. A 60-pixel-wide car is about 1.9
// units wide, close to the old 3D models, so the camera framing stays.
export const PX = 0.032;

// Shade sets shared by every car. Light comes from the upper left, as for
// the trees and bushes.
const DARK = {
  out: '#0a0c12',
  deep: '#13161f',
  mid: '#1c202c',
  lit: '#283042',
  hi: '#3a4358',
};

const CHROME = {
  out: '#3f4857',
  deep: '#7d8899',
  mid: '#b6c0cd',
  lit: '#e2e8f0',
  hi: '#ffffff',
};

const GLASS = ['#12233a', '#1a3250', '#27466a', '#395e86', '#567fa4'];
const GLINT = '#88adc9';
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
    out: mix(12, 10, 22, 0.72),
    deep: mix(16, 12, 28, 0.45),
    shade: mix(22, 14, 32, 0.24),
    base: mix(r, g, b, 0),
    light: mix(255, 238, 210, 0.24),
    hi: mix(255, 247, 224, 0.56),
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
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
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

  // Scanline polygon fill. Pixels are set when their centre is inside.
  poly(pts, c) {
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
          this.set(x, y, typeof c === 'function' ? c(x, y) : c);
        }
      }
    }
  }

  // A lamp: the dark lens goes into the body, the glow goes into the
  // lamp overlay. The overlay is white so the material colour tints it.
  lamp(x, y, w, h, lens, glow = '#ffffff') {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const X = x + i;
        const Y = y + j;
        this.set(X, Y, lens);
        if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.glow[Y * this.w + X] = glow;
      }
    }
  }

  lampSym(x, y, w, h, lens, glow) {
    this.lamp(x, y, w, h, lens, glow);
    this.lamp(this.w - x - w, y, w, h, lens, glow);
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

// Glass pane with a top-to-bottom shade ramp and one diagonal glint.
function windowPane(s, x0, y0, x1, y1, taper = 0) {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / (y1 - y0 || 1);
    const inset = Math.round(taper * (1 - t));
    const a = x0 + inset;
    const b = x1 - inset;
    const c = t < 0.3 ? GLASS[3] : t < 0.62 ? GLASS[2] : GLASS[1];
    for (let x = a; x <= b; x++) s.set(x, y, c);
    s.set(a, y, c);
    s.set(b, y, c);
  }
  const h = y1 - y0;
  const gx = x0 + Math.round((x1 - x0) * 0.24);
  for (let i = 1; i < h; i++) {
    const y = y0 + i;
    const x = gx + Math.round(i * 0.7);
    if (x + 1 < x1) {
      s.set(x, y, GLINT);
      s.set(x + 1, y, GLASS[4]);
    }
  }
}

// Two exhaust tips: a chrome ring with a dark throat.
function exhaust(s, x, y, c = CHROME) {
  const w = 5;
  const h = 3;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const edge = j === 0 || j === h - 1 || i === 0 || i === w - 1;
      const corner = (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
      if (corner) continue;
      const X = x + i;
      const Y = y + j;
      if (!edge) s.set(X, Y, DARK.out);
      else if (j === 0) s.set(X, Y, c.mid);
      else if (j === h - 1) s.set(X, Y, c.deep);
      else s.set(X, Y, c.mid);
    }
  }
  s.set(x + 2, y + 1, DARK.mid);
}

function exhaustSym(s, x, y, c) {
  exhaust(s, x, y, c);
  exhaust(s, s.w - x - 5, y, c);
}

// A small number plate with a dark border and pixel marks for the text.
function plate(s, x, y, w = 18, h = 5) {
  s.rect(x, y, w, h, PLATE.edge);
  s.rect(x + 1, y + 1, w - 2, h - 2, PLATE.bg);
  s.rect(x + 1, y + h - 2, w - 2, 1, PLATE.shade);
  // Red roundel and a row of letter marks.
  s.set(x + 2, y + 2, PLATE.red);
  s.set(x + 2, y + (h > 5 ? 3 : 2), PLATE.red);
  const tx = x + 4;
  const tw = w - 6;
  for (let i = 0; i < tw; i++) {
    if (i % 3 !== 2) s.set(tx + i, y + 2, PLATE.ink);
  }
  if (h > 5) for (let i = 0; i < tw; i++) if (i % 3 === 0) s.set(tx + i, y + 3, PLATE.shade);
}

/* ------------------------------------------------------------------ */
/*  Player cars (rear view)                                            */
/* ------------------------------------------------------------------ */

function drawCoupe(s, p) {
  // Rear tyres show at the lower corners.
  s.sym(2, 33, 8, 12, (x, y) => (x === 3 || x === 9 ? DARK.out : DARK.deep));
  s.sym(4, 35, 1, 8, DARK.mid);
  s.sym(2, 43, 8, 2, DARK.out);

  // Roof and cabin pillars.
  s.poly(
    [[19, 2], [45, 2], [48, 6], [53, 21], [11, 21], [16, 6]],
    (x, y) => (y <= 4 ? p.hi : y <= 6 ? p.light : x < 32 ? p.light : p.shade)
  );
  s.rect(20, 2, 24, 1, p.hi);

  // Rear window.
  windowPane(s, 18, 7, 45, 18, 4);
  s.rect(18, 7, 28, 1, p.out);
  s.rect(15, 18, 34, 1, p.deep);

  // Trunk and haunches.
  s.poly(
    [[9, 20], [54, 20], [57, 24], [59, 30], [58, 37], [55, 41], [8, 41], [5, 37], [4, 30], [6, 24]],
    (x, y) => {
      if (y <= 22) return p.light;
      if (y >= 38) return p.shade;
      return p.base;
    }
  );
  // Shoulder highlights over the rear wheels.
  s.sym(4, 25, 4, 8, p.light);
  s.sym(5, 33, 3, 5, p.shade);
  s.rect(54, 25, 3, 14, p.shade);

  // Lip spoiler with its brake lamp.
  s.rect(12, 18, 40, 3, (x, y) => (y === 18 ? p.hi : y === 19 ? p.light : p.shade));
  s.sym(11, 18, 2, 4, DARK.mid);
  s.sym(11, 21, 2, 2, p.out);
  s.lamp(27, 18, 10, 2, LENS_OFF, '#ffffff');
  s.lamp(27, 19, 10, 1, LENS_DIM, '#c4c4c4');

  // Rear fascia with a slim lamp bar.
  s.rect(11, 24, 42, 10, '#1b202b');
  s.rect(11, 24, 42, 1, '#2d3444');
  s.rect(11, 33, 42, 1, '#12161f');
  s.set(11, 24, p.base);
  s.set(52, 24, p.base);
  s.set(11, 33, p.shade);
  s.set(52, 33, p.shade);
  s.lampSym(15, 26, 15, 3, LENS_OFF, '#ffffff');
  s.lampSym(15, 28, 15, 1, LENS_DIM, '#c4c4c4');
  s.lamp(30, 27, 4, 2, LENS_OFF, '#ffffff');
  s.sym(16, 30, 6, 2, REVERSE);
  s.sym(21, 30, 1, 2, '#9d9a90');

  // Plate and bumper with twin exhausts.
  plate(s, 23, 34, 18, 5);
  s.rect(6, 39, 52, 4, (x, y) => (y === 39 ? DARK.lit : y === 42 ? DARK.deep : DARK.mid));
  exhaustSym(s, 13, 40, CHROME);
  s.rect(10, 43, 44, 1, DARK.out);

  s.outline(p.out);
}

function drawGT(s, p) {
  // Wide tyres.
  s.sym(2, 32, 8, 12, (x, y) => (x === 3 || x === 9 ? DARK.out : DARK.deep));
  s.sym(4, 34, 1, 8, DARK.mid);
  s.sym(2, 42, 8, 2, DARK.out);

  // Cabin under the wing.
  s.poly(
    [[21, 3], [43, 3], [46, 7], [50, 19], [14, 19], [18, 7]],
    (x, y) => (y <= 5 ? p.hi : y <= 7 ? p.light : x < 32 ? p.light : p.shade)
  );
  s.rect(22, 3, 20, 1, p.hi);
  windowPane(s, 21, 7, 42, 16, 3);
  s.rect(21, 7, 22, 1, p.out);

  // Body and big haunches.
  s.poly(
    [[11, 18], [52, 18], [57, 22], [60, 28], [60, 36], [56, 41], [8, 41], [4, 36], [4, 28], [7, 22]],
    (x, y) => (y <= 20 ? p.light : y >= 37 ? p.shade : p.base)
  );
  s.sym(4, 24, 4, 9, p.light);
  s.sym(5, 33, 3, 5, p.shade);
  s.rect(56, 22, 4, 16, p.shade);

  // Rear wing on two struts.
  s.sym(18, 12, 3, 7, DARK.mid);
  s.sym(18, 12, 1, 7, DARK.lit);
  s.rect(5, 8, 54, 4, (x, y) => (y === 8 ? p.hi : y === 9 ? p.light : p.base));
  s.rect(5, 11, 54, 1, p.shade);
  s.sym(4, 6, 3, 8, (x, y) => (y === 6 ? p.light : y === 13 ? p.shade : p.base));
  s.sym(4, 6, 3, 1, p.hi);
  s.lamp(26, 9, 12, 2, LENS_OFF, '#ffffff');
  s.lamp(26, 10, 12, 1, LENS_DIM, '#c4c4c4');

  // Rear fascia with four round lamps.
  s.rect(12, 22, 40, 9, '#1b202b');
  s.rect(12, 22, 40, 1, '#2d3444');
  s.rect(12, 30, 40, 1, '#12161f');
  s.set(12, 22, p.base);
  s.set(51, 22, p.base);
  s.set(12, 30, p.shade);
  s.set(51, 30, p.shade);
  for (const lx of [17, 25]) {
    for (const x of [lx, s.w - lx - 5]) {
      s.lamp(x + 1, 25, 3, 2, LENS_OFF, '#ffffff');
      s.lamp(x + 1, 27, 3, 1, LENS_DIM, '#c8c8c8');
      s.rect(x + 1, 24, 3, 1, CHROME.lit);
      s.rect(x + 1, 28, 3, 1, CHROME.out);
      s.rect(x, 25, 1, 3, CHROME.mid);
      s.rect(x + 4, 25, 1, 3, CHROME.deep);
    }
  }
  s.sym(22, 29, 4, 1, REVERSE);

  // Plate, bumper and four exhausts.
  plate(s, 23, 32, 18, 5);
  s.rect(5, 37, 54, 4, (x, y) => (y === 37 ? DARK.lit : y === 40 ? DARK.deep : DARK.mid));
  for (const ex of [12, 17, 42, 47]) exhaust(s, ex, 39, CHROME);
  s.rect(10, 41, 44, 1, DARK.out);

  s.outline(p.out);
}

function drawMuscle(s, p) {
  // Tyres.
  s.sym(2, 34, 8, 13, (x, y) => (x === 3 || x === 9 ? DARK.out : DARK.deep));
  s.sym(4, 36, 1, 9, DARK.mid);
  s.sym(2, 45, 8, 2, DARK.out);

  // Tall cabin.
  s.poly(
    [[18, 2], [46, 2], [48, 5], [52, 20], [12, 20], [16, 5]],
    (x, y) => (y <= 4 ? p.hi : y <= 6 ? p.light : x < 32 ? p.light : p.shade)
  );
  s.rect(19, 2, 26, 1, p.hi);
  windowPane(s, 17, 6, 46, 17, 3);
  s.rect(17, 6, 30, 1, p.out);

  // Broad body.
  s.poly(
    [[8, 19], [55, 19], [58, 23], [60, 30], [59, 38], [55, 43], [8, 43], [4, 38], [3, 30], [5, 23]],
    (x, y) => (y <= 21 ? p.light : y >= 39 ? p.shade : p.base)
  );
  s.sym(4, 25, 4, 9, p.light);
  s.sym(5, 34, 3, 5, p.shade);
  s.rect(56, 23, 4, 16, p.shade);

  // Ducktail spoiler with its brake lamp.
  s.rect(11, 17, 42, 3, (x, y) => (y === 17 ? p.hi : y === 18 ? p.light : p.shade));
  s.sym(10, 17, 2, 4, DARK.mid);
  s.lamp(27, 17, 10, 2, LENS_OFF, '#ffffff');
  s.lamp(27, 18, 10, 1, LENS_DIM, '#c4c4c4');

  // Rear panel with three upright lamps on each side.
  s.rect(13, 22, 38, 11, '#1b202b');
  s.rect(13, 22, 38, 1, '#2d3444');
  s.rect(13, 32, 38, 1, '#12161f');
  s.set(13, 22, p.base);
  s.set(50, 22, p.base);
  for (const lx of [16, 20, 24]) {
    s.lamp(lx, 24, 3, 7, LENS_OFF, '#ffffff');
    s.lamp(lx, 30, 3, 1, LENS_DIM, '#c4c4c4');
    s.lamp(s.w - lx - 3, 24, 3, 7, LENS_OFF, '#ffffff');
    s.lamp(s.w - lx - 3, 30, 3, 1, LENS_DIM, '#c4c4c4');
  }

  // Chrome bumper with the plate in the middle.
  s.rect(4, 35, 56, 3, (x, y) => (y === 35 ? CHROME.lit : y === 37 ? CHROME.deep : CHROME.mid));
  s.sym(8, 35, 2, 3, CHROME.lit);
  s.sym(8, 37, 2, 1, CHROME.out);
  plate(s, 23, 33, 18, 6);

  // Dark valance, twin exhausts and the shadow under the car.
  s.rect(7, 38, 50, 4, (x, y) => (y === 38 ? DARK.lit : y === 41 ? DARK.deep : DARK.mid));
  exhaustSym(s, 12, 39, CHROME);
  s.rect(10, 43, 44, 2, DARK.out);

  s.outline(p.out);
}

/* ------------------------------------------------------------------ */
/*  Traffic cars (rear view)                                           */
/* ------------------------------------------------------------------ */

function drawHatch(s, p) {
  // Tyres.
  s.sym(2, 34, 7, 12, (x, y) => (x === 2 || x === 8 ? DARK.out : DARK.deep));
  s.sym(3, 36, 1, 8, DARK.mid);
  s.sym(2, 44, 7, 2, DARK.out);

  // Tall hatch cabin.
  s.poly(
    [[9, 3], [48, 3], [50, 6], [53, 22], [4, 22], [7, 6]],
    (x, y) => (y <= 5 ? p.hi : y <= 7 ? p.light : x < 28 ? p.light : p.shade)
  );
  s.rect(11, 3, 36, 1, p.hi);

  // Big rear window.
  windowPane(s, 9, 7, 48, 18, 2);
  s.rect(9, 7, 40, 1, p.out);
  s.rect(8, 18, 42, 1, p.deep);

  // Tailgate and body.
  s.rect(5, 19, 48, 20, (x, y) => (y <= 21 ? p.light : y >= 37 ? p.shade : p.base));
  s.sym(3, 25, 4, 11, p.light);
  s.rect(50, 25, 4, 12, p.shade);

  // Vertical tail lamps.
  s.lampSym(5, 25, 5, 8, LENS_OFF, '#ffffff');
  s.lampSym(5, 32, 5, 1, LENS_DIM, '#c4c4c4');
  s.lampSym(9, 27, 1, 4, REVERSE, '#8a8a8a');

  // Tailgate handle, plate and dark bumper.
  s.rect(22, 22, 14, 2, DARK.mid);
  plate(s, 20, 32, 18, 6);
  s.rect(2, 39, 54, 4, (x, y) => (y === 39 ? DARK.lit : y === 42 ? DARK.deep : DARK.mid));
  s.rect(8, 43, 42, 1, DARK.out);

  s.outline(p.out);
}

function drawVan(s, p) {
  // Tyres.
  s.sym(1, 48, 8, 16, (x, y) => (x === 2 || x === 8 ? DARK.out : DARK.deep));
  s.sym(3, 50, 1, 12, DARK.mid);
  s.sym(1, 62, 8, 2, DARK.out);

  // Roof rack.
  s.rect(12, 1, 40, 2, DARK.mid);
  s.rect(12, 1, 40, 1, DARK.lit);
  s.sym(16, 2, 2, 3, DARK.mid);

  // Tall box body.
  s.rect(2, 4, 60, 55, (x, y) => {
    if (y <= 6) return p.hi;
    if (y <= 8) return p.light;
    if (y >= 55) return p.shade;
    return p.base;
  });
  s.rect(3, 9, 2, 44, p.light);
  s.rect(58, 9, 3, 46, p.shade);
  s.rect(2, 4, 60, 1, p.hi);
  s.sym(2, 4, 1, 55, p.light);

  // Split rear doors: centre seam, door windows and handles.
  s.rect(31, 10, 2, 44, p.deep);
  s.rect(31, 10, 1, 44, p.out);
  windowPane(s, 8, 13, 27, 25, 1);
  windowPane(s, 36, 13, 55, 25, 1);
  s.rect(8, 13, 20, 1, p.out);
  s.rect(36, 13, 20, 1, p.out);
  s.rect(10, 26, 38, 1, p.deep);
  s.sym(25, 32, 3, 2, DARK.mid);

  // Upright tail lamps at the lower corners.
  s.lampSym(4, 36, 5, 13, LENS_OFF, '#ffffff');
  s.lampSym(4, 47, 5, 2, LENS_DIM, '#c4c4c4');
  s.lampSym(5, 39, 1, 3, REVERSE, '#8a8a8a');

  // Plate and heavy bumper.
  plate(s, 23, 45, 18, 6);
  s.rect(1, 55, 62, 5, (x, y) => (y === 55 ? DARK.lit : y === 59 ? DARK.deep : DARK.mid));
  s.sym(3, 57, 3, 1, DARK.lit);
  s.rect(9, 60, 46, 2, DARK.out);

  s.outline(p.out);
}

function drawPickup(s, p) {
  // Tyres.
  s.sym(2, 40, 8, 15, (x, y) => (x === 3 || x === 9 ? DARK.out : DARK.deep));
  s.sym(4, 42, 1, 11, DARK.mid);
  s.sym(2, 53, 8, 2, DARK.out);

  // Cabin toward the front, seen above the bed.
  s.poly(
    [[15, 4], [48, 4], [50, 7], [51, 23], [12, 23], [13, 7]],
    (x, y) => (y <= 6 ? p.hi : y <= 8 ? p.light : x < 31 ? p.light : p.shade)
  );
  s.rect(17, 4, 29, 1, p.hi);
  windowPane(s, 16, 8, 47, 18, 2);
  s.rect(16, 8, 32, 1, p.out);
  s.rect(13, 19, 38, 4, (x, y) => (y === 19 ? p.light : p.base));

  // Cargo bed sides and tailgate.
  s.rect(3, 23, 57, 19, (x, y) => {
    if (y <= 25) return p.hi;
    if (y <= 27) return p.light;
    if (y >= 40) return p.shade;
    return p.base;
  });
  s.rect(8, 27, 47, 13, (x, y) => (y === 27 ? p.light : y === 39 ? p.shade : p.base));
  s.rect(8, 27, 47, 1, p.deep);
  s.rect(8, 39, 47, 1, p.deep);
  s.rect(3, 26, 5, 15, p.light);
  s.rect(55, 26, 5, 15, p.shade);

  // Upright tail lamps on the bed corners.
  s.lampSym(4, 30, 5, 8, LENS_OFF, '#ffffff');
  s.lampSym(4, 37, 5, 1, LENS_DIM, '#c4c4c4');

  // Plate, chrome bumper and exhaust.
  plate(s, 23, 33, 18, 6);
  s.rect(2, 42, 59, 4, (x, y) => (y === 42 ? CHROME.lit : y === 45 ? CHROME.deep : CHROME.mid));
  s.sym(6, 43, 2, 2, CHROME.out);
  exhaustSym(s, 11, 46, CHROME);
  s.rect(9, 45, 46, 1, DARK.out);

  s.outline(p.out);
}

/* ------------------------------------------------------------------ */
/*  Sprite registry                                                    */
/* ------------------------------------------------------------------ */

const PLAYER = {
  coupe: { w: 64, h: 46, draw: drawCoupe },
  gt: { w: 64, h: 44, draw: drawGT },
  muscle: { w: 64, h: 48, draw: drawMuscle },
};

const TRAFFIC = {
  hatch: { w: 58, h: 48, draw: drawHatch },
  van: { w: 64, h: 66, draw: drawVan },
  pickup: { w: 63, h: 57, draw: drawPickup },
};

const bodyCache = new Map();
const lampCache = new Map();

function build(kind, def, hex) {
  const key = kind + ':' + hex;
  let entry = bodyCache.get(key);
  if (!entry) {
    const s = new Sprite(def.w, def.h);
    def.draw(s, paintPalette(hex));
    const body = toTexture(s.toCanvas(s.px));
    let lamp = lampCache.get(kind);
    if (!lamp) {
      lamp = toTexture(s.toCanvas(s.glow));
      lampCache.set(kind, lamp);
    }
    entry = { body, lamp, w: def.w, h: def.h };
    bodyCache.set(key, entry);
  }
  return entry;
}

export function playerSprite(typeId, colorHex) {
  return build('player-' + typeId, PLAYER[typeId], colorHex);
}

export function trafficSprite(kind, colorHex) {
  return build('traffic-' + kind, TRAFFIC[kind], colorHex);
}
