import { playMenuSound } from './sound.js';

/* ------------------------------------------------------------------ */
/*  Race start countdown: 3, 2, 1, GO!!                                */
/* ------------------------------------------------------------------ */

// The countdown is a race-start state owned by the game loop. The loop
// calls start() when a run begins, then tick(dt) each frame. While tick()
// returns true, the loop keeps the clock, rivals and traffic at the start
// line. This module shows the steps and plays their sounds only. It does
// not change the frame loop, the gamepad or the pause state.
const STEPS = [
  { text: '3', dur: 650, sound: 'count' },
  { text: '2', dur: 650, sound: 'count' },
  { text: '1', dur: 650, sound: 'count' },
  { text: 'GO!!', dur: 650, sound: 'go' },
];

// Short tips shown under the count. Each run shows the next one in the list.
const TIPS = [
  'Pass close to traffic for near-miss points.',
  'Press C or tap the eye button to change the camera view.',
  'Drift mode: hold Shift or DRIFT and keep speed in the band.',
  'Drift loops are closed to traffic; slide the bends for points.',
  'Each Sprint checkpoint gate adds 3 seconds to the clock.',
  'Pass traffic in a row to raise your combo, up to ×5.',
  'A crash resets your combo and costs most of your speed.',
  'The Daily is the same run for everyone today.',
  'Free drive has no clock, no records and no rivals.',
  'Each Sunset Cup round adds points on its own course.',
  'Press Esc or Start on a pad to pause a run.',
];

export function createCountdown() {
  const body = document.body;
  const box = document.createElement('div');
  box.id = 'countdown';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'assertive');
  box.setAttribute('aria-atomic', 'true');
  const label = document.createElement('span');
  label.className = 'cd-label';
  label.textContent = 'Get ready';
  const num = document.createElement('span');
  num.className = 'cd-num';
  const tip = document.createElement('span');
  tip.className = 'cd-tip';
  box.append(label, num, tip);
  body.appendChild(box);

  let active = false;
  let elapsed = 0;
  let shown = -1;
  let tipIdx = Math.floor(Math.random() * TIPS.length);

  function render(i) {
    const s = STEPS[i];
    label.textContent = s.sound === 'go' ? '' : 'Get ready';
    num.textContent = s.text;
    box.dataset.step = s.sound === 'go' ? 'go' : 'num';
    num.style.animation = 'none';
    void num.offsetWidth;
    num.style.animation = '';
    playMenuSound(s.sound);
  }

  function stop() {
    if (!active) return;
    active = false;
    body.classList.remove('counting');
    box.removeAttribute('data-step');
    num.textContent = '';
    label.textContent = 'Get ready';
    shown = -1;
  }

  function start() {
    active = true;
    elapsed = 0;
    shown = 0;
    tip.textContent = TIPS[tipIdx % TIPS.length];
    tipIdx += 1;
    body.classList.add('counting');
    render(0);
  }

  // The step shown at a count time in milliseconds, or STEPS.length when
  // the whole count is done.
  function stepAt(ms) {
    let edge = 0;
    for (let i = 0; i < STEPS.length; i++) {
      edge += STEPS[i].dur;
      if (ms < edge) return i;
    }
    return STEPS.length;
  }

  // Advance the count by dt seconds. Returns true while the count is active.
  function tick(dt) {
    if (!active) return false;
    elapsed += Math.max(0, dt) * 1000;
    const i = stepAt(elapsed);
    if (i >= STEPS.length) {
      stop();
      return false;
    }
    if (i !== shown) {
      shown = i;
      render(i);
    }
    return true;
  }

  return {
    start,
    tick,
    stop,
    get active() {
      return active;
    },
  };
}
