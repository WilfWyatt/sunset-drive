// Runs once from the patch workflow, then removes itself.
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

patch('src/main.js', [
  [
    `  // Esc closes the options panel, or pauses and resumes a run.
  if (e.code === 'Escape') {
    if (down && !e.repeat) {
      if (opts.isOpen()) opts.close();
      else if (running && !ended) togglePause();
    }
    return;
  }`,
    `  // Esc closes the options panel or the End this run? card, or pauses and
  // resumes a run.
  if (e.code === 'Escape') {
    if (down && !e.repeat) {
      if (opts.isOpen()) opts.close();
      else if (quitAsk) closeQuitAsk();
      else if (running && !ended) togglePause();
    }
    return;
  }`,
  ],
  [
    `  if (paused) return;
  // C swaps the driving camera between chase, hood and far chase.`,
    `  if (paused || quitAsk) return;
  // C swaps the driving camera between chase, hood and far chase.`,
  ],
  [
    `  const navOn = !running || paused || ended || opts.isOpen();`,
    `  const navOn = !running || paused || ended || opts.isOpen() || quitAsk;`,
  ],
  [
    `  if (startHit && gp) {
    if (opts.isOpen()) opts.close();
    else if (paused) resumeDrive();
    else if (!starting) {`,
    `  if (startHit && gp) {
    if (opts.isOpen()) opts.close();
    else if (quitAsk) closeQuitAsk();
    else if (paused) resumeDrive();
    else if (!starting) {`,
  ],
  [
    `  if (viewHit && running && !ended && !paused && !starting) setView(viewIdx + 1);`,
    `  if (viewHit && running && !ended && !paused && !starting && !quitAsk) setView(viewIdx + 1);`,
  ],
  [
    `// The garage button ends the run and goes back to the car and colour pick.
// Bests are kept: they are saved while you drive.
const garageBtn = document.getElementById('garage-btn');
garageBtn.addEventListener('click', () => {
  if (running) showMenu();
});`,
    `// The garage button ends the run and goes back to the car and colour pick.
// A wrong tap is easy on a phone, so it asks first. Bests are kept: they
// are saved while you drive.
const garageBtn = document.getElementById('garage-btn');
garageBtn.addEventListener('click', () => {
  if (!running) return;
  if (ended) showMenu();
  else openQuitAsk();
});`,
  ],
  [
    `/* ------------------------------------------------------------------ */
/*  Run flow: start, end, back to the menu                             */
/* ------------------------------------------------------------------ */

function clearInput() {`,
    `/* ------------------------------------------------------------------ */
/*  Run flow: start, end, back to the menu                             */
/* ------------------------------------------------------------------ */

let quitAsk = false; // true while the End this run? card is open

// Ask the browser to keep the phone screen on while a run is on the road,
// so the phone does not lock in the middle of a run. The lock is freed while
// paused, in the garage and when the page goes to the back. Browsers with
// no screen lock skip this; the game still runs.
const wakeApi = typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function';
let wakeWanted = false; // true while the run wants the screen kept on
let wakeLock = null; // the screen lock held now, if any
let wakeAsking = false; // true while a lock request waits for an answer

function releaseLock(lock) {
  if (!lock) return;
  try {
    const p = lock.release();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    /* The browser already freed the lock. */
  }
}

function dropWake() {
  const lock = wakeLock;
  wakeLock = null;
  releaseLock(lock);
}

function holdScreen(on) {
  wakeWanted = Boolean(on);
  if (!on) {
    dropWake();
    return;
  }
  if (!wakeApi || wakeLock || wakeAsking) return;
  wakeAsking = true;
  navigator.wakeLock
    .request('screen')
    .then((lock) => {
      wakeAsking = false;
      if (!wakeWanted || wakeLock) {
        releaseLock(lock);
        return;
      }
      wakeLock = lock;
      // The browser frees the lock by itself when the page hides.
      if (typeof lock.addEventListener === 'function') {
        lock.addEventListener('release', () => {
          if (wakeLock === lock) wakeLock = null;
        });
      }
    })
    .catch(() => {
      wakeAsking = false;
    });
}

function clearInput() {`,
  ],
  [
    `function beginDrive() {
  paused = false;
  pauseEl.hidden = true;
  opts.close();
  resetRun();
  ended = false;
  running = true;
  if (ghost.hasGhost()) showToast('Racing your best run', 'pass');`,
    `function beginDrive() {
  paused = false;
  quitAsk = false;
  pauseEl.hidden = true;
  quitEl.hidden = true;
  opts.close();
  resetRun();
  ended = false;
  running = true;
  holdScreen(true);
  if (ghost.hasGhost()) showToast('Racing your best run', 'pass');`,
  ],
  [
    `function pauseDrive() {
  if (!running || ended || paused || starting || opts.isOpen()) return;
  paused = true;
  clearInput();
  pauseEl.hidden = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function resumeDrive() {
  if (!paused) return;
  paused = false;
  pauseEl.hidden = true;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function togglePause() {
  if (paused) resumeDrive();
  else pauseDrive();
}
`,
    `function pauseDrive() {
  if (!running || ended || paused || starting || opts.isOpen() || quitAsk) return;
  paused = true;
  clearInput();
  holdScreen(false);
  pauseEl.hidden = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function resumeDrive() {
  if (!paused) return;
  paused = false;
  pauseEl.hidden = true;
  holdScreen(running && !ended);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function togglePause() {
  if (paused) resumeDrive();
  else pauseDrive();
}

// The End this run? card. Keeping the run goes back to the road, or to the
// pause card if the run was paused. Ending it goes back to the garage.
function openQuitAsk() {
  if (!running || ended || starting || quitAsk) return;
  quitAsk = true;
  clearInput();
  holdScreen(false);
  pauseEl.hidden = true;
  quitEl.hidden = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function closeQuitAsk() {
  if (!quitAsk) return;
  quitAsk = false;
  quitEl.hidden = true;
  if (paused) pauseEl.hidden = false;
  else holdScreen(running && !ended);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function endFromQuitAsk() {
  if (!quitAsk) return;
  quitAsk = false;
  quitEl.hidden = true;
  showMenu();
}
`,
  ],
  [
    `  smoke.clear();
  clearInput();
  flashEl.classList.remove('on');`,
    `  smoke.clear();
  clearInput();
  holdScreen(false);
  flashEl.classList.remove('on');`,
  ],
  [
    `function showMenu() {
  if (starting) return;
  running = false;
  ended = false;
  paused = false;
  pauseEl.hidden = true;
  opts.close();`,
    `function showMenu() {
  if (starting) return;
  running = false;
  ended = false;
  paused = false;
  quitAsk = false;
  pauseEl.hidden = true;
  quitEl.hidden = true;
  holdScreen(false);
  opts.close();`,
  ],
  [
    `// Pause card buttons and the pause button on the right of the screen.
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('resume').addEventListener('click', resumeDrive);
document.getElementById('restart').addEventListener('click', restartRun);
document.getElementById('pause-garage').addEventListener('click', showMenu);
document.getElementById('pause-options').addEventListener('click', () => {
  if (!starting) opts.open();
});`,
    `// Pause card buttons and the pause button on the right of the screen.
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('resume').addEventListener('click', resumeDrive);
document.getElementById('restart').addEventListener('click', restartRun);
document.getElementById('pause-garage').addEventListener('click', openQuitAsk);
document.getElementById('pause-options').addEventListener('click', () => {
  if (!starting) opts.open();
});

// End this run? card buttons. Keep driving goes back to the road (or to the
// pause card); End run goes back to the garage.
const quitEl = document.getElementById('quit');
document.getElementById('quit-stay').addEventListener('click', closeQuitAsk);
document.getElementById('quit-end').addEventListener('click', endFromQuitAsk);

// When the page goes to the back (a call, a notification or an app switch),
// pause the run so the car is safe when the player comes back. The countdown
// holds itself, so pauseDrive() leaves it alone. On return, ask again for
// the screen lock if the run still wants it.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseDrive();
    dropWake();
  } else if (wakeWanted) {
    holdScreen(true);
  }
});`,
  ],
  [
    `  // While paused, time stops: no driving, no clock, no rivals, no rain or smoke.
  const dt = paused || starting ? 0 : raw;
  const driving = running && !ended && !paused && !starting;`,
    `  // While paused or on the End this run? card, time stops: no driving, no
  // clock, no rivals, no rain or smoke.
  const dt = paused || starting || quitAsk ? 0 : raw;
  const driving = running && !ended && !paused && !starting && !quitAsk;`,
  ],
]);

