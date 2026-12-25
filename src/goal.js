/* ------------------------------------------------------------------ */
/*  Run goal, saved bests and the end-of-run card                      */
/* ------------------------------------------------------------------ */

export const RUN_TIME = 60; // seconds in one run
export const GOAL_POINTS = 1000; // score to reach before the timer runs out
const LOW_TIME = 10; // the timer turns red below this many seconds
const M_PER_UNIT = 4 / 3.6; // one road unit is one second at 4 km/h
const BEST_KEY = 'sunset-drive-best-v1'; // local storage key for the saved bests

function readBest() {
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    if (saved && Number.isFinite(saved.score) && Number.isFinite(saved.dist)) {
      return {
        score: Math.max(0, Math.round(saved.score)),
        dist: Math.max(0, Math.round(saved.dist)),
      };
    }
  } catch {
    /* Storage is blocked, or it holds junk. Start from zero. */
  }
  return { score: 0, dist: 0 };
}

function formatDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Returns the goal helpers. `state` holds score, dist, timeLeft and goalHit.
export function createGoal({ onAgain, onMenu, onGoal }) {
  const goalEl = document.getElementById('goal');
  const timeValEl = document.getElementById('time-val');
  const goalValEl = document.getElementById('goal-val');
  const goalTargetEl = document.getElementById('goal-target');
  const goalFillEl = document.getElementById('goal-fill');
  const bestScoreValEl = document.getElementById('best-score-val');
  const bestDistValEl = document.getElementById('best-dist-val');
  const menuNoteEl = document.getElementById('menu-note');
  const endEl = document.getElementById('end');
  const endTitleEl = document.getElementById('end-title');
  const endNoteEl = document.getElementById('end-note');
  const endNewEl = document.getElementById('end-new');
  const endScoreEl = document.getElementById('end-score');
  const endDistEl = document.getElementById('end-dist');
  const endBestScoreEl = document.getElementById('end-best-score');
  const endBestDistEl = document.getElementById('end-best-dist');
  const againBtn = document.getElementById('again');
  const toMenuBtn = document.getElementById('to-menu');

  const best = readBest();
  const runStartBest = { score: best.score, dist: best.dist };
  let bestDirty = false;
  let bestSaveT = 0;
  let lastTime = '';
  let lastGoal = -1;
  let lastGoalDone = false;
  let lastLow = false;
  let lastBestScore = -1;
  let lastBestDist = -1;

  function saveBest() {
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify({ score: best.score, dist: best.dist }));
    } catch {
      /* The run still works without storage. */
    }
  }

  function flushBest() {
    if (!bestDirty) return;
    bestDirty = false;
    saveBest();
  }

  window.addEventListener('pagehide', flushBest);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushBest();
  });

  againBtn.addEventListener('click', onAgain);
  toMenuBtn.addEventListener('click', onMenu);
  goalTargetEl.textContent = String(GOAL_POINTS);
  menuNoteEl.textContent = `Pick a body and a colour. Score ${GOAL_POINTS} points in ${RUN_TIME} seconds.`;

  return {
    best,

    // Start a run: fresh timer, goal and HUD caches, and remember the bests to beat.
    reset(state) {
      state.timeLeft = RUN_TIME;
      state.goalHit = false;
      runStartBest.score = best.score;
      runStartBest.dist = best.dist;
      lastTime = '';
      lastGoal = -1;
      lastGoalDone = false;
      lastLow = false;
      lastBestScore = -1;
      lastBestDist = -1;
      goalEl.classList.remove('done');
      timeValEl.classList.remove('low');
    },

    // Add points and show the toast. The first time the goal is reached, it says so.
    award(state, points, label, kind, showToast) {
      state.score += points;
      let text = `${label} +${points}`;
      if (!state.goalHit && state.score >= GOAL_POINTS) {
        state.goalHit = true;
        text += ' · Goal reached!';
        if (onGoal) onGoal();
      }
      showToast(text, kind);
    },

    // Run the timer and the saved bests while driving. Returns true when time is up.
    tick(state, dt) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);

      let changed = false;
      if (state.score > best.score) {
        best.score = state.score;
        changed = true;
      }
      const distM = Math.floor(state.dist * M_PER_UNIT);
      if (distM > best.dist) {
        best.dist = distM;
        changed = true;
      }
      if (changed && !bestDirty) {
        bestDirty = true;
        bestSaveT = 0.35;
      }
      if (bestDirty) {
        bestSaveT -= dt;
        if (bestSaveT <= 0) flushBest();
      }
      return state.timeLeft <= 0;
    },

    // Draw the goal card: timer, goal progress and bests.
    update(state, driving) {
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
    },

    // Fill and show the end-of-run card.
    end(state) {
      flushBest();
      const reached = state.score >= GOAL_POINTS;
      const newBest = best.score > runStartBest.score || best.dist > runStartBest.dist;
      endTitleEl.textContent = reached ? 'Goal reached!' : 'Goal missed';
      endTitleEl.classList.toggle('done', reached);
      endNoteEl.textContent = `You scored ${state.score} of ${GOAL_POINTS} points.`;
      endNewEl.hidden = !newBest;
      endScoreEl.textContent = String(state.score);
      endDistEl.textContent = formatDist(Math.floor(state.dist * M_PER_UNIT));
      endBestScoreEl.textContent = String(best.score);
      endBestDistEl.textContent = formatDist(best.dist);
      endEl.hidden = false;
      againBtn.focus({ preventScroll: true });
    },

    hide() {
      endEl.hidden = true;
    },
  };
}
