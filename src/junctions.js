import * as THREE from 'three';
import {
  clamp,
  mod,
  SEG_LEN,
  ROAD_HALF,
  SHOULDER,
  DASH_HALF,
  ROAD_Y,
  JUNCTION_LEN,
  JUNCTION_FILLET,
  TRACK_LEN,
  VISIBLE,
  activeCourse,
  sampleX,
  elevationAt,
} from './track.js';

/* ------------------------------------------------------------------ */
/*  Junctions: side roads at T junctions and crossroads               */
/* ------------------------------------------------------------------ */

// Side roads use the same road as the main road: the same tarmac tile,
// live road colours, red and white kerbs, centre dashes and sheen. Each
// arm joins the main road through a rounded mouth (a fillet cut into the
// road edge), with a double broken give-way line on the lane that comes
// up to the main road. The overlay sits just above the main road, and the
// polygon offset on its material keeps it on top of the kerb it covers.
// The main road stays the race line; the side roads are scenery.
const JUNCTION_MAX_ARMS = 6;
const JUNCTION_QUADS = 140;
const JUNCTION_EPS = 0.012;
const ARC_STEPS = 5; // tarmac fillet pieces per corner
const KERB_STEPS = 4; // kerb blocks round each corner

// `road` carries the road colours and tile from world.js: RC, SPAN and
// ROAD_TEX_PERIOD.
export function buildJunctions(scene, material, road) {
  const { RC, SPAN, ROAD_TEX_PERIOD } = road;
  const maxQuads = JUNCTION_MAX_ARMS * JUNCTION_QUADS;
  const posArr = new Float32Array(maxQuads * 6 * 3);
  const colArr = new Float32Array(maxQuads * 6 * 3);
  const uvArr = new Float32Array(maxQuads * 6 * 2);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colArr, 3).setUsage(THREE.DynamicDrawUsage);
  const uvAttr = new THREE.BufferAttribute(uvArr, 2).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('uv', uvAttr);
  geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const RH = ROAD_HALF;
  const SH = SHOULDER;
  const R = JUNCTION_FILLET;
  const M = RH + R; // how far a mouth corner reaches along the main road
  const LEN = JUNCTION_LEN;

  let p = 0;
  let c = 0;
  let q = 0;
  let tris = 0;
  const maxTris = maxQuads * 2;

  // Per-arm frame, set before an arm is drawn.
  let side = 1; // +1 right arm, -1 left arm
  let dd = 0; // junction distance ahead of the car
  let pos0 = 0; // car position on the loop this frame
  let baseY = 0; // road height under the car
  let rx = 1;
  let rz = 0;
  let skBase = 0; // sheen at the junction distance, as on the main road

  // Place a vertex at v (along the main road from the junction centre)
  // and u (out from the main road centre on this arm's side).
  const putV = (v, u, col, paint) => {
    const lat = side * u;
    posArr[p] = sampleX(dd + v) + lat * rx;
    posArr[p + 1] = elevationAt(pos0 + dd + v) - baseY + ROAD_Y + JUNCTION_EPS;
    posArr[p + 2] = -(dd + v) + lat * rz;
    p += 3;
    const mirror = 1 - 0.55 * Math.min(1, Math.abs(v) / SPAN) ** 2;
    const sk = paint ? skBase * mirror : 0;
    colArr[c] = col.r + RC.sheen.r * sk;
    colArr[c + 1] = col.g + RC.sheen.g * sk;
    colArr[c + 2] = col.b + RC.sheen.b * sk;
    c += 3;
    uvArr[q] = (v + SPAN) / ROAD_TEX_PERIOD;
    uvArr[q + 1] = u / ROAD_TEX_PERIOD;
    q += 2;
  };

  // One triangle, wound so its face points up on either side.
  const tri = (av, au, bv, bu, cv, cu, col, paint) => {
    if (tris >= maxTris) return;
    const area = (bv - av) * (cu - au) - (bu - au) * (cv - av);
    tris++;
    if (side > 0 ? area < 0 : area > 0) {
      putV(av, au, col, paint);
      putV(bv, bu, col, paint);
      putV(cv, cu, col, paint);
    } else {
      putV(av, au, col, paint);
      putV(cv, cu, col, paint);
      putV(bv, bu, col, paint);
    }
  };

  // A quad given by its four corners in (v, u), in order round the edge.
  const quad = (av, au, bv, bu, cv, cu, dv, du, col, paint) => {
    tri(av, au, bv, bu, cv, cu, col, paint);
    tri(av, au, cv, cu, dv, du, col, paint);
  };

  // An axis-aligned patch: v0 .. v1 along the main road, u0 .. u1 out.
  const patch = (v0, v1, u0, u1, col, paint) => {
    quad(v0, u0, v1, u0, v1, u1, v0, u1, col, paint);
  };

  // Arc point round a corner, radius rad from the fillet centre.
  // t runs 0 at the main road kerb to PI/2 at the side road kerb.
  const arcV = (sgn, rad, t) => sgn * (M - rad * Math.sin(t));
  const arcU = (rad, t) => M - rad * Math.cos(t);

  function arm(s) {
    side = s;

    // Side road tarmac, in 3 m cells like the main road, with a tarmac
    // grain that matches the main road tile.
    for (let ua = RH; ua < LEN - 1e-4; ua += SEG_LEN) {
      const ub = Math.min(LEN, ua + SEG_LEN);
      const cell = Math.floor((ua - RH) / SEG_LEN + 1e-3);
      const col = cell % 2 === 0 ? RC.asphA : RC.asphB;
      patch(-RH, 0, ua, ub, col, true);
      patch(0, RH, ua, ub, col, true);
    }

    for (const sgn of [-1, 1]) {
      // Rounded corner: tarmac from the corner of the mouth out to the
      // arc, coloured with the main road's own tarmac cell at that spot.
      const coreV = sgn * RH;
      const coreU = RH;
      for (let i = 0; i < ARC_STEPS; i++) {
        const t0 = (i / ARC_STEPS) * (Math.PI / 2);
        const t1 = ((i + 1) / ARC_STEPS) * (Math.PI / 2);
        const v0 = arcV(sgn, R, t0);
        const u0 = arcU(R, t0);
        const v1 = arcV(sgn, R, t1);
        const u1 = arcU(R, t1);
        const cell = Math.floor((pos0 + dd + (coreV + v0 + v1) / 3) / SEG_LEN);
        const col = mod(cell, 2) === 0 ? RC.asphA : RC.asphB;
        tri(coreV, coreU, v0, u0, v1, u1, col, true);
      }

      // Red and white kerb blocks round the corner, the same width as the
      // main road kerb.
      for (let i = 0; i < KERB_STEPS; i++) {
        const t0 = (i / KERB_STEPS) * (Math.PI / 2);
        const t1 = ((i + 1) / KERB_STEPS) * (Math.PI / 2);
        const col = i % 2 === 0 ? RC.rumble : RC.white;
        quad(
          arcV(sgn, R, t0), arcU(R, t0),
          arcV(sgn, R - SH, t0), arcU(R - SH, t0),
          arcV(sgn, R - SH, t1), arcU(R - SH, t1),
          arcV(sgn, R, t1), arcU(R, t1),
          col, false
        );
      }

      // Red and white kerb along the side of the side road, in 6 m blocks
      // like the main road kerb.
      const v0 = sgn > 0 ? RH : -SPAN;
      const v1 = sgn > 0 ? SPAN : -RH;
      for (let ua = M; ua < LEN - 1e-4; ua += SEG_LEN) {
        const ub = Math.min(LEN, ua + SEG_LEN);
        const block = Math.floor((ua - M) / (SEG_LEN * 2) + 1e-3);
        const col = block % 2 === 0 ? RC.rumble : RC.white;
        patch(v0, v1, ua, ub, col, false);
      }
    }

    // Centre dashes on the side road: 6 m on, 6 m off, like the main road.
    for (let ua = M + 2.6; ua + 5.6 <= LEN - 0.4; ua += 12) {
      patch(-DASH_HALF, DASH_HALF, ua, ua + 6, RC.white, true);
    }

    // Double broken give-way line across the lane that comes up to the
    // main road. That driver keeps left, so the lane sits on the -side
    // half of the side road.
    for (const row of [M + 0.5, M + 0.95]) {
      for (let d = 0.3; d + 0.95 <= RH - 0.2; d += 1.4) {
        const a = side < 0 ? d : -(d + 0.95);
        const b = side < 0 ? d + 0.95 : -d;
        patch(a, b, row, row + 0.3, RC.white, true);
      }
    }
  }

  function update(pos) {
    p = 0;
    c = 0;
    q = 0;
    tris = 0;
    pos0 = pos;
    baseY = elevationAt(pos);
    for (const j of activeCourse().junctions || []) {
      // Signed distance ahead. A junction stays drawn for a while after the
      // car passes it, so its mouth never pops out in view behind the car.
      const d = mod(j.s - pos + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;
      if (d > VISIBLE - 12 || d < -24) continue;
      dd = d;
      skBase = 0.5 * clamp((dd - 1.5) / 110, 0, 1) ** 2;
      const dxdd = (sampleX(dd + 1.5) - sampleX(dd - 1.5)) / 3;
      const inv = 1 / Math.sqrt(1 + dxdd * dxdd);
      rx = inv;
      rz = dxdd * inv;
      if (j.kind === 'cross') {
        arm(-1);
        arm(1);
      } else {
        arm(j.side || 1);
      }
    }
    geo.setDrawRange(0, p / 3);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
  }

  return update;
}
