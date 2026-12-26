/* ------------------------------------------------------------------ */
/*  Settings: saved options and the options panel                      */
/* ------------------------------------------------------------------ */

import './options.css';

const KEY = 'sunset-drive-settings-v1'; // local storage key for the options

export const PACES = ['easy', 'normal', 'fast']; // rival pace levels for GT Race

const DEFAULTS = { shake: false, rumble: true, volume: 1, pace: 'normal' };

// One shared settings object. The options panel changes it, and the race
// reads the rival pace from it every frame, so a change applies at once.
export const settings = { ...DEFAULTS };

function clamp01(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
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
      if (Number.isFinite(saved.volume)) s.volume = clamp01(saved.volume);
      if (PACES.includes(saved.pace)) s.pace = saved.pace;
    }
  } catch {
    /* The game still works without storage. */
  }
  return s;
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ shake: s.shake, rumble: s.rumble, volume: s.volume, pace: s.pace }));
  } catch {
    /* The options still work without storage. */
  }
}

// Wire the options panel: two switches, a rival pace picker and a sound
// level slider. `onChange` runs after each change with the setting key
// that changed.
export function createOptions({ settings, onChange }) {
  const optsEl = document.getElementById('options');
  const shakeBtn = document.getElementById('opt-shake');
  const rumbleBtn = document.getElementById('opt-rumble');
  const volEl = document.getElementById('opt-volume');
  const volValEl = document.getElementById('opt-volume-val');
  const doneBtn = document.getElementById('options-done');
  const paceEl = document.getElementById('opt-pace');
  const paceBtns = paceEl ? [...paceEl.querySelectorAll('button[data-pace]')] : [];

  function showVolume() {
    const pct = Math.round(settings.volume * 100);
    volEl.value = String(pct);
    volValEl.textContent = `${pct}%`;
    volEl.style.setProperty('--fill', `${pct}%`);
  }

  function showPace() {
    for (const btn of paceBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.pace === settings.pace));
    }
  }

  function show() {
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
    showPace();
    showVolume();
  }

  shakeBtn.addEventListener('click', () => {
    settings.shake = !settings.shake;
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    onChange(settings, 'shake');
  });

  rumbleBtn.addEventListener('click', () => {
    settings.rumble = !settings.rumble;
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
    onChange(settings, 'rumble');
  });

  for (const btn of paceBtns) {
    btn.addEventListener('click', () => {
      settings.pace = btn.dataset.pace;
      showPace();
      onChange(settings, 'pace');
    });
  }

  volEl.addEventListener('input', () => {
    const pct = Math.min(100, Math.max(0, Math.round(Number(volEl.value) || 0)));
    settings.volume = pct / 100;
    showVolume();
    onChange(settings, 'volume');
  });

  function open() {
    show();
    optsEl.hidden = false;
  }

  function close() {
    optsEl.hidden = true;
  }

  doneBtn.addEventListener('click', close);
  show();

  return { open, close, isOpen: () => !optsEl.hidden };
}
