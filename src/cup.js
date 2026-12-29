import { COURSES } from './track.js';
import { scoreMedal, gatesMedal, raceMedal } from './medals.js';

/* ------------------------------------------------------------------ */
/*  Sunset Cup: four linked rounds, cup points and a trophy            */
/* ------------------------------------------------------------------ */

// One saved series of four runs, one on each course. Each round adds cup
// points from the medal won in that run: Bronze 40, Silver 70, Gold 100.
// Finish all four rounds to win a trophy: Gold at 320 points, Silver at
// 220, Bronze for any finish. The current series and the best trophy are
// kept in local storage and in backup codes.

export const CUP_KEY = 'sunset-drive-cup-v1'; // local storage key for the cup
export const CUP_COUNT = 4; // rounds in one cup
export const CUP_POINTS = [0, 40, 70, 100]; // no medal, bronze, silver, gold
export const CUP_GOLD = 320; // total points for the Gold trophy
export const CUP_SILVER = 220; // total points for the Silver trophy
export const CUP_MAX = CUP_POINTS[3] * CUP_COUNT; // 400 points in all
export const CUP_MODE_NAMES = { sprint: 'Sprint', goal: 'Score run', race: 'GT Race' };
export const TROPHY_NAMES = ['', 'Bronze trophy', 'Silver trophy', 'Gold trophy'];

// The four rounds, in order: course and run mode for each one.
export const CUP_ROUNDS = [
  { id: 'hills-sprint', course: 'hills', mode: 'sprint' },
  { id: 'desert-score', course: 'desert', mode: 'goal' },
  { id: 'forest-race', course: 'forest', mode: 'race' },
  { id: 'tundra-sprint', course: 'tundra', mode: 'sprint' },
];

function whole(v, max) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0;
}

function zeroPts() {
  return new Array(CUP_COUNT).fill(0);
}

export function emptyCup() {
  return { round: 0, pts: zeroPts(), best: 0, trophy: 0 };
}

// Trophy for a finished series: Gold, Silver or Bronze (any finish).
export function trophyFor(total) {
  if (total >= CUP_GOLD) return 3;
  if (total >= CUP_SILVER) return 2;
  return 1;
}

// Clean saved data into the shape the game uses. A finished series always
// counts towards the best total and best trophy.
export function cleanCup(saved) {
  const src = saved && typeof saved === 'object' ? saved : {};
  const round = Math.min(CUP_COUNT, whole(src.round, CUP_COUNT));
  const rawPts = Array.isArray(src.pts) ? src.pts : [];
  const pts = [];
  for (let i = 0; i < CUP_COUNT; i++) {
    const v = Math.max(0, Math.min(CUP_POINTS[3], Math.round(Number(rawPts[i])) || 0));
    pts.push(i < round ? v : 0);
  }
  let best = Math.min(CUP_MAX, whole(src.best, CUP_MAX));
  let trophy = Math.min(3, whole(src.trophy, 3));
  if (best > 0) {
    trophy = Math.max(trophy, trophyFor(best));
  }
  if (round >= CUP_COUNT) {
    const total = pts.reduce((a, b) => a + b, 0);
    if (total > best) best = total;
    trophy = Math.max(trophy, trophyFor(total));
  }
  return { round, pts, best, trophy };
}

export function readCup() {
  try {
    return cleanCup(JSON.parse(localStorage.getItem(CUP_KEY) || 'null'));
  } catch {
    /* Storage is blocked, or it holds junk. Start a fresh cup. */
    return emptyCup();
  }
}

export function writeCup(cup) {
  try {
    localStorage.setItem(CUP_KEY, JSON.stringify(cleanCup(cup)));
    return true;
  } catch {
    return false;
  }
}

// Cup points for the rounds played so far in the current series.
export function cupTotal(cup) {
  return (cup.pts || []).reduce((a, b) => a + b, 0);
}

export function cupDone(cup) {
  return cup.round >= CUP_COUNT;
}

// Details of one round by its place in the cup (0 .. 3).
export function roundInfo(index) {
  const i = Math.max(0, Math.min(CUP_COUNT - 1, Math.round(Number(index)) || 0));
  const r = CUP_ROUNDS[i];
  const course = COURSES.find((c) => c.id === r.course) || COURSES[0];
  const modeName = CUP_MODE_NAMES[r.mode] || r.mode;
  return {
    index: i,
    id: r.id,
    mode: r.mode,
    modeName,
    course: course.id,
    courseName: course.name,
    label: `${modeName} on ${course.name}`,
  };
}

// The round to play now: the next open round, or round 1 of a new cup when
// the last one is finished.
export function nextIndex(cup = readCup()) {
  return cup.round >= CUP_COUNT ? 0 : cup.round;
}

// Start the next round. A finished cup starts again from round 1 and keeps
// its best total and best trophy. Returns the round index to play.
export function beginRound() {
  const cup = readCup();
  if (cup.round >= CUP_COUNT) {
    const fresh = cleanCup({ round: 0, pts: zeroPts(), best: cup.best, trophy: cup.trophy });
    writeCup(fresh);
    return 0;
  }
  return cup.round;
}

// Restart the current series from round 1. The best total and best trophy
// stay.
export function restartCup() {
  const cup = readCup();
  const fresh = cleanCup({ round: 0, pts: zeroPts(), best: cup.best, trophy: cup.trophy });
  writeCup(fresh);
  return fresh;
}

// Medal level 0 .. 3 for a round result: gates in Sprint, points in Score
// run, finish place in GT Race. The car changes the score and gate targets.
export function levelFor(mode, type, result) {
  if (mode === 'sprint') return gatesMedal(type, result);
  if (mode === 'race') return raceMedal(result);
  return scoreMedal(type, result);
}

// Record the result of the round just played. `level` is the medal level
// 0 .. 3 from levelFor. Returns the points, total and trophy state.
export function finishRound(index, level) {
  const cup = readCup();
  const i = Math.max(0, Math.min(CUP_COUNT - 1, Math.round(Number(index)) || 0));
  if (i !== cup.round || cup.round >= CUP_COUNT) {
    return {
      ok: false,
      round: i,
      points: 0,
      total: cupTotal(cup),
      done: cup.round >= CUP_COUNT,
      trophy: 0,
      next: cup.round >= CUP_COUNT ? -1 : cup.round,
      best: cup.best,
      bestTrophy: cup.trophy,
    };
  }
  const points = CUP_POINTS[Math.max(0, Math.min(3, Math.round(Number(level)) || 0))];
  const pts = [...cup.pts];
  pts[i] = points;
  const next = cup;
  next.pts = pts;
  next.round = cup.round + 1;
  const total = pts.reduce((a, b) => a + b, 0);
  const done = next.round >= CUP_COUNT;
  let trophy = 0;
  if (done) {
    trophy = trophyFor(total);
    if (total > next.best) next.best = total;
    if (trophy > next.trophy) next.trophy = trophy;
  }
  writeCup(next);
  const saved = readCup();
  return {
    ok: true,
    round: i,
    points,
    total,
    done,
    trophy,
    next: done ? -1 : next.round,
    best: saved.best,
    bestTrophy: saved.trophy,
  };
}

// The run mode now: a cup round uses the round's own mode (Sprint, Score run
// or GT Race); every other mode is used as it is.
export function activeMode(state) {
  if (state && state.mode === 'cup') {
    const index = Math.max(0, Math.min(CUP_COUNT - 1, Math.round(Number(state.cupRound)) || 0));
    return CUP_ROUNDS[index].mode;
  }
  return state ? state.mode : 'goal';
}
