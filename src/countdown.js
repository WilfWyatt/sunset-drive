import { playMenuSound } from './sound.js';

/* ------------------------------------------------------------------ */
/*  Race start countdown: 3, 2, 1, GO!!                                */
/* ------------------------------------------------------------------ */

// The countdown runs for every race start. It holds the race by freezing
// the frame loop, so the clock, rivals and traffic stay still until GO!!.
// It never opens the pause card. Clicks, Esc and gamepad Start are held
// back while it counts.
const STEPS = [
  { text: '3', dur: 650, sound: 'count' },
  { text: '2', dur: 650, sound: 'count' },
  { text: '1', dur: 650, sound: 'count' },
  { text: 'GO!!', dur: 650, sound: 'go' },
];

// Hold and release the frame loop. While held, frame callbacks wait in a
// list and start again together when the count ends.
const nativeRaf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : null;
const nativeCaf = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : null;
let frozen = false;
let seq = 900000000;
const pendingNative = new Map(); // live frame requests: id -> callback
const held = new Map(); // requests put on hold by a freeze: id -> callback
const remap = new Map(); // ids held by a freeze and started again: old id -> new id

if (nativeRaf) {
  window.requestAnimationFrame = (cb) => {
    if (frozen) {
      const id = seq++;
      held.set(id, cb);
      return id;
    }
    let real = 0;
    real = nativeRaf((time) => {
      pendingNative.delete(real);
      cb(time);
    });
    pendingNative.set(real, cb);
    return real;
  };
  if (nativeCaf) {
    window.cancelAnimationFrame = (id) => {
      if (pendingNative.has(id)) {
        nativeCaf(id);
        pendingNative.delete(id);
        return;
      }
      if (held.has(id)) {
        held.delete(id);
        return;
      }
      if (remap.has(id)) {
        const mapped = remap.get(id);
        remap.delete(id);
        nativeCaf(mapped);
        return;
      }
      nativeCaf(id);
    };
  }
}

// Stop every waiting frame at once, so the in-flight frame does not run
// after the count starts and the race stays exactly on the start line.
function freezeLoop() {
  if (!nativeRaf || frozen) return;
  frozen = true;
  for (const [id, cb] of pendingNative) {
    if (nativeCaf) nativeCaf(id);
    held.set(id, cb);
  }
  pendingNative.clear();
}

function thawLoop() {
  if (!nativeRaf || !frozen) return;
  frozen = false;
  for (const [id, cb] of held) {
    const real = nativeRaf((time) => {
      remap.delete(id);
      cb(time);
    });
    remap.set(id, real);
  }
  held.clear();
}

// Gamepad Start (button 9) is hidden while the count runs. If the player
// holds Start through GO!!, it stays hidden until they let go, so the race
// does not pause the moment it starts.
let counting = false;
let originalGetPads = null;
let nativePads = null;
let maskInstalled = false;
let keepMaskUntilRelease = false;
if (navigator && typeof navigator.getGamepads === 'function') {
  originalGetPads = navigator.getGamepads;
  nativePads = originalGetPads.bind(navigator);
}

function startHeldOnPads(list) {
  for (const p of list || []) {
    if (!p || !p.connected) continue;
    const b = p.buttons && p.buttons[9];
    if (b && (b.pressed || b.value > 0.5)) return true;
  }
  return false;
}

function maskedPads(list) {
  return Array.from(list || [], (p) => {
    if (!p || !p.connected) return p;
    const buttons = Array.from(p.buttons || [], (b, i) => (i === 9 ? { pressed: false, touched: false, value: 0 } : b));
    return {
      id: p.id,
      index: p.index,
      connected: p.connected,
      mapping: p.mapping,
      timestamp: p.timestamp,
      axes: p.axes,
      buttons,
      vibrationActuator: p.vibrationActuator,
    };
  });
}

function uninstallPadMask() {
  if (!maskInstalled) return;
  maskInstalled = false;
  keepMaskUntilRelease = false;
  if (!originalGetPads) return;
  try {
    Object.defineProperty(navigator, 'getGamepads', { value: originalGetPads, configurable: true, writable: true });
  } catch {
    /* The wrapper returns the plain list once the count is over. */
  }
}

