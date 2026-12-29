import * as THREE from 'three';
import {
  BARRIER_LAT,
  BARRIER_MIN_CURVE,
  COURSES,
  DRIFT_COURSES,
  DEFAULT_COURSE,
  GROUND_Y,
  J0,
  ROAD_HALF,
  ROAD_Y,
  SCOUNT,
  SEG_LEN,
  SHOULDER,
  TRACK_LEN,
  VISIBLE,
  JUNCTION_LEN,
  JUNCTION_HALF,
  JUNCTION_FILLET,
  xs,
  ys,
  curveFor,
  elevationAt,
  mod,
  mulberry32,
  sampleX,
  zoneOf,
} from './track.js';

/* ------------------------------------------------------------------ */
/*  Pixel-art drawing helpers                                          */
/* ------------------------------------------------------------------ */


import { SPRITE_H, makeSprites } from './sprites.js';
const TREE_KINDS = ['round1', 'round2', 'gold', 'pine1', 'pine2'];
const BUSH_KINDS = ['bush1', 'bush2'];

// Speed signs sit on straights: [position on the loop, side (-1 left, 1 right)].
const SPEED_SIGNS = {
  hills: [[442, -1], [1272, -1], [1602, 1], [1922, -1]],
  desert: [[64, 1], [672, -1], [1575, -1], [1946, -1]],
  forest: [[62, -1], [735, 1], [1975, 1]],
  tundra: [[62, 1], [900, -1], [1965, 1]],
  autumn: [[64, 1], [900, -1], [1245, 1], [1946, -1]],
};

// Fixed seed for the roadside layout of each course.
const SET_SEEDS = { hills: 51807, desert: 64921, forest: 73311, tundra: 88247, autumn: 94173 };

// Half the length of the clear strip at a junction mouth: the rounded
// corners, the side road and a small verge on each side.
const MOUTH_CLEAR = JUNCTION_HALF + JUNCTION_FILLET + 1.6;

