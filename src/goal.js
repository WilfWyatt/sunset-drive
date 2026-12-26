/* ------------------------------------------------------------------ */
/*  Run modes, saved bests and the end-of-run card                     */
/* ------------------------------------------------------------------ */

export const RUN_TIME = 90; // seconds in one Score run
export const GOAL_POINTS = 1000; // score to reach before the timer runs out
export const SPRINT_TIME = 20; // seconds on the clock at the start of a Sprint
export const SPRINT_GAP = 167; // road units from one checkpoint gate to the next
export const SPRINT_BONUS = 3; // seconds added at each gate
export const SPRINT_DUSK = 3300; // road units from day to night in a Sprint

const LOW_TIME = 10; // the timer turns red below this many seconds
const M_PER_UNIT = 4 / 3.6; // one road unit is one second at 4 km/h
const BEST_KEY = 'sunset-drive-best-v1'; // local storage key for the Score run bests
const SPRINT_KEY = 'sunset-drive-sprint-best-v1'; // ... and for the Sprint bests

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

function formatDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Returns the goal helpers. `state` holds mode, score, dist, timeLeft,
// gates and goalHit.
export function createGoal({ onAgain, onMenu, onGoal, onGate }) {
  const goalEl = document.getElementById('goal');
  const timeValEl = document.getElementById('time-val');
  const goalLabelEl = document.getElementById('goal-label');
  const goalValEl = document.getElementById('goal-val');
  const goalSepEl = document.getElementById('goal-sep');
  const goalTargetEl = document.getElementById('goal-target');
  const hintTailEl = document.getElementById('hint-tail');
  const goalFillEl = document.getElementById('goal-fill');
  const bestScoreValEl = document.getElementById('best-score-val');
  const bestDistValEl = document.getElementById('best-dist-val');
  const endEl = document.getElementById('end');
  const endTitleEl = document.getElementById('end-title');
  const endNoteEl = document.getElementById('end-note');
  const endNewEl = document.getElementById('end-new');
  const endScoreEl = document.getElementById('end-score');
  const endDistEl = document.getElementById('end-dist');
  const endBestScoreEl = document.getElementById('end-best-score');
  const endBestDistEl = document.getElementById('end-best-dist');
  const statLabelEls = [...document.querySelectorAll('.end-stats .stat span')];
  const againBtn = document.getElementById('again');
  const toMenuBtn = document.getElementById('to-menu');

  const best = readBest(BEST_KEY, 'score', 'dist');
  const sprintBest = readBest(SPRINT_KEY, 'gates', 'dist');
  const runStartBest = { score: best.score, dist: best.dist, gates: sprintBest.gates, sdist: sprintBest.dist };
  let goalDirty = false;
  let goalSaveT = 0;
  let sprintDirty = false;
  let sprintSaveT = 0;
  let lastTime = '';
  let lastGoal = -1;
  let lastGoalDone = false;
  let lastFill = -1;
  let lastLow = false;
  let lastBestScore = -1;
  let lastBestDist = -1;

  function saveBest() {
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify({ score: best.score, dist: best.dist }));
      localStorage.setItem(SPRINT_KEY, JSON.stringify({ gates: sprintBest.gates, dist: sprintBest.dist }));
    } catch {
      /* The run still works without storage. */
    }
  }

  function flushBest() {
    if (!goalDirty && !sprintDirty) return;
    goalDirty = false;
    sprintDirty = false;
    saveBest();
  }

  window.addEventListener('pagehide', flushBest);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushBest();
  });

  againBtn.addEventListener('click', onAgain);
  toMenuBtn.addEventListener('click', onMenu);

  const isSprint = (state) => state.mode === 'sprint';

  return {
    best,
    sprintBest,

    // Start a run: fresh timer, gate count and HUD caches, and remember the bests to beat.
    reset(state) {
      flushBest();
      const sprint = isSprint(state);
      state.timeLeft = sprint ? SPRINT_TIME : RUN_TIME;
      state.goalHit = false;
      state.gates = 0;
      runStartBest.score = best.score;
      runStartBest.dist = best.dist;
      runStartBest.gates = sprintBest.gates;
      runStartBest.sdist = sprintBest.dist;
      lastTime = '';
      lastGoal = -1;
      lastGoalDone = false;
      lastFill = -1;
      lastLow = false;
      lastBestScore = -1;
      lastBestDist = -1;
      goalEl.classList.remove('done');
      goalEl.classList.toggle('sprint', sprint);
      timeValEl.classList.remove('low');
      goalLabelEl.textContent = sprint ? 'Gates' : 'Goal';
      goalSepEl.hidden = sprint;
      goalTargetEl.hidden = sprint;
      if (!sprint) goalTargetEl.textContent = String(GOAL_POINTS);
      if (hintTailEl) hintTailEl.textContent = sprint ? `drive under each gate for +${SPRINT_BONUS}s` : 'pass traffic close for points';
    },

    // Add points and show the toast. In a Score run, the first time the goal is reached, it says so.
    award(state, points, label, kind, showToast) {
      state.score += points;
      let text = `${label} +${points}`;
      if (!isSprint(state) && !state.goalHit && state.score >= GOAL_POINTS) {
        state.goalHit = true;
        text += ' · Goal reached!';
        if (onGoal) onGoal();
      }
      showToast(text, kind);
    },

    // Run the timer, the gates and the saved bests while driving. Returns true when time is up.
    tick(state, dt) {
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
        if (state.score > best.score) {
          best.score = state.score;
          changed = true;
        }
        const distM = Math.floor(state.dist * M_PER_UNIT);
        if (distM > best.dist) {
          best.dist = distM;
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
      }
      return state.timeLeft <= 0;
    },

    // Draw the goal card: timer, progress (points or next gate) and bests.
    update(state, driving) {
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
        const goalNow = Math.min(state.score, GOAL_POINTS);
        const done = state.score >= GOAL_POINTS;
        if (goalNow !== lastGoal || done !== lastGoalDone) {
          goalValEl.textContent = String(goalNow);
          goalFillEl.style.width = `${(goalNow / GOAL_POINTS) * 100}%`;
          goalEl.classList.toggle('done', done);
          lastGoal = goalNow;
          lastGoalDone = done;
        }
        if (best.score !== lastBestScore) {
          bestScoreValEl.textContent = String(best.score);
          lastBestScore = best.score;
        }
        if (best.dist !== lastBestDist) {
          bestDistValEl.textContent = formatDist(best.dist);
          lastBestDist = best.dist;
        }
      }
    },

    // Fill and show the end-of-run card. Returns true when a new best was set.
    end(state) {
      flushBest();
      const sprint = isSprint(state);
      const distM = Math.floor(state.dist * M_PER_UNIT);
      let newBest;
      if (sprint) {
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
