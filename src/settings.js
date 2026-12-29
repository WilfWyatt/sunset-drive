/* ------------------------------------------------------------------ */
/*  Settings: saved options and the options panel                      */
/* ------------------------------------------------------------------ */

import './options.css';
import { setupProgress } from './backup.js';

const KEY = 'sunset-drive-settings-v1'; // local storage key for the options

export const PACES = ['easy', 'normal', 'fast']; // rival pace levels for GT Race
export const STEER_MODES = ['wheel', 'half', 'tilt']; // touch steering: wheel, steering half or tilt
export const CAMERA_VIEWS = ['chase', 'hood', 'far']; // driving camera views: chase, hood or far chase

const DEFAULTS = { shake: false, rumble: true, weatherGrip: true, volume: 1, pace: 'normal', music: true, musicVolume: 0.5, steer: 'wheel', leftHand: false, view: 'chase' };

// One shared settings object. The options panel changes it, and the race
// reads the rival pace from it every frame, so a change applies at once.
export const settings = { ...DEFAULTS };

function clamp01(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
}

// The sound module adds a listener here when it starts, so a new music level
// or Music switch reaches the audio at once. The race loop only handles the
// other options in its own change callback.
const listeners = new Set();

export function onSettingsChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Read the saved options into the shared settings. Bad or blocked storage
// falls back to the defaults.
export function readSettings() {
  const s = settings;
  Object.assign(s, DEFAULTS);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') {
      if (typeof saved.shake === 'boolean') s.shake = saved.shake;
      if (typeof saved.rumble === 'boolean') s.rumble = saved.rumble;
      if (typeof saved.weatherGrip === 'boolean') s.weatherGrip = saved.weatherGrip;
      if (Number.isFinite(saved.volume)) s.volume = clamp01(saved.volume);
      if (PACES.includes(saved.pace)) s.pace = saved.pace;
      if (typeof saved.music === 'boolean') s.music = saved.music;
      if (Number.isFinite(saved.musicVolume)) s.musicVolume = clamp01(saved.musicVolume);
      if (STEER_MODES.includes(saved.steer)) s.steer = saved.steer;
      if (typeof saved.leftHand === 'boolean') s.leftHand = saved.leftHand;
      if (CAMERA_VIEWS.includes(saved.view)) s.view = saved.view;
    }
  } catch {
    /* The game still works without storage. */
  }
  return s;
}

export function saveSettings(s) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ shake: s.shake, rumble: s.rumble, weatherGrip: s.weatherGrip, volume: s.volume, pace: s.pace, music: s.music, musicVolume: s.musicVolume, steer: s.steer, leftHand: s.leftHand, view: s.view })
    );
  } catch {
    /* The options still work without storage. */
  }
}

// Wire the options panel: switches, a rival pace picker, a touch steering
// picker and two level sliders (effects and music). `onChange` runs after
// each change with the setting key that changed.
export function createOptions({ settings, onChange }) {
  const optsEl = document.getElementById('options');
  const shakeBtn = document.getElementById('opt-shake');
  const rumbleBtn = document.getElementById('opt-rumble');
  const weatherBtn = document.getElementById('opt-weather');
  const leftBtn = document.getElementById('opt-left-hand');
  const steerEl = document.getElementById('opt-steer');
  const steerBtns = steerEl ? [...steerEl.querySelectorAll('button[data-steer]')] : [];
  const volEl = document.getElementById('opt-volume');
  const volValEl = document.getElementById('opt-volume-val');
  const musicBtn = document.getElementById('opt-music');
  const musicEl = document.getElementById('opt-music-level');
  const musicValEl = document.getElementById('opt-music-val');
  const doneBtn = document.getElementById('options-done');
  const paceEl = document.getElementById('opt-pace');
  const paceBtns = paceEl ? [...paceEl.querySelectorAll('button[data-pace]')] : [];
  const progress = setupProgress();

  function showVolume() {
    const pct = Math.round(settings.volume * 100);
    volEl.value = String(pct);
    volValEl.textContent = `${pct}%`;
    volEl.style.setProperty('--fill', `${pct}%`);
  }

  function showMusic() {
    const pct = Math.round(settings.musicVolume * 100);
    musicEl.value = String(pct);
    musicValEl.textContent = `${pct}%`;
    musicEl.style.setProperty('--fill', `${pct}%`);
  }

  function showPace() {
    for (const btn of paceBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.pace === settings.pace));
    }
  }

  function showSteer() {
    for (const btn of steerBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.steer === settings.steer));
    }
  }

  function show() {
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
    if (weatherBtn) weatherBtn.setAttribute('aria-checked', String(settings.weatherGrip));
    if (leftBtn) leftBtn.setAttribute('aria-checked', String(settings.leftHand));
    musicBtn.setAttribute('aria-checked', String(settings.music));
    showPace();
    showSteer();
    showVolume();
    showMusic();
  }

  function changed(key) {
    if (onChange) onChange(settings, key);
    for (const fn of listeners) fn(settings, key);
  }

  shakeBtn.addEventListener('click', () => {
    settings.shake = !settings.shake;
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    changed('shake');
  });

  rumbleBtn.addEventListener('click', () => {
    settings.rumble = !settings.rumble;
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
    changed('rumble');
  });

  if (weatherBtn) {
    weatherBtn.addEventListener('click', () => {
      settings.weatherGrip = !settings.weatherGrip;
      weatherBtn.setAttribute('aria-checked', String(settings.weatherGrip));
      changed('weatherGrip');
    });
  }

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

  for (const btn of paceBtns) {
    btn.addEventListener('click', () => {
      settings.pace = btn.dataset.pace;
      showPace();
      changed('pace');
    });
  }

  volEl.addEventListener('input', () => {
    const pct = Math.min(100, Math.max(0, Math.round(Number(volEl.value) || 0)));
    settings.volume = pct / 100;
    showVolume();
    changed('volume');
  });

  musicBtn.addEventListener('click', () => {
    settings.music = !settings.music;
    musicBtn.setAttribute('aria-checked', String(settings.music));
    changed('music');
  });

  musicEl.addEventListener('input', () => {
    const pct = Math.min(100, Math.max(0, Math.round(Number(musicEl.value) || 0)));
    settings.musicVolume = pct / 100;
    showMusic();
    changed('musicVolume');
  });

  function open() {
    show();
    progress.open();
    optsEl.hidden = false;
  }

  function close() {
    progress.close();
    optsEl.hidden = true;
  }

  doneBtn.addEventListener('click', close);
  show();

  return { open, close, isOpen: () => !optsEl.hidden };
}
