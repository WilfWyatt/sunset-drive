import * as THREE from 'three';
import {
  clamp,
  mod,
  mulberry32,
  SEG_LEN,
  ROAD_HALF,
  SHOULDER,
  DASH_HALF,
  ROAD_Y,
  GROUND_HALF,
  GROUND_TILE,
  GROUND_Y,
  J0,
  SCOUNT,
  xs,
  ys,
  activeCourse,
  computeSamples,
  zoneOf,
} from './track.js';
import { buildJunctions } from './junctions.js';
import { buildScenery } from './scenery.js';
import { weatherNow } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Ground ribbon                                                      */
/* ------------------------------------------------------------------ */

// The grass is a 32 x 32 pixel-art tile: each texel is one hard block of
// solid colour, and nearest-neighbour filtering keeps those blocks sharp.
// One tile covers GROUND_TILE world units, so a grass pixel is about the
// same size as a pixel of the trees and bushes.
function makeGrassTexture() {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#67a34f';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(4242);
  // Pixels wrap around the tile edge, so the tile repeats without a seam.
  const put = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(mod(x, S), mod(y, S), 1, 1);
  };
  // Light and shade patches give the field larger shapes than one pixel.
  for (let i = 0; i < 7; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const light = r() < 0.5;
    const col = light ? '#6fab55' : '#5f9d4a';
    put(x, y, col);
    put(x + 1, y, col);
    put(x + 2, y, col);
    put(x, y + 1, col);
    put(x + 1, y + 1, col);
  }
  // Tufts: a dark clump with a pair of lighter blades on top.
  for (let i = 0; i < 10; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    put(x, y, '#559140');
    put(x + 1, y, '#5d9a48');
    put(x, y + 1, '#4c8539');
    put(x + 1, y + 1, '#559140');
    put(x, y - 1, '#73ad57');
    put(x + 1, y - 1, '#84bd60');
    put(x + 1, y - 2, '#84bd60');
  }
  // Short blades and single flecks scatter over the rest of the tile.
  for (let i = 0; i < 24; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const light = r() < 0.5;
    put(x, y, light ? '#73ad57' : '#5d9a48');
    put(x, y - 1, light ? '#84bd60' : '#559140');
  }
  for (let i = 0; i < 36; i++) {
    put((r() * S) | 0, (r() * S) | 0, r() < 0.5 ? '#6fab55' : '#61a04c');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}

// Desert sand: the same 32 x 32 crisp tile, in warm sand colours. Light and
// dark patches, short wind ripples, small pebbles and bright grains repeat
// without a seam.
function makeSandTexture() {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#e3b97a';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(5151);
  const put = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(mod(x, S), mod(y, S), 1, 1);
  };
  // Soft patches of lighter and darker sand.
  for (let i = 0; i < 8; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const col = r() < 0.5 ? '#ecc488' : '#d7ab6c';
    put(x, y, col);
    put(x + 1, y, col);
    put(x + 2, y, col);
    put(x, y + 1, col);
    put(x + 1, y + 1, col);
    put(x + 2, y + 1, col);
  }
  // Wind ripples: short wavy lines, lighter on the crest and darker below.
  for (let i = 0; i < 9; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const len = 4 + ((r() * 4) | 0);
    const light = r() < 0.5;
    for (let k = 0; k < len; k++) {
      const yy = y + (k % 3 === 1 ? 1 : 0);
      put(x + k, yy, light ? '#efd096' : '#cfa264');
      put(x + k, yy + 1, light ? '#d9ad6e' : '#c2955a');
    }
  }
  // Pebbles: a dark two-pixel stone with a light pixel above it.
  for (let i = 0; i < 5; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    put(x, y, '#b08c60');
    put(x + 1, y, '#967650');
    put(x, y + 1, '#8a6c48');
    put(x, y - 1, '#f0d29c');
  }
  // Single grains scatter over the rest of the tile.
  for (let i = 0; i < 46; i++) {
    const pick = r();
    put((r() * S) | 0, (r() * S) | 0, pick < 0.4 ? '#ecc488' : pick < 0.75 ? '#d7ab6c' : '#f2d59e');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}

