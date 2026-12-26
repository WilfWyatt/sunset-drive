import * as THREE from 'three';
import { TRACK_LEN, ROAD_HALF, ROAD_Y, VISIBLE, mod, elevationAt, sampleX } from './track.js';

/* ------------------------------------------------------------------ */
/*  Sprint checkpoint gates                                            */
/* ------------------------------------------------------------------ */

// Pixel-art gantry: two striped posts and a banner that reads CHECKPOINT.
// Gates sit at fixed points on the loop, one every `gap` road units.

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
};

function makeBannerTexture() {
  const W = 128;
  const H = 16;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  // Centre panel: warm yellow with a light top edge and a dark lower edge.
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffd95e';
  g.fillRect(24, 0, 80, 1);
  g.fillStyle = '#c08a1a';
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
  const word = 'CHECKPOINT';
  let x = Math.floor((W - (word.length * 6 - 1)) / 2);
  const y0 = 4;
  g.fillStyle = INK;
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

export function buildGates(scene, gap) {
  const count = Math.round(TRACK_LEN / gap);
  const bannerMat = new THREE.MeshBasicMaterial({ map: makeBannerTexture(), side: THREE.DoubleSide });
  const postMat = new THREE.MeshBasicMaterial({ map: makePostTexture(), side: THREE.DoubleSide });

  const postH = 4.7;
  const postW = 0.45;
  const postX = ROAD_HALF + 0.62;
  const bannerW = postX * 2 + postW;
  const bannerH = (bannerW * 16) / 128;
  const bannerGeo = new THREE.PlaneGeometry(bannerW, bannerH);
  const postGeo = new THREE.PlaneGeometry(postW, postH);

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
    gates.push({ root, s: mod(gap * (i + 1), TRACK_LEN) });
  }

  return {
    // Put the gates on the road around the player. `on` is false outside Sprint.
    // `dist` is the run distance: while it is small, the car is still at the
    // start line, so the gate that stands there stays hidden.
    update(pos, tint, on = true, dist = 0) {
      if (!on) {
        for (const g of gates) g.root.visible = false;
        return;
      }
      bannerMat.color.copy(tint);
      postMat.color.copy(tint);
      const baseY = elevationAt(pos);
      for (const g of gates) {
        if (dist < 12 && (g.s < 1 || g.s > TRACK_LEN - 1)) {
          g.root.visible = false;
          continue;
        }
        const dd = mod(g.s - pos + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;
        if (dd > VISIBLE - 12 || dd < -9) {
          g.root.visible = false;
          continue;
        }
        const slope = (elevationAt(g.s + 1.8) - elevationAt(g.s - 1.8)) / 3.6;
        const ahead = Math.max(0, dd);
        const dx = (sampleX(ahead + 1.4) - sampleX(ahead - 1.4)) / 2.8;
        g.root.visible = true;
        g.root.position.set(sampleX(dd), elevationAt(g.s) - baseY + ROAD_Y + 0.008, -dd);
        g.root.rotation.set(Math.atan(slope), -Math.atan(dx), 0);
      }
    },
  };
}