function installPadMask() {
  if (!nativePads || maskInstalled) return;
  maskInstalled = true;
  keepMaskUntilRelease = false;
  const wrapped = function () {
    const list = nativePads();
    if (!maskInstalled) return list;
    if (!counting && !keepMaskUntilRelease) {
      uninstallPadMask();
      return list;
    }
    if (!counting && keepMaskUntilRelease && !startHeldOnPads(list)) {
      uninstallPadMask();
      return list;
    }
    return maskedPads(list);
  };
  try {
    Object.defineProperty(navigator, 'getGamepads', { value: wrapped, configurable: true, writable: true });
  } catch {
    maskInstalled = false;
  }
}

export function initCountdown() {
  const body = document.body;
  const menuEl = document.getElementById('menu');
  const pauseEl = document.getElementById('pause');
  const endEl = document.getElementById('end');
  if (!menuEl || !pauseEl || !endEl) return;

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
  let token = 0;
  let restartPulse = false;
  let restartTimer = 0;

  let prevMenuOpen = body.classList.contains('menu-open');
  let prevRunOver = body.classList.contains('run-over');
  let prevPauseHidden = pauseEl.hidden;

  function finish() {
    if (!active) return;
    active = false;
    counting = false;
    body.classList.remove('counting');
    box.removeAttribute('data-step');
    num.textContent = '';
    label.textContent = 'Get ready';
    thawLoop();
    // A Start button held through GO!! stays hidden until it is let go.
    if (nativePads && startHeldOnPads(nativePads())) keepMaskUntilRelease = true;
    else uninstallPadMask();
  }

  function step(i, id) {
    if (!active || id !== token) return;
    const s = STEPS[i];
    label.textContent = s.sound === 'go' ? '' : 'Get ready';
    num.textContent = s.text;
    box.dataset.step = s.sound === 'go' ? 'go' : 'num';
    num.style.animation = 'none';
    void num.offsetWidth;
    num.style.animation = '';
    playMenuSound(s.sound);
    if (i + 1 < STEPS.length) setTimeout(() => step(i + 1, id), s.dur);
    else setTimeout(finish, s.dur);
  }

  function start() {
    if (active) return;
    if (body.classList.contains('menu-open')) return;
    if (body.classList.contains('run-over') || !endEl.hidden) return;
    active = true;
    counting = true;
    const id = ++token;
    body.classList.add('counting');
    installPadMask();
    freezeLoop();
    step(0, id);
  }

  // Restart run on the pause card starts a fresh run, so it gets a countdown.
  // A click on Resume is a resume and gets none.
  const restartBtn = document.getElementById('restart');
  if (restartBtn) {
    restartBtn.addEventListener(
      'click',
      () => {
        restartPulse = true;
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
          restartPulse = false;
        }, 140);
      },
      true
    );
  }

  // Hold back controls that must not act during the count: Esc (pause),
  // and clicks on the pause and garage controls (pointer clicks also meet
  // the full-screen countdown layer first).
  const stopEsc = (e) => {
    if (!active || e.code !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', stopEsc, true);
  window.addEventListener('keyup', stopEsc, true);

  const blockedClick = (e) => {
    if (!active) return;
    const el = e.target instanceof Element ? e.target : null;
    if (!el) return;
    if (!el.closest('#pause-btn, #garage-btn, #resume, #restart, #pause-garage, #pause-options, #again, #to-menu')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('click', blockedClick, true);

  const obs = new MutationObserver(() => {
    const menuOpen = body.classList.contains('menu-open');
    const runOver = body.classList.contains('run-over');
    const pauseHidden = pauseEl.hidden;

    if (!active) {
      let started = false;
      if (prevMenuOpen && !menuOpen) started = true;
      else if (prevRunOver && !runOver) started = true;
      else if (!prevPauseHidden && pauseHidden && restartPulse && !menuOpen && endEl.hidden) started = true;
      if (started) start();
    }

    prevMenuOpen = menuOpen;
    prevRunOver = runOver;
    prevPauseHidden = pauseHidden;
  });
  obs.observe(body, { attributes: true, attributeFilter: ['class'] });
  obs.observe(menuEl, { attributes: true, attributeFilter: ['class'] });
  obs.observe(pauseEl, { attributes: true, attributeFilter: ['hidden'] });
  obs.observe(endEl, { attributes: true, attributeFilter: ['hidden'] });
}
