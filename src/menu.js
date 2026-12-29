import './menu.css';
import './medals.css';
import { setupShell } from './shell.js';
import { CAR_TYPES, CAR_COLORS } from './car.js';
import { COURSES, DRIFT_COURSES, DEFAULT_COURSE, setCourse, zoneOf } from './track.js';
import { RUN_TIME, GOAL_POINTS, SPRINT_TIME, SPRINT_BONUS, RACE_LAPS, DRIFT_LAPS, DRIFT_LO, DRIFT_HI } from './goal.js';
import { readDriftBests, emptyDriftRecord } from './driftbest.js';
import { dayKey, dayName, dailyRide } from './daily.js';
import { paintTitle, paintModeArt, paintCourseArt } from './menuart.js';
import { playMenuSound } from './sound.js';
import { CUSTOM_SLOTS, lookFor, walletFor, choosePart, itemById, partKey, readStyle } from './customise.js';
import { readCup, nextIndex, roundInfo, cupTotal, CUP_COUNT, TROPHY_NAMES } from './cup.js';
import {
  readGarage, emptyRecord, carMedals, carTotalMedals, totalMedals, carOpen, colorOpen,
  carNeeds, colorNeeds, MEDALS_PER_CAR, MEDAL_NAMES, scoreMedal, gatesMedal, raceMedal, nextGoal,
} from './medals.js';

/* ------------------------------------------------------------------ */
/*  Start menu: title, race type, course and car / colour screens      */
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
    id: 'drift',
    name: 'Drift',
    note: `${DRIFT_LAPS} laps · slide for points`,
    line: `Drift: pick one of the five drift loops. Hold DRIFT in a bend to kick the tail out. Keep your speed in the band (${DRIFT_LO * 4}–${DRIFT_HI * 4} km/h): too fast spins you out and loses the drift points, too slow straightens you up. Best drift points are saved for each loop.`,
  },
  {
    id: 'cup',
    name: 'Sunset Cup',
    note: `${CUP_COUNT} rounds · trophy`,
    line: `Sunset Cup: ${CUP_COUNT} linked rounds, one on each course. Each round adds cup points: Bronze 40, Silver 70, Gold 100. Finish all ${CUP_COUNT} for a trophy.`,
  },
  {
    id: 'daily',
    name: 'Daily',
    note: 'Same run for all today',
    line: `Daily challenge: everyone drives the same car, course and traffic today. Score ${GOAL_POINTS} points in ${RUN_TIME} seconds, then copy your result line.`,
  },
  {
    id: 'free',
    name: 'Free drive',
    note: 'No clock, no rivals',
    line: 'Free drive: no clock, no records and no rivals. Just the road, weather, traffic and music. Pause and pick Garage when you are done.',
  },
];


const STEPS = ['title', 'mode', 'course', 'car', 'style'];
const PICK_KEY = 'sunset-drive-pick-v1'; // local storage key for the last pick

// The drift loop of the same zone as a main course: the default drift pick.
function driftFor(courseId) {
  const zone = zoneOf(courseId);
  return (DRIFT_COURSES.find((c) => c.zone === zone) || DRIFT_COURSES[0]).id;
}

// Read the last mode, course, drift loop, car type and colour chosen. Bad
// or blocked storage falls back to the first choice in each list.
export function readPick() {
  const pick = { mode: MODES[0].id, type: CAR_TYPES[0].id, color: 0, course: DEFAULT_COURSE, drift: DRIFT_COURSES[0].id };
  try {
    const saved = JSON.parse(localStorage.getItem(PICK_KEY) || 'null');
    if (saved && MODES.some((m) => m.id === saved.mode)) pick.mode = saved.mode;
    if (saved && CAR_TYPES.some((t) => t.id === saved.type)) pick.type = saved.type;
    if (saved && Number.isInteger(saved.color) && saved.color >= 0 && saved.color < CAR_COLORS.length) {
      pick.color = saved.color;
    }
    if (saved && COURSES.some((c) => c.id === saved.course)) pick.course = saved.course;
    pick.drift = driftFor(pick.course);
    if (saved && DRIFT_COURSES.some((c) => c.id === saved.drift)) pick.drift = saved.drift;
  } catch {
    /* The menu still works without storage. */
  }
  return pick;
}

