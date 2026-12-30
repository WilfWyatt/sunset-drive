import { COURSES, DEFAULT_COURSE, activeCourse } from './track.js';

/* ------------------------------------------------------------------ */
/*  GT Race best place and time, kept for each course                  */
/* ------------------------------------------------------------------ */

export const RACE_KEY = 'sunset-drive-race-best-v2';
const OLD_RACE_KEY = 'sunset-drive-race-best-v1'; // old shared race best, moved once

let store = null;
let migrated = false;

function norm(r) {
  if (!r || typeof r !== 'object' || !Number.isFinite(r.place) || !Number.isFinite(r.time)) {
    return { place: 0, time: 0, lap: 0 };
  }
  return {
    place: Math.min(4, Math.max(0, Math.round(r.place))),
    time: Math.max(0, r.time),
    lap: Number.isFinite(r.lap) ? Math.max(0, r.lap) : 0,
  };
}

function emptyStore() {
  const out = {};
  for (const c of COURSES) out[c.id] = { place: 0, time: 0, lap: 0 };
  return out;
}

function loadStore() {
  const fresh = emptyStore();
  try {
    const saved = JSON.parse(localStorage.getItem(RACE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      let nested = false;
      for (const c of COURSES) {
        if (saved[c.id] && typeof saved[c.id] === 'object') {
          fresh[c.id] = norm(saved[c.id]);
          nested = true;
        }
      }
      if (nested) return fresh;
      if (Number.isFinite(saved.place) && Number.isFinite(saved.time)) {
        migrated = true;
        fresh[DEFAULT_COURSE] = norm(saved);
        return fresh;
      }
    }
  } catch {
    /* Storage is blocked, or it holds junk. Start from zero. */
  }
  migrated = true;
  try {
    const old = JSON.parse(localStorage.getItem(OLD_RACE_KEY) || 'null');
    if (old) fresh[DEFAULT_COURSE] = norm(old);
  } catch {
    /* No old race best. */
  }
  return fresh;
}

function persist() {
  try {
    localStorage.setItem(RACE_KEY, JSON.stringify(store));
  } catch {
    /* Storage is blocked or full. The race still works without it. */
  }
}

function data() {
  if (!store) {
    store = loadStore();
    if (migrated) persist();
  }
  return store;
}

// A view that follows the active course, so goal code reads and writes
// raceBest.place and raceBest.time for the road in use.
export function readRaceBest() {
  data();
  // Drift loops have no GT Race record, so while one is active the view reads
  // and writes a scratch record that is never saved.
  const scratch = { place: 0, time: 0 };
  const cur = () => data()[activeCourse().id] || scratch;
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'toJSON') return () => data();
        return cur()[prop];
      },
      set(_target, prop, value) {
        cur()[prop] = value;
        return true;
      },
      ownKeys() {
        return ['place', 'time', 'lap'];
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (prop !== 'place' && prop !== 'time' && prop !== 'lap') return undefined;
        return {
          configurable: true,
          enumerable: true,
          value: cur()[prop],
        };
      },
    }
  );
}

export function saveRaceBest() {
  data();
  persist();
}
