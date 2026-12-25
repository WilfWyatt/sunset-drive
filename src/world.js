import * as THREE from 'three';
import {
  TAU,
  mod,
  mulberry32,
  TRACK_LEN,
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
  VISIBLE,
  xs,
  ys,
  computeSamples,
  sampleX,
  elevationAt,
} from './track.js';

export const HAZE = 0xe2eef5;

/* ------------------------------------------------------------------ */
/*  Sky backdrop                                                       */
/* ------------------------------------------------------------------ */

function puff(g, x, y, rx, ry, a) {
  const gr = g.createRadialGradient(x, y - ry * 0.25, Math.min(rx, ry) * 0.15, x, y, Math.max(rx, ry));
  gr.addColorStop(0, `rgba(255,255,255,${a})`);
  gr.addColorStop(0.62, `rgba(255,255,255,${a * 0.72})`);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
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

function drawCloud(g, x, y, s) {
  for (const [dx, dy, rx, ry] of CLOUD_PARTS) puff(g, x + dx * s, y + dy * s, rx * s, ry * s, 0.92);
}

function drawRidge(g, baseY, amp, freq, phase, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, baseY + 6);
  for (let x = 0; x <= 1024; x += 4) {
    const u = x / 1024;
    const a = Math.abs(Math.sin(u * freq * Math.PI + phase));
    const b = 0.72 + 0.28 * Math.sin(u * 5.3 * Math.PI + phase * 1.9);
    g.lineTo(x, baseY - amp * (0.3 + 0.7 * a) * b);
  }
  g.lineTo(1024, baseY + 6);
  g.closePath();
  g.fill();
}

function makeSkyTexture() {
  const W = 1024;
  const H = 552;
  const HZ = 276; // eye level sits on this line
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  const grad = g.createLinearGradient(0, 0, 0, HZ);
  grad.addColorStop(0, '#2461b8');
  grad.addColorStop(0.45, '#4f8fd8');
  grad.addColorStop(0.82, '#a5cbee');
  grad.addColorStop(1, '#e2eef5');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, HZ);
  g.fillStyle = '#e2eef5';
  g.fillRect(0, HZ, W, H - HZ);

  // Low sun with a warm glow.
  const sx = 588;
  const sy = 236;
  const glow = g.createRadialGradient(sx, sy, 4, sx, sy, 130);
  glow.addColorStop(0, 'rgba(255, 248, 224, 1)');
  glow.addColorStop(0.18, 'rgba(255, 232, 172, 0.92)');
  glow.addColorStop(0.5, 'rgba(255, 214, 150, 0.3)');
  glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.beginPath();
  g.arc(sx, sy, 25, 0, TAU);
  g.fillStyle = '#fff7e2';
  g.fill();

  drawCloud(g, 360, 122, 0.9);
  drawCloud(g, 512, 78, 1.05);
  drawCloud(g, 692, 166, 0.72);
  drawCloud(g, 470, 206, 0.5);

  drawRidge(g, HZ, 46, 7.2, 0.9, '#b6d2e5');
  drawRidge(g, HZ, 25, 12.5, 2.4, '#9dc0cf');

  // Soft haze over the feet of the hills.
  const haze = g.createLinearGradient(0, HZ - 26, 0, HZ + 4);
  haze.addColorStop(0, 'rgba(226, 238, 245, 0)');
  haze.addColorStop(1, 'rgba(226, 238, 245, 1)');
  g.fillStyle = haze;
  g.fillRect(0, HZ - 26, W, 30);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildSky(scene) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 1400),
    new THREE.MeshBasicMaterial({ map: makeSkyTexture(), fog: false, depthWrite: false })
  );
  mesh.position.z = -760;
  mesh.renderOrder = -10;
  group.add(mesh);
  scene.add(group);
  return group;
}

/* ------------------------------------------------------------------ */
/*  Ground ribbon                                                      */
/* ------------------------------------------------------------------ */

function makeGrassTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#67a34f';
  g.fillRect(0, 0, S, S);
  const r = mulberry32(4242);
  const greens = ['#5b9646', '#73ad57', '#7fb95d', '#629d4a', '#88c063', '#569042'];
  for (let i = 0; i < 430; i++) {
    const x = r() * S;
    const y = r() * S;
    const rx = 1 + r() * 2.2;
    const ry = 2 + r() * 4.5;
    const tilt = (r() - 0.5) * 0.6;
    g.fillStyle = greens[(r() * greens.length) | 0];
    g.globalAlpha = 0.26 + r() * 0.34;
    // Draw each stroke nine times so the tile repeats without a seam.
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, tilt, 0, TAU);
        g.fill();
      }
    }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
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

  const tex = makeGrassTexture();
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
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

  return function update(pos) {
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
  };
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

