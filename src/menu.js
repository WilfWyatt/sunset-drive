import { CAR_TYPES, CAR_COLORS } from './car.js';

/* ------------------------------------------------------------------ */
/*  Start menu                                                         */
/* ------------------------------------------------------------------ */

// Builds the car type and colour pickers, and hides or shows the menu.
export function createMenu({ state, car, onStart }) {
  const menuEl = document.getElementById('menu');
  const typesEl = document.getElementById('types');
  const colorsEl = document.getElementById('colors');
  const colorNameEl = document.getElementById('color-name');
  const startBtn = document.getElementById('start');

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
