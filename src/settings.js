/* ------------------------------------------------------------------ */
/*  Settings: saved options and the options panel                      */
/* ------------------------------------------------------------------ */

const KEY = 'sunset-drive-settings-v1'; // local storage key for the options

const DEFAULTS = { shake: false, rumble: true, volume: 1 };

function clamp01(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
}

// Read the saved options. Bad or blocked storage falls back to the defaults.
export function readSettings() {
  const s = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') {
      if (typeof saved.shake === 'boolean') s.shake = saved.shake;
      if (typeof saved.rumble === 'boolean') s.rumble = saved.rumble;
      if (Number.isFinite(saved.volume)) s.volume = clamp01(saved.volume);
    }
  } catch {
    /* The game still works without storage. */
  }
  return s;
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ shake: s.shake, rumble: s.rumble, volume: s.volume }));
  } catch {
    /* The options still work without storage. */
  }
}

// Wire the options panel: two switches and a sound level slider. `onChange`
// runs after each change with the setting key that changed.
export function createOptions({ settings, onChange }) {
  const optsEl = document.getElementById('options');
  const shakeBtn = document.getElementById('opt-shake');
  const rumbleBtn = document.getElementById('opt-rumble');
  const volEl = document.getElementById('opt-volume');
  const volValEl = document.getElementById('opt-volume-val');
  const doneBtn = document.getElementById('options-done');

  function showVolume() {
    const pct = Math.round(settings.volume * 100);
    volEl.value = String(pct);
    volValEl.textContent = `${pct}%`;
    volEl.style.setProperty('--fill', `${pct}%`);
  }

  function show() {
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    rumbleBtn.setAttribute('aria-checked', String(settings.rumble));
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
