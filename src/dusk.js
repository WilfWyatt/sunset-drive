import * as THREE from 'three';
import { TAU, clamp, mulberry32, activeCourse } from './track.js';

/* ------------------------------------------------------------------ */
/*  Dusk: the sun drops from day to night as a run goes on             */
/* ------------------------------------------------------------------ */

export const HAZE = 0xe2eef5;

// How strongly the car lights, glow and headlight beams show.
// They come on around sunset and are at full strength by late dusk.
export function nightLevel(dusk) {
  return clamp((dusk - 0.28) / 0.5, 0, 1);
}

// Colour stops for one course, keyed by run progress from day (0) to
// night (1). Each course has its own sky, sun glow, ridge colours, ground
// light and shade, so the same sunset reads cool and green on Sunset Hills
// and warm and dusty on Desert Dusk.

// Sunset Hills: green ground, blue to orange sky, soft blue-grey ridges.
const HILLS = {
  id: 'hills',
  ridges: 'hills',
  sky: {
    top: [[0, '#2461b8'], [0.3, '#2c4b9c'], [0.55, '#3b347e'], [0.8, '#1c1e54'], [1, '#0d1332']],
    mid: [[0, '#4f8fd8'], [0.3, '#8a6fbc'], [0.55, '#c25f7a'], [0.8, '#3b2f6c'], [1, '#1a2252']],
    low: [[0, '#a5cbee'], [0.3, '#f7b26c'], [0.55, '#ff8248'], [0.8, '#8e4a70'], [1, '#303468']],
    hz: [[0, '#e2eef5'], [0.3, '#ffdca0'], [0.55, '#ffa15a'], [0.8, '#b5666e'], [1, '#4c4c7c']],
    sun: [[0, '#fff7e2'], [0.35, '#fff1c4'], [0.6, '#ffc474'], [0.85, '#ff8e54'], [1, '#ff8e54']],
    far: [[0, '#b6d2e5'], [0.3, '#dba78d'], [0.55, '#b66a6a'], [0.8, '#5c4678'], [1, '#252b5a']],
    near: [[0, '#9dc0cf'], [0.3, '#bb8d82'], [0.55, '#8e5663'], [0.8, '#403562'], [1, '#1b2148']],
    cloud: [[0, '#ffffff'], [0.3, '#ffead0'], [0.55, '#ffc2a2'], [0.8, '#b4809c'], [1, '#5a5a8c']],
  },
  // Warm glow around the sun, as red, green and blue values.
  glow: [
    [0, [255, 232, 172]],
    [0.35, [255, 196, 120]],
    [0.6, [255, 132, 70]],
    [0.8, [214, 96, 92]],
    [1, [130, 80, 120]],
  ],
  hemiSky: [[0, '#e9f4ff'], [0.3, '#ffe2c4'], [0.55, '#e8a07a'], [0.8, '#6d6fa8'], [1, '#4a5a8f']],
  hemiGround: [[0, '#6f9558'], [0.3, '#75654e'], [0.55, '#6a544c'], [0.8, '#3a3448'], [1, '#262838']],
  sunLight: [[0, '#fff1dc'], [0.3, '#ffd9a6'], [0.55, '#ff9a5e'], [0.78, '#c06a7a'], [1, '#7f8ac8']],
  // Shade for surfaces that are not lit by the scene lights, such as the
  // road ribbon, the barriers and the scenery sprites.
  shade: [[0, '#ffffff'], [0.3, '#fff0d2'], [0.55, '#d2a8a8'], [0.8, '#857fa8'], [1, '#666b9e']],
};

