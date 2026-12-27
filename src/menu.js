import { CAR_TYPES, CAR_COLORS } from './car.js';
import { RUN_TIME, GOAL_POINTS, SPRINT_TIME, SPRINT_BONUS, RACE_LAPS } from './goal.js';
import { dayKey, dayName, dailyRide } from './daily.js';

/* ------------------------------------------------------------------ */
/*  Start menu                                                         */
/* ------------------------------------------------------------------ */

const MODES = [
  {
    id: 'sprint',
    name: 'Sprint',
    note: `${SPRINT_TIME} s, gates add time`,
    line: `Pick a body and a colour. Reach each checkpoint gate before the clock runs out. Each gate adds ${SPRINT_BONUS} seconds.`,
  },
  {
    id: 'goal',
    name: 'Score run',
    note: `${GOAL_POINTS} pts in ${RUN_TIME} s`,
    line: `Pick a body and a colour. Score ${GOAL_POINTS} points in ${RUN_TIME} seconds.`,
  },
  {
    id: 'race',
    name: 'GT Race',
    note: `${RACE_LAPS} laps, 3 rivals`,
    line: `Pick a body and a colour. Race three rivals over ${RACE_LAPS} laps. First to the finish gate wins.`,
  },
  {
    id: 'daily',
    name: 'Daily',
    note: 'Same run for all today',
    line: `Daily challenge: everyone drives the same car and the same traffic today. Score ${GOAL_POINTS} points in ${RUN_TIME} seconds, then copy your result line.`,
  },
];

const PICK_KEY = 'sunset-drive-pick-v1'; // local storage key for the last pick

// Read the last mode, car type and colour chosen. Bad or blocked storage
// falls back to the first choice in each list.
export function readPick() {
  const pick = { mode: MODES[0].id, type: CAR_TYPES[0].id, color: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(PICK_KEY) || 'null');
    if (saved && MODES.some((m) => m.id === saved.mode)) pick.mode = saved.mode;
    if (saved && CAR_TYPES.some((t) => t.id === saved.type)) pick.type = saved.type;
    if (saved && Number.isInteger(saved.color) && saved.color >= 0 && saved.color < CAR_COLORS.length) {
      pick.color = saved.color;
    }
  } catch {
    /* The menu still works without storage. */
  }
  return pick;
}

function savePick(state) {
  try {
    localStorage.setItem(PICK_KEY, JSON.stringify({ mode: state.mode, type: state.type, color: state.color }));
  } catch {
    /* The menu still works without storage. */
  }
}

// Builds the mode, car type and colour pickers, and hides or shows the menu.
export function createMenu({ state, car, onStart }) {
  const menuEl = document.getElementById('menu');
  const modesEl = document.getElementById('modes');
  const typesEl = document.getElementById('types');
  const colorsEl = document.getElementById('colors');
  const colorNameEl = document.getElementById('color-name');
  const menuNoteEl = document.getElementById('menu-note');
  const startBtn = document.getElementById('start');
  const startLabelEl = document.getElementById('start-label');

  const todayKey = dayKey();
  const todayRide = dailyRide(todayKey);
  let locked = false; // true while the daily car is fixed

  function setLock(on) {
    locked = on;
    for (const btn of typesEl.children) btn.disabled = on;
    for (const btn of colorsEl.children) btn.disabled = on;
  }

  function pickMode(id) {
    const mode = MODES.find((m) => m.id === id) || MODES[0];
    state.mode = mode.id;
    const daily = mode.id === 'daily';
    setLock(daily);
    if (daily) {
      // Everyone drives the same car today. Show it in the garage and pickers.
      state.type = todayRide.type;
      state.color = todayRide.color;
      car.setStyle(state.type, CAR_COLORS[state.color].hex);
      colorNameEl.textContent = CAR_COLORS[state.color].name;
      for (const btn of typesEl.children) btn.setAttribute('aria-pressed', String(btn.dataset.type === state.type));
      [...colorsEl.children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === state.color)));
    }
    savePick(state);
    if (daily) {
      const type = CAR_TYPES.find((t) => t.id === state.type) || CAR_TYPES[0];
      menuNoteEl.textContent = `Daily · ${dayName(todayKey)}. Everyone drives the ${type.name} in ${CAR_COLORS[state.color].name}. Same traffic, ${RUN_TIME} s, ${GOAL_POINTS} pts. Copy your result line at the end.`;
    } else {
      menuNoteEl.textContent = mode.line;
    }
    if (startLabelEl) startLabelEl.textContent = mode.id === 'race' ? 'Start race' : daily ? 'Start daily' : 'Start drive';
    for (const btn of modesEl.children) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode.id));
    }
  }

  function pickType(id) {
    if (locked) return;
    state.type = id;
    savePick(state);
    car.setStyle(state.type, CAR_COLORS[state.color].hex);
    for (const btn of typesEl.children) {
      btn.setAttribute('aria-pressed', String(btn.dataset.type === id));
    }
  }

  function pickColor(index) {
    if (locked) return;
    state.color = index;
    savePick(state);
    car.setStyle(state.type, CAR_COLORS[index].hex);
    colorNameEl.textContent = CAR_COLORS[index].name;
    [...colorsEl.children].forEach((btn, i) => {
      btn.setAttribute('aria-pressed', String(i === index));
    });
  }

  for (const mode of MODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'type';
    btn.dataset.mode = mode.id;
    btn.setAttribute('aria-pressed', 'false');

    const name = document.createElement('span');
    name.className = 'type-name';
    name.textContent = mode.name;
    const note = document.createElement('span');
    note.className = 'type-note';
    note.textContent = mode.note;

    btn.append(name, note);
    btn.addEventListener('click', () => pickMode(mode.id));
    modesEl.appendChild(btn);
  }

  for (const type of CAR_TYPES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'type';
    btn.dataset.type = type.id;
    btn.setAttribute('aria-pressed', 'false');

    const name = document.createElement('span');
    name.className = 'type-name';
    name.textContent = type.name;
    const note = document.createElement('span');
    note.className = 'type-note';
    note.textContent = type.note;

    btn.append(name, note);
    btn.addEventListener('click', () => pickType(type.id));
    typesEl.appendChild(btn);
  }

  CAR_COLORS.forEach((color, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.style.setProperty('--swatch', `#${color.hex.toString(16).padStart(6, '0')}`);
    btn.setAttribute('aria-label', color.name);
    btn.title = color.name;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => pickColor(index));
    colorsEl.appendChild(btn);
  });

  startBtn.addEventListener('click', onStart);
  pickMode(state.mode);
  pickType(state.type);
  pickColor(state.color);

  return {
    hide() {
      menuEl.classList.add('hide');
      menuEl.inert = true;
    },
    show() {
      menuEl.classList.remove('hide');
      menuEl.inert = false;
    },
  };
}