// Forest floor: a mossy, needle-strewn tile for Forest Road.
function makeForestTexture() {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#587245';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(6161);
  const put = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(mod(x, S), mod(y, S), 1, 1);
  };
  // Soft moss patches.
  for (let i = 0; i < 9; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const col = r() < 0.5 ? '#648252' : '#4c673c';
    put(x, y, col);
    put(x + 1, y, col);
    put(x + 2, y, col);
    put(x, y + 1, col);
    put(x + 1, y + 1, col);
  }
  // Drifts of fallen pine needles.
  const needles = ['#7c6842', '#8d784e', '#6b5a3a', '#9a8354'];
  for (let i = 0; i < 16; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const len = 3 + ((r() * 3) | 0);
    const col = needles[(r() * needles.length) | 0];
    for (let k = 0; k < len; k++) put(x + k, y + (k % 2), col);
  }
  // Dark twigs and flecks.
  for (let i = 0; i < 9; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    put(x, y, '#3d4f34');
    put(x + 1, y + (r() < 0.5 ? 1 : -1), '#3d4f34');
  }
  for (let i = 0; i < 24; i++) {
    const pick = r();
    put((r() * S) | 0, (r() * S) | 0, pick < 0.35 ? '#6f8a55' : pick < 0.65 ? '#7e9a5e' : pick < 0.85 ? '#a08a58' : '#485d3b');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}

// Tundra snow: pale snow, soft drifts, wind crust and a few bare stones.
function makeTundraTexture() {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#e2ebf2';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(7272);
  const put = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(mod(x, S), mod(y, S), 1, 1);
  };
  // Soft snow drifts.
  for (let i = 0; i < 10; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const col = r() < 0.5 ? '#d3e0ea' : '#eff5f9';
    put(x, y, col);
    put(x + 1, y, col);
    put(x + 2, y, col);
    put(x, y + 1, col);
    put(x + 1, y + 1, col);
  }
  // Wind crust ripples: short pale crests with a shaded side.
  for (let i = 0; i < 9; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const len = 4 + ((r() * 5) | 0);
    for (let k = 0; k < len; k++) {
      const yy = y + (k % 3 === 1 ? 1 : 0);
      put(x + k, yy, '#f7fafc');
      put(x + k, yy + 1, '#c7d8e4');
    }
  }
  // Bare stones and moss showing through the snow.
  for (let i = 0; i < 7; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const stone = r() < 0.5;
    put(x, y, stone ? '#96a08f' : '#8b9a7d');
    put(x + 1, y, stone ? '#849081' : '#7c8a70');
    put(x, y - 1, '#f4f8fb');
  }
  // Bright grains and soft blue shadows.
  for (let i = 0; i < 42; i++) {
    const pick = r();
    put((r() * S) | 0, (r() * S) | 0, pick < 0.45 ? '#f5f9fc' : pick < 0.8 ? '#d7e4ed' : '#c2d6e4');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}

// Autumn Valley floor: dry gold-green grass under fallen maple leaves,
// twigs and pale seed heads.
function makeAutumnTexture() {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#9a8a4a';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(8383);
  const put = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(mod(x, S), mod(y, S), 1, 1);
  };
  // Dry grass patches.
  for (let i = 0; i < 9; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const col = r() < 0.5 ? '#a69654' : '#8a7a40';
    put(x, y, col);
    put(x + 1, y, col);
    put(x + 2, y, col);
    put(x, y + 1, col);
    put(x + 1, y + 1, col);
  }
  // Fallen leaves in red, orange and gold, a few with a darker centre vein.
  const leaves = ['#d4622a', '#e88532', '#c0471f', '#f2b84c', '#a83a1e'];
  for (let i = 0; i < 44; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const col = leaves[(r() * leaves.length) | 0];
    put(x, y, col);
    put(x + 1, y, col);
    if (r() < 0.4) put(x, y + 1, col);
    if (r() < 0.25) put(x + 1, y + 1, '#8a3a18');
  }
  // Twigs and pale grass blades.
  for (let i = 0; i < 8; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    put(x, y, '#5f4a26');
    put(x + 1, y + (r() < 0.5 ? 1 : -1), '#5f4a26');
  }
  for (let i = 0; i < 20; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    put(x, y, r() < 0.5 ? '#b8aa64' : '#7c6f3a');
    put(x, y - 1, '#c7ba76');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}

