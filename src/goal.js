import { TRACK_LEN } from './track.js';
import { DAILY_KEY, dayKey, dayName } from './daily.js';

/* ------------------------------------------------------------------ */
/*  Run modes, saved bests and the end-of-run card                     */
/* ------------------------------------------------------------------ */

export const RUN_TIME = 90; // seconds in one Score run
export const GOAL_POINTS = 1000; // score to reach before the timer runs out
export const SPRINT_TIME = 20; // seconds on the clock at the start of a Sprint
export const SPRINT_GAP = 167; // road units from one checkpoint gate to the next
export const SPRINT_BONUS = 3; // seconds added at each gate
export const SPRINT_DUSK = 3300; // road units from day to night in a Sprint

export const RACE_LAPS = 2; // laps in one GT Race
export const RACE_GATES_PER_LAP = Math.round(TRACK_LEN / SPRINT_GAP); // 12 gates round the loop
export const RACE_GATE_COUNT = RACE_GATES_PER_LAP * RACE_LAPS; // gates to the finish
export const RACE_DIST = RACE_LAPS * TRACK_LEN; // road units from the start to the finish gate

export const PLACE_NAMES = ['1st', '2nd', '3rd', '4th'];
export const placeName = (n) => PLACE_NAMES[Math.min(4, Math.max(1, Math.round(n) || 1)) - 1];

const LOW_TIME = 10; // the timer turns red below this many seconds
const M_PER_UNIT = 4 / 3.6; // one road unit is one second at 4 km/h
const BEST_KEY = 'sunset-drive-best-v1'; // local storage key for the Score run bests
const SPRINT_KEY = 'sunset-drive-sprint-best-v1'; // ... and for the Sprint bests
const RACE_KEY = 'sunset-drive-race-best-v1'; // ... and for the GT Race bests

function readBest(key, a, b) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved && Number.isFinite(saved[a]) && Number.isFinite(saved[b])) {
      return {
        [a]: Math.max(0, Math.round(saved[a])),
        [b]: Math.max(0, Math.round(saved[b])),
      };
    }
  } catch {
    /* Storage is blocked, or it holds junk. Start from zero. */
  }
  return { [a]: 0, [b]: 0 };
}

function readRaceBest() {
  try {
    const saved = JSON.parse(localStorage.getItem(RACE_KEY) || 'null');
    if (saved && Number.isFinite(saved.place) && Number.isFinite(saved.time)) {
      return { place: Math.min(4, Math.max(0, Math.round(saved.place))), time: Math.max(0, saved.time) };
    }
  } catch {
    /* Storage is blocked, or it holds junk. Start from zero. */
  }
  return { place: 0, time: 0 };
}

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

