import { CAR_TYPES, CAR_COLORS } from './car.js';
import { COURSES } from './track.js';

/* ------------------------------------------------------------------ */
/*  Daily challenge: one fixed run per calendar day                    */
/* ------------------------------------------------------------------ */

// The daily challenge needs no server. The local date is turned into a
// seed, and the seed picks the car everyone drives, the course, the traffic
// layout and the saved best for today. Two players on the same date get the
// same run.

export const DAILY_KEY = 'sunset-drive-daily-v1'; // local storage key for today's best

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Local calendar day as YYYY-MM-DD.
export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Readable day for cards and the result line, like 27 Dec 2026.
export function dayName(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  const name = MONTHS[Math.max(0, Math.min(11, (m || 1) - 1))];
  return `${d || 1} ${name} ${y || 2026}`;
}

// FNV-1a hash of a text into a 32-bit seed.
export function daySeed(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function randFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The car and course everyone drives today: same body, same colour, same
// road. The course is drawn after the car, so the daily car stays the same
// as it was before the second course was added.
export function dailyRide(key) {
  const rand = randFrom(daySeed(`${key}:ride`));
  const type = CAR_TYPES[Math.floor(rand() * CAR_TYPES.length)] || CAR_TYPES[0];
  const color = Math.max(0, Math.min(CAR_COLORS.length - 1, Math.floor(rand() * CAR_COLORS.length)));
  const course = COURSES[Math.floor(rand() * COURSES.length)] || COURSES[0];
  return { type: type.id, color, course: course.id };
}

// Extra start offsets (road units) for the traffic cars today. The cars keep
// their lanes and speeds, so the same lane never bunches up.
export function dailyTraffic(key, count, spread = 220) {
  const rand = randFrom(daySeed(`${key}:traffic`));
  const out = [];
  for (let i = 0; i < count; i++) out.push(Math.round((rand() * 2 - 1) * spread));
  return out;
}
