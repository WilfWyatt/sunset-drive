// Shared math and the shape of the tracks.

export const TAU = Math.PI * 2;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod = (n, m) => ((n % m) + m) % m;

// Seeded random numbers keep the scenery in the same place on every load.
export function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/*  Track shape                                                        */
/* ------------------------------------------------------------------ */

// One full loop of the course, in world units. The length divides evenly
// by the road sample step, the dash period and the grass tile size. All
// courses use the same length, so gates, traffic, rivals and records work
// the same on each one.
export const TRACK_LEN = 2004;
export const SEG_LEN = 3;

// Side roads at T junctions and crossroads. Each junction sits on a
// straight stretch and adds a side road that meets the main road. The
// side road uses the same cross-section as the main road. A T has one
// arm on `side`; a cross has an arm on both sides.
export const ROAD_HALF = 4.6;
export const SHOULDER = 0.7;
export const JUNCTION_LEN = 46; // how far a side road runs out from the main road
export const JUNCTION_HALF = ROAD_HALF + SHOULDER; // half width of a side road
export const JUNCTION_FILLET = 3.2; // radius of the rounded corners at a junction mouth

// Curves: each entry bends the road over [start, start + len].
// amount is the peak curvature. Positive bends right, negative bends left.
// Hills: elevation bumps. Positive goes up, negative goes down. Every
// course keeps the stretch around the start line (the loop join) flat and
// straight, so the grid and the finish gantry sit on level ground.
export const COURSES = [
  {
    id: 'hills',
    name: 'Sunset Hills',
    note: 'Green hills and tall pines',
    terrain: 'trees',
    curves: [
      { start: 140, len: 280, amount: 0.003 },
      { start: 520, len: 280, amount: -0.003 },
      { start: 880, len: 180, amount: 0.004 },
      { start: 1080, len: 180, amount: -0.004 },
      { start: 1340, len: 240, amount: 0.0035 },
      { start: 1660, len: 240, amount: -0.0035 },
    ],
    hills: [
      { start: 60, len: 300, amount: 7.5 },
      { start: 430, len: 280, amount: -5 },
      { start: 760, len: 260, amount: 6.5 },
      { start: 1130, len: 280, amount: 10 },
      { start: 1500, len: 260, amount: -5.5 },
    ],
    junctions: [
      { s: 480, kind: 't', side: 1 },
      { s: 840, kind: 'cross' },
      { s: 1625, kind: 't', side: -1 },
    ],
  },
  {
    // Desert Dusk: a long right sweep, a pair of quick left-right flicks,
    // a long left sweep, then three tighter bends and a run to the line.
    // The hills are taller and longer than on Sunset Hills.
    id: 'desert',
    name: 'Desert Dusk',
    note: 'Red mesas, sand and cacti',
    terrain: 'desert',
    curves: [
      { start: 120, len: 300, amount: 0.0034 },
      { start: 500, len: 160, amount: -0.0042 },
      { start: 700, len: 140, amount: 0.0045 },
      { start: 880, len: 280, amount: -0.004 },
      { start: 1220, len: 160, amount: 0.004 },
      { start: 1420, len: 140, amount: -0.004 },
      { start: 1600, len: 110, amount: -0.0042 },
      { start: 1760, len: 150, amount: 0.004 },
    ],
    hills: [
      { start: 80, len: 320, amount: 9 },
      { start: 460, len: 260, amount: -7 },
      { start: 780, len: 280, amount: 8 },
      { start: 1120, len: 240, amount: -6 },
      { start: 1420, len: 300, amount: 11 },
      { start: 1760, len: 180, amount: -5 },
    ],
    junctions: [
      { s: 470, kind: 't', side: -1 },
      { s: 1185, kind: 'cross' },
      { s: 1405, kind: 't', side: 1 },
    ],
  },
  {
    // Forest Road: a tight forestry run with a lot of turns. Two quick
    // left-right flicks, a mid-course hook and three tighter bends keep
    // the speed down between tall pines. Logging side roads meet the road
    // at two T junctions and one crossroads.
    id: 'forest',
    name: 'Forest Road',
    note: 'Forestry road, tall pines and log piles',
    terrain: 'forest',
    curves: [
      { start: 100, len: 220, amount: 0.0036 },
      { start: 360, len: 120, amount: -0.0048 },
      { start: 560, len: 140, amount: 0.0048 },
      { start: 760, len: 220, amount: -0.0034 },
      { start: 1010, len: 110, amount: 0.0044 },
      { start: 1160, len: 110, amount: -0.0044 },
      { start: 1330, len: 260, amount: 0.0032 },
      { start: 1640, len: 150, amount: -0.0046 },
      { start: 1830, len: 120, amount: 0.0042 },
    ],
    hills: [
      { start: 70, len: 260, amount: 8 },
      { start: 380, len: 220, amount: -6.5 },
      { start: 680, len: 280, amount: 9.5 },
      { start: 1040, len: 240, amount: -7 },
      { start: 1360, len: 300, amount: 11 },
      { start: 1700, len: 200, amount: -6 },
    ],
    junctions: [
      { s: 520, kind: 't', side: 1 },
      { s: 1300, kind: 'cross' },
      { s: 1615, kind: 't', side: -1 },
    ],
  },
  {
    // Frozen Tundra: a fast, open course. Long left and right sweeps,
    // a pair of linked S bends and a long straight across the open snow
    // before the run back to the line. Three side roads cross the open
    // stretches: two T junctions and one crossroads.
    id: 'tundra',
    name: 'Frozen Tundra',
    note: 'Open snow, ice and low hills',
    terrain: 'tundra',
    curves: [
      { start: 110, len: 300, amount: -0.0032 },
      { start: 500, len: 130, amount: 0.0046 },
      { start: 720, len: 280, amount: -0.0034 },
      { start: 1080, len: 130, amount: 0.0042 },
      { start: 1240, len: 130, amount: -0.0042 },
      { start: 1450, len: 260, amount: 0.003 },
      { start: 1760, len: 120, amount: -0.0044 },
    ],
    hills: [
      { start: 90, len: 300, amount: 10 },
      { start: 480, len: 260, amount: -8 },
      { start: 820, len: 320, amount: 12 },
      { start: 1220, len: 240, amount: -9 },
      { start: 1520, len: 300, amount: 11 },
      { start: 1820, len: 160, amount: -6 },
    ],
    junctions: [
      { s: 460, kind: 't', side: 1 },
      { s: 1040, kind: 'cross' },
      { s: 1395, kind: 't', side: -1 },
    ],
  },
  {
    // Autumn Valley: an open valley run through amber trees. Three gentle
    // sweeps, a pair of quick left-right flicks and two tighter bends on
    // the way back to the line. The junctions sit on the straights between
    // the bends: two T junctions and one crossroads.
    id: 'autumn',
    name: 'Autumn Valley',
    note: 'Amber maples, hay bales and mist',
    terrain: 'autumn',
    curves: [
      { start: 130, len: 300, amount: 0.003 },
      { start: 520, len: 150, amount: -0.0044 },
      { start: 720, len: 150, amount: 0.0044 },
      { start: 980, len: 260, amount: -0.0032 },
      { start: 1350, len: 140, amount: 0.0046 },
      { start: 1580, len: 200, amount: -0.0038 },
      { start: 1840, len: 110, amount: 0.0042 },
    ],
    hills: [
      { start: 80, len: 300, amount: 8 },
      { start: 440, len: 260, amount: -6 },
      { start: 760, len: 280, amount: 8.5 },
      { start: 1100, len: 260, amount: -7 },
      { start: 1400, len: 300, amount: 10 },
      { start: 1740, len: 200, amount: -5.5 },
    ],
    junctions: [
      { s: 470, kind: 't', side: -1 },
      { s: 920, kind: 'cross' },
      { s: 1540, kind: 't', side: 1 },
    ],
  },
];