// Returns the goal helpers. `state` holds mode, score, dist, timeLeft,
// gates, goalHit and, in a GT Race, raceTime, racePlace and raceOrder.
export function createGoal({ onAgain, onMenu, onGoal, onGate }) {
  const goalEl = document.getElementById('goal');
  const timeValEl = document.getElementById('time-val');
  const goalLabelEl = document.getElementById('goal-label');
  const goalValEl = document.getElementById('goal-val');
  const goalSepEl = document.getElementById('goal-sep');
  const goalTargetEl = document.getElementById('goal-target');
  const hintTailEl = document.getElementById('hint-tail');
  const goalFillEl = document.getElementById('goal-fill');
  const standingsEl = document.getElementById('standings');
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

  const best = readBest(BEST_KEY, 'score', 'dist');
  const sprintBest = readBest(SPRINT_KEY, 'gates', 'dist');
  const raceBest = readRaceBest();
  let dailyToday = dayKey();
  let dailyBest = readDailyBest(dailyToday);
  const runStartBest = { score: best.score, dist: best.dist, gates: sprintBest.gates, sdist: sprintBest.dist, dscore: 0, ddist: 0 };
  const runStartRace = { place: 0, time: 0 };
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
  let lastLow = false;
  let lastBestScore = -1;
  let lastBestDist = -1;
  let lastPlace = '';
  let lastStand = '';

  // A new calendar day starts with a fresh daily best.
  function rollDay() {
    const now = dayKey();
    if (now === dailyToday) return;
    dailyToday = now;
    dailyBest = readDailyBest(now);
    dailyDirty = false;
  }

  function saveBest() {
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify({ score: best.score, dist: best.dist }));
      localStorage.setItem(SPRINT_KEY, JSON.stringify({ gates: sprintBest.gates, dist: sprintBest.dist }));
      localStorage.setItem(RACE_KEY, JSON.stringify({ place: raceBest.place, time: raceBest.time }));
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

  const isSprint = (state) => state.mode === 'sprint';
  const isDaily = (state) => state.mode === 'daily';

  return {
    best,
    sprintBest,
    raceBest,

    // Start a run: fresh timer, gate count and HUD caches, and remember the bests to beat.
    reset(state) {
      flushBest();
      rollDay();
      const sprint = isSprint(state);
      const race = state.mode === 'race';
      const daily = isDaily(state);
      state.goalHit = false;
      state.gates = 0;
      state.raceTime = 0;
      state.racePlace = 0;
      state.raceWinner = '';
      state.raceOrder = [];
      runStartBest.score = best.score;
      runStartBest.dist = best.dist;
      runStartBest.gates = sprintBest.gates;
      runStartBest.sdist = sprintBest.dist;
      runStartBest.dscore = dailyBest.score;
      runStartBest.ddist = dailyBest.dist;
      runStartRace.place = raceBest.place;
      runStartRace.time = raceBest.time;
      if (copyBtn) copyBtn.hidden = true;
      lastTime = '';
      lastGoal = -1;
      lastGoalDone = false;
      lastFill = -1;
      lastLow = false;
      lastBestScore = -1;
      lastBestDist = -1;
      lastPlace = '';
      lastStand = '';
      goalEl.classList.remove('done');
      goalEl.classList.toggle('sprint', sprint);
      goalEl.classList.toggle('race', race);
      timeValEl.classList.remove('low');
      if (race) {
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
    },

    // Add points and show the toast. In a Score run, the first time the goal is reached, it says so.
    // A GT Race gives no score points, so it skips this.
    award(state, points, label, kind, showToast) {
      if (state.mode === 'race') return;
      state.score += points;
      let text = `${label} +${points}`;
      if (!isSprint(state) && !state.goalHit && state.score >= GOAL_POINTS) {
        state.goalHit = true;
        text += ' · Goal reached!';
        if (onGoal) onGoal();
      }
      showToast(text, kind);
    },

    // Run the clock, the gates and the saved bests while driving. Returns true when the run is over.
    tick(state, dt) {
      if (state.mode === 'race') {
        state.raceTime += dt;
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
      if (isSprint(state)) {
        // Every gate crossed adds time to the clock.
        const reached = Math.floor(state.dist / SPRINT_GAP);
        if (reached > state.gates) {
          const add = reached - state.gates;
          state.gates = reached;
          state.timeLeft += SPRINT_BONUS * add;
          if (onGate) onGate(state.gates, add);
        }
        if (state.gates > sprintBest.gates) {
          sprintBest.gates = state.gates;
          changed = true;
        }
        const distM = Math.floor(state.dist * M_PER_UNIT);
        if (distM > sprintBest.dist) {
          sprintBest.dist = distM;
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
        const daily = isDaily(state);
        const b = daily ? dailyBest : best;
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
      if (state.mode === 'race') {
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

      const sprint = isSprint(state);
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
        if (sprintBest.gates !== lastBestScore) {
          bestScoreValEl.textContent = String(sprintBest.gates);
          lastBestScore = sprintBest.gates;
        }
        if (sprintBest.dist !== lastBestDist) {
          bestDistValEl.textContent = formatDist(sprintBest.dist);
          lastBestDist = sprintBest.dist;
        }
      } else {
        const b = isDaily(state) ? dailyBest : best;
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

      if (state.mode === 'race') {
        const place = Math.min(4, Math.max(1, Math.round(state.racePlace) || 4));
        const time = Math.max(0, state.raceTime);
        newBest = runStartRace.place === 0 || place < runStartRace.place || time < runStartRace.time;
        if (raceBest.place === 0 || place < raceBest.place) raceBest.place = place;
        if (raceBest.time <= 0 || time < raceBest.time) raceBest.time = time;
        saveBest();
        const suffix = placeName(place);
        if (endKickerEl) endKickerEl.textContent = 'GT Race';
        endTitleEl.textContent = place === 1 ? 'You win!' : `${suffix} place`;
        endTitleEl.classList.toggle('done', place === 1);
        const who = state.raceWinner && state.raceWinner !== 'You' ? `${state.raceWinner} won. ` : '';
        endNoteEl.textContent = `${who}You finished ${suffix} of 4 in ${formatRaceTime(time)}.`;
        endScoreEl.textContent = `${suffix} / 4`;
        endDistEl.textContent = formatRaceTime(time);
        endBestScoreEl.textContent = raceBest.place ? placeName(raceBest.place) : suffix;
        endBestDistEl.textContent = raceBest.time ? formatRaceTime(raceBest.time) : formatRaceTime(time);
        ['Place', 'Time', 'Best place', 'Best time'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
        endNewEl.hidden = !newBest;
        endEl.hidden = false;
        againBtn.focus({ preventScroll: true });
        return newBest;
      }

      if (endKickerEl) endKickerEl.textContent = `Time's up`;
      const sprint = isSprint(state);
      if (isDaily(state)) {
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
      } else if (sprint) {
        newBest = sprintBest.gates > runStartBest.gates || sprintBest.dist > runStartBest.sdist;
        endTitleEl.textContent = 'Sprint over';
        endTitleEl.classList.toggle('done', newBest);
        endNoteEl.textContent = `You reached ${state.gates} ${state.gates === 1 ? 'gate' : 'gates'} and drove ${formatDist(distM)}.`;
        endScoreEl.textContent = String(state.gates);
        endDistEl.textContent = formatDist(distM);
        endBestScoreEl.textContent = String(sprintBest.gates);
        endBestDistEl.textContent = formatDist(sprintBest.dist);
        ['Gates', 'Distance', 'Best gates', 'Best distance'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
      } else {
        const reached = state.score >= GOAL_POINTS;
        newBest = best.score > runStartBest.score || best.dist > runStartBest.dist;
        endTitleEl.textContent = reached ? 'Goal reached!' : 'Goal missed';
        endTitleEl.classList.toggle('done', reached);
        endNoteEl.textContent = `You scored ${state.score} of ${GOAL_POINTS} points.`;
        endScoreEl.textContent = String(state.score);
        endDistEl.textContent = formatDist(distM);
        endBestScoreEl.textContent = String(best.score);
        endBestDistEl.textContent = formatDist(best.dist);
        ['Score', 'Distance', 'Best score', 'Best distance'].forEach((text, i) => {
          if (statLabelEls[i]) statLabelEls[i].textContent = text;
        });
      }
      if (copyBtn && !isDaily(state)) copyBtn.hidden = true;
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
