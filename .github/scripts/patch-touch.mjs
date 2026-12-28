// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';

const BT = String.fromCharCode(96);
const D = String.fromCharCode(36);
const DQ = String.fromCharCode(34);
const BS = String.fromCharCode(92);

// Backticks, dollar signs, double quotes and backslashes in the patched
// code are kept as placeholder characters here and swapped back, so this
// script has no literal quote or backslash.
function fix(s) {
  return s
    .replaceAll(String.fromCharCode(167), BT)
    .replaceAll(String.fromCharCode(164), D)
    .replaceAll(String.fromCharCode(182), DQ)
    .replaceAll(String.fromCharCode(166), BS);
}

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

patch(
  'README.md',
  [
  [fix(`- **Steer:** ← and → (or A and D) for full lock. Touch: drag the knob behind the steering wheel. A small slide steers gently, the full width gives a sharp turn, and letting go centres the wheel.`), fix(`- **Steer:** ← and → (or A and D) for full lock. Touch: drag the knob behind the steering wheel. A small slide steers gently, the full width gives a sharp turn, and letting go centres the wheel. In Options, **Touch steering** can change touch steering to drag on the steering half of the screen or tilt the phone, and **Left-handed layout** swaps the wheel and the pedals.`)],
  [fix(`  - **Vibration and rumble:** when on, crashes and barrier hits vibrate a phone and rumble a gamepad.
  - **Rival pace:** sets how fast the GT Race rivals drive: **Easy**, **Normal** (the default) or **Fast**. A change works on a paused race too.`), fix(`  - **Vibration and rumble:** when on, crashes and barrier hits vibrate a phone and rumble a gamepad.
  - **Touch steering:** sets how steering works on a touch screen: **Wheel** (drag the knob behind the steering wheel, the default), **Half screen** (touch anywhere on the steering half of the screen and slide left or right; where you touch is the centre, and about a third of that half gives full lock) or **Tilt** (lean the phone left and right). With Tilt, the angle you hold the phone at when a run starts is straight ahead; tap **Tilt** again to set the angle you hold now as straight ahead. A phone browser may ask for motion access when you pick Tilt. If access is off or no sensor answers, a note says so and the wheel still steers.
  - **Left-handed layout:** swaps the touch controls: the steering wheel sits on the right and **BRAKE** and **GAS** sit on the left. In Half screen steering, the steering half moves to the right side too.
  - **Rival pace:** sets how fast the GT Race rivals drive: **Easy**, **Normal** (the default) or **Fast**. A change works on a paused race too.`)],
  ]
);

patch(
  'index.html',
  [
  [fix(`      <div id='hint'>Hold <b>↑</b> or <b>W</b> to go · <b>←</b> <b>→</b> to steer · <b>↓</b> or <b>S</b> to brake · <span id='hint-tail'>pass traffic close for points</span></div>
      <div id='touch'>`), fix(`      <div id='hint'>Hold <b>↑</b> or <b>W</b> to go · <b>←</b> <b>→</b> to steer · <b>↓</b> or <b>S</b> to brake · <span id='hint-tail'>pass traffic close for points</span></div>
      <div id='steer-zone' aria-hidden='true'></div>
      <div id='touch'>`)],
  [fix(`          <button type='button' id='opt-rumble' class='switch' role='switch' aria-checked='true' aria-label='Vibration and rumble'><i></i></button>
        </div>`), fix(`          <button type='button' id='opt-rumble' class='switch' role='switch' aria-checked='true' aria-label='Vibration and rumble'><i></i></button>
        </div>
        <div class='opt-row opt-pace opt-steer' role='group' aria-label='Touch steering'>
          <div class='opt-steer-top'>
            <span class='opt-text'><b>Touch steering</b><small>Wheel, drag on the steering half, or tilt the phone</small></span>
            <span class='opt-inline'><b>Left-hand</b><button type='button' id='opt-left-hand' class='switch' role='switch' aria-checked='false' aria-label='Left-handed layout'><i></i></button></span>
          </div>
          <div class='pace-pick steer-pick' id='opt-steer'>
            <button type='button' class='pace-btn' data-steer='wheel' aria-pressed='true'>Wheel</button>
            <button type='button' class='pace-btn' data-steer='half' aria-pressed='false'>Half screen</button>
            <button type='button' class='pace-btn' data-steer='tilt' aria-pressed='false'>Tilt</button>
          </div>
          <p id='opt-steer-note' class='opt-note' hidden></p>
        </div>`)],
  ]
);

