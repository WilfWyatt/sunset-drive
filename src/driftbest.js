import { DRIFT_COURSES } from './track.js';

/* ------------------------------------------------------------------ */
/*  Drift bests: best drift score and distance on each drift loop      */
/* ------------------------------------------------------------------ */

// One record for each drift loop (not for each car): the best run score in
// Drift mode and the furthest distance driven on that loop. Saved in local
// storage and packed into the progress backup code with the other bests.

export const DRIFT_KEY = 'sunset-drive-drift-best-v1'; // local storage key for the drift bests

const MAX = 100000000;

export function emptyDriftRecord() {
  return { best: 0, dist: 0 };
}

function count(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(MAX, n) : 0;
}

// Every drift loop's best, in a fresh object. Missing or junk data starts at zero.
export function readDriftBests() {
  const out = {};
  for (const c of DRIFT_COURSES) out[c.id] = emptyDriftRecord();
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(DRIFT_KEY) || 'null');
  } catch {
    saved = null;
  }
  if (saved && typeof saved === 'object') {
    for (const c of DRIFT_COURSES) {
      const r = saved[c.id];
      if (r && typeof r === 'object' && !Array.isArray(r)) {
        out[c.id] = { best: count(r.best), dist: count(r.dist) };
      }
    }
  }
  return out;
}

export function writeDriftBests(bests) {
  try {
    localStorage.setItem(DRIFT_KEY, JSON.stringify(bests));
  } catch {
    /* Storage is full or blocked. The run still works without it. */
  }
}

// The saved best for one drift loop, or zeros when it has no best yet.
export function driftBestFor(id) {
  const all = readDriftBests();
  return all[id] || emptyDriftRecord();
}
