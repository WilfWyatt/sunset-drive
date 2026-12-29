import { CAR_TYPES, CAR_COLORS } from './car.js';
import { COURSES, DEFAULT_COURSE, activeCourse } from './track.js';

/* ------------------------------------------------------------------ */
/*  Medals, per-car bests and unlocks for the garage                   */
/* ------------------------------------------------------------------ */

// Bests are kept for each car, mode and course. Older saves held one shared
// record per car; those records move once to Sunset Hills.
export const CAR_BEST_KEY = 'sunset-drive-car-best-v2';
const LEGACY_CAR_BEST_KEY = 'sunset-drive-car-best-v1';
const SCORE_KEY = 'sunset-drive-best-v1'; // old shared Score bests, moved to the Coupe once
const SPRINT_KEY = 'sunset-drive-sprint-best-v1'; // old shared Sprint bests
const RACE_KEY = 'sunset-drive-race-best-v1'; // old shared GT Race bests

// Medal names, lowest first. Zero means no medal yet.
export const MEDAL_NAMES = ['', 'Bronze', 'Silver', 'Gold'];

// Medals one car can win on one course: three in Score run, three in Sprint
// and three in GT Race. Each course has its own set.
export const MEDALS_PER_CAR = 9;

// Medal targets for each car, in both modes: bronze, silver, gold.
// Score run is points in 90 seconds; Sprint is gates reached.
export const CAR_TARGETS = {
  coupe: { score: [500, 750, 1000], gates: [8, 12, 16] },
  gt: { score: [550, 800, 1000], gates: [8, 12, 16] },
  muscle: { score: [450, 700, 950], gates: [7, 11, 15] },
  roadster: { score: [500, 760, 1000], gates: [8, 12, 16] },
};

// Cars open at a number of medals won in total. The Coupe is open from the start.
export const CAR_UNLOCK = { coupe: 0, gt: 2, muscle: 5, roadster: 20 };

// Colours open at a number of medals won with that car. The first four are open.
export const COLOR_UNLOCK = [0, 0, 0, 0, 1, 3, 5];

const FIELDS = ['score', 'dist', 'gates', 'sdist', 'rplace'];

export function emptyRecord() {
  return { score: 0, dist: 0, gates: 0, sdist: 0, rplace: 0 };
}

export function emptyGarage() {
  const all = {};
  for (const t of CAR_TYPES) all[t.id] = emptyRecord();
  return all;
}

function count(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function norm(r) {
  return {
    score: count(r.score),
    dist: count(r.dist),
    gates: count(r.gates),
    sdist: count(r.sdist),
    rplace: count(r.rplace),
  };
}

function emptyStore() {
  const out = {};
  for (const t of CAR_TYPES) {
    out[t.id] = {};
    for (const c of COURSES) out[t.id][c.id] = emptyRecord();
  }
  return out;
}

// Best GT Race finish place from the old shared race record, 1..4 or 0.
function readOldRacePlace() {
  try {
    const old = JSON.parse(localStorage.getItem(RACE_KEY) || 'null');
    if (old && Number.isFinite(old.place) && old.place > 0) {
      return Math.min(4, Math.max(1, Math.round(old.place)));
    }
  } catch {
    /* No old race best. */
  }
  return 0;
}

// Old flat records held one record per car, shared by both courses. Missing
// GT Race places move the shared best place to the Coupe, as before.
function flatFromStored(stored) {
  if (!stored || typeof stored !== 'object') return null;
  const garage = emptyGarage();
  let oldShape = false;
  for (const t of CAR_TYPES) {
    const r = stored[t.id];
    if (!r || typeof r !== 'object') continue;
    if (!Number.isFinite(r.rplace)) oldShape = true;
    garage[t.id] = norm(r);
  }
  if (oldShape) {
    const type = CAR_TYPES[0].id;
    if (!garage[type].rplace) garage[type].rplace = readOldRacePlace();
  }
  return garage;
}

// Older saves before per-car records: shared bests move to the Coupe once.
function readLegacyGarage() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(LEGACY_CAR_BEST_KEY) || 'null');
  } catch {
    stored = null;
  }
  const flat = flatFromStored(stored);
  if (flat) return flat;
  const garage = emptyGarage();
  const type = CAR_TYPES[0].id;
  try {
    const old = JSON.parse(localStorage.getItem(SCORE_KEY) || 'null');
    if (old) {
      garage[type].score = count(old.score);
      garage[type].dist = count(old.dist);
    }
  } catch {
    /* No old Score bests. */
  }
  try {
    const old = JSON.parse(localStorage.getItem(SPRINT_KEY) || 'null');
    if (old) {
      garage[type].gates = count(old.gates);
      garage[type].sdist = count(old.dist);
    }
  } catch {
    /* No old Sprint bests. */
  }
  garage[type].rplace = readOldRacePlace();
  return garage;
}

let store = null;
let migrated = false;

function loadStore() {
  const fresh = emptyStore();
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(CAR_BEST_KEY) || 'null');
  } catch {
    saved = null;
  }
  if (saved && typeof saved === 'object') {
    let nested = false;
    for (const t of CAR_TYPES) {
      const by = saved[t.id];
      if (!by || typeof by !== 'object') continue;
      for (const c of COURSES) {
        const r = by[c.id];
        if (r && typeof r === 'object' && !Array.isArray(r)) {
          fresh[t.id][c.id] = norm(r);
          nested = true;
        }
      }
    }
    if (nested) return fresh;
    const flat = flatFromStored(saved);
    if (flat) {
      migrated = true;
      for (const t of CAR_TYPES) fresh[t.id][DEFAULT_COURSE] = norm(flat[t.id]);
      return fresh;
    }
  }
  migrated = true;
  const flat = readLegacyGarage();
  for (const t of CAR_TYPES) fresh[t.id][DEFAULT_COURSE] = norm(flat[t.id]);
  return fresh;
}