patch(
  'src/main.js',
  [
  [fix(`// Steering slider: the thumb drags the knob behind the wheel. The further
// from the middle, the sharper the steer; letting go centres it again.
const steerEl = document.getElementById('steer');
const knobEl = steerEl.querySelector('.steer-knob');
const wheelEl = steerEl.querySelector('.steer-wheel');
let steerPad = 0; // analogue steering from the slider, -1..1
let steerDrag = false;
let steerShown = -999; // last value written to the wheel and knob`), fix(`// Touch steering. The default wheel slider: the thumb drags the knob behind
// the wheel. The further from the middle, the sharper the steer; letting go
// centres it again. The Options panel can switch touch steering to drag
// anywhere on the steering half of the screen, or tilt the phone. The
// left-handed layout mirrors the wheel and the pedals.
const steerEl = document.getElementById('steer');
const knobEl = steerEl.querySelector('.steer-knob');
const wheelEl = steerEl.querySelector('.steer-wheel');
const zoneEl = document.getElementById('steer-zone');
const steerNoteEl = document.getElementById('opt-steer-note');
let steerPad = 0; // analogue steering from the touch controls, -1..1
let steerDrag = false;
let zoneId = null; // pointer id of a drag on the steering half, if any
let zoneX = 0; // where the steering half drag started
let zoneSpan = 64; // pixels from the touch point to full lock
let steerShown = -999; // last value written to the wheel and knob

function setSteerNote(text) {
  if (!steerNoteEl) return;
  steerNoteEl.textContent = text || '';
  steerNoteEl.hidden = !text;
}`)],
  [fix(`  steerPad = 0;
  steerEl.classList.remove('on');
}

steerEl.addEventListener('pointerdown', (e) => {`), fix(`  zoneId = null;
  steerPad = 0;
  steerEl.classList.remove('on');
}

steerEl.addEventListener('pointerdown', (e) => {
  // The wheel steers in Wheel mode and when Tilt falls back to the wheel.
  if (document.body.dataset.steer !== 'wheel') return;`)],
  [fix(`steerEl.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('blur', steerRelease);`), fix(`steerEl.addEventListener('contextmenu', (e) => e.preventDefault());

// Steering half: touch anywhere on the steering side of the screen, then
// slide left or right. Where the touch starts is the centre; full lock is
// about a third of the half-screen width from there. Let go to centre.
function zoneStart(e) {
  if (settings.steer !== 'half') return;
  e.preventDefault();
  zoneId = e.pointerId;
  zoneX = e.clientX;
  zoneSpan = clamp(zoneEl.clientWidth * 0.36, 52, 84);
  steerPad = 0;
  steerEl.classList.add('on');
  hintEl.classList.add('hide');
  try {
    zoneEl.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
}

function zoneMove(e) {
  if (zoneId === null || e.pointerId !== zoneId) return;
  steerPad = clamp((e.clientX - zoneX) / zoneSpan, -1, 1);
}

function zoneEnd(e) {
  if (zoneId === null || (e && e.pointerId !== undefined && e.pointerId !== zoneId)) return;
  steerRelease();
}

zoneEl.addEventListener('pointerdown', zoneStart);
zoneEl.addEventListener('pointermove', zoneMove);
zoneEl.addEventListener('pointerup', zoneEnd);
zoneEl.addEventListener('pointercancel', zoneEnd);
zoneEl.addEventListener('lostpointercapture', zoneEnd);
zoneEl.addEventListener('contextmenu', (e) => e.preventDefault());

// Tilt steering. One reading is kept: the angle the phone is held at when
// tilt starts, or when a run starts, is straight ahead. Leaning left or
// right then steers. Tilt across the screen: in portrait that is gamma, and
// in landscape it is beta, flipped for the other landscape way up.
const TILT_FULL = 24; // degrees away from the held angle for full lock
const TILT_DEAD = 3; // degrees around the held angle that steer straight
let tiltSteer = 0; // analogue steering from the phone tilt, -1..1
let tiltZero = null; // side tilt (degrees) taken as straight ahead
let tiltTurn = 0; // screen turn (degrees) that tiltZero was read at
let tiltWanted = false; // true while Touch steering is Tilt
let tiltLive = false; // true once a tilt reading has arrived
let tiltBlocked = false; // true when tilt cannot run (no access or no sensor)
let tiltAllowed = false; // true when motion access was granted on this visit
let tiltWatching = false; // true once the orientation listener is on
let tiltTimer = 0;

function screenTurn() {
  let m = 0;
  if (typeof window.orientation === 'number' && Number.isFinite(window.orientation)) m = window.orientation;
  else if (window.screen && window.screen.orientation && Number.isFinite(window.screen.orientation.angle)) {
    m = window.screen.orientation.angle;
  }
  return ((Math.round(m / 90) * 90) % 360 + 360) % 360;
}

function tiltSide(e) {
  if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return null;
  const turn = screenTurn();
  if (turn === 90) return e.beta;
  if (turn === 270) return -e.beta;
  if (turn === 180) return -e.gamma;
  return e.gamma;
}

function onTilt(e) {
  if (!tiltWanted) return;
  const side = tiltSide(e);
  if (side === null || !Number.isFinite(side)) return;
  const turn = screenTurn();
  if (tiltZero === null || turn !== tiltTurn) {
    tiltZero = side;
    tiltTurn = turn;
    tiltSteer = 0;
  }
  if (!tiltLive) {
    tiltLive = true;
    tiltBlocked = false;
    clearTimeout(tiltTimer);
    tiltTimer = 0;
    setSteerNote('');
    applyTouchMode();
  }
  const away = side - tiltZero;
  const mag = Math.abs(away) - TILT_DEAD;
  const want = mag <= 0 ? 0 : Math.sign(away) * Math.min(1, mag / (TILT_FULL - TILT_DEAD));
  tiltSteer += (want - tiltSteer) * 0.35;
}

// The layout and steering mode the touch controls use now. Tilt falls back
// to the wheel when motion access is off or no sensor answers.
function applyTouchMode() {
  document.body.classList.toggle('left-hand', Boolean(settings.leftHand));
  const tiltOn = settings.steer === 'tilt' && tiltLive && !tiltBlocked;
  const mode = settings.steer === 'half' ? 'half' : tiltOn ? 'tilt' : 'wheel';
  if (document.body.dataset.steer !== mode) {
    steerRelease();
    document.body.dataset.steer = mode;
  }
}

function tiltFail(text) {
  tiltBlocked = true;
  tiltLive = false;
  tiltSteer = 0;
  setSteerNote(text);
  applyTouchMode();
}

function watchTilt() {
  if (!tiltWatching) {
    window.addEventListener('deviceorientation', onTilt);
    tiltWatching = true;
  }
  if (tiltLive) {
    applyTouchMode();
    return;
  }
  clearTimeout(tiltTimer);
  tiltTimer = setTimeout(() => {
    if (settings.steer === 'tilt' && !tiltLive) {
      tiltFail('No tilt sensor answered. Using the wheel.');
    }
  }, 1500);
}

// Start or stop tilt for the current Touch steering choice. §ask§ is true
// on the tap that picks Tilt, where browsers may ask for motion access.
function beginTilt(ask) {
  tiltWanted = settings.steer === 'tilt';
  clearTimeout(tiltTimer);
  tiltTimer = 0;
  if (!tiltWanted) {
    tiltLive = false;
    tiltBlocked = false;
    tiltZero = null;
    tiltSteer = 0;
    setSteerNote('');
    applyTouchMode();
    return;
  }
  tiltZero = null;
  tiltSteer = 0;
  setSteerNote('');
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    tiltFail('Tilt is not available here. Using the wheel.');
    return;
  }
  const askApi = typeof DeviceOrientationEvent.requestPermission === 'function';
  if (askApi && ask) {
    DeviceOrientationEvent.requestPermission()
      .then((state) => {
        if (settings.steer !== 'tilt') return;
        if (state === 'granted') {
          tiltAllowed = true;
          tiltBlocked = false;
          watchTilt();
        } else {
          tiltFail('Motion access is off. Allow it, or pick Wheel.');
        }
      })
      .catch(() => {
        if (settings.steer === 'tilt') tiltFail('Motion access is off. Allow it, or pick Wheel.');
      });
    return;
  }
  if (askApi && !tiltAllowed) {
    tiltFail('Tap Tilt in Options to allow motion access.');
    return;
  }
  tiltBlocked = false;
  watchTilt();
}

// A new screen turn (portrait or landscape) starts a fresh neutral reading.
window.addEventListener('orientationchange', () => {
  tiltZero = null;
});

window.addEventListener('blur', steerRelease);`)],
  [fix(`  },
});
document.getElementById('menu-opt').addEventListener('click', () => opts.open());`), fix(`    if (key === 'steer') beginTilt(true);
    else if (key === 'leftHand') applyTouchMode();
  },
});
document.getElementById('menu-opt').addEventListener('click', () => opts.open());
// Apply the saved touch layout and steering choice before the first run.
applyTouchMode();
beginTilt(false);`)],
  [fix(`  state.steer = 0;
  state.gates = 0;`), fix(`  state.steer = 0;
  tiltSteer = 0;
  tiltZero = null;
  state.gates = 0;`)],
  [fix(`  // A stick gives analogue steering; keys and the slider work as before.
  const steerIn = pad.steer !== 0 ? pad.steer : clamp(steerPad + keyIn, -1, 1);`), fix(`  // A stick gives analogue steering; keys, the touch controls and tilt add up.
  const steerIn = pad.steer !== 0 ? pad.steer : clamp(steerPad + keyIn + tiltSteer, -1, 1);`)],
  ]
);

