import { CAR_TYPES } from './car.js';
import { COURSES, DRIFT_COURSES } from './track.js';
import { CAR_BEST_KEY } from './medals.js';
import { DRIFT_KEY } from './driftbest.js';
import { RACE_KEY } from './racebest.js';
import { DAILY_KEY, DAILY_LOG_KEY, DAILY_KEEP, dayKey, dayNumber, readDailyLog, restoreDailyLog } from './daily.js';
import { STYLE_KEY, readStyle, writeStyle, packCustom, unpackCustom } from './customise.js';
import { CUP_KEY, CUP_COUNT, CUP_MAX, readCup, writeCup, cleanCup, emptyCup } from './cup.js';

/* ------------------------------------------------------------------ */
/*  Progress: backup code and reset                                    */
/* ------------------------------------------------------------------ */

// Progress lives in browser storage: garage records (bests and medals),
// GT Race bests, today's Daily best, the Daily streak and past results, the
// custom parts and looks for each car, the Sunset Cup series and best
// trophy, and the drift bests for each drift loop. A backup code packs those
// values into a short text code with a checksum. Ghost replays, options and
// the last pick stay on the device.

const PREFIX = 'SD1';
const GHOST_KEY = 'sunset-drive-ghost-v1';
const LEGACY_KEYS = [
  'sunset-drive-car-best-v1',
  'sunset-drive-best-v1',
  'sunset-drive-sprint-best-v1',
  'sunset-drive-race-best-v1',
];
const RESET_KEYS = [CAR_BEST_KEY, RACE_KEY, DAILY_KEY, DAILY_LOG_KEY, GHOST_KEY, STYLE_KEY, CUP_KEY, DRIFT_KEY, ...LEGACY_KEYS];
const FIELDS = ['score', 'dist', 'gates', 'sdist', 'rplace'];
const MAX = 100000000; // upper limit for one number in a code
const MAX_DAY = 100000; // upper limit for a day number
const DAY_MS = 86400000;
const VERSION = 8; // version 8 adds the drift bests; older codes still load
const LEGACY_COURSES = ['hills', 'desert'];
const OLD_COURSES = ['hills', 'desert', 'forest', 'tundra']; // the four courses in codes before version 7
const OLD_CARS = 3; // car bodies in codes before version 4
const LEGACY_COUNT = 1 + OLD_CARS * LEGACY_COURSES.length * FIELDS.length + LEGACY_COURSES.length * 2 + 3;
const V2_COUNT = 1 + OLD_CARS * OLD_COURSES.length * FIELDS.length + OLD_COURSES.length * 2 + 3;
const V3_COUNT = V2_COUNT + 2 + DAILY_KEEP * 4; // 102 tokens in a version 3 code
const V4_COUNT = 1 + CAR_TYPES.length * OLD_COURSES.length * FIELDS.length + OLD_COURSES.length * 2 + 3 + 2 + DAILY_KEEP * 4; // 122 tokens
const V5_COUNT = V4_COUNT + 1 + CAR_TYPES.length * 3; // 135 tokens in version 5: 1 + 3 car custom values per car
const V6_COUNT = V5_COUNT + 1 + CUP_COUNT + 2; // 142 tokens in version 6: round, round points, best total, best trophy
const V7_COUNT = 1 + CAR_TYPES.length * COURSES.length * FIELDS.length + COURSES.length * 2 + 3 + 2 + DAILY_KEEP * 4 + 1 + CAR_TYPES.length * 3 + 1 + CUP_COUNT + 2; // 164 tokens in version 7
const COUNT = V7_COUNT + DRIFT_COURSES.length * 2; // 174 tokens in version 8: drift best and distance per drift loop

const BAD_CODE = 'That code is not valid. Check that the whole code was copied.';

function whole(v, max = MAX) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0;
}

function readJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