function buildGround(scene, renderer) {
  const quadCount = SCOUNT - 1;
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(quadCount * 6 * 3);
  const uvArr = new Float32Array(quadCount * 6 * 2);
  const norArr = new Float32Array(quadCount * 6 * 3);
  for (let i = 0; i < quadCount * 6; i++) norArr[i * 3 + 1] = 1;

  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const uvAttr = new THREE.BufferAttribute(uvArr, 2).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(norArr, 3));

  // The ground tiles are made once; setCourse swaps the map on the one mesh.
  const grassTex = makeGrassTexture();
  const sandTex = makeSandTexture();
  const forestTex = makeForestTexture();
  const snowTex = makeTundraTexture();
  const autumnTex = makeAutumnTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: grassTex });

  const mesh = new THREE.Mesh(geo, groundMat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const uL = -GROUND_HALF / GROUND_TILE;
  const uR = GROUND_HALF / GROUND_TILE;

  let p = 0;
  let v = 0;
  const put = (x, y, z, u, vv) => {
    posArr[p] = x;
    posArr[p + 1] = y;
    posArr[p + 2] = z;
    p += 3;
    uvArr[v] = u;
    uvArr[v + 1] = vv;
    v += 2;
  };

  function update(pos) {
    p = 0;
    v = 0;
    for (let k = 0; k < quadCount; k++) {
      const j = J0 + k;
      const s0 = pos + j * SEG_LEN;
      const s1 = s0 + SEG_LEN;
      const xa = xs[k];
      const xb = xs[k + 1];
      const ya = ys[k] + GROUND_Y;
      const yb = ys[k + 1] + GROUND_Y;
      const z0 = -j * SEG_LEN;
      const z1 = -(j + 1) * SEG_LEN;
      const va = s0 / GROUND_TILE;
      const vb = s1 / GROUND_TILE;

      put(xa - GROUND_HALF, ya, z0, uL, va);
      put(xa + GROUND_HALF, ya, z0, uR, va);
      put(xb + GROUND_HALF, yb, z1, uR, vb);
      put(xa - GROUND_HALF, ya, z0, uL, va);
      put(xb + GROUND_HALF, yb, z1, uR, vb);
      put(xb - GROUND_HALF, yb, z1, uL, vb);
    }
    posAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
  }

  // Grass for Sunset Hills, sand for Desert Dusk, forest floor for Forest
  // Road, snow for Frozen Tundra and leaf litter for Autumn Valley.
  function setCourse(id) {
    const zone = zoneOf(id);
    const tex =
      zone === 'desert' ? sandTex : zone === 'forest' ? forestTex : zone === 'tundra' ? snowTex : zone === 'autumn' ? autumnTex : grassTex;
    if (groundMat.map !== tex) {
      groundMat.map = tex;
      groundMat.needsUpdate = true;
    }
  }

  return { update, setCourse };
}

/* ------------------------------------------------------------------ */
/*  Road ribbon                                                        */
/* ------------------------------------------------------------------ */

const COL = {
  asphA: new THREE.Color('#4b5160'),
  asphB: new THREE.Color('#414755'),
  rumbleA: new THREE.Color('#e3432e'),
  white: new THREE.Color('#f7f2e8'),
};

const COLS = [
  -ROAD_HALF - SHOULDER,
  -ROAD_HALF,
  -DASH_HALF,
  DASH_HALF,
  ROAD_HALF,
  ROAD_HALF + SHOULDER,
];

// Wet tarmac is darker and a little cooler than dry tarmac. Wet paint stays
// bright but a touch dimmer.
const WET = {
  asphA: new THREE.Color('#272c37'),
  asphB: new THREE.Color('#222731'),
  rumbleA: new THREE.Color('#b63a28'),
  white: new THREE.Color('#c8c5be'),
};

