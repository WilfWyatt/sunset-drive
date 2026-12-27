import * as THREE from 'three';
import { TRACK_LEN, ROAD_HALF, ROAD_Y, SHOULDER, VISIBLE, mod, clamp, sampleX, elevationAt, activeCourse, COURSES, DEFAULT_COURSE } from './track.js';
import { createScenery } from './scenery.js';

/* ------------------------------------------------------------------ */
/*  World: sky, sea, road, ground, scenery, traffic and particles      */
/* ------------------------------------------------------------------ */

export const SPACING = 3.2; // metres between road steps
const BAY_COUNT = Math.ceil(TRACK_LEN / SPACING);
const BAY_LEN = TRACK_LEN / BAY_COUNT;
const DASH_COUNT = 64;
const LANE_W = 1.9; // metres between the two lane centres
const SHOULDER_W = SHOULDER;
const VERGE_W = 2.4;
const GROUND_W = 140; // the land each side of the centre line
const GROUND_STEP = 2;
const GROUND_ROWS = Math.ceil(TRACK_LEN / GROUND_STEP);
const RAIL_H = 0.62;
const SKY_Y = 260;
const SKY_R = 900;

function strip(geo, checks) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const id = ((i / 2) | 0) * SPACING;
    const z = -pos.getZ(i);
    const x = pos.getX(i);
    checks(id, x, z, c);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function elevation(id) {
  return elevationAt(mod(id, TRACK_LEN));
}

// Road, shoulder, kerb, rails, dashes and gates on the centre line.
function buildRoad(scene, env) {
  const total = BAY_COUNT * 2;
  const road = new THREE.PlaneGeometry(2, TRACK_LEN, 1, total);
  road.rotateX(-0.5 * Math.PI);
  const rp = road.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const id = ((i / 2) | 0) * BAY_LEN;
    rp.setX(i, sampleX(id) + rp.getX(i) * ROAD_HALF * 2);
    rp.setZ(i, -id);
    rp.setY(i, ROAD_Y + elevation(id));
  }

  const roadTex = env.roadTexture(ROAD_HALF * 2, TRACK_LEN, 128, 256);
  const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
  const roadMesh = new THREE.Mesh(road, roadMat);
  roadMesh.frustumCulled = false;
  scene.add(roadMesh);

  const laneLine = (x, count) => {
    const hw = 0.07;
    const g = new THREE.PlaneGeometry(hw * 2, count.length * 2, 1, count.length * 2);
    g.rotateX(-0.5 * Math.PI);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = Math.min(count.length - 1, (i / 4) | 0);
      const id = count[k];
      p.setX(i, sampleX(id) + p.getX(i));
      p.setZ(i, -id);
      p.setY(i, ROAD_Y + 0.025 + elevation(id));
    }
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xece6d8 }));
    m.frustumCulled = false;
    scene.add(m);
  };

  const kerbPut = (id, hw) => {
    const c = new THREE.Color();
    const k = Math.round(mod(id, TRACK_LEN) / 8) % 2;
    c.set(k ? 0xeec21f : 0xf4f1ea);
    return c;
  };

  const railPut = (id, hw) => {
    const c = new THREE.Color();
    const k = Math.round(mod(id, TRACK_LEN) / 12) % 2;
    c.set(k ? 0xd9d6cf : 0xc9c5bd);
    return c;
  };

  const lanePut = (id, hw) => {
    const c = new THREE.Color();
    c.set(0xf6f2ea);
    return c;
  };

  const kerbL = strip(new THREE.PlaneGeometry(VERGE_W, TRACK_LEN, 2, total), (id, x, z, c) => kerbPut(id, 0).toArray(c));
  const kerbLpos = kerbL.attributes.position;
  const kerbLcol = kerbL.attributes.color;
  for (let i = 0; i < kerbLpos.count; i++) {
    const id = ((i / 2) | 0) * BAY_LEN;
    kerbLpos.setX(i, sampleX(id) - ROAD_HALF - VERGE_W + kerbLpos.getX(i));
    kerbLpos.setZ(i, -id);
    kerbLpos.setY(i, ROAD_Y - 0.01 + elevation(id));
    const c = kerbPut(id, 0);
    kerbLcol.setXYZ(i, c.r, c.g, c.b);
  }
  kerbL.setAttribute('color', kerbLcol);

  const addStrip = (geo, mat, side, offset) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  // Left and right kerb strips, built by hand so the colour alternates by "block".
  const kerbGeo = new THREE.BufferGeometry();
  const kp = [];
  const kc = [];
  for (let i = 0; i < total; i++) {
    const id = i * BAY_LEN;
    const x0 = sampleX(mod(id, TRACK_LEN));
    const x1 = sampleX(mod(id + BAY_LEN, TRACK_LEN));
    const y0 = elevation(id);
    const y1 = elevation(id + BAY_LEN);
    const c0 = kerbPut(id);
    const c1 = kerbPut(id + BAY_LEN);
    // White stripe on the road edge.
    kp.push(x0 - ROAD_HALF, y0 + ROAD_Y + 0.01, -id, x0 - ROAD_HALF + 0.12, y0 + ROAD_Y + 0.01, -id);
    kc.push(1, 1, 1, 1, 1, 1);
    const ax = x0 - ROAD_HALF - 0.12;
    const bx = x0 - ROAD_HALF - SHOULDER_W;
    kp.push(ax, y0 + ROAD_Y - 0.02, -id, bx, y0 + ROAD_Y - 0.02, -id);
    kc.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b);
    kp.push(x0 + ROAD_HALF, y0 + ROAD_Y + 0.01, -id, x0 + ROAD_HALF - 0.12, y0 + ROAD_Y + 0.01, -id);
    kc.push(1, 1, 1, 1, 1, 1);
    kp.push(x0 + ROAD_HALF + 0.12, y0 + ROAD_Y - 0.02, -id, x0 + ROAD_HALF + SHOULDER_W, y0 + ROAD_Y - 0.02, -id);
    kc.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b);
  }

  return { roadMesh, roadMat, roadTex };
}

/* ------------------------------------------------------------------ */
/*  The big builder                                                    */
/* ------------------------------------------------------------------ */

export function buildWorld(scene, env, { onProgress } = {}) {
  const step = (label, fn, a, b) => {
    if (onProgress) onProgress(label);
    const r = fn ? fn(a, b) : null;
    return r;
  };

  return null;
}