// Desert Dusk: warm sand under foot, a deeper rose and amber sky, flat red
// mesa skylines and a dusty shade that keeps the sand warm into late dusk.
const DESERT = {
  id: 'desert',
  ridges: 'mesas',
  sky: {
    top: [[0, '#2b67ba'], [0.3, '#4a4b9c'], [0.55, '#4a2f78'], [0.8, '#241a52'], [1, '#0f0d2c']],
    mid: [[0, '#5b9bdd'], [0.3, '#b474b0'], [0.55, '#d95a68'], [0.8, '#4c2c66'], [1, '#1d1b4e']],
    low: [[0, '#b9d8ef'], [0.3, '#ffc070'], [0.55, '#ff7a3a'], [0.8, '#a04a5e'], [1, '#352e64']],
    hz: [[0, '#f2e6d6'], [0.3, '#ffdfa0'], [0.55, '#ffa054'], [0.8, '#c46a64'], [1, '#56486e']],
    sun: [[0, '#fff8e4'], [0.35, '#fff0c2'], [0.6, '#ffc06a'], [0.85, '#ff8c4e'], [1, '#ff8c4e']],
    far: [[0, '#e2c2a8'], [0.3, '#e09a80'], [0.55, '#c06462'], [0.8, '#6e3f68'], [1, '#2f2854']],
    near: [[0, '#c99274'], [0.3, '#c47e6a'], [0.55, '#944c56'], [0.8, '#4c345a'], [1, '#231f44']],
    cloud: [[0, '#fff6e8'], [0.3, '#ffe4c2'], [0.55, '#ffb892'], [0.8, '#c48494'], [1, '#66568a']],
  },
  glow: [
    [0, [255, 236, 180]],
    [0.35, [255, 200, 124]],
    [0.6, [255, 136, 72]],
    [0.8, [216, 100, 96]],
    [1, [136, 84, 124]],
  ],
  hemiSky: [[0, '#fff2de'], [0.3, '#ffe0ba'], [0.55, '#eaa276'], [0.8, '#78649e'], [1, '#50578f']],
  hemiGround: [[0, '#c09a6a'], [0.3, '#a67c58'], [0.55, '#845e4e'], [0.8, '#4a3a52'], [1, '#2e2c3e']],
  sunLight: [[0, '#fff2d8'], [0.3, '#ffd69c'], [0.55, '#ff9454'], [0.78, '#c26c74'], [1, '#8488c4']],
  shade: [[0, '#fffaf0'], [0.3, '#ffeed4'], [0.55, '#d8aa94'], [0.8, '#8c80aa'], [1, '#6c6c9e']],
};

// Light strength is the same on both courses.
const HEMI_POWER = [[0, 1.55], [0.3, 1.45], [0.55, 1.15], [0.8, 0.75], [1, 0.5]];
const SUN_POWER = [[0, 2.1], [0.3, 1.95], [0.55, 1.35], [0.78, 0.8], [1, 0.42]];

const PALETTES = { hills: HILLS, desert: DESERT };

// Dust storm haze, keyed by run progress: pale sand by day, deep rose-brown
// at night. A dust storm mixes this into the fog and the painted sky.
const DUST_FOG = [[0, '#ead2ac'], [0.3, '#e8b078'], [0.55, '#d28a62'], [0.8, '#8a5c66'], [1, '#3d3450']];

// The sun's path across the sky painting, in pixels.
const SUN_X = 588;
const SUN_Y = [[0, 236], [0.25, 244], [0.5, 254], [0.7, 266], [0.85, 282], [1, 300]];
const SUN_R = [[0, 25], [0.55, 31], [1, 34]];
const SUN_A = [[0, 1], [0.6, 1], [0.85, 0.7], [1, 0]];
const GLOW_A = [[0, 1], [0.5, 1], [0.75, 0.85], [1, 0.55]];

const _a = new THREE.Color();
const _b = new THREE.Color();

function stopColor(stops, t) {
  if (t <= stops[0][0]) return _a.set(stops[0][1]);
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    const [p0, c0] = stops[i - 1];
    if (t <= p1) return _a.set(c0).lerp(_b.set(c1), (t - p0) / (p1 - p0));
  }
  return _a.set(stops[stops.length - 1][1]);
}

function stopNum(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [p1, v1] = stops[i];
    const [p0, v0] = stops[i - 1];
    if (t <= p1) return v0 + (v1 - v0) * ((t - p0) / (p1 - p0));
  }
  return stops[stops.length - 1][1];
}