// How strongly each road column mirrors the sky: the middle of the road
// shines most, the grass shoulder least.
const SPAN = ROAD_HALF + SHOULDER;
const MIRROR = COLS.map((x) => 1 - 0.55 * Math.min(1, Math.abs(x) / SPAN) ** 2);
// Where each road column sits across the tarmac tile, 0 .. 1.
const U = COLS.map((x) => (x + SPAN) / (2 * SPAN));
// The road tile is 32 x 32 pixels over the full road width, so one tarmac
// pixel is square and about 0.33 world units wide. The tile repeats every
// ROAD_TEX_PERIOD units along the road.
const ROAD_TEX_PERIOD = SPAN * 2;

// The tarmac tile is white with darker pixels, so it multiplies the strip
// colours and leaves the dusk tint, the wet tarmac colour and the sky
// sheen exactly as the vertex colours set them.
function makeRoadTexture() {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#f3f4f7';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(7319);
  const put = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(mod(x, S), mod(y, S), 1, 1);
  };
  // Grain: single specks and small clumps of two pixels. A few cool and
  // warm pixels keep the tarmac from looking like plain grey noise.
  const tones = ['#e6e8ef', '#eceef4', '#f8f9fb', '#e0e3ea', '#eeebe6', '#e7e3dc', '#ffffff'];
  for (let i = 0; i < 26; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    const col = tones[(r() * tones.length) | 0];
    put(x, y, col);
    put(x + 1, y, tones[(r() * tones.length) | 0]);
    if (r() < 0.4) put(x, y + 1, tones[(r() * tones.length) | 0]);
  }
  for (let i = 0; i < 170; i++) {
    put((r() * S) | 0, (r() * S) | 0, tones[(r() * tones.length) | 0]);
  }
  // A few chips of aggregate: a small dark square with a light pixel beside it.
  for (let i = 0; i < 7; i++) {
    const x = (r() * S) | 0;
    const y = (r() * S) | 0;
    put(x, y, '#d9dce6');
    put(x + 1, y, '#d9dce6');
    put(x, y + 1, '#d9dce6');
    put(x + 1, y + 1, '#ffffff');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}

// Road colours shared by the main road and the side roads at junctions.
// The road is not lit by the scene lights, so the dusk shade and the live
// wetness from weather.js are applied to the colours directly.
const RC = {
  asphA: new THREE.Color(),
  asphB: new THREE.Color(),
  rumble: new THREE.Color(),
  white: new THREE.Color(),
  sheen: new THREE.Color(0, 0, 0),
};

// `wet` runs 0 .. 1 with the live rain or snow. `sheen` is the sky colour
// the wet road mirrors near the horizon; without it the road only darkens.
function setRoadColors(tint, wet, sheen) {
  RC.asphA.copy(COL.asphA).lerp(WET.asphA, wet).multiply(tint);
  RC.asphB.copy(COL.asphB).lerp(WET.asphB, wet).multiply(tint);
  RC.rumble.copy(COL.rumbleA).lerp(WET.rumbleA, wet).multiply(tint);
  RC.white.copy(COL.white).lerp(WET.white, wet).multiply(tint);
  if (sheen) RC.sheen.copy(sheen).multiplyScalar(wet);
  else RC.sheen.setRGB(0, 0, 0);
}

