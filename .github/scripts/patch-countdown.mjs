import { readFileSync, writeFileSync } from 'node:fs';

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

const countdown = `import { playMenuSound } from './sound.js';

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
  box.append(label, num);
  body.appendChild(box);

  let active = false;
  let elapsed = 0;
  let shown = -1;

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
`;
writeFileSync('src/countdown.js', countdown);

patch('src/main.js', [
  [
    `import { createPadNav } from './padnav.js';
`,
    `import { createPadNav } from './padnav.js';
import { createCountdown } from './countdown.js';
`,
  ],
  [
    `let running = false;
let paused = false;
`,
    `let running = false;
let paused = false;
let starting = false; // race-start state: the countdown runs in the game loop
`,
  ],
  [
    `  if (e.code === 'KeyC') {
    if (down && !e.repeat) setView(viewIdx + 1);
    return;
  }`,
    `  if (e.code === 'KeyC') {
    if (down && !e.repeat && !starting) setView(viewIdx + 1);
    return;
  }`,
  ],
  [
    `  const start = held(9);
  const startHit = start && !padStart;
  if (startHit && gp) {
    if (opts.isOpen()) opts.close();
    else if (paused) resumeDrive();
    else if (running && !ended) pauseDrive();
    else startDrive();
  }
  padStart = start;`,
    `  const start = held(9);
  const startHit = start && !padStart;
  if (startHit && gp) {
    if (opts.isOpen()) opts.close();
    else if (paused) resumeDrive();
    else if (!starting) {
      if (running && !ended) pauseDrive();
      else startDrive();
    }
  }
  padStart = start;`,
  ],
  [
    `  const view = held(3);
  const viewHit = view && !padView;
  if (viewHit && running && !ended && !paused) setView(viewIdx + 1);
`,
    `  const view = held(3);
  const viewHit = view && !padView;
  if (viewHit && running && !ended && !paused && !starting) setView(viewIdx + 1);
`,
  ],
  [
    `const menu = createMenu({ state, car, onStart: startDrive, onLayout: fitCamera });
`,
    `const menu = createMenu({ state, car, onStart: startDrive, onLayout: fitCamera });
// The start countdown shows 3, 2, 1, GO!! and is stepped by the game loop.
const countdown = createCountdown();
`,
  ],
  [
    `  menu.hide();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function startDrive() {`,
    `  menu.hide();
  // Every run start goes through the countdown race-start state.
  starting = true;
  countdown.start();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function startDrive() {`,
  ],
  [
    `function restartRun() {
  if (!running) return;
`,
    `function restartRun() {
  if (!running || starting) return;
`,
  ],
  [
    `function pauseDrive() {
  if (!running || ended || paused || opts.isOpen()) return;
`,
    `function pauseDrive() {
  if (!running || ended || paused || starting || opts.isOpen()) return;
`,
  ],
  [
    `function showMenu() {
  running = false;
`,
    `function showMenu() {
  if (starting) return;
  running = false;
`,
  ],
  [
    `document.getElementById('pause-options').addEventListener('click', () => opts.open());
`,
    `document.getElementById('pause-options').addEventListener('click', () => {
  if (!starting) opts.open();
});
`,
  ],
  [
    `function animate() {
  const raw = Math.min(clock.getDelta(), 0.05);
  pollGamepad(raw);
  // While paused, time stops: no driving, no clock, no rivals, no rain or smoke.
  const dt = paused ? 0 : raw;
  const driving = running && !ended && !paused;
`,
    `function animate() {
  const delta = clock.getDelta();
  const raw = Math.min(delta, 0.05);
  pollGamepad(raw);
  // Race-start state: the loop steps the countdown. While it counts, the
  // race clock, rivals, traffic and car stay on the start line.
  if (starting) {
    countdown.tick(Math.min(delta, 0.25));
    if (!countdown.active) starting = false;
  }
  // While paused, time stops: no driving, no clock, no rivals, no rain or smoke.
  const dt = paused || starting ? 0 : raw;
  const driving = running && !ended && !paused && !starting;
`,
  ],
]);

patch('src/menu.js', [
  [
    `import { playMenuSound } from './sound.js';
import { initCountdown } from './countdown.js';
`,
    `import { playMenuSound } from './sound.js';
`,
  ],
  [
    `  setScreen('title', false);
  syncAll();
  initCountdown();
`,
    `  setScreen('title', false);
  syncAll();
`,
  ],
]);
