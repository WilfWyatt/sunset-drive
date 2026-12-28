import * as THREE from 'three';
import { ROAD_Y, ROAD_HALF, TRACK_LEN, VISIBLE, clamp, elevationAt, mod, sampleX } from './track.js';
import { weatherNow } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Wet road: smears of red tail-light glow on the rain-soaked tarmac  */
/* ------------------------------------------------------------------ */

const TAIL_RGB = [1.0, 0.13, 0.07]; // the red of the tail lamps

// A streak is built from rows of three vertices: dark edge, bright centre,
// dark edge. Each row is [z, half width, brightness], where z is the
// distance toward the camera: the light smears along the wet road from
// the lamp to the viewer.
const PLAYER_POOL = [
  [1.4, 1.15, 0.35],
  [1.85, 1.25, 0.82],
  [2.2, 1.22, 0.95],
  [2.6, 1.1, 0.68],
  [3.0, 0.95, 0.38],
  [3.45, 0.78, 0.13],
  [3.85, 0.6, 0],
];
const PLAYER_LAMP = [
  [1.45, 0.16, 0.5],
  [1.9, 0.2, 0.9],
  [2.25, 0.22, 1.0],
  [2.65, 0.24, 0.62],
  [3.05, 0.26, 0.28],
  [3.45, 0.26, 0.08],
  [3.8, 0.24, 0],
];
// Traffic streaks run from the car's rear to the point nearer the viewer
// where a lamp's mirror image sits. The first value is how far along that
// run the row lies, from the car (0) to the near end (1).
const TRAFFIC_ROWS = [
  [0, 0.34, 0.98],
  [0.14, 0.36, 0.86],
  [0.4, 0.4, 0.52],
  [0.72, 0.44, 0.22],
  [1, 0.46, 0],
];

// Builds one ribbon geometry from a list of { x, rows } streaks. The
// vertex colours hold the brightness profile; the positions stay free so
// the ribbon can be laid on the road again each frame.
function buildRibbon(specs) {
  const info = [];
  const idx = [];
  for (const { x, rows } of specs) {
    const start = info.length / 3;
    rows.forEach(([z, hw, a], i) => {
      for (let k = -1; k <= 1; k++) info.push(z, x + k * hw, k === 0 ? a : 0);
      if (i < rows.length - 1) {
        const v = start + i * 3;
        idx.push(v, v + 1, v + 4, v, v + 4, v + 3);
        idx.push(v + 1, v + 2, v + 5, v + 1, v + 5, v + 4);
      }
    });
  }
  const count = info.length / 3;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = info[i * 3 + 2];
    col[i * 3] = TAIL_RGB[0] * a;
    col[i * 3 + 1] = TAIL_RGB[1] * a;
    col[i * 3 + 2] = TAIL_RGB[2] * a;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return { geo, posAttr, info, count };
}

function ribbonMaterial() {
  return new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
}

// `traffic` must already be built. Returns { update }, which lays the
// reflections on the road for the camera-space view.
export function createWetRoad(scene, traffic) {
  const player = buildRibbon([
    { x: 0, rows: PLAYER_POOL },
    { x: -0.42, rows: PLAYER_LAMP },
    { x: 0.42, rows: PLAYER_LAMP },
  ]);
  const playerMat = ribbonMaterial();
  const playerMesh = new THREE.Mesh(player.geo, playerMat);
  playerMesh.frustumCulled = false;
  playerMesh.renderOrder = 3;
  playerMesh.visible = false;
  scene.add(playerMesh);

  const pool = [];
  for (const car of traffic.cars) {
    const lampX = car.halfW - 0.22;
    const r = buildRibbon([
      { x: -lampX, rows: TRAFFIC_ROWS },
      { x: lampX, rows: TRAFFIC_ROWS },
    ]);
    // Each car has its own material so its streaks can fade with the haze.
    const mat = ribbonMaterial();
    const mesh = new THREE.Mesh(r.geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.visible = false;
    scene.add(mesh);
    pool.push({ car, mesh, mat, posAttr: r.posAttr, info: r.info, count: r.count });
  }

  // pos is the car's place on the track, px its sideways offset in road
  // units. wet runs 0 .. 1 with the rain, night 0 .. 1 with the dusk, and
  // brake 0 .. 1 with the brake lamps. `fog` is the scene fog: the streaks
  // fade with the haze at the same rate as the cars they come from. Road
  // samples must be up to date. Live wetness comes from weather.js, so the
  // streaks grow in heavy rain, fade in a lull and stay off on dust. Snow
  // gives softer, dimmer streaks.
  function update(pos, px, wet, night, brake = 0, fog = null) {
    const base = elevationAt(pos);
    const w = weatherNow();
    const soaked = w.kind === 'dust' ? 0 : clamp(w.wet * (w.kind === 'snow' ? 0.6 : 1), 0, 1);

    // Your own tail lamps: a soft red pool and two streaks under the rear.
    const pAmp = soaked * Math.min(1, 0.38 * night + brake * (0.45 + 0.55 * night));
    const pOn = pAmp > 0.01;
    playerMesh.visible = pOn;
    playerMat.opacity = pAmp;
    if (pOn) {
      const a = player.posAttr.array;
      for (let i = 0; i < player.count; i++) {
        const z = player.info[i * 3];
        const d = -z;
        const o = i * 3;
        a[o] = px + sampleX(d) + player.info[o + 1];
        a[o + 1] = elevationAt(pos + d) - base + ROAD_Y + 0.022;
        a[o + 2] = z;
      }
      player.posAttr.needsUpdate = true;
    }

    // Traffic tail lamps: two red streaks, one per lamp, behind each car.
    // Each streak runs from the bumper toward the viewer to the mirror spot,
    // which sits nearer to the camera than the car does. The fog dims a car
    // as it drives into the haze, so its streaks dim at the same rate. The
    // smoothstep curve is the one three.js uses for linear fog.
    const tAmp = soaked * (0.24 + 0.62 * night);
    const fogNear = fog ? fog.near : 0;
    const fogFar = fog ? fog.far : 1e9;
    for (const r of pool) {
      const t = r.car;
      const d = mod(t.s - pos, TRACK_LEN);
      const k = clamp((d - fogNear) / (fogFar - fogNear), 0, 1);
      const amp = tAmp * (1 - k * k * (3 - 2 * k));
      const shown = amp > 0.01 && t.root.visible && d > t.halfLen + 1.2 && d < VISIBLE - 8;
      r.mesh.visible = shown;
      if (!shown) continue;
      r.mat.opacity = amp;
      const rear = d - t.halfLen;
      const mirror = Math.max(3.0, 0.78 * d - 1.6);
      const a = r.posAttr.array;
      for (let i = 0; i < r.count; i++) {
        const f = r.info[i * 3];
        const dd = rear + (mirror - rear) * f;
        const o = i * 3;
        a[o] = sampleX(dd) + (t.lane + t.laneKick) * ROAD_HALF + r.info[o + 1];
        a[o + 1] = elevationAt(pos + dd) - base + ROAD_Y + 0.022;
        a[o + 2] = -dd;
      }
      r.posAttr.needsUpdate = true;
    }
  }

  return { update };
}