function buildRoad(scene, material) {
  const quadCount = SCOUNT - 1;
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(quadCount * 30 * 3);
  const colArr = new Float32Array(quadCount * 30 * 3);
  const uvArr = new Float32Array(quadCount * 30 * 2);
  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colArr, 3).setUsage(THREE.DynamicDrawUsage);
  const uvAttr = new THREE.BufferAttribute(uvArr, 2).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('uv', uvAttr);

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let o = 0;
  let uo = 0;
  const put = (x, y, z, c, sk, u, v) => {
    posArr[o] = x;
    posArr[o + 1] = y;
    posArr[o + 2] = z;
    colArr[o] = c.r + RC.sheen.r * sk;
    colArr[o + 1] = c.g + RC.sheen.g * sk;
    colArr[o + 2] = c.b + RC.sheen.b * sk;
    uvArr[uo] = u;
    uvArr[uo + 1] = v;
    o += 3;
    uo += 2;
  };

  // Road colours must already be set for the frame with setRoadColors.
  return function update(pos) {
    o = 0;
    uo = 0;
    for (let k = 0; k < quadCount; k++) {
      const j = J0 + k;
      const g = Math.floor(pos / SEG_LEN) + j;
      const even = mod(g, 2) === 0;
      const dashOn = mod(g, 4) < 2;
      const roadC = even ? RC.asphA : RC.asphB;
      const rumbleC = even ? RC.rumble : RC.white;
      const z0 = -j * SEG_LEN;
      const z1 = -(j + 1) * SEG_LEN;
      const xa = xs[k];
      const xb = xs[k + 1];
      const ya = ys[k] + ROAD_Y;
      const yb = ys[k + 1] + ROAD_Y;
      // The tile stays fixed to the track, so it slides past with the car.
      const v0 = (pos + j * SEG_LEN) / ROAD_TEX_PERIOD;
      const v1 = v0 + SEG_LEN / ROAD_TEX_PERIOD;
      // The wet sheen grows with distance, toward the horizon.
      const far = clamp((j * SEG_LEN - 1.5) / 110, 0, 1);
      const sk = far * far * 0.5;

      for (let strip = 0; strip < 5; strip++) {
        let c = roadC;
        if (strip === 0 || strip === 4) c = rumbleC;
        else if (strip === 2 && dashOn) c = RC.white;
        const xl0 = xa + COLS[strip];
        const xr0 = xa + COLS[strip + 1];
        const xl1 = xb + COLS[strip];
        const xr1 = xb + COLS[strip + 1];
        const edge = strip === 0 || strip === 4;
        const kl = edge ? 0 : sk * MIRROR[strip];
        const kr = edge ? 0 : sk * MIRROR[strip + 1];

        put(xl0, ya, z0, c, kl, U[strip], v0);
        put(xr0, ya, z0, c, kr, U[strip + 1], v0);
        put(xr1, yb, z1, c, kr, U[strip + 1], v1);
        put(xl0, ya, z0, c, kl, U[strip], v0);
        put(xr1, yb, z1, c, kr, U[strip + 1], v1);
        put(xl1, yb, z1, c, kl, U[strip], v1);
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
  };
}

/* ------------------------------------------------------------------ */
/*  World                                                              */
/* ------------------------------------------------------------------ */

// `tint` is the dusk colour multiplier for the road, barriers and sprites.
// `wet` runs 0 .. 1 with the rain on Sunset Hills; Desert Dusk is a dry road,
// so wet is ignored there. `sheen` is the sky colour the wet road mirrors
// near the horizon.
export function buildWorld(scene, renderer) {
  const roadMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: makeRoadTexture() });
  // The junction overlay sits above the kerb it covers, even far away.
  const junctionMat = roadMat.clone();
  junctionMat.polygonOffset = true;
  junctionMat.polygonOffsetFactor = -2;
  junctionMat.polygonOffsetUnits = -2;
  const updateRoad = buildRoad(scene, roadMat);
  const updateJunctions = buildJunctions(scene, junctionMat, { RC, SPAN, ROAD_TEX_PERIOD });
  const ground = buildGround(scene, renderer);
  const scenery = buildScenery(scene);
  let courseId = '';

  // The menu selects the course on the track; the ground tile and the
  // roadside scenery follow the active course.
  function followCourse() {
    const id = activeCourse().id;
    if (id === courseId) return;
    courseId = id;
    ground.setCourse(id);
    scenery.setCourse(id);
  }

  return {
    update(pos, tint, wet = 0, sheen = null) {
      followCourse();
      computeSamples(pos);
      // The live wetness comes from weather.js, so the road darkens in a
      // shower, dries a little in a lull and stays dry in a dust storm.
      const w = weatherNow();
      const wetNow = w.kind === 'dust' ? 0 : clamp(w.wet, 0, 1);
      setRoadColors(tint, wetNow, sheen);
      updateRoad(pos);
      updateJunctions(pos);
      ground.update(pos);
      scenery.update(pos, tint);
    },
  };
}
