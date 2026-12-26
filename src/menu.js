import { CAR_TYPES, CAR_COLORS } from './car.js';
import { RUN_TIME, GOAL_POINTS, SPRINT_TIME, SPRINT_BONUS } from './goal.js';

/* ------------------------------------------------------------------ */
/*  Start menu                                                         */
/* ------------------------------------------------------------------ */

const MODES = [
  {
    id: 'sprint',
    name: 'Sprint',
    note: `${SPRINT_TIME} seconds on the clock. Each gate adds ${SPRINT_BONUS} seconds.`,
    line: `Pick a body and a colour. Reach each checkpoint gate before the clock runs out.`,
  },
  {
    id: 'goal',
    name: 'Score run',
    note: `Score ${GOAL_POINTS} points in ${RUN_TIME} seconds.`,
    line: `Pick a body and a colour. Score ${GOAL_POINTS} points in ${RUN_TIME} seconds.`,
  },
];

// Builds the mode, car type and colour pickers, and hides or shows the menu.
export function createMenu({ state, car, onStart }) {
  const menuEl = document.getElementById('menu');
  const modesEl = document.getElementById('modes');
  const typesEl = document.getElementById('types');
  const colorsEl = document.getElementById('colors');
  const colorNameEl = document.getElementById('color-name');
  const menuNoteEl = document.getElementById('menu-note');
  const startBtn = document.getElementById('start');

  function pickMode(id) {
    const mode = MODES.find((m) => m.id === id) || MODES[0];
    state.mode = mode.id;
    menuNoteEl.textContent = mode.line;
    for (const btn of modesEl.children) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode.id));
    }
  }

  function pickType(id) {
    state.type = id;
    car.setStyle(state.type, CAR_COLORS[state.color].hex);
    for (const btn of typesEl.children) {
      btn.setAttribute('aria-pressed', String(btn.dataset.type === id));
    }
  }

  function pickColor(index) {
    state.color = index;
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