function persist() {
  try {
    localStorage.setItem(CAR_BEST_KEY, JSON.stringify(store));
  } catch {
    /* Storage is blocked or full. The game still works without it. */
  }
}

function data() {
  if (!store) {
    store = loadStore();
    if (migrated) persist();
  }
  return store;
}

function recordFor(type, courseId) {
  const all = data();
  if (!all[type]) all[type] = {};
  if (!all[type][courseId]) all[type][courseId] = emptyRecord();
  return all[type][courseId];
}

// A record view for one car that follows the active course. Goal and menu
// code read and write record.score, record.gates and the other fields as
// before, and each course keeps its own values.
function viewFor(type) {
  // Drift loops keep their own records, so while one is active the view uses
  // a scratch record that is never saved to the car's garage store.
  const scratch = emptyRecord();
  const recFor = () => {
    const id = activeCourse().id;
    return COURSES.some((c) => c.id === id) ? recordFor(type, id) : scratch;
  };
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const rec = recFor();
        if (prop === 'toJSON') return () => rec;
        return rec[prop];
      },
      set(_target, prop, value) {
        const rec = recFor();
        rec[prop] = value;
        return true;
      },
      ownKeys() {
        return FIELDS;
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (!FIELDS.includes(prop)) return undefined;
        return {
          configurable: true,
          enumerable: true,
          value: recFor()[prop],
        };
      },
    }
  );
}

// Every best for every car and course, as fresh copies. The driver level
// and badges read this, so they count both courses.
export function garageRecords() {
  const all = data();
  const out = {};
  for (const t of CAR_TYPES) {
    out[t.id] = {};
    for (const c of COURSES) out[t.id][c.id] = norm((all[t.id] && all[t.id][c.id]) || {});
  }
  return out;
}

// Read the bests for every car on the active course. The full per-course
// store is migrated on first use, so old shared records land on Sunset Hills.
export function readGarage() {
  data();
  const garage = {};
  for (const t of CAR_TYPES) garage[t.id] = viewFor(t.id);
  return garage;
}

export function saveGarage() {
  data();
  persist();
}

// Medal level 0 .. 3 for one value and one car.
export function medalLevel(type, kind, value) {
  const targets = (CAR_TARGETS[type] || CAR_TARGETS[CAR_TYPES[0].id])[kind];
  if (!targets) return 0;
  let n = 0;
  for (const target of targets) {
    if (value >= target) n++;
  }
  return n;
}

export function scoreMedal(type, value) {
  return medalLevel(type, 'score', value);
}

export function gatesMedal(type, value) {
  return medalLevel(type, 'gates', value);
}

// GT Race medal level 0 .. 3 for a best finish place with one car:
// 1st place is Gold, 2nd is Silver, 3rd is Bronze. 4th or no race wins none.
export function raceMedal(place) {
  const p = Math.round(Number(place));
  if (!Number.isFinite(p) || p < 1) return 0;
  if (p === 1) return 3;
  if (p === 2) return 2;
  if (p === 3) return 1;
  return 0;
}

// Medals won with one car on one course: up to three in Score run, three in
// Sprint and three in GT Race.
export function carMedals(type, record) {
  const r = record || emptyRecord();
  return scoreMedal(type, r.score) + gatesMedal(type, r.gates) + raceMedal(r.rplace);
}

// Medals won with one car on both courses. Unlocks use this total, so a car
// or colour opened on one road stays open on the other.
export function carTotalMedals(type) {
  const by = data()[type] || {};
  let n = 0;
  for (const c of COURSES) n += carMedals(type, by[c.id]);
  return n;
}

export function totalMedals(_garage) {
  let n = 0;
  for (const t of CAR_TYPES) n += carTotalMedals(t.id);
  return n;
}

export function carNeeds(type) {
  return CAR_UNLOCK[type] || 0;
}

export function colorNeeds(index) {
  return COLOR_UNLOCK[index] || 0;
}

// The next unlock to aim for: the next colour for the chosen car or the next
// car, whichever needs fewer medals. Returns null when all are open.
export function nextGoal(type) {
  const total = totalMedals();
  const have = carTotalMedals(type);
  let best = null;
  for (let i = 0; i < CAR_COLORS.length; i++) {
    const need = colorNeeds(i);
    if (need > have && (!best || need < best.need)) best = { kind: 'color', name: CAR_COLORS[i].name, need };
  }
  for (const t of CAR_TYPES) {
    const need = carNeeds(t.id);
    if (need > total && (!best || need < best.need)) best = { kind: 'car', name: t.name, need };
  }
  return best;
}

export function carOpen(garage, type) {
  return totalMedals(garage) >= carNeeds(type);
}

export function colorOpen(garage, type, index) {
  if (!Number.isInteger(index) || index < 0 || index >= CAR_COLORS.length) return false;
  if (!CAR_TYPES.some((t) => t.id === type)) return false;
  return carTotalMedals(type) >= colorNeeds(index);
}