patch(
  'src/options.css',
  [
  [fix(`
/* Short screens: tighten the pace buttons with the other option rows. */`), fix(`
/* Touch steering: the heading row holds the title and the Left-hand switch,
   the picker sits under it, and a note shows when tilt cannot run. */
.opt-steer-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.opt-inline {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: none;
  font-size: 12px;
  font-weight: 800;
  color: var(--ink-soft);
  white-space: nowrap;
}

.steer-pick .pace-btn {
  padding: 0 4px;
  font-size: 12.5px;
  white-space: nowrap;
}

.opt-note {
  margin: 0;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.3;
  color: #b5341f;
}

.opt-note[hidden] {
  display: none;
}

/* Short screens: tighten the pace buttons with the other option rows. */`)],
  [fix(`/* Short screens: drop the helper lines under each option and tighten the
   card, so every row and Done stay on screen. */
@media (max-height: 700px) {
  .options-card {
    gap: 6px;
    padding: 14px 18px 10px;
  }

  .options-card .opt-text small {
    display: none;
  }
}

/* Short landscape phones: keep the whole options card, including Done, on screen. */
@media (max-height: 480px) {
  .options-card {
    gap: 5px;
    padding: 10px 14px 8px;
  }

  .options-card .kicker {
    display: none;
  }

  .options-card h2 {
    margin: 0;
    font-size: 20px;`), fix(`/* Medium and short screens: drop the helper lines under each option and
   tighten the card, so every row and Done stay on screen. */
@media (max-height: 900px) {
  .options-card {
    gap: 7px;
    padding: 14px 18px 10px;
  }

  .options-card .opt-text small {
    display: none;
  }

  .options-card .opt-row {
    padding: 6px 11px 7px;
  }

  .options-card .opt-pace {
    gap: 6px;
  }

  .options-card .start {
    height: 44px;
  }
}

@media (max-height: 700px) {
  .options-card {
    gap: 5px;
    padding: 12px 18px 8px;
  }

  .options-card .opt-text small,
  .options-card .kicker {
    display: none;
  }

  .options-card h2 {
    margin: 0;
    font-size: 23px;`)],
  [fix(`    height: 28px;`), fix(`    height: 30px;
  }

  .options-card .start {
    height: 42px;
  }
}

/* Wide screens: two columns, so every option and Done fit without scrolling. */
@media (min-width: 720px) and (min-height: 481px) {
  .options-card {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
    gap: 8px 10px;
    width: min(660px, 100%);
  }

  .options-card > h2,
  .options-card > .opt-steer,
  .options-card > .opt-progress,
  .options-card > .start {
    grid-column: 1 / -1;
  }

  .options-card .opt-row {
    min-width: 0;
  }
}

/* Short landscape phones: keep the whole options card, including Done, on screen. */
@media (max-height: 480px) {
  #options.pause {
    padding: 6px 10px;
  }

  .options-card {
    gap: 3px 8px;
    padding: 8px 12px 6px;
  }

  .options-card .kicker,
  .options-card .opt-head {
    display: none;
  }

  .options-card h2 {
    margin: 0;
    font-size: 17px;
  }

  .options-card .opt-row {
    padding: 3px 9px 4px;
  }

  .options-card .opt-pace,
  .options-card .opt-volume {
    gap: 3px;
  }

  .options-card .pace-btn {
    height: 28px;
  }

  .options-card .opt-inline .switch {
    width: 42px;
    height: 26px;
  }

  .options-card .opt-inline .switch i {
    width: 20px;
    height: 20px;
  }

  .options-card .opt-inline .switch[aria-checked='true'] i {
    transform: translateX(16px);
  }

  .options-card .start {
    height: 36px;
  }
}

/* Very narrow phones: keep the three steering labels on one line. */
@media (max-width: 340px) {
  .steer-pick .pace-btn {
    padding: 0 2px;
    font-size: 11px;`)],
  [fix(`  .options-card > h2,
  .options-card > .start {`), fix(`  .options-card > h2,
  .options-card > .opt-steer,
  .options-card > .opt-progress,
  .options-card > .start {`)],
  [fix(`    gap: 5px;
    padding: 6px 10px 7px;
  }

  .options-card .progress-row .pill {
    height: 32px;
  }

  .options-card #backup-code {
    min-height: 48px;`), fix(`    gap: 3px;
    padding: 4px 8px 5px;
  }

  .options-card .progress-row .pill {
    height: 28px;
  }

  .options-card #backup-code {
    min-height: 46px;`)],
  ]
);

