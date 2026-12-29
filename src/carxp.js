import { CAR_TYPES } from './car.js';
import { COURSES } from './track.js';
import { carMedals } from './medals.js';

/* ------------------------------------------------------------------ */
/*  Per-car XP: the wallet for parts on each car                       */
/* ------------------------------------------------------------------ */

// The rules are the same as the driver level: medals, best scores, Sprint
// gates, best distances and GT Race places won with that car on both
// courses. Saved bests only go up, so XP earned with a car only goes up.
export const XP_MEDAL = 30;
export const XP_GATE = 3;
export const XP_SCORE_STEP = 50;
export const XP_DIST_STEP = 100;
export const XP_RACE = [0, 60, 40, 20, 0]; // index by best finish place: 1st .. 4th

function whole(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Total XP earned with one car, across every course.
export function xpForCar(type, garage) {
  let xp = 0;
  for (const c of COURSES) {
    const r = (garage && garage[type] && garage[type][c.id]) || {};
    const score = whole(r.score);
    const dist = whole(r.dist);
    const gates = whole(r.gates);
    const sdist = whole(r.sdist);
    const place = Math.min(4, whole(r.rplace));
    xp += carMedals(type, r) * XP_MEDAL;
    xp += Math.floor(score / XP_SCORE_STEP);
    xp += gates * XP_GATE;
    xp += Math.floor((dist + sdist) / XP_DIST_STEP);
    xp += XP_RACE[place] || 0;
  }
  return xp;
}

// XP earned with every car, keyed by car id.
export function xpByCar(garage) {
  const out = {};
  for (const t of CAR_TYPES) out[t.id] = xpForCar(t.id, garage);
  return out;
}
