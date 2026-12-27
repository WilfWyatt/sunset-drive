import { CAR_TYPES, CAR_COLORS } from './car.js';

/* ------------------------------------------------------------------ */
/*  Medals, per-car bests and unlocks for the garage                   */
/* ------------------------------------------------------------------ */

export const CAR_BEST_KEY = 'sunset-drive-car-best-v1'; // local storage key for per-car bests
const SCORE_KEY = 'sunset-drive-best-v1'; // old shared Score bests, moved to the Coupe once
const SPRINT_KEY = 'sunset-drive-sprint-best-v1'; // old shared Sprint bests
const RACE_KEY = 'sunset-drive-race-best-v1'; // old shared GT Race bests

// Medal names, lowest first. Zero means no medal yet.
export const MEDAL_NAMES = ['', 'Bronze', 'Silver', 'Gold'];

// Medals one car can win: three in Score run, three in Sprint and three in GT Race.
export const MEDALS_PER_CAR = 9;

// Medal targets for each car, in both modes: bronze, silver, gold.
// Score run is points in 90 seconds; Sprint is gates reached.
export const CAR_TARGETS = {
  coupe: { score: [500, 750, 1000], gates: [8, 12, 16] },
  gt: { score: [550, 800, 1000], gates: [8, 12, 16] },
  muscle: { score: [450, 700, 950], gates: [7, 11, 15] },
};

// Cars open at a number of medals won in total. The Coupe is open from the start.
export const CAR_UNLOCK = { coupe: 0, gt: 2, muscle: 5 };

// Colours open at a number of medals won with that car. The first four are open.
export const COLOR_UNLOCK = [0, 0, 0, 0, 1, 3, 5];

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

// Read the bests for every car. On the first run with per-car records, the old
// shared bests move to the Coupe, so the other cars can open from them.
export function readGarage() {
  const garage = emptyGarage();
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(CAR_BEST_KEY) || 'null');
  } catch {
    stored = null;
  }
  if (stored && typeof stored === 'object') {
    let oldShape = false;
    for (const t of CAR_TYPES) {
      const r = stored[t.id];
      if (!r || typeof r !== 'object') continue;
      if (!Number.isFinite(r.rplace)) oldShape = true;
      garage[t.id] = {
        score: count(r.score),
        dist: count(r.dist),
        gates: count(r.gates),
        sdist: count(r.sdist),
        rplace: count(r.rplace),
      };
    }
    // Records saved before GT Race medals move the shared best place to the Coupe.
    if (oldShape) {
      const type = CAR_TYPES[0].id;
      if (!garage[type].rplace) garage[type].rplace = readOldRacePlace();
    }
    return garage;
  }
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

export function saveGarage(garage) {
  try {
    localStorage.setItem(CAR_BEST_KEY, JSON.stringify(garage));
  } catch {
    /* Storage is blocked or full. The game still works without it. */
  }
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

// Medals won with one car: up to three in Score run, three in Sprint and
// three in GT Race.
export function carMedals(type, record) {
  const r = record || emptyRecord();
  return scoreMedal(type, r.score) + gatesMedal(type, r.gates) + raceMedal(r.rplace);
}

export function totalMedals(garage) {
  let n = 0;
  for (const t of CAR_TYPES) n += carMedals(t.id, garage[t.id]);
  return n;
}

export function carNeeds(type) {
  return CAR_UNLOCK[type] || 0;
}

export function colorNeeds(index) {
  return COLOR_UNLOCK[index] || 0;
}

export function carOpen(garage, type) {
  return totalMedals(garage) >= carNeeds(type);
}

export function colorOpen(garage, type, index) {
  if (!Number.isInteger(index) || index < 0 || index >= CAR_COLORS.length) return false;
  if (!CAR_TYPES.some((t) => t.id === type)) return false;
  return carMedals(type, garage[type]) >= colorNeeds(index);
}