patch('src/padnav.js', [
  [
    `    if (isOptionsOpen()) return document.getElementById('options');
    const pauseEl = document.getElementById('pause');
    if (shown(pauseEl)) return pauseEl;`,
    `    if (isOptionsOpen()) return document.getElementById('options');
    const quitEl = document.getElementById('quit');
    if (shown(quitEl)) return quitEl;
    const pauseEl = document.getElementById('pause');
    if (shown(pauseEl)) return pauseEl;`,
  ],
  [
    `      if (isOptionsOpen()) {
        closeOptions();
        return;
      }
      // B steps back one menu screen while the menu is open.`,
    `      if (isOptionsOpen()) {
        closeOptions();
        return;
      }
      // B keeps the run on the End this run? card.
      const quitEl = document.getElementById('quit');
      if (shown(quitEl)) {
        const stay = document.getElementById('quit-stay');
        if (stay) stay.click();
        return;
      }
      // B steps back one menu screen while the menu is open.`,
  ],
]);

patch('index.html', [
  [
    `    <div id='options' class='pause' hidden>`,
    `    <div id='quit' class='pause' hidden>
      <section class='pause-card' role='dialog' aria-modal='true' aria-labelledby='quit-title'>
        <span class='kicker'>Sunset Drive</span>
        <h2 id='quit-title'>End this run?</h2>
        <p class='pause-note'>The run stops and you go back to the garage. Your bests are kept.</p>
        <div class='pause-actions'>
          <button type='button' id='quit-stay' class='start'>
            <span>Keep driving</span>
            <svg viewBox='0 0 24 24' aria-hidden='true'><path d='M5 12h13M12 6l6 6-6 6' /></svg>
          </button>
          <button type='button' id='quit-end' class='pill danger'>End run</button>
        </div>
      </section>
    </div>

    <div id='options' class='pause' hidden>`,
  ],
]);