// `course` and `drift` are the player's own picks: a main course and a drift
// loop. In Daily and the Cup the course is fixed, so the saved picks stay on
// the ones the player chose themselves.
function savePick(state, course, drift) {
  try {
    localStorage.setItem(PICK_KEY, JSON.stringify({ mode: state.mode, type: state.type, color: state.color, course, drift }));
  } catch {
    /* The menu still works without storage. */
  }
}

// A small round tick that shows which art card is picked.
function makeTick() {
  const tick = document.createElement('span');
  tick.className = 'card-tick';
  tick.setAttribute('aria-hidden', 'true');
  tick.textContent = '✓';
  return tick;
}

// An art canvas for a card.
function makeArt(w, h) {
  const art = document.createElement('canvas');
  art.className = 'card-art';
  art.width = w;
  art.height = h;
  art.setAttribute('aria-hidden', 'true');
  return art;
}

// Builds the title, race type, course and car / colour screens, and hides or
// shows the menu.
export function createMenu({ state, car, onStart, onLayout }) {
  const menuEl = document.getElementById('menu');
  const screenEls = [...menuEl.querySelectorAll('.screen')];
  const modesEl = document.getElementById('modes');
  const coursesEl = document.getElementById('courses');
  const modeBtns = [];
  const modeCarousel = {
    prev: document.querySelector(".carousel-btn[data-carousel='mode'][data-dir='-1']"),
    next: document.querySelector(".carousel-btn[data-carousel='mode'][data-dir='1']"),
    dots: document.getElementById('mode-dots'),
    count: document.getElementById('mode-count'),
    window: document.getElementById('mode-window'),
  };
  const courseCarousel = {
    prev: document.querySelector(".carousel-btn[data-carousel='course'][data-dir='-1']"),
    next: document.querySelector(".carousel-btn[data-carousel='course'][data-dir='1']"),
    dots: document.getElementById('course-dots'),
    count: document.getElementById('course-count'),
    window: document.getElementById('course-window'),
  };
  const typesEl = document.getElementById('types');
  const colorsEl = document.getElementById('colors');
  const colorNameEl = document.getElementById('color-name');
  const carBestEl = document.getElementById('car-best');
  const medalBoxEl = document.getElementById('medal-box');
  const medalCountEl = document.getElementById('medal-count');
  const nextGoalEl = document.getElementById('next-goal');
  const slotGroups = [...document.querySelectorAll('#medal-slots .medal-group')];
  const slotNames = ['Score run', 'Sprint', 'GT Race'];
  const noteEls = {};
  for (const el of menuEl.querySelectorAll('[data-note]')) noteEls[el.dataset.note] = el;
  const runSummaryEl = document.getElementById('run-summary');
  const titleStartBtn = document.getElementById('title-start');
  const modeNextBtn = document.getElementById('mode-next');
  const courseNextBtn = document.getElementById('course-next');
  const backBtns = [...menuEl.querySelectorAll('[data-back]')];
  const startBtn = document.getElementById('start');
  const startLabelEl = document.getElementById('start-label');
  const styleOpenBtn = document.getElementById('style-open');
  const styleRowsEl = document.getElementById('style-rows');
  const styleCarEl = document.getElementById('style-car');
  const styleWalletEl = document.getElementById('style-wallet');
  const styleNoteEl = document.getElementById('style-note');
  const styleDoneBtn = document.getElementById('style-done');
  const shell = setupShell({ onCupReset: () => syncAll() });
  let screen = 'title';

  const titleCanvas = document.getElementById('title-canvas');
  if (titleCanvas) paintTitle(titleCanvas);

  const todayKey = dayKey();
  const todayRide = dailyRide(todayKey);
  let garage = readGarage();
  let locked = false; // true while the daily car, colour and course are fixed
  let cupLock = false; // true while the Sunset Cup fixes the course of the next round
  const savedPick = readPick();
  let chosenCourse = savedPick.course; // the player's own main course pick
  let chosenDrift = savedPick.drift; // the player's own drift loop pick
  const allCourses = [...COURSES, ...DRIFT_COURSES];

  const recordOf = (id) => garage[id] || emptyRecord();
  const carName = (id) => (CAR_TYPES.find((t) => t.id === id) || CAR_TYPES[0]).name;
  const findCourse = (id) => allCourses.find((c) => c.id === id) || COURSES[0];
  const courseName = (id) => findCourse(id).name;
  const openColor = (type) => {
    const i = CAR_COLORS.findIndex((c, n) => colorOpen(garage, type, n));
    return i >= 0 ? i : 0;
  };

  const metaFor = {};
  const typeBtns = [];
  const colorBtns = [];
  const courseBtns = [];
  let modeIndex = 0; // the card shown in the Race type carousel
  let courseIndex = 0; // the card shown in the Course carousel
  let courseList = []; // course cards listed in the current mode
  let swipeStamp = 0; // time of the last swipe that turned a carousel
  const swipedRecently = () => performance.now() - swipeStamp < 350;

  // Fill a carousel's dots and counter for its list and position.
  function paintCarousel(box, total, index) {
    if (box.dots) {
      if (box.dots.children.length !== total) {
        box.dots.replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
      }
      [...box.dots.children].forEach((dot, i) => dot.classList.toggle('on', i === index));
    }
    if (box.count) box.count.textContent = `${index + 1} / ${total}`;
  }

  // Set the turn direction of the next card animation.
  function turnCarousel(name, dir) {
    const el = menuEl.querySelector(`.carousel[data-carousel='${name}']`);
    if (el) el.dataset.turn = dir > 0 ? 'next' : 'prev';
  }

  function setNote(which, text) {
    const el = noteEls[which];
    if (el) el.textContent = text;
  }

  // Show one screen and hide the others. The garage camera refits because
  // the card changes height between screens.
  function setScreen(name, moveFocus) {
    if (!STEPS.includes(name)) name = 'title';
    const prev = screen;
    screen = name;
    if (prev !== name) playMenuSound('move');
    // The personalise screen shares the car step panel and garage scene.
    const step = name === 'style' ? 'car' : name;
    menuEl.dataset.step = step;
    menuEl.dataset.screen = name;
    document.body.dataset.menu = step;
    for (const s of screenEls) s.hidden = s.dataset.screen !== name;
    if (moveFocus) {
      const active = screenEls.find((s) => s.dataset.screen === name);
      const head = active ? active.querySelector('h1, h2') : null;
      if (head) {
        head.setAttribute('tabindex', '-1');
        head.focus({ preventScroll: true });
      }
    }
    if (onLayout) onLayout();
  }

  function startDrive() {
    playMenuSound('start');
    onStart();
  }

  function advance() {
    if (screen === 'title') setScreen('mode', true);
    else if (screen === 'mode') setScreen('course', true);
    else if (screen === 'course') setScreen('car', true);
    else if (screen === 'car') startDrive();
    else if (screen === 'style') setScreen('car', true);
  }

  function goBack() {
    if (screen === 'style') setScreen('car', true);
    else if (screen === 'car') setScreen('course', true);
    else if (screen === 'course') setScreen('mode', true);
    else if (screen === 'mode') setScreen('title', true);
  }

  function panelOpen() {
    for (const id of ['driver', 'options']) {
      const el = document.getElementById(id);
      if (el && el.getClientRects().length > 0) return true;
    }
    return false;
  }

  // The chosen car and colour must be open in the normal modes.
  function fixPick() {
    if (!CAR_TYPES.some((t) => carOpen(garage, t.id))) return;
    if (!CAR_TYPES.some((t) => t.id === state.type) || !carOpen(garage, state.type)) {
      state.type = (CAR_TYPES.find((t) => carOpen(garage, t.id)) || CAR_TYPES[0]).id;
    }
    if (!colorOpen(garage, state.type, state.color)) state.color = openColor(state.type);
  }

  // The Sunset Cup note: the next round, or the finished trophy and how to
  // start a new cup.
  function cupNote() {
    const cup = readCup();
    if (cup.round >= CUP_COUNT) {
      const name = TROPHY_NAMES[cup.trophy] || TROPHY_NAMES[1];
      return `Sunset Cup complete: ${name} with ${cupTotal(cup)} points. Pick Sunset Cup to start a new cup.`;
    }
    const info = roundInfo(cup.round);
    const best = cup.trophy > 0 ? ` Best: ${TROPHY_NAMES[cup.trophy]}, ${cup.best} pts.` : '';
    return `Sunset Cup · Round ${cup.round + 1} of ${CUP_COUNT}: ${info.label}. ${cupTotal(cup)} pts so far.${best}`;
  }

  const modeNote = () => {
    if (state.mode === 'daily') {
      const type = CAR_TYPES.find((t) => t.id === state.type) || CAR_TYPES[0];
      return `Daily · ${dayName(todayKey)}. Everyone drives the ${type.name} in ${CAR_COLORS[state.color].name} on the ${courseName(state.course)} course. Same traffic, ${RUN_TIME} s, ${GOAL_POINTS} pts.`;
    }
    if (state.mode === 'cup') return cupNote();
    const mode = MODES.find((m) => m.id === state.mode) || MODES[0];
    return mode.line;
  };

  // Put the chosen course, car and colour on the garage model, the car art
  // and the buttons.
  function syncPickers() {
    const hex = CAR_COLORS[state.color].hex;
    car.setStyle(state.type, hex, lookFor(state.type));
    colorNameEl.textContent = CAR_COLORS[state.color].name;
    for (const btn of typeBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.type === state.type));
    }
    for (const btn of courseBtns) btn.setAttribute('aria-pressed', String(btn.dataset.course === state.course));
    colorBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === state.color)));
    paintStyle();
  }

  // The note line on each screen follows the chosen mode, course and daily
  // lock state.
  function syncNotes() {
    const course = findCourse(state.course);
    setNote('mode', modeNote());
    if (locked) {
      setNote('course', `Daily: today's course is fixed to ${course.name}. ${course.note}.`);
    } else if (cupLock) {
      const cup = readCup();
      setNote('course', cup.round >= CUP_COUNT
        ? `Sunset Cup complete. A new cup starts on ${courseName(roundInfo(0).course)}. ${course.note}.`
        : `Sunset Cup: round ${cup.round + 1} of ${CUP_COUNT} is on ${course.name}. ${course.note}.`);
    } else if (course.drift) {
      const rec = readDriftBests()[course.id] || emptyDriftRecord();
      const best = rec.best > 0 ? `Best drift ${rec.best} pts.` : 'No drift best yet.';
      setNote('course', `${course.name}: ${course.note}. ${best}`);
    } else {
      setNote('course', `${course.name}: ${course.note}.`);
    }
    setNote('car', modeNote());
  }

  // Nine medal slots for the chosen car on the chosen course, plus the next
  // unlock to aim for. Car and colour unlocks count medals from both courses.
  function paintMedals(r) {
    const type = state.type;
    const levels = [scoreMedal(type, r.score), gatesMedal(type, r.gates), raceMedal(r.rplace)];
    const won = levels[0] + levels[1] + levels[2];
    if (medalCountEl) medalCountEl.textContent = `${won}/${MEDALS_PER_CAR}`;
    if (medalBoxEl) {
      medalBoxEl.title = `${carName(type)} medals on ${courseName(state.course)}: ${won}/${MEDALS_PER_CAR}`;
    }
    slotGroups.forEach((group, g) => {
      const level = levels[g] || 0;
      const pips = [...group.querySelectorAll('.medal-pip')];
      pips.forEach((pip, i) => pip.classList.toggle('won', i < level));
      const names = MEDAL_NAMES.slice(1, level + 1);
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || '';
      const text = level > 0 ? `${slotNames[g]}: ${list} won` : `${slotNames[g]}: no medals yet`;
      group.title = text;
      group.setAttribute('aria-label', text);
    });
    if (!nextGoalEl) return;
    const goal = nextGoal(type);
    if (!goal) {
      nextGoalEl.textContent = `All colours open for the ${carName(type)}`;
      nextGoalEl.title = `All cars and all colours for the ${carName(type)} are open`;
      nextGoalEl.setAttribute('aria-label', nextGoalEl.title);
      return;
    }
    const word = goal.need === 1 ? 'medal' : 'medals';
    nextGoalEl.textContent = `Next: ${goal.name} at ${goal.need} ${word}`;
    const detail = goal.kind === 'color'
      ? `${goal.name} for the ${carName(type)} opens at ${goal.need} ${word} with this car, on either course. You have ${carTotalMedals(type)}.`
      : `The ${goal.name} opens at ${goal.need} ${word} in total, on either course. You have ${totalMedals(garage)}.`;
    nextGoalEl.title = detail;
    nextGoalEl.setAttribute('aria-label', detail);
  }

  // Paint the medal counts, the lock state and the bests for the chosen car.
  function paintGarage() {
    const total = totalMedals(garage);
    const driftMode = state.mode === 'drift';
    for (const btn of typeBtns) {
      const id = btn.dataset.type;
      const open = carOpen(garage, id);
      const carLock = !locked && !open;
      btn.disabled = locked;
      btn.classList.toggle('locked', carLock);
      btn.setAttribute('aria-disabled', String(carLock));
      const onCourse = carMedals(id, recordOf(id));
      if (carLock) {
        const need = carNeeds(id);
        metaFor[id].textContent = `Needs ${need} ${need === 1 ? 'medal' : 'medals'}`;
      } else if (driftMode) {
        metaFor[id].textContent = `Medals ${carTotalMedals(id)} total`;
      } else {
        metaFor[id].textContent = `Medals ${onCourse}/${MEDALS_PER_CAR}`;
      }
      metaFor[id].title = driftMode
        ? `${carName(id)}: ${carTotalMedals(id)} medals in total`
        : `${courseName(state.course)}: ${onCourse}/${MEDALS_PER_CAR} medals · ${carTotalMedals(id)}/${MEDALS_PER_CAR * COURSES.length} total`;
    }
    colorBtns.forEach((btn, i) => {
      const name = CAR_COLORS[i].name;
      const open = colorOpen(garage, state.type, i);
      const colorLock = !locked && !open;
      btn.disabled = locked;
      btn.classList.toggle('locked', colorLock);
      btn.setAttribute('aria-disabled', String(colorLock));
      if (colorLock) {
        const need = colorNeeds(i);
        btn.title = `${name} · opens at ${need} ${need === 1 ? 'medal' : 'medals'} with the ${carName(state.type)}`;
        btn.setAttribute('aria-label', `${name}, locked until ${need} ${need === 1 ? 'medal' : 'medals'} with the ${carName(state.type)}`);
      } else {
        btn.title = name;
        btn.setAttribute('aria-label', name);
      }
    });
    // The Course carousel shows the drift loops in Drift mode and the main
    // courses otherwise, one card at a time. The daily challenge locks the
    // course to today's road; the cup locks it to the next round's course.
    courseList = courseBtns.filter((btn) => (btn.dataset.drift === 'true') === driftMode);
    courseIndex = courseList.findIndex((btn) => btn.dataset.course === state.course);
    if (courseIndex < 0) courseIndex = 0;
    const activeCourseBtn = courseList[courseIndex] || null;
    const courseLocked = locked || cupLock;
    for (const btn of courseBtns) {
      const shown = btn === activeCourseBtn;
      btn.hidden = !shown;
      btn.disabled = shown && courseLocked;
      btn.setAttribute('aria-disabled', String(courseLocked));
    }
    paintCarousel(courseCarousel, courseList.length, courseIndex);
    for (const side of [courseCarousel.prev, courseCarousel.next]) {
      if (side) side.disabled = courseLocked || courseList.length < 2;
    }
    const r = recordOf(state.type);
    paintMedals(r);
    if (carBestEl) {
      if (driftMode) {
        const rec = readDriftBests()[state.course] || emptyDriftRecord();
        carBestEl.textContent = `Drift best ${rec.best} pts`;
        carBestEl.title = `Best drift on ${courseName(state.course)}`;
      } else {
        carBestEl.textContent = `Score ${r.score} · Sprint ${r.gates}`;
        carBestEl.title = `Best on ${courseName(state.course)}`;
      }
    }
    return total;
  }

  // Pick up saved changes (a new best or a new medal) and show the menu.
  function syncAll() {
    garage = readGarage();
    const daily = state.mode === 'daily';
    const cupMode = state.mode === 'cup';
    const driftMode = state.mode === 'drift';
    locked = daily;
    cupLock = cupMode;
    if (daily) {
      state.type = todayRide.type;
      state.color = todayRide.color;
      state.course = todayRide.course;
    } else if (cupMode) {
      fixPick();
      // The course follows the next round of the cup; the player's own
      // course pick stays saved for the other modes.
      state.cupRound = nextIndex();
      state.course = roundInfo(state.cupRound).course;
    } else {
      fixPick();
      // Drift mode drives the drift loops; the other modes drive the main roads.
      state.course = driftMode ? chosenDrift : chosenCourse;
    }
    // The track, world, scenery, sky and ghost all follow the active course.
    setCourse(state.course);
    menuEl.dataset.mode = state.mode;
    syncPickers();
    paintGarage();
    savePick(state, chosenCourse, chosenDrift);
    syncNotes();
    const mode = MODES.find((m) => m.id === state.mode) || MODES[0];
    const course = findCourse(state.course);
    const cup = cupMode ? readCup() : null;
    const cupDoneNow = Boolean(cup && cup.round >= CUP_COUNT);
    if (runSummaryEl) {
      runSummaryEl.textContent = cupMode
        ? cupDoneNow ? 'Sunset Cup · New cup' : `Sunset Cup · Round ${state.cupRound + 1} of ${CUP_COUNT}`
        : `${mode.name} · ${course.name}`;
    }
    if (startLabelEl) {
      startLabelEl.textContent = mode.id === 'race'
        ? 'Start race'
        : mode.id === 'free'
          ? 'Start free drive'
          : mode.id === 'drift'
            ? 'Start drift'
            : daily
              ? 'Start daily'
              : cupMode
                ? cupDoneNow ? 'Start new cup' : `Start round ${state.cupRound + 1}`
                : 'Start drive';
    }
    // The Race type carousel shows only the chosen card.
    modeIndex = Math.max(0, MODES.findIndex((m) => m.id === mode.id));
    modeBtns.forEach((btn, i) => {
      btn.hidden = i !== modeIndex;
      btn.setAttribute('aria-pressed', String(i === modeIndex));
    });
    paintCarousel(modeCarousel, MODES.length, modeIndex);
    // Driver level, rank, XP bar and badges follow the saved bests.
    shell.refresh();
    // The card changes height with the note, so the garage view refits.
    if (onLayout) onLayout();
  }

  // Personalise screen: one row per part slot. A locked option shows its
  // price; press it to buy it with spare medals or XP with that car.
  const styleRows = [];

  function setStyleNote(text) {
    if (styleNoteEl) styleNoteEl.textContent = text || '';
  }

  function shortPrice(item) {
    return item.pay === 'medal'
      ? `${item.cost} ${item.cost === 1 ? 'medal' : 'medals'}`
      : `${item.cost} XP`;
  }

  function fullPrice(item, name) {
    return item.pay === 'medal'
      ? `${item.cost} ${item.cost === 1 ? 'medal' : 'medals'}`
      : `${item.cost} ${name} XP`;
  }

  function buildStyleRows() {
    if (!styleRowsEl) return;
    for (const slot of CUSTOM_SLOTS) {
      const row = document.createElement('div');
      row.className = 'style-row';
      row.dataset.slot = slot.id;

      const head = document.createElement('span');
      head.className = 'pick-label style-label';
      const title = document.createElement('span');
      title.textContent = slot.name;
      const now = document.createElement('b');
      head.append(title, now);

      const opts = document.createElement('div');
      opts.className = 'style-opts';
      opts.setAttribute('role', 'group');
      opts.setAttribute('aria-label', slot.name);

      const items = [];
      for (const item of slot.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'style-btn';
        btn.dataset.slot = slot.id;
        btn.dataset.item = item.id;
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => pickPart(slot.id, item.id));
        opts.appendChild(btn);
        items.push({ item, btn });
      }
      row.append(head, opts);
      styleRowsEl.appendChild(row);
      styleRows.push({ slot, now, items });
    }
  }

  // Paint the part rows, the wallet and the Personalise button for the
  // chosen car.
  function paintStyle() {
    const type = state.type;
    const name = carName(type);
    const saved = readStyle();
    const car = saved.cars[type] || { own: [], look: {} };
    const w = walletFor(type, saved);
    const medalsWord = w.medalsLeft === 1 ? 'medal' : 'medals';
    if (styleCarEl) styleCarEl.textContent = `${name} · ${CAR_COLORS[state.color].name}`;
    if (styleWalletEl) styleWalletEl.textContent = `Spare: ${w.medalsLeft} ${medalsWord} · ${w.xpLeft} ${name} XP`;
    for (const row of styleRows) {
      const chosen = car.look[row.slot.id];
      const pick = itemById(row.slot.id, chosen) || row.slot.items[0];
      row.now.textContent = pick.name;
      for (const { item, btn } of row.items) {
        const mine = item.cost === 0 || car.own.includes(partKey(row.slot.id, item.id));
        const pressed = chosen === item.id;
        btn.setAttribute('aria-pressed', String(pressed));
        btn.classList.toggle('locked', !mine);
        btn.textContent = mine ? item.name : `${item.name} · ${shortPrice(item)}`;
        const label = pressed
          ? `${row.slot.name}: ${item.name}, chosen`
          : mine
            ? `${row.slot.name}: ${item.name}, owned`
            : `${row.slot.name}: ${item.name}, costs ${fullPrice(item, name)}`;
        btn.title = mine ? item.note : label;
        btn.setAttribute('aria-label', label);
      }
    }
    if (styleOpenBtn) {
      const tip = `Personalise the ${name}. Spare ${w.medalsLeft} ${medalsWord} and ${w.xpLeft} ${name} XP.`;
      styleOpenBtn.setAttribute('aria-label', tip);
      styleOpenBtn.title = tip;
    }
  }

  // Pick a part, or buy it first when it is still locked. The note under the
  // rows says what happened.
  function pickPart(slotId, itemId) {
    playMenuSound('pick');
    const type = state.type;
    const name = carName(type);
    const res = choosePart(type, slotId, itemId);
    if (!res.ok) {
      setStyleNote(res.reason);
      return;
    }
    syncAll();
    if (res.bought) {
      setStyleNote(`${res.item.name} ${res.slot.name.toLowerCase()} bought for ${fullPrice(res.item, name)}.`);
    } else {
      setStyleNote(res.item.note);
    }
  }

  function pickMode(id) {
    playMenuSound('pick');
    state.mode = (MODES.find((m) => m.id === id) || MODES[0]).id;
    syncAll();
  }

  function pickCourse(id) {
    playMenuSound('pick');
    if (locked || cupLock) return;
    const course = findCourse(id);
    // Only the list shown on the Course step can be picked: the drift loops
    // in Drift mode, the main courses in every other mode.
    if (!course || Boolean(course.drift) !== (state.mode === 'drift')) return;
    if (course.drift) chosenDrift = course.id;
    else chosenCourse = course.id;
    state.course = course.id;
    syncAll();
  }

  function rotateMode(dir) {
    turnCarousel('mode', dir);
    const next = (modeIndex + dir + MODES.length) % MODES.length;
    pickMode(MODES[next].id);
  }

  function rotateCourse(dir) {
    if (locked || cupLock || courseList.length < 2) return;
    turnCarousel('course', dir);
    const next = (courseIndex + dir + courseList.length) % courseList.length;
    pickCourse(courseList[next].dataset.course);
  }

  function pickType(id) {
    playMenuSound('pick');
    if (locked) return;
    const type = CAR_TYPES.find((t) => t.id === id);
    if (!type) return;
    garage = readGarage();
    if (!carOpen(garage, id)) {
      const need = carNeeds(id);
      setNote('car', `The ${type.name} opens at ${need} medals. You have ${totalMedals(garage)}.`);
      return;
    }
    state.type = id;
    if (!colorOpen(garage, state.type, state.color)) state.color = openColor(state.type);
    syncAll();
  }

  function pickColor(index) {
    playMenuSound('pick');
    if (locked) return;
    garage = readGarage();
    if (!colorOpen(garage, state.type, index)) {
      const name = CAR_COLORS[index].name;
      const need = colorNeeds(index);
      const have = carTotalMedals(state.type);
      setNote('car', `${name} for the ${carName(state.type)} opens at ${need} ${need === 1 ? 'medal' : 'medals'}. You have ${have}.`);
      return;
    }
    state.color = index;
    syncAll();
  }

  // Race type cards.
  for (const mode of MODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'art-card type';
    btn.dataset.mode = mode.id;
    btn.setAttribute('aria-pressed', 'false');

    const art = makeArt(128, 72);
    paintModeArt(art, mode.id);

    const body = document.createElement('span');
    body.className = 'card-body';
    const name = document.createElement('span');
    name.className = 'type-name';
    name.textContent = mode.name;
    const note = document.createElement('span');
    note.className = 'type-note';
    note.textContent = mode.note;

    body.append(name, note);
    btn.append(art, makeTick(), body);
    btn.addEventListener('click', () => {
      if (swipedRecently()) return;
      pickMode(mode.id);
    });
    modesEl.appendChild(btn);
    modeBtns.push(btn);
  }

  // Course cards: the five main courses and the five drift loops. Hidden
  // ones are shown only on the Course step of the matching mode.
  for (const course of allCourses) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'art-card course-btn';
    btn.dataset.course = course.id;
    btn.dataset.drift = String(Boolean(course.drift));
    btn.title = course.note;
    btn.setAttribute('aria-label', `${course.name}: ${course.note}`);
    btn.setAttribute('aria-pressed', 'false');

    const art = makeArt(160, 90);
    paintCourseArt(art, course.id);

    const body = document.createElement('span');
    body.className = 'card-body';
    const name = document.createElement('span');
    name.className = 'type-name';
    name.textContent = course.name;
    const note = document.createElement('span');
    note.className = 'type-note';
    note.textContent = course.note;

    body.append(name, note);
    btn.append(art, makeTick(), body);
    btn.addEventListener('click', () => {
      if (swipedRecently()) return;
      pickCourse(course.id);
    });
    coursesEl.appendChild(btn);
    courseBtns.push(btn);
  }

  // Car cards.
  for (const type of CAR_TYPES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'art-card type';
    btn.dataset.type = type.id;
    btn.setAttribute('aria-pressed', 'false');

    const body = document.createElement('span');
    body.className = 'card-body';
    const name = document.createElement('span');
    name.className = 'type-name';
    name.textContent = type.name;
    const note = document.createElement('span');
    note.className = 'type-note';
    note.textContent = type.note;
    const meta = document.createElement('span');
    meta.className = 'type-meta';
    meta.textContent = '';

    body.append(name, note, meta);
    btn.append(makeTick(), body);
    btn.addEventListener('click', () => pickType(type.id));
    typesEl.appendChild(btn);
    typeBtns.push(btn);
    metaFor[type.id] = meta;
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
    colorBtns.push(btn);
  });

  // Screen flow buttons.
  titleStartBtn.addEventListener('click', () => setScreen('mode', true));
  modeNextBtn.addEventListener('click', () => setScreen('course', true));
  courseNextBtn.addEventListener('click', () => setScreen('car', true));
  for (const btn of backBtns) btn.addEventListener('click', goBack);
  startBtn.addEventListener('click', startDrive);
  if (styleOpenBtn) styleOpenBtn.addEventListener('click', () => setScreen('style', true));
  if (styleDoneBtn) styleDoneBtn.addEventListener('click', () => setScreen('car', true));

  // Race type and course carousels: side arrows and a swipe turn the card.
  if (modeCarousel.prev) modeCarousel.prev.addEventListener('click', () => rotateMode(-1));
  if (modeCarousel.next) modeCarousel.next.addEventListener('click', () => rotateMode(1));
  if (courseCarousel.prev) courseCarousel.prev.addEventListener('click', () => rotateCourse(-1));
  if (courseCarousel.next) courseCarousel.next.addEventListener('click', () => rotateCourse(1));

  function swipe(el, turn) {
    if (!el) return;
    let sx = 0;
    let sy = 0;
    let pid = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('.carousel-btn')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pid = e.pointerId;
      sx = e.clientX;
      sy = e.clientY;
    });
    el.addEventListener('pointerup', (e) => {
      if (pid !== e.pointerId) return;
      pid = null;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        swipeStamp = performance.now();
        turn(dx < 0 ? 1 : -1);
      }
    });
    el.addEventListener('pointercancel', () => {
      pid = null;
    });
  }
  swipe(modeCarousel.window, rotateMode);
  swipe(courseCarousel.window, rotateCourse);

  // Keyboard: Enter moves to the next screen or starts the drive on the last
  // screen, and Escape or Backspace goes back one screen. This runs before
  // the game key handler so Enter does not skip the menus.
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented) return;
      if (menuEl.classList.contains('hide') || panelOpen()) return;
      if ((screen === 'mode' || screen === 'course') && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const dir = e.code === 'ArrowLeft' ? -1 : 1;
        if (screen === 'mode') rotateMode(dir);
        else rotateCourse(dir);
        return;
      }
      if (e.code === 'Enter') {
        // A focused button gets its own Enter press from the browser.
        if (e.target instanceof Element && e.target.closest('button')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        advance();
        return;
      }
      if (e.code === 'Escape' || e.code === 'Backspace') {
        if (screen === 'title') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        goBack();
      }
    },
    true
  );

  buildStyleRows();
  setScreen('title', false);
  syncAll();

  return {
    hide() {
      shell.close();
      menuEl.classList.add('hide');
      menuEl.inert = true;
    },
    show() {
      shell.close();
      menuEl.classList.remove('hide');
      menuEl.inert = false;
    },
    // Read new bests and medals again, then repaint the garage pickers.
    refresh() {
      syncAll();
    },
  };
}