function stopRGB(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [p1, c1] = stops[i];
    const [p0, c0] = stops[i - 1];
    if (t <= p1) {
      const k = (t - p0) / (p1 - p0);
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
    }
  }
  return stops[stops.length - 1][1];
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const cssHex = (stops, t) => `#${stopColor(stops, t).getHexString()}`;

/* ------------------------------------------------------------------ */
/*  Painted sky                                                        */
/* ------------------------------------------------------------------ */

const SKY_W = 1024;
const SKY_H = 552;
const HORIZON = 276; // eye level sits on this line

function puff(g, x, y, rx, ry, rgb, a) {
  const col = `${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0}`;
  const gr = g.createRadialGradient(x, y - ry * 0.25, Math.min(rx, ry) * 0.15, x, y, Math.max(rx, ry));
  gr.addColorStop(0, `rgba(${col},${a})`);
  gr.addColorStop(0.62, `rgba(${col},${a * 0.72})`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}

const CLOUD_PARTS = [
  [-78, 6, 54, 26],
  [-36, -12, 60, 34],
  [18, -20, 68, 38],
  [72, -4, 56, 28],
  [20, 10, 84, 28],
  [-30, 14, 64, 24],
];

function drawCloud(g, x, y, s, rgb) {
  for (const [dx, dy, rx, ry] of CLOUD_PARTS) puff(g, x + dx * s, y + dy * s, rx * s, ry * s, rgb, 0.92);
}

// Rounded hills for Sunset Hills.
function drawRidge(g, baseY, amp, freq, phase, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, baseY + 6);
  for (let x = 0; x <= SKY_W; x += 4) {
    const u = x / SKY_W;
    const a = Math.abs(Math.sin(u * freq * Math.PI + phase));
    const b = 0.72 + 0.28 * Math.sin(u * 5.3 * Math.PI + phase * 1.9);
    g.lineTo(x, baseY - amp * (0.3 + 0.7 * a) * b);
  }
  g.lineTo(SKY_W, baseY + 6);
  g.closePath();
  g.fill();
}

// Flat-topped desert mesas with stepped sides for Desert Dusk. The seed
// keeps the skyline the same on every load.
function drawMesas(g, baseY, amp, color, seed) {
  const r = mulberry32(seed);
  g.fillStyle = color;
  let x = -80;
  while (x < SKY_W + 80) {
    const w = 90 + r() * 170;
    const h = amp * (0.35 + r() * 0.65);
    const top = baseY - h;
    const s = 0.08 + r() * 0.06; // foot of the slope, as a share of the width
    const sh = 0.1 + r() * 0.1; // height of the first step
    const cap = 0.06 + r() * 0.08; // height of the top step
    g.beginPath();
    g.moveTo(x, baseY + 8);
    g.lineTo(x + w * s, top + h * sh);
    g.lineTo(x + w * s * 1.8, top + h * cap);
    g.lineTo(x + w * (s * 1.8 + 0.04), top);
    g.lineTo(x + w * (1 - s * 1.8 - 0.04), top);
    g.lineTo(x + w * (1 - s * 1.8), top + h * cap);
    g.lineTo(x + w * (1 - s), top + h * sh);
    g.lineTo(x + w, baseY + 8);
    g.closePath();
    g.fill();
    x += w * (0.45 + r() * 0.4);
  }
}

function drawStars(g, alpha) {
  if (alpha <= 0) return;
  const r = mulberry32(90210);
  for (let i = 0; i < 110; i++) {
    const x = (r() * SKY_W) | 0;
    const y = (r() * (HORIZON - 44)) | 0;
    const bright = 0.3 + r() * 0.7;
    const size = r() < 0.2 ? 2 : 1;
    g.fillStyle = `rgba(255, 248, 232, ${(alpha * bright).toFixed(3)})`;
    g.fillRect(x, y, size, size);
  }
}