// Drift loops: one closed loop for each zone, used only by Drift mode. Each
// loop is a full run of linked bends round the whole track with only a short
// straight at the start line, gentle hills and no junctions. Every bend is
// followed by a short straight (at least 24 road units) so the drift button
// can be let go and pressed again before the next bend, and the tightest
// bend has a peak curve of 0.0048 so a held drift can stay on the road in
// any weather. `zone` names the zone look (terrain, sky, weather and
// scenery) they share with the main road.
export const DRIFT_COURSES = [
  {
    id: 'drift-hills',
    zone: 'hills',
    drift: true,
    name: 'Sunset Hills Drift',
    note: 'Drift loop · 9 linked bends',
    terrain: 'trees',
    curves: [
      { start: 70, len: 180, amount: 0.0063 },
      { start: 278, len: 170, amount: -0.0066 },
      { start: 476, len: 200, amount: 0.0060 },
      { start: 704, len: 170, amount: -0.0066 },
      { start: 902, len: 190, amount: 0.0063 },
      { start: 1120, len: 170, amount: -0.0063 },
      { start: 1318, len: 200, amount: 0.0063 },
      { start: 1546, len: 160, amount: -0.0066 },
      { start: 1734, len: 190, amount: 0.0060 },
    ],
    hills: [
      { start: 90, len: 300, amount: 4 },
      { start: 560, len: 280, amount: -3.5 },
      { start: 1040, len: 300, amount: 4.5 },
      { start: 1520, len: 300, amount: -3.5 },
    ],
    junctions: [],
  },
  {
    id: 'drift-desert',
    zone: 'desert',
    drift: true,
    name: 'Desert Dusk Drift',
    note: 'Drift loop · 10 linked bends',
    terrain: 'desert',
    curves: [
      { start: 70, len: 160, amount: 0.0066 },
      { start: 254, len: 150, amount: -0.0069 },
      { start: 428, len: 220, amount: 0.0051 },
      { start: 672, len: 150, amount: -0.0069 },
      { start: 846, len: 150, amount: 0.0069 },
      { start: 1020, len: 220, amount: -0.0051 },
      { start: 1264, len: 160, amount: 0.0069 },
      { start: 1448, len: 150, amount: -0.0069 },
      { start: 1622, len: 160, amount: 0.0066 },
      { start: 1806, len: 160, amount: -0.0063 },
    ],
    hills: [
      { start: 80, len: 320, amount: 5 },
      { start: 640, len: 240, amount: -4 },
      { start: 1160, len: 300, amount: 5.5 },
      { start: 1640, len: 260, amount: -3.5 },
    ],
    junctions: [],
  },
  {
    id: 'drift-forest',
    zone: 'forest',
    drift: true,
    name: 'Forest Road Drift',
    note: 'Drift loop · 10 flowing bends',
    terrain: 'forest',
    curves: [
      { start: 70, len: 160, amount: 0.0072 },
      { start: 258, len: 150, amount: -0.0072 },
      { start: 436, len: 170, amount: 0.0069 },
      { start: 634, len: 150, amount: -0.0072 },
      { start: 812, len: 160, amount: 0.0069 },
      { start: 1000, len: 150, amount: -0.0072 },
      { start: 1178, len: 170, amount: 0.0069 },
      { start: 1376, len: 150, amount: -0.0072 },
      { start: 1554, len: 160, amount: 0.0069 },
      { start: 1742, len: 150, amount: -0.0069 },
    ],
    hills: [
      { start: 80, len: 280, amount: 4.5 },
      { start: 520, len: 260, amount: -3.5 },
      { start: 980, len: 300, amount: 5 },
      { start: 1480, len: 280, amount: -3.5 },
    ],
    junctions: [],
  },
  {
    id: 'drift-tundra',
    zone: 'tundra',
    drift: true,
    name: 'Frozen Tundra Drift',
    note: 'Drift loop · 6 long sweepers',
    terrain: 'tundra',
    curves: [
      { start: 70, len: 290, amount: 0.0057 },
      { start: 388, len: 290, amount: -0.0057 },
      { start: 706, len: 280, amount: 0.0060 },
      { start: 1014, len: 290, amount: -0.0057 },
      { start: 1332, len: 290, amount: 0.0060 },
      { start: 1650, len: 290, amount: -0.0057 },
    ],
    hills: [
      { start: 90, len: 340, amount: 4 },
      { start: 600, len: 320, amount: -3 },
      { start: 1200, len: 340, amount: 4 },
      { start: 1700, len: 240, amount: -2.5 },
    ],
    junctions: [],
  },
  {
    id: 'drift-autumn',
    zone: 'autumn',
    drift: true,
    name: 'Autumn Valley Drift',
    note: 'Drift loop · 9 flowing bends',
    terrain: 'autumn',
    curves: [
      { start: 70, len: 190, amount: 0.0060 },
      { start: 288, len: 150, amount: -0.0069 },
      { start: 466, len: 200, amount: 0.0054 },
      { start: 694, len: 170, amount: -0.0063 },
      { start: 892, len: 150, amount: 0.0069 },
      { start: 1070, len: 210, amount: -0.0054 },
      { start: 1308, len: 180, amount: 0.0063 },
      { start: 1516, len: 150, amount: -0.0066 },
      { start: 1694, len: 200, amount: 0.0057 },
    ],
    hills: [
      { start: 80, len: 300, amount: 4.5 },
      { start: 520, len: 260, amount: -3.5 },
      { start: 1000, len: 300, amount: 5 },
      { start: 1460, len: 300, amount: -4 },
    ],
    junctions: [],
  },
];

