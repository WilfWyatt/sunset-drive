import * as THREE from 'three';
import { TRACK_LEN, ROAD_HALF, ROAD_Y, VISIBLE, mod, elevationAt, sampleX } from './track.js';

/* ------------------------------------------------------------------ */
/*  Sprint checkpoint gates and the GT Race finish line                */
/* ------------------------------------------------------------------ */

// Pixel-art gantry: two striped posts and a banner that reads CHECKPOINT.
// Gates sit at fixed points on the loop, one every `gap` road units.
// The gate on the start line becomes the finish line in a GT Race: a red
// banner that reads FINISH, chequered posts and a chequered strip on the road.

const INK = '#1b2029';
const CREAM = '#f7f2e8';
const YELLOW = '#f2bf2c';
const RED = '#e3432e';

const FONT = {
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};

function makeBannerTexture(word) {
  const W = 128;
  const H = 16;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const finish = word === 'FINISH';
  const panel = finish ? RED : YELLOW;
  const light = finish ? '#ff6a4d' : '#ffd95e';
  const dark = finish ? '#b5341f' : '#c08a1a';
  const text = finish ? CREAM : INK;
  // Centre panel with a light top edge and a dark lower edge.
  g.fillStyle = panel;
  g.fillRect(0, 0, W, H);
  g.fillStyle = light;
  g.fillRect(24, 0, 80, 1);
  g.fillStyle = dark;
  g.fillRect(24, H - 1, 80, 1);
  // Chequered ends.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x >= 24 && x < 104) continue;
      const even = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0;
      g.fillStyle = even ? CREAM : INK;
      g.fillRect(x, y, 1, 1);
    }
  }
  // Title in a small block font.
  let x = Math.floor((W - (word.length * 6 - 1)) / 2);
  const y0 = 4;
  g.fillStyle = text;
  for (const ch of word) {
    const rows = FONT[ch];
    for (let r = 0; r < rows.length; r++) {
      for (let k = 0; k < 5; k++) {
        if (rows[r][k] === '1') g.fillRect(x + k, y0 + r, 1, 1);
      }
    }
    x += 6;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

function makePostTexture() {
  const W = 6;
  const H = 32;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  for (let y = 0; y < H; y++) {
    const red = Math.floor(y / 6) % 2 === 0;
    g.fillStyle = red ? RED : CREAM;
    g.fillRect(0, y, W, 1);
    g.fillStyle = INK;
    g.fillRect(0, y, 1, 1);
    g.fillRect(W - 1, y, 1, 1);
    g.fillStyle = red ? '#b5341f' : '#c9c2b5';
    g.fillRect(W - 2, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

// Chequered posts and the strip painted across the road for the finish line.
function makeCheckerTexture(w, h, cell) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const even = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
      g.fillStyle = even ? CREAM : INK;
      g.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

export function buildGates(scene, gap) {
  const count = Math.round(TRACK_LEN / gap);
  const bannerMat = new THREE.MeshBasicMaterial({ map: makeBannerTexture('CHECKPOINT'), side: THREE.DoubleSide });
  const postMat = new THREE.MeshBasicMaterial({ map: makePostTexture(), side: THREE.DoubleSide });
  const finishBannerMat = new THREE.MeshBasicMaterial({ map: makeBannerTexture('FINISH'), side: THREE.DoubleSide });
  const finishPostMat = new THREE.MeshBasicMaterial({ map: makeCheckerTexture(6, 32, 4), side: THREE.DoubleSide });
  const stripMat = new THREE.MeshBasicMaterial({ map: makeCheckerTexture(64, 16, 8), side: THREE.DoubleSide });
  stripMat.polygonOffset = true;
  stripMat.polygonOffsetFactor = -2;
  stripMat.polygonOffsetUnits = -2;

  const postH = 4.7;
  const postW = 0.45;
  const postX = ROAD_HALF + 0.62;
  const bannerW = postX * 2 + postW;
  const bannerH = (bannerW * 16) / 128;
  const bannerGeo = new THREE.PlaneGeometry(bannerW, bannerH);
  const postGeo = new THREE.PlaneGeometry(postW, postH);
  const stripW = ROAD_HALF * 2;
  const stripL = 2.0;
  const stripGeo = new THREE.PlaneGeometry(stripW, stripL);

  const gates = [];
  for (let i = 0; i < count; i++) {
    const root = new THREE.Group();
    const postL = new THREE.Mesh(postGeo, postMat);
    postL.position.set(-postX, postH / 2, 0);
    const postR = new THREE.Mesh(postGeo, postMat);
    postR.position.set(postX, postH / 2, 0);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, postH + bannerH / 2 - 0.2, 0);
    root.add(postL, postR, banner);
    root.visible = false;
    scene.add(root);

    // The gate on the start line also carries the finish line pieces.
    const s = mod(gap * (i + 1), TRACK_LEN);
    const onLine = s < 1 || s > TRACK_LEN - 1;
    let finishRoot = null;
    if (onLine) {
      finishRoot = new THREE.Group();
      const fPostL = new THREE.Mesh(postGeo, finishPostMat);
      fPostL.position.set(-postX, postH / 2, 0);
      const fPostR = new THREE.Mesh(postGeo, finishPostMat);
      fPostR.position.set(postX, postH / 2, 0);
      const fBanner = new THREE.Mesh(bannerGeo, finishBannerMat);
      fBanner.position.set(0, postH + bannerH / 2 - 0.2, 0);
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.012, 0);
      finishRoot.add(fPostL, fPostR, fBanner, strip);
      finishRoot.visible = false;
      scene.add(finishRoot);
    }
    gates.push({ root, finishRoot, s });
  }

  function place(root, s, pos, baseY) {
    const dd = mod(s - pos + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;
    if (dd > VISIBLE - 12 || dd < -9) return false;
    const slope = (elevationAt(s + 1.8) - elevationAt(s - 1.8)) / 3.6;
    const ahead = Math.max(0, dd);
    const dx = (sampleX(ahead + 1.4) - sampleX(ahead - 1.4)) / 2.8;
    root.position.set(sampleX(dd), elevationAt(s) - baseY + ROAD_Y + 0.008, -dd);
    root.rotation.set(Math.atan(slope), -Math.atan(dx), 0);
    return true;
  }

  return {
    // Put the gates on the road around the player. `on` is false outside a run.
    // `dist` is the run distance: while it is small, the car is still at the
    // start line, so the gate that stands there stays hidden. In a GT Race
    // (`race` is true) that gate shows the finish line, not a checkpoint.
    // Gates are laid out from the run start, so the car meets each gate at
    // the same distance step the run clock uses, even after a restart.
    update(pos, tint, on = true, dist = 0, race = false) {
      if (!on) {
        for (const g of gates) {
          g.root.visible = false;
          if (g.finishRoot) g.finishRoot.visible = false;
        }
        return;
      }
      bannerMat.color.copy(tint);
      postMat.color.copy(tint);
      finishBannerMat.color.copy(tint);
      finishPostMat.color.copy(tint);
      stripMat.color.copy(tint);
      const baseY = elevationAt(pos);
      const runStart = mod(pos - dist, TRACK_LEN);
      for (const g of gates) {
        const atStart = dist < 12 && g.s < 1;
        const showFinish = Boolean(race && g.finishRoot);
        const gs = mod(runStart + g.s, TRACK_LEN);
        g.root.visible = !atStart && !showFinish && place(g.root, gs, pos, baseY);
        if (g.finishRoot) {
          g.finishRoot.visible = !atStart && race && place(g.finishRoot, gs, pos, baseY);
        }
      }
    },
  };
}