patch('src/style.css', [
  [
    `.pause-actions .start,
#pause-options {
  grid-column: 1 / -1;
}`,
    `.pause-actions .start,
#pause-options,
#quit-end {
  grid-column: 1 / -1;
}`,
  ],
]);

patch('README.md', [
  [
    `- **Garage:** tap the garage button while driving to end the run and go back to the start menu. Your best results are kept, and you can swap car, colour or mode without reloading.`,
    `- **Garage:** tap the garage button while driving. The game asks **End this run?** first, so a wrong tap does not end the run. Tap **Keep driving** to stay on the road, or **End run** to go back to the start menu. Your best results are kept, and you can swap car, colour or mode without reloading.`,
  ],
  [
    `- **Pause:** press ESC, press Start on a gamepad, or tap the pause button. The road, clock, rivals and weather hold still. The pause card has **Resume**, **Restart run** (same car and mode from the start line), **Garage** (end the run and return to the start menu) and **Options**.`,
    `- **Pause:** press ESC, press Start on a gamepad, or tap the pause button. The road, clock, rivals and weather hold still. The pause card has **Resume**, **Restart run** (same car and mode from the start line), **Garage** (asks before it ends the run and returns to the start menu) and **Options**.
- **Auto pause:** the run pauses by itself when the page goes to the back, for example on a call, a notification or an app switch. Tap **Resume** to carry on.`,
  ],
  [
    `- **Pad menu:** when no run is active, the D-pad or stick moves an orange ring between buttons in the menus and cards. A selects, Start drives or pauses, and B goes back a step or closes a panel. Locked pickers are skipped.`,
    `- **Pad menu:** when no run is active, the D-pad or stick moves an orange ring between buttons in the menus and cards. A selects, Start drives or pauses, and B goes back a step or closes a panel. Locked pickers are skipped. On the **End this run?** card, Start or B keeps driving.
- **Screen stay-awake:** while a run is on the road, the game asks the browser to keep the phone screen on, so it does not lock in the middle of a run. The screen can sleep again while paused or in the garage. Browsers without a screen lock work as before.`,
  ],
]);