// The main courses and the drift loops together, for lookups by id.
const ALL_COURSES = [...COURSES, ...DRIFT_COURSES];

export const DEFAULT_COURSE = COURSES[0].id;

// The course in use. setCourse swaps it; curveAt and elevationAt follow it.
let active = COURSES[0];

export function courseById(id) {
  return ALL_COURSES.find((c) => c.id === id) || COURSES[0];
}

// The zone a course belongs to: its own id for a main course, or the zone it
// copies for a drift loop. Sky, weather, ground and scenery key off this.
export function zoneOf(id) {
  const c = ALL_COURSES.find((x) => x.id === id);
  return c ? c.zone || c.id : id;
}

// The drift loop of one zone.
export function driftCourseForZone(zone) {
  return DRIFT_COURSES.find((c) => c.zone === zoneOf(zone)) || DRIFT_COURSES[0];
}

export function activeCourse() {
  return active;
}

export function setCourse(id) {
  active = courseById(id);
}

// Smooth bump: zero at both ends, one at the middle, zero slope at the ends.
function bump(s, start, len) {
  const d = s - start;
  if (d <= 0 || d >= len) return 0;
  const u = Math.sin((Math.PI * d) / len);
  return u * u;
}

// Curve and height of one named course, used to build its scenery before
// the course is selected.
export function curveFor(course, s) {
  const t = mod(s, TRACK_LEN);
  let k = 0;
  for (const c of course.curves) k += c.amount * bump(t, c.start, c.len);
  return k;
}

