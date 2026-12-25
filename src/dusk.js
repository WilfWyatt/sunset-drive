import * as THREE from 'three';
import { TAU, clamp, mulberry32 } from './track.js';

/* ------------------------------------------------------------------ */
/*  Dusk: the sun drops from day to night as a run goes on             */
/* ------------------------------------------------------------------ */

export const HAZE = 0xe2eef5;

// How strongly the car lights, glow and headlight beams show.
// They come on around sunset and are at full strength by late dusk.
export function nightLevel(dusk) {
  return clamp((dusk - 0.28) / 0.5, 0, 1);
}

// Colour stops, keyed by run progress from day (0) to night (1).
const SKY = {
  top: [[0, '#2461b8'], [0.3, '#2c4b9c'], [0.55, '#3b347e'], [0.8, '#1c1e54'], [1, '#0d1332']],
  mid: [[0, '#4f8fd8'], [0.3, '#8a6fbc'], [0.55, '#c25f7a'], [0.8, '#3b2f6c'], [1, '#1a2252']],
  low: [[0, '#a5cbee'], [0.3, '#f7b26c'], [0.55, '#ff8248'], [0.8, '#8e4a70'], [1, '#303468']],
  hz: [[0, '#e2eef5'], [0.3, '#ffdca0'], [0.55, '#ffa15a'], [0.8, '#b5666e'], [1, '#4c4c7c']],
  sun: [[0, '#fff7e2'], [0.35, '#fff1c4'], [0.6, '#ffc474'], [0.85, '#ff8e54'], [1, '#ff8e54']],
  far: [[0, '#b6d2e5'], [0.3, '#dba78d'], [0.55, '#b66a6a'], [0.8, '#5c4678'], [1, '#252b5a']],
  near: [[0, '#9dc0cf'], [0.3, '#bb8d82'], [0.55, '#8e5663'], [0.8, '#403562'], [1, '#1b2148']],
  cloud: [[0, '#ffffff'], [0.3, '#ffead0'], [0.55, '#ffc2a2'], [0.8, '#b4809c'], [1, '#5a5a8c']],
};

// Warm glow around the sun, as red, green and blue values.
const GLOW = [
  [0, [255, 232, 172]],
  [0.35, [255, 196, 120]],
  [0.6, [255, 132, 70]],
  [0.8, [214, 96, 92]],
  [1, [130, 80, 120]],
];

// Fog follows the horizon colour so far hills melt into the sky.
const FOG = SKY.hz;

const HEMI_SKY = [[0, '#e9f4ff'], [0.3, '#ffe2c4'], [0.55, '#e8a07a'], [0.8, '#6d6fa8'], [1, '#4a5a8f']];
const HEMI_GROUND = [[0, '#6f9558'], [0.3, '#75654e'], [0.55, '#6a544c'], [0.8, '#3a3448'], [1, '#262838']];
const SUN_LIGHT = [[0, '#fff1dc'], [0.3, '#ffd9a6'], [0.55, '#ff9a5e'], [0.78, '#c06a7a'], [1, '#7f8ac8']];
const HEMI_POWER = [[0, 1.55], [0.3, 1.45], [0.55, 1.15], [0.8, 0.75], [1, 0.5]];
const SUN_POWER = [[0, 2.1], [0.3, 1.95], [0.55, 1.35], [0.78, 0.8], [1, 0.42]];

// Shade for surfaces that are not lit by the scene lights, such as the
// road ribbon, the barriers and the scenery sprites.
const SHADE = [[0, '#ffffff'], [0.3, '#fff0d2'], [0.55, '#d2a8a8'], [0.8, '#857fa8'], [1, '#666b9e']];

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

function makeSkyTexture(t) {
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
  const glow = stopRGB(GLOW, t);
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

  drawRidge(g, HORIZON, 46, 7.2, 0.9, cssHex(SKY.far, t));
  drawRidge(g, HORIZON, 25, 12.5, 2.4, cssHex(SKY.near, t));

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
  const textures = [];
  for (let i = 0; i <= SKY_STAGES; i++) textures.push(makeSkyTexture(i / SKY_STAGES));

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

  // `rain` runs 0 .. 1 with the rain: it dims the light and closes in the haze.
  function update(dusk, rain = 0) {
    const d = clamp(dusk, 0, 1);
    const r = clamp(rain, 0, 1);

    const f = d * SKY_STAGES;
    const i = Math.min(SKY_STAGES - 1, Math.floor(f));
    const k = f - i;
    if (backMat.map !== textures[i]) backMat.map = textures[i];
    if (frontMat.map !== textures[i + 1]) frontMat.map = textures[i + 1];
    frontMat.opacity = k;
    front.visible = k > 0.002;

    hemi.color.copy(stopColor(HEMI_SKY, d));
    hemi.groundColor.copy(stopColor(HEMI_GROUND, d));
    hemi.intensity = stopNum(HEMI_POWER, d) * (1 - 0.22 * r);
    sunLight.color.copy(stopColor(SUN_LIGHT, d));
    sunLight.intensity = stopNum(SUN_POWER, d) * (1 - 0.5 * r);

    if (scene.fog) {
      scene.fog.color.copy(stopColor(FOG, d));
      scene.fog.near = 45 - 13 * r;
      scene.fog.far = 275 - 70 * r;
      sheen.copy(scene.fog.color);
    }

    stopColor(SHADE, d);
    const hex = _a.getHexString();
    if (hex !== lastHex) {
      tint.copy(_a);
      lastHex = hex;
    }
  }

  return { sky: group, tint, sheen, update };
}
