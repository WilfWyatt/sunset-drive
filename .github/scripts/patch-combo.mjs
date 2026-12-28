// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';

const BT = String.fromCharCode(96);
const D = String.fromCharCode(36);

function patch(file, pairs) {
  let text = readFileSync(file, 'utf8');
  for (const [before, after] of pairs) {
    const at = text.indexOf(before);
    if (at < 0) throw new Error('Missing block in ' + file + ': ' + before.slice(0, 70));
    if (text.indexOf(before, at + 1) >= 0) throw new Error('Block is not unique in ' + file + ': ' + before.slice(0, 70));
    text = text.slice(0, at) + after + text.slice(at + before.length);
  }
  writeFileSync(file, text);
}

patch('src/goal.js', [
  [
    `export const GOAL_POINTS = 1000; // score to reach before the timer runs out`,
    `export const GOAL_POINTS = 1000; // score to reach before the timer runs out
export const MAX_COMBO = 5; // highest combo multiplier from chained overtakes and near misses`,
  ],
  [
    `  const standingsEl = document.getElementById('standings');
  const bestScoreValEl = document.getElementById('best-score-val');`,
    `  const standingsEl = document.getElementById('standings');
  const comboEl = document.getElementById('combo');
  const comboValEl = document.getElementById('combo-val');
  const bestScoreValEl = document.getElementById('best-score-val');`,
  ],
  [
    `  let lastFill = -1;
  let lastLow = false;`,
    `  let lastFill = -1;
  let lastCombo = -1;
  let lastLow = false;`,
  ],
  [
    `      state.goalHit = false;
      state.gates = 0;
      state.raceTime = 0;`,
    `      state.goalHit = false;
      state.gates = 0;
      state.combo = 0;
      state.raceTime = 0;`,
  ],
  [
    `      lastFill = -1;
      lastLow = false;
      lastBestScore = -1;`,
    `      lastFill = -1;
      lastCombo = -1;
      if (comboEl) {
        comboEl.hidden = true;
        comboEl.classList.remove('pop');
      }
      lastLow = false;
      lastBestScore = -1;`,
  ],
  [
    `    // Add points and show the toast. In a Score run, the first time the goal is reached, it says so.
    // A GT Race gives no score points, so it skips this.
    award(state, points, label, kind, showToast) {
      if (state.mode === 'race') return;
      state.score += points;`,
    `    // Add points and show the toast. Each overtake or near miss in a row raises
    // the combo by one step, up to x5, and scores at that multiplier. In a
    // Score run, the first time the goal is reached, it says so. A GT Race
    // gives no score points, so it skips this.
    award(state, points, label, kind, showToast) {
      if (state.mode === 'race') return;
      state.combo = Math.min(MAX_COMBO, (state.combo || 0) + 1);
      const mult = state.combo;
      const gained = points * mult;
      state.score += gained;`,
  ],
  [
    '      let text = ' + BT + D + '{label} +' + D + '{points}' + BT + ';',
    `      let text = mult > 1 ? label + ' +' + gained + ' ×' + mult : label + ' +' + gained;`,
  ],
  [
    `      showToast(text, kind);
    },

    // Run the clock, the gates and the saved bests while driving. Returns true when the run is over.`,
    `      showToast(text, kind);
    },

    // A crash breaks the combo chain. Returns true when the combo badge was on.
    breakCombo(state) {
      const shown = (state.combo || 0) >= 2;
      state.combo = 0;
      return shown;
    },

    // Run the clock, the gates and the saved bests while driving. Returns true when the run is over.`,
  ],
  [
    `    // Draw the goal card: timer, progress (points, next gate or race place) and bests.
    update(state, driving) {
      if (state.mode === 'race') {`,
    `    // Draw the goal card: timer, progress (points, next gate or race place) and bests.
    update(state, driving) {
      const combo = state.mode === 'race' ? 0 : Math.min(MAX_COMBO, state.combo || 0);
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
      if (state.mode === 'race') {`,
  ],
]);