patch(
  'src/settings.js',
  [
  [fix(`
const DEFAULTS = { shake: false, rumble: true, volume: 1, pace: 'normal', music: true, musicVolume: 0.5 };`), fix(`export const STEER_MODES = ['wheel', 'half', 'tilt']; // touch steering: wheel, steering half or tilt

const DEFAULTS = { shake: false, rumble: true, volume: 1, pace: 'normal', music: true, musicVolume: 0.5, steer: 'wheel', leftHand: false };`)],
  [fix(`      if (Number.isFinite(saved.musicVolume)) s.musicVolume = clamp01(saved.musicVolume);
    }`), fix(`      if (Number.isFinite(saved.musicVolume)) s.musicVolume = clamp01(saved.musicVolume);
      if (STEER_MODES.includes(saved.steer)) s.steer = saved.steer;
      if (typeof saved.leftHand === 'boolean') s.leftHand = saved.leftHand;
    }`)],
  [fix(`      JSON.stringify({ shake: s.shake, rumble: s.rumble, volume: s.volume, pace: s.pace, music: s.music, musicVolume: s.musicVolume })
    );
  } catch {
    /* The options still work without storage. */
  }
}

// Wire the options panel: three switches, a rival pace picker and two
// level sliders (effects and music). §onChange§ runs after each change
// with the setting key that changed.
export function createOptions({ settings, onChange }) {
  const optsEl = document.getElementById('options');
  const shakeBtn = document.getElementById('opt-shake');
  const rumbleBtn = document.getElementById('opt-rumble');`), fix(`      JSON.stringify({ shake: s.shake, rumble: s.rumble, volume: s.volume, pace: s.pace, music: s.music, musicVolume: s.musicVolume, steer: s.steer, leftHand: s.leftHand })
    );
  } catch {
    /* The options still work without storage. */
  }
}

// Wire the options panel: switches, a rival pace picker, a touch steering
// picker and two level sliders (effects and music). §onChange§ runs after
// each change with the setting key that changed.
export function createOptions({ settings, onChange }) {
  const optsEl = document.getElementById('options');
  const shakeBtn = document.getElementById('opt-shake');
  const rumbleBtn = document.getElementById('opt-rumble');
  const leftBtn = document.getElementById('opt-left-hand');
  const steerEl = document.getElementById('opt-steer');
  const steerBtns = steerEl ? [...steerEl.querySelectorAll('button[data-steer]')] : [];`)],
  [fix(`  function show() {
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
    musicBtn.setAttribute('aria-checked', String(settings.music));
    showPace();`), fix(`  function showSteer() {
    for (const btn of steerBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.steer === settings.steer));
    }
  }

  function show() {
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
    if (leftBtn) leftBtn.setAttribute('aria-checked', String(settings.leftHand));
    musicBtn.setAttribute('aria-checked', String(settings.music));
    showPace();
    showSteer();`)],
  [fix(`    changed('rumble');
  });

  for (const btn of paceBtns) {`), fix(`    changed('rumble');
  });

  if (leftBtn) {
    leftBtn.addEventListener('click', () => {
      settings.leftHand = !settings.leftHand;
      leftBtn.setAttribute('aria-checked', String(settings.leftHand));
      changed('leftHand');
    });
  }

  for (const btn of steerBtns) {
    btn.addEventListener('click', () => {
      settings.steer = btn.dataset.steer;
      showSteer();
      changed('steer');
    });
  }

  for (const btn of paceBtns) {`)],
  ]
);

patch(
  'src/style.css',
  [
  [fix(`  display: flex;
  gap: 8px;
}
`), fix(`  display: flex;
  gap: 8px;
}

/* Left-hand layout mirrors the touch controls: steering on the right,
   pedals on the left. */
body.left-hand #touch {
  flex-direction: row-reverse;
}

/* Steering half: drag anywhere on the steering side of the screen when the
   Half screen steering option is on. It sits under the touch controls. */
#steer-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 50%;
  pointer-events: none;
  touch-action: none;
}

body[data-steer='half'] #steer-zone {
  pointer-events: auto;
}

body[data-steer='half'].left-hand #steer-zone {
  left: auto;
  right: 0;
}

/* In Half screen and Tilt steering the wheel is an indicator only. */
body[data-steer='half'] .steer,
body[data-steer='tilt'] .steer {
  pointer-events: none;
  cursor: default;
}
`)],
  ]
);
