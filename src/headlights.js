import * as THREE from 'three';
import { ROAD_Y, elevationAt } from './track.js';
import { weatherNow } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Headlights: two pools of light on the road ahead of the player car.  */
/*  The beams point straight ahead, like real lamps: on a bend they stay  */
/*  straight and cross the road edge instead of turning with the road.   */
/*  On a wet road the pools show up brighter.                            */
/* ------------------------------------------------------------------ */

// Distance ahead of the car where each beam starts and fades out.
const STATIONS = [2.0, 3.4, 5.2, 7.6, 10.5, 14, 18, 22.5, 27.5, 34];
const WARM = [1.0, 0.93, 0.78];

// Bright near the car, strongest a few lengths ahead, gone far away.
function falloff(d) {
  const up = Math.min(1, (d - STATIONS[0]) / 3);
  const down = Math.max(0, 1 - (d - 8) / (STATIONS[STATIONS.length - 1] - 8));
  return up * down * down;
}

export function createHeadlights(scene) {
  const perBeam = STATIONS.length * 3;
  const count = perBeam * 2;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const idx = [];

  // Each beam is a ribbon with a bright centre line and dark edges, so the
  // additive blend fades out softly to both sides.
  for (let b = 0; b < 2; b++) {
    const base = b * perBeam;
    for (let i = 0; i < STATIONS.length; i++) {
      const f = falloff(STATIONS[i]);
      const v = base + i * 3;
      // Only the centre line is bright; both edges fade to zero, so each
      // pool has a soft edge on both sides.
      col[(v + 1) * 3] = WARM[0] * f;
      col[(v + 1) * 3 + 1] = WARM[1] * f;
      col[(v + 1) * 3 + 2] = WARM[2] * f;
      if (i < STATIONS.length - 1) {
        const a = v;
        const c = v + 3;
        idx.push(a, a + 1, c + 1, a, c + 1, c);
        idx.push(a + 1, a + 2, c + 2, a + 1, c + 2, c + 1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);

  let lastOpacity = -1;

  // pos is the car's place on the track, px its sideways offset in road
  // units, level runs 0 .. 1 with the night. Live weather sets how much
  // the beams glow: bright in rain and dust, softer on snow.
  function update(posOnTrack, px, level, wet = 0) {
    const on = level > 0.01;
    mesh.visible = on;
    if (!on) return;
    const w = weatherNow();
    const glow = w.kind === 'dust' ? 0.5 * w.strength : w.kind === 'snow' ? 0.42 * w.strength : 0.3 * w.wet;
    const opacity = 0.46 * level * (1 + glow);
    if (opacity !== lastOpacity) {
      mat.opacity = opacity;
      lastOpacity = opacity;
    }

    const baseY = elevationAt(posOnTrack);
    let o = 0;
    for (let b = 0; b < 2; b++) {
      const side = b === 0 ? -1 : 1;
      for (const d of STATIONS) {
        const cx = px + side * (0.62 + 0.03 * d);
        const hw = 0.2 + 0.062 * d;
        const y = elevationAt(posOnTrack + d) - baseY + ROAD_Y + 0.03;
        const z = -d;
        pos[o++] = cx - hw;
        pos[o++] = y;
        pos[o++] = z;
        pos[o++] = cx;
        pos[o++] = y;
        pos[o++] = z;
        pos[o++] = cx + hw;
        pos[o++] = y;
        pos[o++] = z;
      }
    }
    posAttr.needsUpdate = true;
  }

  return { update };
}