patch('src/main.js', [
  [
    `  color: pick.color,
  score: 0,
  dist: 0,`,
    `  color: pick.color,
  score: 0,
  combo: 0,
  dist: 0,`,
  ],
  [
    `  t.jolt = 1;
  t.laneKick = -dir * 0.36;

  sound.crash();
  buzz(80, 0.8);
  showToast('Crash!', 'crash');`,
    `  t.jolt = 1;
  t.laneKick = -dir * 0.36;

  // A crash breaks the combo chain.
  const lostCombo = goal.breakCombo(state);
  sound.crash();
  buzz(80, 0.8);
  showToast(lostCombo ? 'Crash! Combo lost' : 'Crash!', 'crash');`,
  ],
  [
    `  state.crashT = state.crashDur;
  state.shake = 0.75;
  state.crashCooldown = 1.0;
  sound.crash();
  buzz(80, 0.8);
  showToast('Crash!', 'crash');`,
    `  state.crashT = state.crashDur;
  state.shake = 0.75;
  state.crashCooldown = 1.0;
  // A rival hit is a crash too, so it breaks the combo.
  goal.breakCombo(state);
  sound.crash();
  buzz(80, 0.8);
  showToast('Crash!', 'crash');`,
  ],
  [
    `if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, gates, camera, settings, sound };`,
    `if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, gates, camera, settings, sound, goal };`,
  ],
]);

patch('index.html', [
  [
    `      <div id='score' aria-label='Score'><span class='score-label'>Score</span><span id='score-val'>0</span></div>`,
    `      <div id='score' aria-label='Score'><span id='combo' hidden><b id='combo-val'>×2</b></span><span class='score-label'>Score</span><span id='score-val'>0</span></div>`,
  ],
]);

patch('src/style.css', [
  [
    `#score-val {
  min-width: 1.6ch;
  font-size: 24px;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.02em;
  text-align: right;
}

/* Sound on/off button. It sits under the score pill and stays on top of the cards. */`,
    `#score-val {
  min-width: 1.6ch;
  font-size: 24px;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.02em;
  text-align: right;
}

/* Combo badge inside the score pill, from x2 up, after chained passes. */
#combo {
  align-self: center;
  padding: 3px 8px 4px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ff7a3d, #e8452a);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4);
  color: #fff7ef;
  font-size: 13px;
  font-weight: 900;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

#combo.pop {
  animation: comboPop 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.4);
}

@keyframes comboPop {
  from {
    transform: scale(0.65);
  }
  to {
    transform: scale(1);
  }
}

/* Sound on/off button. It sits under the score pill and stays on top of the cards. */`,
  ],
  [
    `  #score-val {
    font-size: 20px;
  }

  #goal {`,
    `  #score-val {
    font-size: 20px;
  }

  #combo {
    padding: 2px 6px 3px;
    font-size: 11px;
  }

  #goal {`,
  ],
]);

patch('README.md', [
  [
    `- **Overtake:** +50 points.
- **Near miss:** +250 points. Pass close to a car without touching it.
- **Crash:** you lose most of your speed. The view shakes, the screen flashes red, and the car wobbles. You get no points for that car until it pulls ahead and you pass it again.`,
    `- **Overtake:** +50 points.
- **Near miss:** +250 points. Pass close to a car without touching it.
- **Combo multiplier:** each overtake or near miss in a row raises the multiplier by one step, up to ×5. The first pass scores ×1, the second scores ×2, and the fifth and later passes score ×5. A badge in the score pill shows the combo from ×2 up. A crash resets the multiplier to ×1, and so does a new run. Sprint and the Daily challenge use the same combo; GT Race gives no score points.
- **Crash:** you lose most of your speed. The view shakes, the screen flashes red, and the car wobbles. You get no points for that car until it pulls ahead and you pass it again. A crash also resets your combo.`,
  ],
]);

patch('.github/workflows/deploy.yml', [
  [
    `    paths-ignore:
      - .github/scripts/patch-phone.mjs
      - .github/workflows/patch-phone.yml`,
    `    paths-ignore:
      - .github/scripts/patch-combo.mjs
      - .github/workflows/patch-combo.yml`,
  ],
]);
