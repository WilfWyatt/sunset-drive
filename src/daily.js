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
export const DAILY_LOG_KEY = 'sunset-drive-daily-log-v1'; // local storage key for the streak and past Daily results
export const DAILY_KEEP = 7; // past Daily results kept for the week row

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DAY_MS = 86400000;
const MAX_DAYS = 100000; // upper limit for a streak or day number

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

// Days since 1970 for a YYYY-MM-DD day key, so date gaps work across months
// and years without time zone or daylight saving shifts.
export function dayNumber(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key));
  if (!m) return 0;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / DAY_MS) : 0;
}

// Calendar day key for a day number from dayNumber().
export function dayText(num) {
  const d = new Date(num * DAY_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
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

/* ------------------------------------------------------------------ */
/*  Daily streak and past results                                      */
/* ------------------------------------------------------------------ */

// A finished Daily run is kept in a small log with the streak, the best
// streak and the last seven days with a result. Each day keeps its best
// score and distance. The log lives in local storage and in backup codes.

function whole(v, max = MAX_DAYS) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0;
}

function cleanDay(e) {
  if (!e || typeof e !== 'object') return null;
  const n = dayNumber(e.day);
  if (!n) return null;
  const score = Math.max(0, Math.round(Number(e.score)) || 0);
  const dist = Math.max(0, Math.round(Number(e.dist)) || 0);
  return { day: dayText(n), score, dist, goal: Boolean(e.goal) };
}

function readRawLog() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(DAILY_LOG_KEY) || 'null');
  } catch {
    /* Storage is blocked, or it holds junk. No streak yet. */
  }
  const byDay = new Map();
  if (saved && Array.isArray(saved.days)) {
    for (const item of saved.days) {
      const e = cleanDay(item);
      if (e) byDay.set(e.day, e);
    }
  }
  const days = [...byDay.values()].sort((a, b) => dayNumber(a.day) - dayNumber(b.day)).slice(-DAILY_KEEP);
  const lastDay = days.length ? days[days.length - 1].day : '';
  const streak = lastDay ? whole(saved && saved.streak) : 0;
  return { streak, best: Math.max(whole(saved && saved.best), streak), lastDay, days };
}

function saveRawLog(log) {
  try {
    if (!log.days.length && log.best <= 0) localStorage.removeItem(DAILY_LOG_KEY);
    else localStorage.setItem(DAILY_LOG_KEY, JSON.stringify(log));
    return true;
  } catch {
    return false;
  }
}

// Read the Daily streak and the kept past results for a day (today by
// default). The streak counts while its last day is today or yesterday;
// after a missed day it reads 0 and the best streak stays.
export function readDailyLog(today = dayKey()) {
  const raw = readRawLog();
  const gap = raw.lastDay ? dayNumber(today) - dayNumber(raw.lastDay) : 99;
  const streak = gap === 0 || gap === 1 ? raw.streak : 0;
  return { streak, best: raw.best, playedToday: raw.lastDay === today, lastDay: raw.lastDay, days: raw.days };
}

// Save a finished Daily run: keep the best score and distance for that day,
// move the streak on and keep the last seven days with a result. Returns the
// new log view plus state: started, extended, reset or same (same day again).
export function recordDailyRun(day = dayKey(), score = 0, dist = 0, goal = false) {
  const today = dayText(dayNumber(day));
  if (!today) return { ...readDailyLog(day), state: 'same' };
  const raw = readRawLog();
  const gap = raw.lastDay ? dayNumber(today) - dayNumber(raw.lastDay) : 99;
  let streak;
  let state;
  if (!raw.lastDay) {
    streak = 1;
    state = 'started';
  } else if (gap <= 0) {
    streak = Math.max(raw.streak, 1);
    state = 'same';
  } else if (gap === 1) {
    streak = raw.streak + 1;
    state = 'extended';
  } else {
    streak = 1;
    state = 'reset';
  }
  const byDay = new Map(raw.days.map((e) => [e.day, e]));
  const prev = byDay.get(today);
  byDay.set(today, {
    day: today,
    score: Math.max(prev ? prev.score : 0, Math.max(0, Math.round(Number(score)) || 0)),
    dist: Math.max(prev ? prev.dist : 0, Math.max(0, Math.round(Number(dist)) || 0)),
    goal: Boolean((prev && prev.goal) || goal),
  });
  const days = [...byDay.values()].sort((a, b) => dayNumber(a.day) - dayNumber(b.day)).slice(-DAILY_KEEP);
  const lastDay = days[days.length - 1].day;
  const best = Math.max(raw.best, streak);
  saveRawLog({ streak, best, lastDay, days });
  return { streak, best, playedToday: true, lastDay, days, state };
}

// Put a backup log ({ streak, best, days }) back in storage. A streak whose
// last day is older than yesterday reads as 0 in readDailyLog; the best stays.
export function restoreDailyLog(log) {
  const src = log && typeof log === 'object' ? log : {};
  const byDay = new Map();
  if (Array.isArray(src.days)) {
    for (const item of src.days) {
      const e = cleanDay(item);
      if (e) byDay.set(e.day, e);
    }
  }
  const days = [...byDay.values()].sort((a, b) => dayNumber(a.day) - dayNumber(b.day)).slice(-DAILY_KEEP);
  const lastDay = days.length ? days[days.length - 1].day : '';
  const streak = lastDay ? whole(src.streak) : 0;
  return saveRawLog({ streak, best: Math.max(whole(src.best), streak), lastDay, days });
}

// Seven cells for the week row: the last seven calendar days, oldest first
// and today last. Each cell names the weekday and holds that day's result.
export function dailyWeek(today = dayKey(), days = []) {
  const byDay = new Map();
  for (const item of days || []) {
    const e = cleanDay(item);
    if (e) byDay.set(e.day, e);
  }
  const end = dayNumber(today) || dayNumber(dayKey());
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const key = dayText(end - i);
    const res = byDay.get(key);
    const dow = new Date((end - i) * DAY_MS).getUTCDay();
    out.push({
      day: key,
      short: WEEKDAYS[dow],
      today: i === 0,
      played: Boolean(res),
      score: res ? res.score : 0,
      goal: Boolean(res && res.goal),
    });
  }
  return out;
}