function buildRoad(scene) {
  const quadCount = SCOUNT - 1;
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(quadCount * 30 * 3);
  const colArr = new Float32Array(quadCount * 30 * 3);
  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colArr, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);

  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.frustumCulled = false;
  scene.add(mesh);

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

  return function update(pos) {
    o = 0;
    for (let k = 0; k < quadCount; k++) {
      const j = J0 + k;
      const g = Math.floor(pos / SEG_LEN) + j;
      const even = mod(g, 2) === 0;
      const dashOn = mod(g, 4) < 2;
      const roadC = even ? COL.asphA : COL.asphB;
      const rumbleC = even ? COL.rumbleA : COL.white;
      const z0 = -j * SEG_LEN;
      const z1 = -(j + 1) * SEG_LEN;
      const xa = xs[k];
      const xb = xs[k + 1];
      const ya = ys[k] + ROAD_Y;
      const yb = ys[k + 1] + ROAD_Y;

      for (let strip = 0; strip < 5; strip++) {
        let c = roadC;
        if (strip === 0 || strip === 4) c = rumbleC;
        else if (strip === 2 && dashOn) c = COL.white;
        const xl0 = xa + COLS[strip];
        const xr0 = xa + COLS[strip + 1];
        const xl1 = xb + COLS[strip];
        const xr1 = xb + COLS[strip + 1];

        put(xl0, ya, z0, c);
        put(xr0, ya, z0, c);
        put(xr1, yb, z1, c);
        put(xl0, ya, z0, c);
        put(xr1, yb, z1, c);
        put(xl1, yb, z1, c);
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  };
}

/* ------------------------------------------------------------------ */
/*  Roadside trees                                                     */
/* ------------------------------------------------------------------ */

function buildTrees(scene) {
  const r = mulberry32(99173);
  const items = [];
  let s = 24;
  while (s < TRACK_LEN - 12) {
    for (const side of [-1, 1]) {
      if (r() < 0.16) continue;
      items.push({
        s: mod(s + (r() - 0.5) * 9, TRACK_LEN),
        side,
        lat: ROAD_HALF + SHOULDER + 2.4 + Math.pow(r(), 1.6) * 26,
        scale: 0.85 + r() * 0.8,
        pine: r() < 0.42,
        rot: r() * TAU,
        tone: r(),
      });
    }
    s += 12 + r() * 15;
  }
  const rounds = items.filter((t) => !t.pine);
  const pines = items.filter((t) => t.pine);

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.33, 2.3, 6);
  trunkGeo.translate(0, 1.15, 0);
  const trunkMesh = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshLambertMaterial({ color: 0x7b5233, flatShading: true }),
    items.length
  );

  const roundGeo = new THREE.IcosahedronGeometry(1.5, 1);
  roundGeo.translate(0, 3.4, 0);
  const roundMesh = new THREE.InstancedMesh(
    roundGeo,
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    Math.max(1, rounds.length)
  );
  roundMesh.frustumCulled = false;
  roundMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(roundMesh);

  const pineGeo = new THREE.ConeGeometry(1.35, 3.6, 7);
  pineGeo.translate(0, 3.3, 0);
  const pineMesh = new THREE.InstancedMesh(
    pineGeo,
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    Math.max(1, pines.length)
  );
  pineMesh.frustumCulled = false;
  pineMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(pineMesh);

  const roundPal = ['#3c8a42', '#4f9f4b', '#68b456', '#2f7c3d', '#7dbf5b', '#57a84e'].map(
    (c) => new THREE.Color(c)
  );
  const pinePal = ['#2c7a46', '#37894e', '#236a3d', '#419455'].map((c) => new THREE.Color(c));
  rounds.forEach((t, i) => {
    roundMesh.setColorAt(i, roundPal[Math.floor(t.tone * roundPal.length)]);
    t.leafMesh = roundMesh;
    t.leafIndex = i;
  });
  pines.forEach((t, i) => {
    pineMesh.setColorAt(i, pinePal[Math.floor(t.tone * pinePal.length)]);
    t.leafMesh = pineMesh;
    t.leafIndex = i;
  });
  if (roundMesh.instanceColor) roundMesh.instanceColor.needsUpdate = true;
  if (pineMesh.instanceColor) pineMesh.instanceColor.needsUpdate = true;

  trunkMesh.frustumCulled = false;
  trunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(trunkMesh);

  const dummy = new THREE.Object3D();
  dummy.position.set(0, -500, 0);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  const hidden = dummy.matrix;

  return function update(pos) {
    const baseY = elevationAt(pos);
    for (let i = 0; i < items.length; i++) {
      const t = items[i];
      const d = mod(t.s - pos, TRACK_LEN);
      let m = hidden;
      if (d <= VISIBLE) {
        dummy.position.set(sampleX(d) + t.side * t.lat, elevationAt(t.s) - baseY + GROUND_Y, -d);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        m = dummy.matrix;
      }
      trunkMesh.setMatrixAt(i, m);
      t.leafMesh.setMatrixAt(t.leafIndex, m);
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    roundMesh.instanceMatrix.needsUpdate = true;
    pineMesh.instanceMatrix.needsUpdate = true;
  };
}

/* ------------------------------------------------------------------ */
/*  World                                                              */
/* ------------------------------------------------------------------ */

export function buildWorld(scene, renderer) {
  const sky = buildSky(scene);
  const updateRoad = buildRoad(scene);
  const updateGround = buildGround(scene, renderer);
  const updateTrees = buildTrees(scene);

  return {
    sky,
    update(pos) {
      computeSamples(pos);
      updateRoad(pos);
      updateGround(pos);
      updateTrees(pos);
    },
  };
}