export function elevationFor(course, s) {
  const t = mod(s, TRACK_LEN);
  let y = 0;
  for (const h of course.hills) y += h.amount * bump(t, h.start, h.len);
  return y;
}

export function curveAt(s) {
  return curveFor(active, s);
}

export function elevationAt(s) {
  return elevationFor(active, s);
}

/* ------------------------------------------------------------------ */
/*  Road profile and look-ahead samples                                */
/* ------------------------------------------------------------------ */

export const BARRIER_LAT = ROAD_HALF + SHOULDER + 0.18; // distance from the centre line to the bend barriers
export const BARRIER_MIN_CURVE = 0.0007; // a bend needs at least this much curve to get barriers
export const DASH_HALF = 0.17;
export const ROAD_Y = 0.03;

export const GROUND_HALF = 420;
export const GROUND_TILE = 12;
export const GROUND_Y = -0.08;

// A few samples behind the car so the road reaches the bottom of the screen,
// then the full visible distance ahead.
export const J0 = -4;
const J1 = 92;
export const SCOUNT = J1 - J0 + 1;
export const VISIBLE = J1 * SEG_LEN - 6;

export const xs = new Float32Array(SCOUNT);
export const ys = new Float32Array(SCOUNT);

// Road centerline ahead of the car, relative to the road under the car.
// x grows as the road bends, y is the height above the road at the car.
export function computeSamples(pos) {
  const baseY = elevationAt(pos);
  let heading = 0;
  let x = 0;
  for (let k = 0; k < SCOUNT; k++) {
    const j = J0 + k;
    const s = pos + j * SEG_LEN;
    if (j > 0) {
      const kappa = curveAt(pos + (j - 0.5) * SEG_LEN);
      const headingMid = heading + 0.5 * kappa * SEG_LEN;
      x += headingMid * SEG_LEN;
      heading += kappa * SEG_LEN;
    }
    xs[k] = x;
    ys[k] = elevationAt(s) - baseY;
  }
}

// Road center offset at a distance ahead (0 .. VISIBLE).
export function sampleX(d) {
  const f = d / SEG_LEN - J0;
  const k = Math.floor(f);
  if (k < 0) return xs[0];
  if (k >= SCOUNT - 1) return xs[SCOUNT - 1];
  return lerp(xs[k], xs[k + 1], f - k);
}