// Move a sign back if it would sit in a junction mouth.
function clearMouth(course, s, side) {
  for (const j of course.junctions || []) {
    const onArm = j.kind === 'cross' || side === (j.side || 1);
    if (!onArm) continue;
    const ds = mod(s - j.s + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;
    if (Math.abs(ds) < MOUTH_CLEAR + 1) s = j.s - MOUTH_CLEAR - 3.5;
  }
  return s;
}

function placeItems(course, r) {
  const edge = ROAD_HALF + SHOULDER;
  const items = [];
  const add = (kind, s, lat, scale, y = 0) => {
    items.push({ kind, s: mod(s, TRACK_LEN), lat, h: SPRITE_H[kind] * scale, y });
  };
  const pick = (list) => list[(r() * list.length) | 0];
  const terrain = course.terrain;
  const PINES = ['pine1', 'pine2', 'pine3', 'pine3'];

  let s = 8;
  while (s < TRACK_LEN - 6) {
    for (const side of [-1, 1]) {
      if (terrain === 'desert') {
        // Sparse rows: cacti and boulders near the road, dry scrub at the
        // edge, and cacti, boulders and scrub far out on the sand.
        if (r() < 0.5) {
          add(pick(['cactus1', 'cactus2', 'cactus2']), s + (r() - 0.5) * 4, side * (edge + 2.6 + r() * 2.4), 0.72 + r() * 0.35);
        }
        if (r() < 0.4) {
          add(pick(['rock1', 'rock2', 'cactus2']), s + 2 + (r() - 0.5) * 5, side * (edge + 6 + r() * 5.5), 0.85 + r() * 0.5);
        }
        if (r() < 0.46) {
          add(pick(['rock1', 'rock2', 'rock1', 'cactus2', 'scrub1', 'scrub2']), s + (r() - 0.5) * 7, side * (edge + 12 + r() * 20), 1.0 + r() * 0.55);
        }
        if (r() < 0.24) {
          add(pick(['scrub1', 'scrub2']), s + (r() - 0.5) * 5, side * (edge + 1.8 + r() * 0.8), 0.8 + r() * 0.5);
        }
      } else if (terrain === 'forest') {
        // A dense forestry wall: tall pines and spruces in three rows,
        // ferns and stumps at the edge, and log piles set back in clearings.
        if (r() < 0.92) {
          add(pick(PINES), s + (r() - 0.5) * 4, side * (edge + 2.2 + r() * 1.8), 0.68 + r() * 0.34);
        }
        if (r() < 0.78) {
          add(pick(PINES), s + 2 + (r() - 0.5) * 5, side * (edge + 4.8 + r() * 4.4), 0.88 + r() * 0.42);
        }
        if (r() < 0.64) {
          add(pick(PINES), s + (r() - 0.5) * 7, side * (edge + 10 + r() * 18), 1.02 + r() * 0.5);
        }
        if (r() < 0.42) {
          add(pick(['fern1', 'fern1', 'bush1', 'stump1']), s + (r() - 0.5) * 5, side * (edge + 1.5 + r() * 0.9), 0.78 + r() * 0.46);
        }
        if (r() < 0.2) {
          add(pick(['log1', 'log1', 'stump1']), s + (r() - 0.5) * 5, side * (edge + 2.6 + r() * 3.4), 0.88 + r() * 0.32);
        }
        if (r() < 0.14) {
          add(pick(['round1', 'gold']), s + (r() - 0.5) * 7, side * (edge + 8 + r() * 12), 0.9 + r() * 0.4);
        }
      } else if (terrain === 'autumn') {
        // An autumn valley: rows of amber maples and gold trees, ferns and
        // bushes at the road edge, and hay bales and pumpkins on the verges.
        if (r() < 0.78) {
          add(pick(['maple1', 'maple2', 'gold', 'maple1']), s + (r() - 0.5) * 4, side * (edge + 2.4 + r() * 1.9), 0.68 + r() * 0.32);
        }
        if (r() < 0.62) {
          add(pick(['maple1', 'maple2', 'gold', 'round1']), s + 2 + (r() - 0.5) * 5, side * (edge + 5 + r() * 4.6), 0.88 + r() * 0.4);
        }
        if (r() < 0.5) {
          add(pick(['maple2', 'gold', 'maple1', 'round2']), s + (r() - 0.5) * 7, side * (edge + 11 + r() * 18), 1.0 + r() * 0.48);
        }
        if (r() < 0.22) {
          add(pick(['fern1', 'bush1', 'bush2']), s + (r() - 0.5) * 5, side * (edge + 1.6 + r() * 0.8), 0.8 + r() * 0.4);
        }
        if (r() < 0.16) {
          add(pick(['hay1', 'pumpkin1', 'hay1']), s + (r() - 0.5) * 5, side * (edge + 2.8 + r() * 2.2), 0.85 + r() * 0.3);
        }
      } else if (terrain === 'tundra') {
        // Open snow with marker poles along the road, snow-dusted bushes,
        // cold boulders and small dwarf trees scattered wide over the hills.
        if (r() < 0.34) {
          add('marker', s + (r() - 0.5) * 5, side * (edge + 1.25), 0.95 + r() * 0.15);
        }
        if (r() < 0.38) {
          add(pick(['snbush1', 'snbush1', 'fern1']), s + (r() - 0.5) * 5, side * (edge + 2.4 + r() * 2.2), 0.72 + r() * 0.36);
        }
        if (r() < 0.36) {
          add(pick(['snrock1', 'snrock1', 'dwarf1', 'snrock1']), s + 2 + (r() - 0.5) * 5, side * (edge + 5.5 + r() * 5.5), 0.85 + r() * 0.5);
        }
        if (r() < 0.28) {
          add(pick(['dwarf1', 'snrock1', 'snbush1']), s + (r() - 0.5) * 7, side * (edge + 13 + r() * 22), 0.95 + r() * 0.52);
        }
      } else {
        // Three rows of trees on each side, plus low bushes at the road edge.
        if (r() < 0.8) {
          add(TREE_KINDS[(r() * TREE_KINDS.length) | 0], s + (r() - 0.5) * 4, side * (edge + 2.3 + r() * 1.9), 0.68 + r() * 0.32);
        }
        if (r() < 0.66) {
          add(TREE_KINDS[(r() * TREE_KINDS.length) | 0], s + 2 + (r() - 0.5) * 5, side * (edge + 4.8 + r() * 4.6), 0.88 + r() * 0.38);
        }
        if (r() < 0.56) {
          add(TREE_KINDS[(r() * TREE_KINDS.length) | 0], s + (r() - 0.5) * 7, side * (edge + 10 + r() * 17), 1.02 + r() * 0.46);
        }
        if (r() < 0.16) {
          add(BUSH_KINDS[(r() * BUSH_KINDS.length) | 0], s + (r() - 0.5) * 5, side * (edge + 1.8 + r() * 0.7), 0.8 + r() * 0.45);
        }
      }
    }
    s += terrain === 'desert' ? 7 + r() * 7 : terrain === 'forest' ? 4.5 + r() * 4.5 : terrain === 'tundra' ? 6 + r() * 7 : terrain === 'autumn' ? 5.5 + r() * 5.5 : 6 + r() * 6;
  }

  // Signs on the straights.
  add('route', 22, edge + 1.0, 1);
  // Drift loops have bends all the way round, so they carry no speed signs.
  for (const [at, side] of (course.drift ? [] : SPEED_SIGNS[course.id] || [])) {
    add('speed', at, side * (edge + 0.95), 1);
  }

  // Junction warning signs sit before each side road on the joining side.
  for (const j of course.junctions || []) {
    const out = j.kind === 'cross' ? 1 : j.side || 1;
    add(j.kind === 'cross' ? 'juncX' : 'juncT', j.s - 44, out * (edge + 1.0), 1);
  }

  // Bend warning signs sit before each curve. Chevron boards run along the
  // outside barrier of the bend and point the way through the turn. Each
  // course reads its own bends here, so the sign layout matches the road.
  for (const c of course.curves) {
    const out = c.amount > 0 ? -1 : 1;
    add(c.amount > 0 ? 'curveR' : 'curveL', clearMouth(course, c.start - 34, out), out * (edge + 1.0), 1);
    const chev = c.amount > 0 ? 'chevR' : 'chevL';
    for (let cs = c.start + 4; cs < c.start + c.len - 4; cs += 15) {
      if (Math.abs(curveFor(course, cs + 1.5)) >= 0.0011) {
        add(chev, cs, out * (edge + 0.22), 0.95, 0.42);
      }
    }
  }

  // Keep the side roads and their rounded mouths clear of plants and props.
  const junctions = course.junctions || [];
  const clearEnd = JUNCTION_HALF + JUNCTION_LEN + 2.5;
  return items.filter((it) => {
    for (const j of junctions) {
      const ds = mod(it.s - j.s + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;
      if (Math.abs(ds) > MOUTH_CLEAR) continue;
      const sgn = Math.sign(it.lat);
      if (j.kind === 't' && sgn !== (j.side || 1)) continue;
      if (Math.abs(it.lat) > edge - 2.2 && Math.abs(it.lat) < clearEnd) return false;
    }
    return true;
  });
}

/* ------------------------------------------------------------------ */
/*  Scenery system                                                     */
/* ------------------------------------------------------------------ */

// Build the sprites and barriers of one course. Both courses are built at
// startup and only the active one is shown and moved.
function buildSet(scene, course, sprites) {
  const seed = SET_SEEDS[course.id] || SET_SEEDS[zoneOf(course.id)] || SET_SEEDS[DEFAULT_COURSE];
  const items = placeItems(course, mulberry32(seed));

  // One instanced billboard layer for each sprite kind this course uses.
  const layers = [];
  for (const kind of Object.keys(sprites)) {
    const list = items.filter((t) => t.kind === kind);
    if (list.length === 0) continue;
    const sp = sprites[kind];
    const geo = new THREE.PlaneGeometry(sp.w / sp.h, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ map: sp.tex, alphaTest: 0.5 });
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    layers.push({ mesh, mat, items: list });
  }

  const dummy = new THREE.Object3D();
  dummy.position.set(0, -500, 0);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  const hidden = dummy.matrix.clone();

  function updateSprites(pos, tint) {
    const baseY = elevationAt(pos);
    for (const layer of layers) {
      layer.mat.color.copy(tint);
      for (let i = 0; i < layer.items.length; i++) {
        const t = layer.items[i];
        const d = mod(t.s - pos, TRACK_LEN);
        let m = hidden;
        if (d <= VISIBLE) {
          dummy.position.set(sampleX(d) + t.lat, elevationAt(t.s) - baseY + GROUND_Y + t.y, -d);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(t.h);
          dummy.updateMatrix();
          m = dummy.matrix;
        }
        layer.mesh.setMatrixAt(i, m);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const barriers = buildBarriers(scene, course);

  return {
    show(on) {
      for (const layer of layers) layer.mesh.visible = on;
      barriers.setVisible(on);
    },
    update(pos, tint) {
      barriers.update(pos, tint);
      updateSprites(pos, tint);
    },
  };
}

export function buildScenery(scene) {
  const sprites = makeSprites();
  const sets = {};
  for (const course of [...COURSES, ...DRIFT_COURSES]) sets[course.id] = buildSet(scene, course, sprites);
  let active = '';

  // Show the scenery of one course and hide every other course.
  function show(id) {
    const next = sets[id] ? id : DEFAULT_COURSE;
    if (next === active) return;
    active = next;
    for (const key of Object.keys(sets)) sets[key].show(key === next);
  }
  show(DEFAULT_COURSE);

  return {
    setCourse(id) {
      show(id);
    },
    update(pos, tint) {
      if (active) sets[active].update(pos, tint);
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Bend barriers                                                      */
/* ------------------------------------------------------------------ */

// Red and white rails on the outside of every bend, built from the same
// look-ahead road samples as the road ribbon.
function buildBarriers(scene, course) {
  const quads = SCOUNT - 1;
  const maxVerts = quads * 2 * 6;
  const posArr = new Float32Array(maxVerts * 3);
  const colArr = new Float32Array(maxVerts * 3);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colArr, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);

  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const LAT = BARRIER_LAT;
  const LOW = 0.16;
  const TOP = 0.68;
  const cLow = new THREE.Color('#3a4150');
  const cRed = new THREE.Color('#e3432e');
  const cWhite = new THREE.Color('#f7f2e8');
  const tLow = new THREE.Color();
  const tRed = new THREE.Color();
  const tWhite = new THREE.Color();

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
  const band = (xa, ya, xb, yb, z0, z1, y0, y1, c) => {
    put(xa, ya + y0, z0, c);
    put(xb, yb + y0, z1, c);
    put(xb, yb + y1, z1, c);
    put(xa, ya + y0, z0, c);
    put(xb, yb + y1, z1, c);
    put(xa, ya + y1, z0, c);
  };

  function update(pos, tint) {
    tLow.copy(cLow).multiply(tint);
    tRed.copy(cRed).multiply(tint);
    tWhite.copy(cWhite).multiply(tint);
    o = 0;
    for (let k = 0; k < quads; k++) {
      const j = J0 + k;
      const cap = curveFor(course, pos + (j + 0.5) * SEG_LEN);
      if (Math.abs(cap) < BARRIER_MIN_CURVE) continue;
      const side = cap > 0 ? -1 : 1;
      const g = Math.floor(pos / SEG_LEN) + j;
      const top = mod(Math.floor(g / 2), 2) === 0 ? tRed : tWhite;
      const xa = xs[k] + side * LAT;
      const xb = xs[k + 1] + side * LAT;
      const ya = ys[k] + ROAD_Y;
      const yb = ys[k + 1] + ROAD_Y;
      const z0 = -j * SEG_LEN;
      const z1 = -(j + 1) * SEG_LEN;
      band(xa, ya, xb, yb, z0, z1, 0, LOW, tLow);
      band(xa, ya, xb, yb, z0, z1, LOW, TOP, top);
    }
    geo.setDrawRange(0, o / 3);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  return {
    update,
    setVisible(on) {
      mesh.visible = on;
    },
  };
}