// Calendar day key for a day number in a code.
function dayText(num) {
  const d = new Date(num * DAY_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function checksum(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

// Read the saved progress in the full shape the game stores.
function readProgress() {
  const savedG = readJSON(CAR_BEST_KEY);
  const garage = {};
  for (const t of CAR_TYPES) {
    garage[t.id] = {};
    for (const c of COURSES) {
      const r = savedG && savedG[t.id] && savedG[t.id][c.id] && typeof savedG[t.id][c.id] === 'object' ? savedG[t.id][c.id] : {};
      garage[t.id][c.id] = {
        score: whole(r.score),
        dist: whole(r.dist),
        gates: whole(r.gates),
        sdist: whole(r.sdist),
        rplace: Math.min(4, whole(r.rplace, 4)),
      };
    }
  }
  const savedB = readJSON(DRIFT_KEY);
  const drift = {};
  for (const c of DRIFT_COURSES) {
    const r = savedB && savedB[c.id] && typeof savedB[c.id] === 'object' ? savedB[c.id] : {};
    drift[c.id] = { best: whole(r.best), dist: whole(r.dist) };
  }
  const savedR = readJSON(RACE_KEY);
  const race = {};
  for (const c of COURSES) {
    const r = savedR && savedR[c.id] && typeof savedR[c.id] === 'object' ? savedR[c.id] : {};
    const time = Number(r.time);
    race[c.id] = {
      place: Math.min(4, whole(r.place, 4)),
      time: Number.isFinite(time) && time > 0 ? Math.min(MAX, time) : 0,
    };
  }
  const savedD = readJSON(DAILY_KEY);
  const day = savedD && typeof savedD.day === 'string' && dayNumber(savedD.day) > 0 ? savedD.day : '';
  const daily = {
    day,
    score: savedD ? whole(savedD.score) : 0,
    dist: savedD ? whole(savedD.dist) : 0,
  };
  const dailyLog = readDailyLog(dayKey());
  const custom = readStyle();
  const cup = readCup();
  return { garage, race, daily, dailyLog, custom, cup, drift };
}

// One code: SD1-<checksum>-<values>. Values are base36 numbers joined by
// dots, in a fixed order: version, garage records, race bests, daily best,
// Daily streak and best, then seven Daily result slots (day number, score,
// distance, goal reached) from oldest to newest. Version 3 adds the Daily
// streak and results, version 4 adds the Roadster records, and version 5
// adds the custom parts: medals spent, then for each car the owned-part bit
// mask, the look and the XP spent. Version 6 adds the Sunset Cup: rounds
// finished, points for each round, best total and best trophy. Version 7
// uses five courses and adds the Autumn Valley records. Version 8 adds the
// drift bests: best drift score and distance for each of the five drift
// loops. Version 1 to 7 codes still load; missing parts start standard,
// fresh, empty or with no drift bests.
export function encodeProgress() {
  const p = readProgress();
  const out = [String(VERSION)];
  for (const t of CAR_TYPES) {
    for (const c of COURSES) {
      for (const f of FIELDS) out.push(p.garage[t.id][c.id][f].toString(36));
    }
  }
  for (const c of COURSES) {
    out.push(p.race[c.id].place.toString(36));
    out.push(Math.round(p.race[c.id].time * 10).toString(36));
  }
  out.push(p.daily.day ? dayNumber(p.daily.day).toString(36) : '0');
  out.push(p.daily.score.toString(36));
  out.push(p.daily.dist.toString(36));
  out.push(Math.min(MAX_DAY, p.dailyLog.streak).toString(36));
  out.push(Math.min(MAX_DAY, p.dailyLog.best).toString(36));
  const days = p.dailyLog.days;
  for (let slot = 0; slot < DAILY_KEEP; slot++) {
    const e = days[slot - (DAILY_KEEP - days.length)];
    out.push(e ? dayNumber(e.day).toString(36) : '0');
    out.push(e ? e.score.toString(36) : '0');
    out.push(e ? e.dist.toString(36) : '0');
    out.push(e && e.goal ? '1' : '0');
  }
  const packed = packCustom(p.custom);
  out.push(packed.medals.toString(36));
  for (const t of CAR_TYPES) {
    const c = packed.cars[t.id];
    out.push(c.own.toString(36));
    out.push(c.look.toString(36));
    out.push(c.xp.toString(36));
  }
  out.push(Math.min(CUP_COUNT, p.cup.round).toString(36));
  for (let i = 0; i < CUP_COUNT; i++) out.push(Math.min(100, p.cup.pts[i] || 0).toString(36));
  out.push(Math.min(CUP_MAX, p.cup.best).toString(36));
  out.push(Math.min(3, p.cup.trophy).toString(36));
  for (const c of DRIFT_COURSES) {
    out.push(p.drift[c.id].best.toString(36));
    out.push(p.drift[c.id].dist.toString(36));
  }
  const payload = out.join('.');
  return `${PREFIX}-${checksum(payload)}-${payload}`;
}

// Check and unpack a pasted code. Returns { ok, garage, race, daily, dailyLog, custom, cup, drift }
// or { ok: false, reason } with a short note for the player.
export function decodeProgress(text) {
  const clean = String(text == null ? '' : text).toLowerCase().split('').filter((ch) => ch.trim() !== '').join('');
  if (!clean) return { ok: false, reason: 'Paste a backup code first.' };
  const parts = clean.split('-');
  if (parts.length !== 3 || parts[0] !== 'sd1') {
    return { ok: false, reason: 'That code is not a Sunset Drive backup code.' };
  }
  const payload = parts[2];
  if (checksum(payload) !== parts[1]) return { ok: false, reason: BAD_CODE };
  const tokens = payload.split('.');
  if (![COUNT, V7_COUNT, V6_COUNT, V5_COUNT, V4_COUNT, V3_COUNT, V2_COUNT, LEGACY_COUNT].includes(tokens.length)) {
    return { ok: false, reason: BAD_CODE };
  }
  const nums = [];
  for (const tok of tokens) {
    if (!tok.length || tok.length > 8) return { ok: false, reason: BAD_CODE };
    for (let i = 0; i < tok.length; i++) {
      const ch = tok.charCodeAt(i);
      if (!((ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 122))) return { ok: false, reason: BAD_CODE };
    }
    const n = parseInt(tok, 36);
    if (!Number.isFinite(n) || n < 0 || n > MAX) return { ok: false, reason: BAD_CODE };
    nums.push(n);
  }
  const version = nums[0];
  if (version < 1) return { ok: false, reason: BAD_CODE };
  if (version > VERSION) {
    return { ok: false, reason: 'This code comes from a newer version of the game.' };
  }
  const legacy = version === 1;
  const expected =
    version === 1
      ? LEGACY_COUNT
      : version === 2
        ? V2_COUNT
        : version === 3
          ? V3_COUNT
          : version === 4
            ? V4_COUNT
            : version === 5
              ? V5_COUNT
              : version === 6
                ? V6_COUNT
                : version === 7
                  ? V7_COUNT
                  : COUNT;
  if (tokens.length !== expected) return { ok: false, reason: BAD_CODE };
  const courseIds = legacy ? LEGACY_COURSES : version >= 7 ? COURSES.map((c) => c.id) : OLD_COURSES;
  const cars = version >= 4 ? CAR_TYPES : CAR_TYPES.slice(0, OLD_CARS);
  let i = 1;
  const garage = {};
  for (const t of CAR_TYPES) {
    garage[t.id] = {};
    for (const c of COURSES) {
      const rec = { score: 0, dist: 0, gates: 0, sdist: 0, rplace: 0 };
      if (cars.includes(t) && courseIds.includes(c.id)) {
        for (const f of FIELDS) rec[f] = nums[i++];
        rec.rplace = Math.min(4, rec.rplace);
      }
      garage[t.id][c.id] = rec;
    }
  }
  const race = {};
  for (const c of COURSES) {
    if (courseIds.includes(c.id)) {
      const place = Math.min(4, nums[i++]);
      const time = nums[i++] / 10;
      race[c.id] = { place, time };
    } else {
      race[c.id] = { place: 0, time: 0 };
    }
  }
  const dayNum = nums[i++];
  const score = nums[i++];
  const dist = nums[i++];
  if (dayNum > MAX_DAY) return { ok: false, reason: BAD_CODE };
  const daily = { day: dayNum > 0 ? dayText(dayNum) : '', score, dist };
  let dailyLog = { streak: 0, best: 0, days: [] };
  if (version >= 3) {
    const streak = nums[i++];
    const best = nums[i++];
    if (streak > MAX_DAY || best > MAX_DAY) return { ok: false, reason: BAD_CODE };
    const days = [];
    for (let slot = 0; slot < DAILY_KEEP; slot++) {
      const dn = nums[i++];
      const ds = nums[i++];
      const dd = nums[i++];
      const dg = nums[i++];
      if (dn > MAX_DAY || dg > 1) return { ok: false, reason: BAD_CODE };
      if (dn > 0) days.push({ day: dayText(dn), score: ds, dist: dd, goal: dg === 1 });
    }
    for (let k = 1; k < days.length; k++) {
      if (dayNumber(days[k].day) <= dayNumber(days[k - 1].day)) return { ok: false, reason: BAD_CODE };
    }
    dailyLog = { streak, best, days };
  }
  let custom = null;
  if (version >= 5) {
    const packed = { medals: nums[i++], cars: {} };
    for (const t of CAR_TYPES) {
      packed.cars[t.id] = { own: nums[i++], look: nums[i++], xp: nums[i++] };
    }
    custom = unpackCustom(packed);
  }
  let cup = emptyCup();
  if (version >= 6) {
    const round = nums[i++];
    const pts = [];
    for (let k = 0; k < CUP_COUNT; k++) pts.push(nums[i++]);
    const best = nums[i++];
    const trophy = nums[i++];
    if (round > CUP_COUNT || best > CUP_MAX || trophy > 3) return { ok: false, reason: BAD_CODE };
    for (const v of pts) {
      if (v > 100) return { ok: false, reason: BAD_CODE };
    }
    cup = cleanCup({ round, pts, best, trophy });
  }
  const drift = {};
  for (const c of DRIFT_COURSES) drift[c.id] = { best: 0, dist: 0 };
  if (version >= 8) {
    for (const c of DRIFT_COURSES) drift[c.id] = { best: nums[i++], dist: nums[i++] };
  }
  if (i !== tokens.length) return { ok: false, reason: BAD_CODE };
  return { ok: true, garage, race, daily, dailyLog, custom, cup, drift };
}

// Write a decoded code over the saved progress. Today's Daily best counts
// only when the code was made today; a code from another day clears it.
// The Daily streak and past results are restored from the code as they were.
// The Sunset Cup comes from version 6 codes; older codes start a fresh cup.
function writeProgress(data) {
  try {
    localStorage.setItem(CAR_BEST_KEY, JSON.stringify(data.garage));
    localStorage.setItem(RACE_KEY, JSON.stringify(data.race));
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
    if (data.daily.day && data.daily.day === dayKey()) {
      localStorage.setItem(DAILY_KEY, JSON.stringify({ day: data.daily.day, score: data.daily.score, dist: data.daily.dist }));
    } else {
      localStorage.removeItem(DAILY_KEY);
    }
    restoreDailyLog(data.dailyLog || { streak: 0, best: 0, days: [] });
    // A version 5 code carries the custom parts; older codes reset them.
    if (data.custom) writeStyle(data.custom);
    else localStorage.removeItem(STYLE_KEY);
    // A version 6 code carries the Sunset Cup; older codes start a fresh cup.
    if (data.cup) writeCup(data.cup);
    else localStorage.removeItem(CUP_KEY);
    // A version 8 code carries the drift bests; older codes clear them.
    if (data.drift) localStorage.setItem(DRIFT_KEY, JSON.stringify(data.drift));
    else localStorage.removeItem(DRIFT_KEY);
    return true;
  } catch {
    return false;
  }
}

// Clear progress: bests, medals and unlocks, race bests, daily best, Daily
// streak and history, custom parts and spent medals and XP, the Sunset Cup
// and its best trophy, drift bests, ghosts and older saved records. Options,
// mute and the last pick stay.
export function resetProgress() {
  try {
    for (const k of RESET_KEYS) localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '0';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => legacyCopy(text)
    );
  }
  return Promise.resolve(legacyCopy(text));
}

// Wire the progress part of the options panel. Returns open and close hooks
// so the panel starts clean each time it is shown.
export function setupProgress() {
  const toggle = document.getElementById('backup-toggle');
  const box = document.getElementById('backup-box');
  const codeEl = document.getElementById('backup-code');
  const copyBtn = document.getElementById('backup-copy');
  const loadBtn = document.getElementById('backup-load');
  const msgEl = document.getElementById('backup-msg');
  const resetBtn = document.getElementById('progress-reset');
  const confirmEl = document.getElementById('reset-confirm');
  const yesBtn = document.getElementById('reset-yes');
  const noBtn = document.getElementById('reset-no');
  if (!toggle || !box || !codeEl || !msgEl || !resetBtn || !confirmEl) {
    return { open() {}, close() {} };
  }
  let copyTimer = 0;
  let reloadTimer = 0;

  function say(text, tone) {
    msgEl.textContent = text || '';
    msgEl.dataset.tone = tone || '';
    msgEl.hidden = !text;
  }

  function hideBox() {
    box.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  function hideConfirm() {
    confirmEl.hidden = true;
  }

  function resetCopyLabel() {
    if (copyBtn) copyBtn.textContent = 'Copy code';
  }

  function reloadSoon() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => location.reload(), 550);
  }

  toggle.addEventListener('click', () => {
    clearTimeout(copyTimer);
    resetCopyLabel();
    hideConfirm();
    if (box.hidden) {
      codeEl.value = encodeProgress();
      box.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
    } else {
      hideBox();
    }
    say('', '');
  });

  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      copyBtn.disabled = true;
      copyText(codeEl.value).then((ok) => {
        copyBtn.disabled = false;
        copyBtn.textContent = ok ? 'Copied!' : 'Copy failed';
        say(ok ? 'Code copied.' : 'Select the code and copy it by hand.', ok ? 'ok' : 'bad');
        clearTimeout(copyTimer);
        copyTimer = setTimeout(resetCopyLabel, 1600);
      });
    });
  }

  if (loadBtn) {
    loadBtn.addEventListener('click', () => {
      const res = decodeProgress(codeEl.value);
      if (!res.ok) {
        say(res.reason, 'bad');
        return;
      }
      const clean = codeEl.value.toLowerCase().split('').filter((ch) => ch.trim() !== '').join('');
      if (clean === encodeProgress().toLowerCase()) {
        say('This code is already loaded.', 'ok');
        return;
      }
      if (!writeProgress(res)) {
        say('Could not save progress on this device.', 'bad');
        return;
      }
      loadBtn.disabled = true;
      say('Progress loaded. Reloading the game...', 'ok');
      reloadSoon();
    });
  }

  resetBtn.addEventListener('click', () => {
    clearTimeout(copyTimer);
    resetCopyLabel();
    hideBox();
    say('', '');
    confirmEl.hidden = false;
    if (confirmEl.scrollIntoView) confirmEl.scrollIntoView({ block: 'nearest' });
  });

  if (noBtn) noBtn.addEventListener('click', hideConfirm);

  if (yesBtn) {
    yesBtn.addEventListener('click', () => {
      if (!resetProgress()) {
        hideConfirm();
        say('Could not reset progress on this device.', 'bad');
        return;
      }
      yesBtn.disabled = true;
      resetBtn.disabled = true;
      confirmEl.hidden = true;
      say('Progress reset. Reloading the game...', 'ok');
      reloadSoon();
    });
  }

  function open() {
    clearTimeout(copyTimer);
    clearTimeout(reloadTimer);
    resetBtn.disabled = false;
    if (copyBtn) copyBtn.disabled = false;
    if (loadBtn) loadBtn.disabled = false;
    if (yesBtn) yesBtn.disabled = false;
    resetCopyLabel();
    hideBox();
    hideConfirm();
    say('', '');
    codeEl.value = encodeProgress();
  }

  function close() {
    clearTimeout(copyTimer);
    resetCopyLabel();
    hideBox();
    hideConfirm();
    say('', '');
  }

  return { open, close };
}
