import { TRACK_LEN, DRIFT_COURSES, activeCourse } from './track.js';
import { DAILY_KEY, dayKey, dayName, recordDailyRun } from './daily.js';
import { readRaceBest, saveRaceBest } from './racebest.js';
import { readDriftBests, writeDriftBests } from './driftbest.js';
import { CAR_TYPES, CAR_COLORS } from './car.js';
import { readGarage, saveGarage, emptyRecord, scoreMedal, gatesMedal, raceMedal, carOpen, colorOpen, MEDAL_NAMES } from './medals.js';
import { activeMode, levelFor, finishRound, roundInfo, CUP_COUNT, TROPHY_NAMES } from './cup.js';

/* ------------------------------------------------------------------ */
/*  Run modes, saved bests and the end-of-run card                     */
/* ------------------------------------------------------------------ */

export const RUN_TIME = 90; // seconds in one Score run
export const GOAL_POINTS = 1000; // score to reach before the timer runs out
export const MAX_COMBO = 5; // highest combo multiplier from chained overtakes and near misses
export const SPRINT_TIME = 20; // seconds on the clock at the start of a Sprint
export const SPRINT_GAP = 167; // road units from one checkpoint gate to the next
export const SPRINT_BONUS = 3; // seconds added at each gate
export const SPRINT_DUSK = 3300; // road units from day to night in a Sprint

export const RACE_LAPS = 2; // laps in one GT Race
export const RACE_GATES_PER_LAP = Math.round(TRACK_LEN / SPRINT_GAP); // 12 gates round the loop
export const RACE_GATE_COUNT = RACE_GATES_PER_LAP * RACE_LAPS; // gates to the finish
export const RACE_DIST = RACE_LAPS * TRACK_LEN; // road units from the start to the finish gate

// Drift mode. The speed band is in road units; the HUD shows km/h (×4).
export const DRIFT_LO = 16; // slowest speed that holds a drift (64 km/h)
export const DRIFT_HI = 34; // fastest speed before a spin-out (136 km/h)
export const DRIFT_LAPS = 2; // laps in one Drift run
export const DRIFT_DIST = DRIFT_LAPS * TRACK_LEN; // road units to the finish
export const DRIFT_POINTS = 40; // drift points per second in the middle of the band (22–40 through the band)
export const DRIFT_SPIN = 0.9; // seconds of the 360° spin-out
export const DRIFT_KICK = 1.4; // sideways kick that throws the tail out at the start
export const DRIFT_PUSH = 0.5; // outward slide while drifting
export const DRIFT_GRIP = 0.36; // share of tyre grip left in a drift
export const DRIFT_DRAG = 4; // extra speed loss per second in a drift
export const DRIFT_SPIN_DRAG = 6; // extra speed loss per second in a spin-out
export const DRIFT_YAW = 0.5; // car body angle in a drift, in radians

export const PLACE_NAMES = ['1st', '2nd', '3rd', '4th'];
export const placeName = (n) => PLACE_NAMES[Math.min(4, Math.max(1, Math.round(n) || 1)) - 1];

const LOW_TIME = 10; // the timer turns red below this many seconds
const M_PER_UNIT = 4 / 3.6; // one road unit is one second at 4 km/h

// Today's best daily run. A stored best from an earlier day starts from zero.
function readDailyBest(today) {
  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null');
    if (saved && saved.day === today && Number.isFinite(saved.score) && Number.isFinite(saved.dist)) {
      return { day: today, score: Math.max(0, Math.round(saved.score)), dist: Math.max(0, Math.round(saved.dist)) };
    }
  } catch {
    /* Storage is blocked, or it holds junk. Start from zero. */
  }
  return { day: today, score: 0, dist: 0 };
}

// Copy text with the clipboard API, with an older method as a fallback.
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

function formatDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Race clock with tenths, like 1:42.3.
function formatRaceTime(sec) {
  const t = Math.max(0, sec);
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const tenth = Math.floor((t * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenth}`;
}

// The mode of the run in progress. Traffic reads it to pick Sprint speeds.
let runMode = 'goal';
export function currentRunMode() {
  return runMode;
}

// Returns the goal helpers. `state` holds mode, score, dist, timeLeft,
// gates, goalHit and, in a GT Race, raceTime, racePlace and raceOrder.
export function createGoal({ onAgain, onMenu, onGoal, onGate, toast }) {
  const goalEl = document.getElementById('goal');
  const timeValEl = document.getElementById('time-val');
  const goalLabelEl = document.getElementById('goal-label');
  const goalValEl = document.getElementById('goal-val');
  const goalSepEl = document.getElementById('goal-sep');
  const goalTargetEl = document.getElementById('goal-target');
  const hintTailEl = document.getElementById('hint-tail');
  const hintDriftEl = document.getElementById('hint-drift');
  const goalFillEl = document.getElementById('goal-fill');
  const standingsEl = document.getElementById('standings');
  const comboEl = document.getElementById('combo');
  const comboValEl = document.getElementById('combo-val');
  const bestScoreValEl = document.getElementById('best-score-val');
  const bestDistValEl = document.getElementById('best-dist-val');
  const scoreLabelEl = document.querySelector('#score .score-label');
  const endEl = document.getElementById('end');
  const endKickerEl = document.getElementById('end-kicker');
  const endTitleEl = document.getElementById('end-title');
  const endNoteEl = document.getElementById('end-note');
  const endNewEl = document.getElementById('end-new');
  const endScoreEl = document.getElementById('end-score');
  const endDistEl = document.getElementById('end-dist');
  const endBestScoreEl = document.getElementById('end-best-score');
  const endBestDistEl = document.getElementById('end-best-dist');
  const statLabelEls = [...document.querySelectorAll('.end-stats .stat span')];
  const againBtn = document.getElementById('again');
  const againLabelEl = document.getElementById('again-label');
  const toMenuBtn = document.getElementById('to-menu');
  const copyBtn = document.getElementById('copy-result');
  const endMedalEl = document.getElementById('end-medal');
  const endStreakEl = document.getElementById('end-streak');
  const endCupEl = document.getElementById('end-cup');

  const garage = readGarage();
  const raceBest = readRaceBest();
  const driftBest = readDriftBests();
  let driftRec = driftBest[DRIFT_COURSES[0].id]; // bests for the drift loop in this run
  let dailyToday = dayKey();
  let dailyBest = readDailyBest(dailyToday);
  let record = garage[CAR_TYPES[0].id] || emptyRecord(); // bests for the car in this run
  const runStartBest = { score: 0, dist: 0, gates: 0, sdist: 0, dscore: 0, ddist: 0 };
  const runStartDrift = { best: 0, dist: 0 };
  const runStartMedal = { score: 0, gates: 0, race: 0 };
  const runStartOpen = { cars: {}, colors: {} };
  const runStartRace = { place: 0, time: 0 };
  let raceLapStart = 0;
  let raceLap = 1;
  let raceBestLap = Infinity;
  let raceLapTimes = [];
  let goalDirty = false;
  let goalSaveT = 0;
  let sprintDirty = false;
  let sprintSaveT = 0;
  let dailyDirty = false;
  let dailySaveT = 0;
  let copyTimer = 0;
  let lastTime = '';
  let lastGoal = -1;
  let lastGoalDone = false;
  let lastFill = -1;
  let lastCombo = -1;
  let lastLow = false;
  let lastBestScore = -1;
  let lastBestDist = -1;
  let lastPlace = '';
  let lastStand = '';
  let lastFree = '';
  let lastDriftKmh = -1;
  let lastDriftBand = '';

  // A new calendar day starts with a fresh daily best.
  function rollDay() {
    const now = dayKey();
    if (now === dailyToday) return;
    dailyToday = now;
    dailyBest = readDailyBest(now);
    dailyDirty = false;
  }

  function recFor(type) {
    if (!garage[type]) garage[type] = emptyRecord();
    return garage[type];
  }

  // Medal chip on the end card: a medal won this run and anything it opened.
  function medalChip(level, type) {
    if (!endMedalEl) return;
    const car = CAR_TYPES.find((t) => t.id === type) || CAR_TYPES[0];
    const parts = [];
    if (level > 0) parts.push(`${MEDAL_NAMES[level]} medal!`);
    for (const t of CAR_TYPES) {
      if (carOpen(garage, t.id) && !runStartOpen.cars[t.id]) parts.push(`${t.name} unlocked!`);
    }
    const before = runStartOpen.colors[type] || [];
    CAR_COLORS.forEach((c, i) => {
      if (colorOpen(garage, type, i) && !before[i]) parts.push(`${c.name} for the ${car.name} unlocked!`);
    });
    endMedalEl.textContent = parts.join(' · ');
    endMedalEl.hidden = parts.length === 0;
  }

  function saveBest() {
    // Drift loops are not car records, so a drift run never touches the garage store.
    if (runMode !== 'drift') saveGarage(garage);
    writeDriftBests(driftBest);
    try {
      saveRaceBest();
      localStorage.setItem(DAILY_KEY, JSON.stringify({ day: dailyBest.day, score: dailyBest.score, dist: dailyBest.dist }));
    } catch {
      /* The run still works without storage. */
    }
  }

  function flushBest() {
    if (!goalDirty && !sprintDirty && !dailyDirty) return;
    goalDirty = false;
    sprintDirty = false;
    dailyDirty = false;
    saveBest();
  }

  window.addEventListener('pagehide', flushBest);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushBest();
  });

  againBtn.addEventListener('click', onAgain);
  toMenuBtn.addEventListener('click', onMenu);

  // Copy the daily result line, then show a short note on the button.
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      copyText(copyBtn.dataset.line || '').then((ok) => {
        copyBtn.textContent = ok ? 'Copied!' : 'Copy failed';
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          copyBtn.textContent = 'Copy result';
        }, 1600);
      });
    });
  }

  const isSprint = () => runMode === 'sprint';
  const isDaily = () => runMode === 'daily';
  const isFree = () => runMode === 'free';
  const isDrift = () => runMode === 'drift';

  // Cup round result: points, next round and the trophy on the end card.
  function showCupEnd(state, level) {
    const round = Math.max(0, Math.min(CUP_COUNT - 1, Math.round(Number(state.cupRound)) || 0));
    const res = finishRound(round, level);
    if (endKickerEl) endKickerEl.textContent = `Sunset Cup · Round ${round + 1} of ${CUP_COUNT}`;
    if (endCupEl) {
      if (res.ok && res.done) {
        endCupEl.textContent = `Cup complete: ${TROPHY_NAMES[res.trophy] || TROPHY_NAMES[1]} with ${res.total} points!`;
        endCupEl.dataset.trophy = String(res.trophy);
      } else if (res.ok) {
        const next = roundInfo(res.next);
        endCupEl.textContent = `Round ${round + 1}: +${res.points} points · Total ${res.total}. Next: round ${res.next + 1}, ${next.label}.`;
        endCupEl.dataset.trophy = '0';
      } else {
        endCupEl.textContent = '';
        endCupEl.dataset.trophy = '0';
      }
      endCupEl.hidden = !endCupEl.textContent;
    }
    if (againLabelEl && res.ok) againLabelEl.textContent = res.done ? 'New cup' : 'Next round';
  }

  return {
    raceBest,

    // Start a run: fresh timer, gate count and HUD caches, and remember the bests to beat.
    reset(state) {
      runMode = activeMode(state);
      flushBest();
      rollDay();
      record = recFor(state.type);
      runStartMedal.score = scoreMedal(state.type, record.score);
      runStartMedal.gates = gatesMedal(state.type, record.gates);
      runStartMedal.race = raceMedal(record.rplace);
      runStartOpen.cars = {};
      runStartOpen.colors = {};
      for (const t of CAR_TYPES) {
        runStartOpen.cars[t.id] = carOpen(garage, t.id);
        runStartOpen.colors[t.id] = CAR_COLORS.map((c, i) => colorOpen(garage, t.id, i));
      }
      const sprint = isSprint();
      const race = runMode === 'race';
      const daily = isDaily();
      const free = isFree();
      const drift = isDrift();
      driftRec = driftBest[activeCourse().id] || driftBest[DRIFT_COURSES[0].id];
      runStartDrift.best = driftRec.best;
      runStartDrift.dist = driftRec.dist;
      state.goalHit = false;
      state.gates = 0;
      state.combo = 0;
      state.raceTime = 0;
      state.racePlace = 0;
      state.raceWinner = '';
      state.raceOrder = [];
      raceLapStart = 0;
      raceLap = 1;
      raceBestLap = Infinity;
      raceLapTimes = [];
      runStartBest.score = record.score;
      runStartBest.dist = record.dist;
      runStartBest.gates = record.gates;
      runStartBest.sdist = record.sdist;
      runStartBest.dscore = dailyBest.score;
      runStartBest.ddist = dailyBest.dist;
      runStartRace.place = raceBest.place;
      runStartRace.time = raceBest.time;
      if (copyBtn) copyBtn.hidden = true;
      if (endMedalEl) endMedalEl.hidden = true;
      if (endStreakEl) endStreakEl.hidden = true;
      if (endCupEl) {
        endCupEl.hidden = true;
        endCupEl.textContent = '';
        endCupEl.dataset.trophy = '0';
      }
      lastTime = '';
      lastGoal = -1;
      lastGoalDone = false;
      lastFill = -1;
      lastCombo = -1;
      if (comboEl) {
        comboEl.hidden = true;
        comboEl.classList.remove('pop');
      }
      lastLow = false;
      lastBestScore = -1;
      lastBestDist = -1;
      lastPlace = '';
      lastStand = '';
      lastFree = '';
      lastDriftKmh = -1;
      lastDriftBand = '';
      goalEl.classList.remove('done');
      goalEl.removeAttribute('data-band');
      goalEl.classList.toggle('sprint', sprint);
      goalEl.classList.toggle('race', race);
      goalEl.classList.toggle('free', free);
      goalEl.classList.toggle('drift', drift);
      document.body.classList.toggle('free-drive', free);
      document.body.classList.toggle('drift-run', drift);
      timeValEl.classList.remove('low');
      if (drift) {
        // Drift mode: no clock, no traffic. The top pill shows the lap and
        // the speed band; the bar fills with speed and changes colour in the band.
        state.timeLeft = 0;
        goalLabelEl.textContent = 'Speed';
        goalSepEl.hidden = false;
        goalTargetEl.hidden = false;
        goalTargetEl.textContent = String(DRIFT_HI * 4);
        timeValEl.textContent = `1/${DRIFT_LAPS}`;
        if (scoreLabelEl) scoreLabelEl.textContent = 'Drift';
        if (hintTailEl) hintTailEl.textContent = `too fast spins you out · stay ${DRIFT_LO * 4}–${DRIFT_HI * 4} km/h`;
        if (againLabelEl) againLabelEl.textContent = 'Drift again';
      } else if (free) {
        // Free drive: no clock, goal bar or bests. The top pill shows the
        // distance driven; leaving is through the pause card.
        state.timeLeft = 0;
        goalLabelEl.textContent = 'Free drive';
        goalSepEl.hidden = true;
        goalTargetEl.hidden = true;
        if (scoreLabelEl) scoreLabelEl.textContent = 'Score';
        if (hintTailEl) hintTailEl.textContent = 'no clock, no records';
        if (againLabelEl) againLabelEl.textContent = 'Drive again';
      } else if (race) {
        state.timeLeft = 0;
        goalLabelEl.textContent = 'Place';
        goalSepEl.hidden = false;
        goalTargetEl.hidden = false;
        goalTargetEl.textContent = '4';
        if (scoreLabelEl) scoreLabelEl.textContent = 'Lap';
        if (hintTailEl) hintTailEl.textContent = `beat three rivals over ${RACE_LAPS} laps`;
        if (standingsEl) standingsEl.replaceChildren();
        if (againLabelEl) againLabelEl.textContent = 'Race again';
      } else {
        state.timeLeft = sprint ? SPRINT_TIME : RUN_TIME;
        goalLabelEl.textContent = daily ? 'Daily' : sprint ? 'Gates' : 'Goal';
        goalSepEl.hidden = sprint;
        goalTargetEl.hidden = sprint;
        if (!sprint) goalTargetEl.textContent = String(GOAL_POINTS);
        if (scoreLabelEl) scoreLabelEl.textContent = 'Score';
        if (hintTailEl) hintTailEl.textContent = sprint ? `drive under each gate for +${SPRINT_BONUS}s` : 'pass traffic close for points';
        if (againLabelEl) againLabelEl.textContent = 'Drive again';
      }
      if (hintDriftEl) hintDriftEl.hidden = !drift;
    },

    // Add points and show the toast. Each overtake or near miss in a row raises
    // the combo by one step, up to x5, and scores at that multiplier. In a
    // Score run, the first time the goal is reached, it says so. A GT Race
    // gives no score points, so it skips this.
    award(state, points, label, kind, showToast) {
      if (runMode === 'race' || runMode === 'free' || runMode === 'drift') return;
      state.combo = Math.min(MAX_COMBO, (state.combo || 0) + 1);
      const mult = state.combo;
      const gained = points * mult;
      state.score += gained;
      let text = mult > 1 ? label + ' +' + gained + ' ×' + mult : label + ' +' + gained;
      if (!isSprint() && !state.goalHit && state.score >= GOAL_POINTS) {
        state.goalHit = true;
        text += ' · Goal reached!';
        if (onGoal) onGoal();
      }
      showToast(text, kind);
    },

    // A crash breaks the combo chain. Returns true when the combo badge was on.
    breakCombo(state) {
      const shown = (state.combo || 0) >= 2;
      state.combo = 0;
      return shown;
    },

    // Run the clock, the gates and the saved bests while driving. Returns true when the run is over.
    tick(state, dt) {
      if (runMode === 'free') return false;
      if (runMode === 'drift') {
        state.driftTime = (state.driftTime || 0) + dt;
        let changed = false;
        // Only banked points count as a best: points in a live drift can
        // still be lost on a spin-out.
        const banked = Math.max(0, state.score - (state.driftPts || 0));
        if (banked > driftRec.best) {
          driftRec.best = banked;
          changed = true;
        }
        const distM = Math.floor(state.dist * M_PER_UNIT);
        if (distM > driftRec.dist) {
          driftRec.dist = distM;
          changed = true;
        }
        if (changed && !goalDirty) {
          goalDirty = true;
          goalSaveT = 0.35;
        }
        if (goalDirty) {
          goalSaveT -= dt;
          if (goalSaveT <= 0) flushBest();
        }
        return state.dist >= DRIFT_DIST;
      }
      if (runMode === 'race') {
        state.raceTime += dt;
        const prevLap = raceLap;
        const lap = Math.min(RACE_LAPS, Math.floor(state.dist / TRACK_LEN) + 1);
        if (lap > prevLap && prevLap <= RACE_LAPS) {
          const lapTime = state.raceTime - raceLapStart;
          raceLapTimes.push(lapTime);
          if (lapTime < raceBestLap) raceBestLap = lapTime;
          if (raceBest.lap <= 0 || lapTime < raceBest.lap) raceBest.lap = lapTime;
          if (toast) toast(`Lap ${prevLap}: ${formatRaceTime(lapTime)}`, 'gate');
          raceLapStart = state.raceTime;
          raceLap = lap;
        }
        const reached = Math.min(RACE_GATE_COUNT, Math.floor(state.dist / SPRINT_GAP));
        if (reached > state.gates) {
          const add = reached - state.gates;
          state.gates = reached;
          if (onGate) onGate(reached, add);
        }
        return state.dist >= RACE_DIST;
      }

      state.timeLeft = Math.max(0, state.timeLeft - dt);

      let changed = false;
      if (isSprint()) {
        // Every gate crossed adds time to the clock.
        const reached = Math.floor(state.dist / SPRINT_GAP);
        if (reached > state.gates) {
          const add = reached - state.gates;
          state.gates = reached;
          state.timeLeft += SPRINT_BONUS * add;
          if (onGate) onGate(state.gates, add);
        }
        if (state.gates > record.gates) {
          record.gates = state.gates;
          changed = true;
        }
        const distM = Math.floor(state.dist * M_PER_UNIT);
        if (distM > record.sdist) {
          record.sdist = distM;
          changed = true;
        }
        if (changed && !sprintDirty) {
          sprintDirty = true;
          sprintSaveT = 0.35;
        }
        if (sprintDirty) {
          sprintSaveT -= dt;
          if (sprintSaveT <= 0) flushBest();
        }
      } else {
        const daily = isDaily();
        const b = daily ? dailyBest : record;
        if (state.score > b.score) {
          b.score = state.score;
          changed = true;
        }
        const distM = Math.floor(state.dist * M_PER_UNIT);
        if (distM > b.dist) {
          b.dist = distM;
          changed = true;
        }
        if (daily) {
          if (changed && !dailyDirty) {
            dailyDirty = true;
            dailySaveT = 0.35;
          }
          if (dailyDirty) {
            dailySaveT -= dt;
            if (dailySaveT <= 0) flushBest();
          }
        } else {
          if (changed && !goalDirty) {
            goalDirty = true;
            goalSaveT = 0.35;
          }
          if (goalDirty) {
            goalSaveT -= dt;
            if (goalSaveT <= 0) flushBest();
          }
        }
      }
      return state.timeLeft <= 0;
    },

    // Draw the goal card: timer, progress (points, next gate or race place) and bests.
    update(state, driving) {
      const combo = runMode === 'race' || runMode === 'free' || runMode === 'drift' ? 0 : Math.min(MAX_COMBO, state.combo || 0);
      if (combo !== lastCombo) {
        const grew = combo > lastCombo;
        lastCombo = combo;
        if (comboEl) {
          comboEl.hidden = combo < 2;
          if (combo >= 2) {
            if (comboValEl) comboValEl.textContent = '×' + combo;
            if (grew) {
              comboEl.classList.remove('pop');
              void comboEl.offsetWidth;
              comboEl.classList.add('pop');
            }
          }
        }
      }
      if (runMode === 'drift') {
        const lap = Math.min(DRIFT_LAPS, Math.floor(state.dist / TRACK_LEN) + 1);
        const lapTxt = `${lap}/${DRIFT_LAPS}`;
        if (lapTxt !== lastTime) {
          timeValEl.textContent = lapTxt;
          lastTime = lapTxt;
        }
        // Speed band: slow below DRIFT_LO, good inside the band, fast above
        // DRIFT_HI, and spin while the 360° spin-out plays.
        const kmh = Math.round(state.speed * 4);
        const band = state.spinT > 0 ? 'spin' : state.speed < DRIFT_LO ? 'slow' : state.speed > DRIFT_HI ? 'fast' : 'good';
        if (kmh !== lastDriftKmh || band !== lastDriftBand) {
          goalValEl.textContent = String(kmh);
          goalEl.dataset.band = band;
          lastDriftKmh = kmh;
          lastDriftBand = band;
        }
        const fillPct = Math.round(Math.min(1, Math.max(0, state.speed / (DRIFT_HI * 1.15))) * 100);
        if (fillPct !== lastFill) {
          goalFillEl.style.width = `${fillPct}%`;
          lastFill = fillPct;
        }
        if (driftRec.best !== lastBestScore) {
          bestScoreValEl.textContent = String(driftRec.best);
          lastBestScore = driftRec.best;
        }
        if (driftRec.dist !== lastBestDist) {
          bestDistValEl.textContent = formatDist(driftRec.dist);
          lastBestDist = driftRec.dist;
        }
        return;
      }

      if (runMode === 'race') {
        const time = formatRaceTime(state.raceTime);
        if (time !== lastTime) {
          timeValEl.textContent = time;
          lastTime = time;
        }
        const place = state.racePlace || 4;
        const placeTxt = placeName(place);
        if (placeTxt !== lastPlace) {
          goalValEl.textContent = placeTxt;
          lastPlace = placeTxt;
        }
        const fillPct = Math.round(Math.min(1, Math.max(0, state.dist / RACE_DIST)) * 100);
        if (fillPct !== lastFill) {
          goalFillEl.style.width = `${fillPct}%`;
          lastFill = fillPct;
        }
        const order = state.raceOrder || [];
        const key = order.map((r) => (r.you ? 'You' : r.name)).join('|');
        if (key !== lastStand && order.length === 4 && standingsEl) {
          lastStand = key;
          standingsEl.replaceChildren(
            ...order.map((r, i) => {
              const span = document.createElement('span');
              span.className = r.you ? 'standing you' : 'standing';
              const rank = document.createElement('b');
              rank.textContent = String(i + 1);
              span.append(rank, ` ${r.you ? 'You' : r.name}`);
              return span;
            })
          );
        }
        return;
      }

      if (isFree()) {
        const text = formatDist(Math.floor(state.dist * M_PER_UNIT));
        if (text !== lastFree) {
          goalValEl.textContent = text;
          lastFree = text;
        }
        return;
      }

      const sprint = isSprint();
      const time = formatTime(state.timeLeft);
      if (time !== lastTime) {
        timeValEl.textContent = time;
        lastTime = time;
      }
      const low = driving && state.timeLeft > 0 && state.timeLeft <= LOW_TIME;
      if (low !== lastLow) {
        timeValEl.classList.toggle('low', low);
        lastLow = low;
      }

      if (sprint) {
        const fillPct = Math.round(Math.min(1, (state.dist - state.gates * SPRINT_GAP) / SPRINT_GAP) * 100);
        if (state.gates !== lastGoal || fillPct !== lastFill) {
          goalValEl.textContent = String(state.gates);
          goalFillEl.style.width = `${fillPct}%`;
          lastGoal = state.gates;
          lastFill = fillPct;
        }
        if (record.gates !== lastBestScore) {
          bestScoreValEl.textContent = String(record.gates);
          lastBestScore = record.gates;
        }
        if (record.sdist !== lastBestDist) {
          bestDistValEl.textContent = formatDist(record.sdist);
          lastBestDist = record.sdist;
        }
      } else {
        const b = isDaily() ? dailyBest : record;
        const goalNow = Math.min(state.score, GOAL_POINTS);
        const done = state.score >= GOAL_POINTS;
        if (goalNow !== lastGoal || done !== lastGoalDone) {
          goalValEl.textContent = String(goalNow);
          goalFillEl.style.width = `${(goalNow / GOAL_POINTS) * 100}%`;
          goalEl.classList.toggle('done', done);
          lastGoal = goalNow;
          lastGoalDone = done;
        }
        if (b.score !== lastBestScore) {
          bestScoreValEl.textContent = String(b.score);
          lastBestScore = b.score;
        }
        if (b.dist !== lastBestDist) {
          bestDistValEl.textContent = formatDist(b.dist);
          lastBestDist = b.dist;
        }
      }
    },

    // Fill and show the end-of-run card. Returns true when a new best was set.
    end(state) {
      flushBest();
      rollDay();
      const distM = Math.floor(state.dist * M_PER_UNIT);
      let newBest;
      const race = runMode === 'race';
      const sprint = isSprint();
      const cupRound = state.mode === 'cup';
      if (endStreakEl) endStreakEl.hidden = true;

      if (runMode === 'drift') {
        const dr = driftRec;
        if (state.score > dr.best) dr.best = state.score;
        if (distM > dr.dist) dr.dist = distM;
        newBest = dr.best > runStartDrift.best || dr.dist > runStartDrift.dist;
        saveBest();
        if (endKickerEl) endKickerEl.textContent = `Drift · ${activeCourse().name}`;
        endTitleEl.textContent = newBest ? 'New drift best!' : 'Drift run over';
        endTitleEl.classList.toggle('done', newBest);
        endNoteEl.textContent = `You scored ${state.score} drift ${state.score === 1 ? 'point' : 'points'} over ${DRIFT_LAPS} laps.`;
        endScoreEl.textContent = String(state.score);
        endDistEl.textContent = formatDist(distM);
        endBestScoreEl.textContent = String(dr.best);
        endBestDistEl.textContent = formatDist(dr.dist);
        ['Drift points', 'Distance', 'Best drift', 'Best distance'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
        if (endMedalEl) endMedalEl.hidden = true;
        if (copyBtn) copyBtn.hidden = true;
        endNewEl.hidden = !newBest;
        endEl.hidden = false;
        againBtn.focus({ preventScroll: true });
        return newBest;
      }

      if (race) {
        const place = Math.min(4, Math.max(1, Math.round(state.racePlace) || 4));
        const time = Math.max(0, state.raceTime);
        const finalLapTime = Math.max(0, state.raceTime - raceLapStart);
        if (raceLapTimes.length < RACE_LAPS && finalLapTime > 0) raceLapTimes.push(finalLapTime);
        let bestLapThisRun = raceBestLap;
        if (finalLapTime > 0 && (!Number.isFinite(bestLapThisRun) || finalLapTime < bestLapThisRun)) bestLapThisRun = finalLapTime;
        if (Number.isFinite(bestLapThisRun) && bestLapThisRun > 0 && (raceBest.lap <= 0 || bestLapThisRun < raceBest.lap)) raceBest.lap = bestLapThisRun;
        if (Number.isFinite(bestLapThisRun) && bestLapThisRun > 0) raceBestLap = bestLapThisRun;
        newBest = runStartRace.place === 0 || place < runStartRace.place || time < runStartRace.time;
        if (raceBest.place === 0 || place < raceBest.place) raceBest.place = place;
        if (raceBest.time <= 0 || time < raceBest.time) raceBest.time = time;
        // The best place with this car counts towards its GT Race medal.
        if (record.rplace === 0 || place < record.rplace) record.rplace = place;
        saveBest();
        const suffix = placeName(place);
        if (endKickerEl) endKickerEl.textContent = 'GT Race';
        endTitleEl.textContent = place === 1 ? 'You win!' : `${suffix} place`;
        endTitleEl.classList.toggle('done', place === 1);
        const who = state.raceWinner && state.raceWinner !== 'You' ? `${state.raceWinner} won. ` : '';
        const lapNote = Number.isFinite(raceBest.lap) && raceBest.lap > 0 ? ` Best lap ${formatRaceTime(raceBest.lap)}.` : '';
        endNoteEl.textContent = `${who}You finished ${suffix} of 4 in ${formatRaceTime(time)}.${lapNote}`;
        endScoreEl.textContent = `${suffix} / 4`;
        endDistEl.textContent = formatRaceTime(time);
        endBestScoreEl.textContent = raceBest.place ? placeName(raceBest.place) : suffix;
        endBestDistEl.textContent = raceBest.time ? formatRaceTime(raceBest.time) : formatRaceTime(time);
        ['Place', 'Time', 'Best place', 'Best time'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
        const rm = raceMedal(record.rplace);
        medalChip(rm > runStartMedal.race ? rm : 0, state.type);
        if (cupRound) showCupEnd(state, levelFor('race', state.type, place));
        endNewEl.hidden = !newBest;
        endEl.hidden = false;
        againBtn.focus({ preventScroll: true });
        return newBest;
      }

      if (endKickerEl) endKickerEl.textContent = `Time's up`;
      if (isDaily()) {
        const reached = state.score >= GOAL_POINTS;
        newBest = dailyBest.score > runStartBest.dscore || dailyBest.dist > runStartBest.ddist;
        if (endKickerEl) endKickerEl.textContent = `Daily · ${dayName(dailyToday)}`;
        endTitleEl.textContent = reached ? 'Goal reached!' : 'Daily run over';
        endTitleEl.classList.toggle('done', reached);
        endNoteEl.textContent = `You scored ${state.score} of ${GOAL_POINTS} points today.`;
        endScoreEl.textContent = String(state.score);
        endDistEl.textContent = formatDist(distM);
        endBestScoreEl.textContent = String(dailyBest.score);
        endBestDistEl.textContent = formatDist(dailyBest.dist);
        ['Score', 'Distance', 'Best today', 'Best today dist'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
        if (copyBtn) {
          copyBtn.hidden = false;
          copyBtn.textContent = 'Copy result';
          copyBtn.dataset.line = `Sunset Drive Daily · ${dayName(dailyToday)} · ${state.score} pts · ${formatDist(distM)}${reached ? ' · Goal reached!' : ''}`;
        }
        if (endMedalEl) endMedalEl.hidden = true;
        // Keep the day's result in the streak and the week row.
        const log = recordDailyRun(dailyToday, dailyBest.score, dailyBest.dist, reached);
        if (endStreakEl) {
          const word = log.streak === 1 ? 'day' : 'days';
          let line = `Daily streak: ${log.streak} ${word}${log.state === 'extended' ? '!' : ''}`;
          if (log.best > log.streak) line += ` · Best ${log.best}`;
          endStreakEl.textContent = line;
          endStreakEl.hidden = false;
        }
      } else if (sprint) {
        newBest = record.gates > runStartBest.gates || record.sdist > runStartBest.sdist;
        endTitleEl.textContent = 'Sprint over';
        endTitleEl.classList.toggle('done', newBest);
        endNoteEl.textContent = `You reached ${state.gates} ${state.gates === 1 ? 'gate' : 'gates'} and drove ${formatDist(distM)}.`;
        endScoreEl.textContent = String(state.gates);
        endDistEl.textContent = formatDist(distM);
        endBestScoreEl.textContent = String(record.gates);
        endBestDistEl.textContent = formatDist(record.sdist);
        ['Gates', 'Distance', 'Best gates', 'Best distance'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
        const gm = gatesMedal(state.type, record.gates);
        medalChip(gm > runStartMedal.gates ? gm : 0, state.type);
      } else {
        const reached = state.score >= GOAL_POINTS;
        newBest = record.score > runStartBest.score || record.dist > runStartBest.dist;
        endTitleEl.textContent = reached ? 'Goal reached!' : 'Goal missed';
        endTitleEl.classList.toggle('done', reached);
        endNoteEl.textContent = `You scored ${state.score} of ${GOAL_POINTS} points.`;
        endScoreEl.textContent = String(state.score);
        endDistEl.textContent = formatDist(distM);
        endBestScoreEl.textContent = String(record.score);
        endBestDistEl.textContent = formatDist(record.dist);
        ['Score', 'Distance', 'Best score', 'Best distance'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
        const sm = scoreMedal(state.type, record.score);
        medalChip(sm > runStartMedal.score ? sm : 0, state.type);
      }
      if (cupRound) showCupEnd(state, sprint ? levelFor('sprint', state.type, state.gates) : levelFor('goal', state.type, state.score));
      if (copyBtn && !isDaily()) copyBtn.hidden = true;
      endNewEl.hidden = !newBest;
      endEl.hidden = false;
      againBtn.focus({ preventScroll: true });
      return newBest;
    },

    hide() {
      endEl.hidden = true;
    },
  };
}