function makeSkyTexture(t, pal) {
  const SKY = pal.sky;
  const c = document.createElement('canvas');
  c.width = SKY_W;
  c.height = SKY_H;
  const g = c.getContext('2d');

  const hzHex = cssHex(SKY.hz, t);
  const grad = g.createLinearGradient(0, 0, 0, HORIZON);
  grad.addColorStop(0, cssHex(SKY.top, t));
  grad.addColorStop(0.45, cssHex(SKY.mid, t));
  grad.addColorStop(0.82, cssHex(SKY.low, t));
  grad.addColorStop(1, hzHex);
  g.fillStyle = grad;
  g.fillRect(0, 0, SKY_W, HORIZON);
  g.fillStyle = hzHex;
  g.fillRect(0, HORIZON, SKY_W, SKY_H - HORIZON);

  // Stars come out late in the run.
  drawStars(g, clamp((t - 0.55) / 0.4, 0, 1) * 0.85);

  // Low sun with a warm glow. It sinks onto the horizon line and gets clipped.
  const sunHex = cssHex(SKY.sun, t);
  const sunRgb = hexToRgb(sunHex);
  const glow = stopRGB(pal.glow, t);
  const glowCol = `${glow[0] | 0},${glow[1] | 0},${glow[2] | 0}`;
  const glowA = stopNum(GLOW_A, t);
  const sx = SUN_X;
  const sy = stopNum(SUN_Y, t);
  const sunR = stopNum(SUN_R, t);
  const sunA = stopNum(SUN_A, t);

  g.save();
  g.beginPath();
  g.rect(0, 0, SKY_W, HORIZON);
  g.clip();
  const glowGrad = g.createRadialGradient(sx, sy, 4, sx, sy, 130 + (sunR - 25));
  glowGrad.addColorStop(0, `rgba(${sunRgb[0]},${sunRgb[1]},${sunRgb[2]},${Math.min(1, sunA * glowA)})`);
  glowGrad.addColorStop(0.18, `rgba(${glowCol},${0.92 * glowA})`);
  glowGrad.addColorStop(0.5, `rgba(${glowCol},${0.3 * glowA})`);
  glowGrad.addColorStop(1, `rgba(${glowCol},0)`);
  g.fillStyle = glowGrad;
  g.fillRect(0, 0, SKY_W, HORIZON);
  if (sunA > 0.01) {
    g.beginPath();
    g.arc(sx, sy, sunR, 0, TAU);
    g.fillStyle = `rgba(${sunRgb[0]},${sunRgb[1]},${sunRgb[2]},${sunA})`;
    g.fill();
  }
  g.restore();

  const cloudRgb = hexToRgb(cssHex(SKY.cloud, t));
  drawCloud(g, 360, 122, 0.9, cloudRgb);
  drawCloud(g, 512, 78, 1.05, cloudRgb);
  drawCloud(g, 692, 166, 0.72, cloudRgb);
  drawCloud(g, 470, 206, 0.5, cloudRgb);

  // The far skyline: rolling hills or flat red mesas, with a nearer, darker
  // row in front. Both melt into the haze at their feet.
  const far = cssHex(SKY.far, t);
  const near = cssHex(SKY.near, t);
  if (pal.ridges === 'mesas') {
    drawMesas(g, HORIZON, 56, far, 17);
    drawMesas(g, HORIZON, 28, near, 31);
  } else {
    drawRidge(g, HORIZON, 46, 7.2, 0.9, far);
    drawRidge(g, HORIZON, 25, 12.5, 2.4, near);
  }

  // Soft haze over the feet of the hills.
  const hzRgb = hexToRgb(hzHex);
  const haze = g.createLinearGradient(0, HORIZON - 26, 0, HORIZON + 4);
  haze.addColorStop(0, `rgba(${hzRgb[0]},${hzRgb[1]},${hzRgb[2]},0)`);
  haze.addColorStop(1, `rgba(${hzRgb[0]},${hzRgb[1]},${hzRgb[2]},1)`);
  g.fillStyle = haze;
  g.fillRect(0, HORIZON - 26, SKY_W, 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Dusk system                                                        */
/* ------------------------------------------------------------------ */

const SKY_STAGES = 6; // seven painted skies, blended as the run goes on

// `hemi` and `sunLight` are the scene lights. `scene.fog` must already exist.
export function createDusk(scene, { hemi, sunLight }) {
  const cache = {}; // sky paintings by course, built on first use
  let pal = PALETTES.hills;

  function skies(p) {
    if (!cache[p.id]) {
      const list = [];
      for (let i = 0; i <= SKY_STAGES; i++) list.push(makeSkyTexture(i / SKY_STAGES, p));
      cache[p.id] = list;
    }
    return cache[p.id];
  }

  let textures = skies(pal);

  // Two sky planes: the back one is the current painting, the front one
  // fades in the next painting so the sky changes smoothly.
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2600, 1400);
  const backMat = new THREE.MeshBasicMaterial({ map: textures[0], fog: false, depthWrite: false });
  const frontMat = new THREE.MeshBasicMaterial({
    map: textures[1],
    fog: false,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  });
  const back = new THREE.Mesh(geo, backMat);
  const front = new THREE.Mesh(geo, frontMat);
  back.position.z = -760;
  front.position.z = -760;
  back.renderOrder = -10;
  front.renderOrder = -9;
  front.visible = false;
  group.add(back, front);
  scene.add(group);

  // Colour multiplier for the road, barriers and scenery sprites.
  const tint = new THREE.Color(1, 1, 1);
  // Colour the wet road mirrors near the horizon: the haze colour of the sky.
  const sheen = new THREE.Color(1, 1, 1);
  let lastHex = '';

  // The menu selects the course on the track; the sky, light and shade
  // follow the active course. Each course's sky paintings are made on
  // first use and kept for the next switch back.
  function followCourse() {
    const next = PALETTES[activeCourse().id] || PALETTES.hills;
    if (next === pal) return;
    pal = next;
    textures = skies(pal);
    backMat.map = textures[0];
    frontMat.map = textures[1];
    lastHex = '';
  }

  // `rain` runs 0 .. 1 with the rain or the dust storm: it dims the light and
  // closes in the haze. On Desert Dusk the storm pulls the haze in harder
  // and turns it the colour of blowing sand.
  function update(dusk, rain = 0) {
    followCourse();
    const d = clamp(dusk, 0, 1);
    const r = clamp(rain, 0, 1);
    const dust = pal.id === 'desert';

    const f = d * SKY_STAGES;
    const i = Math.min(SKY_STAGES - 1, Math.floor(f));
    const k = f - i;
    if (backMat.map !== textures[i]) backMat.map = textures[i];
    if (frontMat.map !== textures[i + 1]) frontMat.map = textures[i + 1];
    frontMat.opacity = k;
    front.visible = k > 0.002;

    hemi.color.copy(stopColor(pal.hemiSky, d));
    hemi.groundColor.copy(stopColor(pal.hemiGround, d));
    hemi.intensity = stopNum(HEMI_POWER, d) * (1 - 0.22 * r);
    sunLight.color.copy(stopColor(pal.sunLight, d));
    sunLight.intensity = stopNum(SUN_POWER, d) * (1 - (dust ? 0.64 : 0.5) * r);

    // Fog follows the horizon colour so far hills melt into the sky. A dust
    // storm pushes the fog closer and mixes in the sand colour.
    if (scene.fog) {
      scene.fog.color.copy(stopColor(pal.sky.hz, d));
      if (dust && r > 0) {
        scene.fog.color.lerp(stopColor(DUST_FOG, d), 0.82 * r);
        scene.fog.near = 45 - 24 * r;
        scene.fog.far = 275 - 140 * r;
      } else {
        scene.fog.near = 45 - 13 * r;
        scene.fog.far = 275 - 70 * r;
      }
      sheen.copy(scene.fog.color);
    }

    // A dust storm also dims and warms the painted sky, sun and mesas.
    if (dust && r > 0) backMat.color.copy(_b.setRGB(1, 1, 1)).lerp(stopColor(DUST_FOG, d), 0.6 * r);
    else backMat.color.setRGB(1, 1, 1);
    frontMat.color.copy(backMat.color);

    stopColor(pal.shade, d);
    const hex = _a.getHexString();
    if (hex !== lastHex) {
      tint.copy(_a);
      lastHex = hex;
    }
  }

  return { sky: group, tint, sheen, update };
}
