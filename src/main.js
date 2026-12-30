import * as THREE from 'three';
import './style.css';
import {
  TAU,
  TRACK_LEN,
  ROAD_HALF,
  BARRIER_LAT,
  BARRIER_MIN_CURVE,
  clamp,
  lerp,
  mod,
  curveAt,
  elevationAt,
  setCourse,
  zoneOf,
} from './track.js';
import { buildWorld } from './world.js';
import { createDusk, HAZE, nightLevel } from './dusk.js';
import { buildCar, CAR_TYPES, CAR_COLORS, carHandling } from './car.js';
import { buildTraffic } from './traffic.js';
import { createMenu, readPick } from './menu.js';
import { lookFor } from './customise.js';
import { activeMode, beginRound, roundInfo, CUP_COUNT } from './cup.js';
import {
  createGoal, RUN_TIME, GOAL_POINTS, SPRINT_GAP, SPRINT_BONUS, SPRINT_DUSK, RACE_LAPS, RACE_DIST, RACE_GATES_PER_LAP, placeName,
  DRIFT_LO, DRIFT_HI, DRIFT_DIST, DRIFT_POINTS, DRIFT_SPIN, DRIFT_KICK, DRIFT_PUSH, DRIFT_GRIP, DRIFT_DRAG, DRIFT_SPIN_DRAG, DRIFT_YAW,
} from './goal.js';
import { buildRace } from './race.js';
import { buildGhost } from './ghost.js';
import { createPadNav } from './padnav.js';
import { createCountdown } from './countdown.js';
import { dayKey, dayName, dailyRide, dailyTraffic } from './daily.js';
import { buildGates } from './gates.js';
import { buildGarage } from './garage.js';
import { aimGarage } from './garageview.js';
import { createSound } from './sound.js';
import { readSettings, saveSettings, createOptions } from './settings.js';
import { createSmoke } from './smoke.js';
import { createHeadlights } from './headlights.js';
import { createRain, rainLevel } from './rain.js';
import { createWetRoad } from './wetroad.js';
import { weatherNow, weatherGrip, weatherSlide } from './weather.js';

/* ------------------------------------------------------------------ */
/*  Driving constants                                                  */
/* ------------------------------------------------------------------ */

// Top speed, engine push, braking, steering rate and tyre grip come from
// the chosen body; see CAR_TYPES in car.js.
const COAST = 4;
const OFF_DRAG = 12; // grass drag: less than engine acceleration, so the car can crawl back onto the road
const X_LIMIT = 1.42; // how far the car can leave the centre line
const KMH_PER_UNIT = 4;
const NEAR_MISS_GAP = 0.7; // a pass closer than this (in road units) scores a near miss
const OVERTAKE_POINTS = 50;
const NEAR_MISS_POINTS = 250;
const CAR_HALF_W = 0.88; // half the player car width, in road units
const BARRIER_X = (BARRIER_LAT - CAR_HALF_W) / ROAD_HALF; // car centre when it touches a barrier
const DRIFT_DIR_CURVE = 0.0004; // curve strength that marks a bend ahead for the drift kick
const DRIFT_STEER_SEEN = 0.45; // steering above this counts as a real turn into the drift
const DRIFT_EXIT_STEER = 0.3; // steering below this straights the wheels and ends the drift
const BARRIER_CUT = 0.62; // share of the speed kept at the moment of the hit
const BARRIER_DRAG = 12; // scrubbing a barrier holds the car back, but leaves enough speed to steer away
const GRIP_GRASS = 0.5; // share of grip lost on grass
const GRIP_BRAKE = 0.45; // share of grip left while braking
const SLIP_START = 0.28; // sideways speed gap where a slide starts
const SLIP_FULL = 0.85; // ... where it is at its strongest
const SMOKE_MIN = 0.28; // slide needed before smoke shows
const SMOKE_EVERY = 0.04; // seconds between smoke puffs
const SKID_MIN = 0.2; // slide or lock needed before tyre marks show
const SKID_EVERY = 0.05; // seconds between tyre mark segments
const REAR_WHEEL_X = 0.92; // rear wheel offset from the centre line
const REAR_WHEEL_Z = 1.25; // rear wheel position behind the car
const FREE_CYCLE = TRACK_LEN * 2; // Free drive: one full day-to-night-to-day loop of road

/* ------------------------------------------------------------------ */
/*  Renderer, scene, camera                                            */
/* ------------------------------------------------------------------ */

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HAZE, 45, 275);

// A small painted sky, turned into reflections for the car paint and glass.
function buildCarEnvironment() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');

  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#3e78c9');
  sky.addColorStop(0.55, '#9dc4ea');
  sky.addColorStop(0.92, '#ffe6c4');
  sky.addColorStop(1, '#fff1dc');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 128);

  const ground = g.createLinearGradient(0, 128, 0, 256);
  ground.addColorStop(0, '#93a77a');
  ground.addColorStop(1, '#3c5a35');
  g.fillStyle = ground;
  g.fillRect(0, 128, 512, 128);

  // Soft white patches give the paint clean, long highlights.
  const puffs = [
    [90, 54, 64, 13, 0.85],
    [300, 42, 80, 15, 0.9],
    [430, 72, 60, 12, 0.75],
    [200, 88, 90, 10, 0.65],
  ];
  for (const [x, y, rx, ry, a] of puffs) {
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }

  // Warm setting sun where the rear of the car reflects the sky.
  const sx = 380;
  const sy = 104;
  const sun = g.createRadialGradient(sx, sy, 2, sx, sy, 60);
  sun.addColorStop(0, 'rgba(255,250,232,1)');
  sun.addColorStop(0.3, 'rgba(255,220,160,0.9)');
  sun.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = sun;
  g.fillRect(sx - 70, sy - 70, 140, 140);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

// The reflections are handed to the car only, so each car material can set
// its own amount of shine.
const carEnv = buildCarEnvironment();

const camera = new THREE.PerspectiveCamera(56, 1, 0.3, 2000);

const hemiLight = new THREE.HemisphereLight(0xe9f4ff, 0x6f9558, 1.55);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
sunLight.position.set(-30, 60, 25);
scene.add(sunLight);

const dusk = createDusk(scene, { hemi: hemiLight, sunLight });
const world = buildWorld(scene, renderer);
const car = buildCar(scene, carEnv);
const traffic = buildTraffic(scene, carEnv);
const race = buildRace(scene, carEnv);
const ghost = buildGhost(scene, carEnv);
const settings = readSettings();
const sound = createSound(settings.volume);
const smoke = createSmoke(scene);
const headlights = createHeadlights(scene);
const wetRoad = createWetRoad(scene, traffic);
const rain = createRain(scene);
const gates = buildGates(scene, SPRINT_GAP);

// The start menu shows the car in a garage scene of its own. The car moves
// between the two scenes when a run starts or ends.
const garageScene = new THREE.Scene();
buildGarage(garageScene);

// The garage props are flat colour, so they need no lights of their own.
// The car does: a warm key light and a cool fill show off its paint and chrome.
const garageHemi = new THREE.HemisphereLight(0xfff6e8, 0x8b8f96, 1.7);
const garageKey = new THREE.DirectionalLight(0xfff1dc, 2.3);
garageKey.position.set(-5, 9, 8);
const garageRim = new THREE.DirectionalLight(0xdfe9ff, 0.9);
garageRim.position.set(6, 5, -4);
garageScene.add(garageHemi, garageKey, garageRim);

/* ------------------------------------------------------------------ */
/*  Camera fit                                                         */
/* ------------------------------------------------------------------ */

const cam = {
  // Chase camera while driving.
  fov: 56,
  back: 7.2,
  height: 2.5,
  lookAhead: 24,
  lookY: 1.0,
  // Garage camera behind the start menu: in front of the car and to its
  // right, looking down at it.
  gFov: 38,
  gPos: [1.4, 2.9, 8.8],
  gLook: [-1.3, 0.7, 0],
  gScale: 1.15,
};

function fitCamera() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;

  // On tall screens, widen the view and pull the camera back a little.
  const t = clamp((1.05 - aspect) / 0.6, 0, 1);
  cam.fov = lerp(56, 64, t);
  cam.back = lerp(7.2, 8.8, t);
  cam.height = lerp(2.5, 3.2, t);
  cam.lookY = lerp(1.0, 0.9, t);

  // The start menu sits at the bottom on tall screens and on the left on
  // wide screens. The garage camera frames the car in the free space.
  const stacked = w <= 760 && h >= w;
  if (stacked) {
    // Car in the top part of the screen, above the bottom sheet.
    cam.gFov = 52;
    cam.gPos = [2.2, 3.3, 11.0];
    cam.gLook = [0, -1.6, -0.5];
    cam.gScale = 0.95;
  } else {
    // Car in the right part of the screen, beside the left card.
    cam.gFov = 38;
    cam.gPos = [1.4, 2.9, 8.8];
    cam.gLook = [-1.3, 0.7, 0];
    cam.gScale = 1.15;
  }

  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);

  // On a tall phone the menu is a sheet at the bottom. Aim the garage camera
  // so the car sits in the free space above the sheet, not behind it.
  if (stacked) {
    const card = document.querySelector('.menu-card');
    const sheetTop = card ? card.getBoundingClientRect().top : h * 0.42;
    const free = Math.max(110, Math.min(h * 0.42, sheetTop));
    aimGarage(camera, cam, h, free, car);
  }
}

function setFov(fov) {
  if (camera.fov === fov) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/* ------------------------------------------------------------------ */
/*  Game state and input                                               */
/* ------------------------------------------------------------------ */

// The last body, colour and mode picked, so the garage opens on the same car.
const pick = readPick();

const state = {
  mode: pick.mode, // 'sprint', 'goal', 'race', 'cup' or 'daily'
  cupRound: 0, // round of the Sunset Cup in the run, 0 .. 3
  pos: 0,
  speed: 0,
  playerX: 0,
  vx: 0,
  slip: 0,
  slipYaw: 0,
  handbrake: 0,
  drift: 0, // 1 while a Drift mode slide is held
  driftDir: 0, // slide direction: -1 left, 1 right
  driftPts: 0, // points earned in the current drift, not yet safe from a spin-out
  driftFloat: 0, // fractional part of the next drift point
  driftYaw: 0, // car body angle in the slide, in radians
  driftArmed: true, // true when a new drift can start (the button was let go)
  driftSteered: false, // true once the wheel has been turned during this drift
  spinT: 0, // seconds left in a spin-out
  spinDir: 1, // direction of the 360° spin
  driftTime: 0, // seconds driven in this Drift run
  steer: 0,
  off: 0,
  type: pick.type,
  color: pick.color,
  score: 0,
  combo: 0,
  dist: 0,
  timeLeft: RUN_TIME,
  gates: 0,
  dusk: 0,
  goalHit: false,
  crashKick: 0,
  crashT: 0,
  crashDur: 0.6,
  crashCooldown: 0,
  barrierCool: 0,
  shake: 0,
  raceTime: 0,
  racePlace: 0,
  raceWinner: '',
  raceOrder: [],
};

let running = false;
let paused = false;
let starting = false; // race-start state: the countdown runs in the game loop

// Signed distance on the loop, in the range -TRACK_LEN/2 .. TRACK_LEN/2.
const wrapDelta = (v) => mod(v + TRACK_LEN / 2, TRACK_LEN) - TRACK_LEN / 2;

const input = { left: false, right: false, gas: false, brake: false, handbrake: false };
// Gamepad state, filled in each frame. It sits beside the key and touch input.
const pad = { gas: false, brake: false, handbrake: false, steer: 0 };
let padRef = null;
let padStart = false;
let padView = false;
const actButtons = [...document.querySelectorAll('#touch button')];
const buttonFor = Object.fromEntries(actButtons.map((b) => [b.dataset.act, b]));
const hintEl = document.getElementById('hint');
const pauseEl = document.getElementById('pause');
const speedEl = document.getElementById('speed-val');
const scoreValEl = document.getElementById('score-val');
const toastEl = document.getElementById('toast');
const flashEl = document.getElementById('flash');

let lastScore = '';
let lastKmh = -1;
let toastT = 0;
let smokeT = 0;
let smokeSide = 1;
let skidT = 0;
let ended = false;

function showToast(text, kind) {
  toastEl.textContent = text;
  toastEl.dataset.kind = kind;
  toastEl.classList.remove('show');
  void toastEl.offsetWidth;
  toastEl.classList.add('show');
  toastT = kind === 'crash' ? 1.3 : kind === 'gate' ? 1.5 : 1.1;
}

function setAct(act, on) {
  if (input[act] === on) return;
  input[act] = on;
  const padHold = act === 'gas' || act === 'brake' || act === 'handbrake' ? pad[act] : false;
  if (buttonFor[act]) buttonFor[act].classList.toggle('on', on || padHold);
  if (on) hintEl.classList.add('hide');
}

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'gas',
  KeyW: 'gas',
  Space: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  ShiftLeft: 'handbrake',
  ShiftRight: 'handbrake',
};

function onKey(e, down) {
  // M turns sound on or off at any time, in the menu and while driving.
  if (e.code === 'KeyM') {
    if (down && !e.repeat) sound.toggle();
    return;
  }
  // P saves a postcard at any time, in the garage and on the road.
  if (e.code === 'KeyP') {
    if (down && !e.repeat) snapshot();
    return;
  }
  // Esc closes the options panel or the End this run? card, or pauses and
  // resumes a run.
  if (e.code === 'Escape') {
    if (down && !e.repeat) {
      if (opts.isOpen()) opts.close();
      else if (quitAsk) closeQuitAsk();
      else if (running && !ended) togglePause();
    }
    return;
  }
  if (!running || ended) {
    // Enter starts a drive, or a new one from the end card, unless a button
    // already has the focus or the options panel is open.
    if (down && e.code === 'Enter' && !opts.isOpen() && !(e.target instanceof Element && e.target.closest('button'))) {
      e.preventDefault();
      startDrive();
    }
    return;
  }
  if (paused || quitAsk) return;
  // C swaps the driving camera between chase, hood and far chase.
  if (e.code === 'KeyC') {
    if (down && !e.repeat && !starting) setView(viewIdx + 1);
    return;
  }
  const act = KEYMAP[e.code];
  if (!act) return;
  e.preventDefault();
  setAct(act, down);
}

window.addEventListener('keydown', (e) => onKey(e, true));
window.addEventListener('keyup', (e) => onKey(e, false));

window.addEventListener('blur', () => {
  for (const act of Object.keys(input)) setAct(act, false);
});

for (const btn of actButtons) {
  const act = btn.dataset.act;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setAct(act, true);
  });
  const up = (e) => {
    e.preventDefault();
    setAct(act, false);
  };
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Touch steering. The default wheel slider: the thumb drags the knob behind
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
}

function setSteerPad(e) {
  const r = steerEl.getBoundingClientRect();
  const span = r.width / 2 - 12;
  steerPad = clamp((e.clientX - r.left - r.width / 2) / span, -1, 1);
  hintEl.classList.add('hide');
}

function steerRelease() {
  steerDrag = false;
  zoneId = null;
  steerPad = 0;
  steerEl.classList.remove('on');
}

steerEl.addEventListener('pointerdown', (e) => {
  // The wheel steers in Wheel mode and when Tilt falls back to the wheel.
  if (document.body.dataset.steer !== 'wheel') return;
  e.preventDefault();
  steerDrag = true;
  steerEl.classList.add('on');
  try {
    steerEl.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  setSteerPad(e);
});
steerEl.addEventListener('pointermove', (e) => {
  if (steerDrag) setSteerPad(e);
});
steerEl.addEventListener('pointerup', steerRelease);
steerEl.addEventListener('pointercancel', steerRelease);
steerEl.addEventListener('lostpointercapture', steerRelease);
steerEl.addEventListener('contextmenu', (e) => e.preventDefault());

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

// Start or stop tilt for the current Touch steering choice. `ask` is true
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

window.addEventListener('blur', steerRelease);

// Turn the steering wheel and slide the knob to match the steering value.
function updateSteerWidget() {
  const v = Math.round(state.steer * 100);
  if (v === steerShown) return;
  steerShown = v;
  const span = steerEl.clientWidth / 2 - 12;
  knobEl.style.transform = `translateX(${(state.steer * span).toFixed(1)}px)`;
  wheelEl.style.transform = `rotate(${(state.steer * 130).toFixed(1)}deg)`;
  steerEl.setAttribute('aria-valuenow', String(v));
}

/* ------------------------------------------------------------------ */
/*  Camera views, garage spin and postcard snapshot                    */
/* ------------------------------------------------------------------ */

const VIEWS = [
  { id: 'chase', name: 'Chase' },
  { id: 'hood', name: 'Hood' },
  { id: 'far', name: 'Far chase' },
];
const savedView = VIEWS.findIndex((v) => v.id === settings.view);
let viewIdx = savedView >= 0 ? savedView : 0;
const viewBtn = document.getElementById('view-btn');
const snapBtn = document.getElementById('snap-btn');

function showView() {
  const name = VIEWS[viewIdx].name;
  viewBtn.setAttribute('aria-label', `Camera view: ${name}`);
  viewBtn.title = `Camera view: ${name} (C)`;
}

function setView(idx) {
  viewIdx = (idx + VIEWS.length) % VIEWS.length;
  showView();
  // Remember the view for the next run.
  settings.view = VIEWS[viewIdx].id;
  saveSettings(settings);
}

// Show the saved view on the eye button at load, before the first change.
showView();

viewBtn.addEventListener('click', () => {
  if (!starting) setView(viewIdx + 1);
});

// Garage drag: drag left or right across the garage view to spin the car,
// and let it coast a little when you let go.
let spinYaw = 0;
let spinVel = 0;
let spinDrag = false;
let spinX = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!document.body.classList.contains('menu-open')) return;
  e.preventDefault();
  spinDrag = true;
  spinX = e.clientX;
  spinVel = 0;
  try {
    renderer.domElement.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!spinDrag) return;
  const dx = e.clientX - spinX;
  spinX = e.clientX;
  spinYaw += dx * 0.012;
  spinVel = dx * 0.012 * 55;
});
const spinEnd = () => {
  spinDrag = false;
};
renderer.domElement.addEventListener('pointerup', spinEnd);
renderer.domElement.addEventListener('pointercancel', spinEnd);
renderer.domElement.addEventListener('lostpointercapture', spinEnd);

// Postcard snapshot: after the next frame is drawn, the picture is copied
// into a cream postcard with a title and the run details, then saved as a
// PNG file.
let snapPending = false;

function snapshot() {
  snapPending = true;
}

snapBtn.addEventListener('click', snapshot);

function formatKm(units) {
  const m = Math.floor(units * (4 / 3.6));
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`;
}

function postcardLines() {
  const type = CAR_TYPES.find((t) => t.id === state.type) || CAR_TYPES[0];
  const colour = CAR_COLORS[state.color] || CAR_COLORS[0];
  if (running) {
    const runMode = activeMode(state);
    const cup = state.mode === 'cup' ? 'Cup · ' : '';
    if (runMode === 'race') {
      const place = state.racePlace ? ` · ${placeName(state.racePlace)} of 4` : '';
      return [`${type.name} · ${colour.name}`, `${cup}GT Race${place}`];
    }
    if (!ended) {
      const mode =
        runMode === 'sprint'
          ? `Sprint · ${state.gates} ${state.gates === 1 ? 'gate' : 'gates'}`
          : runMode === 'daily'
            ? `Daily · ${state.score} pts`
            : runMode === 'free'
              ? `Free drive · ${formatKm(state.dist)}`
              : runMode === 'drift'
                ? `Drift · ${state.score} pts`
                : `Score run · ${state.score} pts`;
      return [`${type.name} · ${colour.name}`, `${cup}${mode} · ${formatKm(state.dist)}`];
    }
  }
  return ['In the garage', `${type.name} · ${colour.name}`];
}

function makePostcard() {
  const W = 1200;
  const H = 800;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fffaf2';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8452a';
  g.fillRect(0, 0, W, 8);

  // Title row.
  g.fillStyle = '#1f2a3a';
  g.font = '900 34px Arial Black, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText('SUNSET DRIVE', 44, 54);
  g.fillStyle = '#e8452a';
  g.font = '800 15px Arial, sans-serif';
  g.textAlign = 'right';
  g.fillText('POSTCARD', W - 44, 56);

  // Photo area: cover the frame with the current view, cropped to fit.
  const px = 40;
  const py = 88;
  const pw = W - 80;
  const ph = 620;
  const src = renderer.domElement;
  const scale = Math.max(pw / src.width, ph / src.height);
  const sw = pw / scale;
  const sh = ph / scale;
  g.save();
  g.beginPath();
  g.roundRect(px, py, pw, ph, 20);
  g.clip();
  g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, px, py, pw, ph);
  g.restore();

  // Footer with the car and run details.
  const [line1, line2] = postcardLines();
  g.textAlign = 'left';
  g.fillStyle = '#1f2a3a';
  g.font = '800 22px Arial, sans-serif';
  g.fillText(line1, 44, 740);
  g.fillStyle = 'rgba(31, 42, 58, 0.62)';
  g.font = '700 18px Arial, sans-serif';
  g.fillText(line2, 44, 770);
  return c;
}

function savePostcard() {
  const c = makePostcard();
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sunset-drive-postcard.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
}

/* ------------------------------------------------------------------ */
/*  Gamepad and phone feedback                                         */
/* ------------------------------------------------------------------ */

// Standard gamepad map: the left stick and D-pad steer, RT or A is gas,
// LT, B or X is brake, RB is the drift button, Start begins a run (or a new one
// from the end card) and Y changes the camera view.
let padGasShown = false;
let padBrakeShown = false;
let padHandbrakeShown = false;
const padHintEl = document.getElementById('pad-hint');
let padWasConnected = false;
let padHintTimer = 0;

// Show the pad hint when a gamepad connects. It hides on first pad use, after
// nine seconds, or when the pad is unplugged.
function showPadHint() {
  if (!padHintEl) return;
  padHintEl.hidden = false;
  clearTimeout(padHintTimer);
  padHintTimer = setTimeout(hidePadHint, 9000);
}

function hidePadHint() {
  if (!padHintEl) return;
  padHintEl.hidden = true;
  clearTimeout(padHintTimer);
  padHintTimer = 0;
}

// Pad menu cursor lives in padnav.js. A presses the ringed button and B
// closes the options panel. The sound note asks for one tap or key while the
// browser still blocks audio.
let padA = false;
let padB = false;
let soundHintShown = false;
const soundHintEl = document.getElementById('sound-hint');
const nav = createPadNav({ isOptionsOpen: () => opts.isOpen(), closeOptions: () => opts.close() });

// A pad press can start audio on its own where the browser counts it as a
// user gesture. Where it stays blocked, the hint asks for one tap or key.
function updateSoundHint() {
  if (!soundHintEl) return;
  const blocked = sound.isBlocked() && !sound.isMuted();
  if (blocked === soundHintShown) return;
  soundHintShown = blocked;
  soundHintEl.hidden = !blocked;
}

function pollGamepad(raw = 0) {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const p of list) {
    if (p && p.connected) {
      gp = p;
      break;
    }
  }
  padRef = gp;

  // A short hint appears when a pad connects or is already connected.
  if (gp && !padWasConnected) showPadHint();
  else if (!gp && padWasConnected) hidePadHint();
  padWasConnected = Boolean(gp);

  const val = (i) => {
    const b = gp && gp.buttons[i];
    return b ? b.value || (b.pressed ? 1 : 0) : 0;
  };
  const held = (i) => val(i) > 0.5;

  const axis = (i) => (gp && gp.axes && gp.axes.length > i ? gp.axes[i] : 0);

  // Left stick with a small dead zone, plus the D-pad for full lock.
  let sx = axis(0);
  if (Math.abs(sx) < 0.15) sx = 0;
  else sx = clamp((sx - Math.sign(sx) * 0.15) / 0.85, -1, 1);
  if (held(14)) sx = -1;
  if (held(15)) sx = 1;
  pad.steer = sx;
  pad.gas = val(7) > 0.25 || held(0);
  pad.brake = val(6) > 0.25 || held(2) || held(1);
  pad.handbrake = held(5);

  // Show the touch gas and brake buttons pressed while a pad holds them.
  const showGas = input.gas || pad.gas;
  if (showGas !== padGasShown) {
    padGasShown = showGas;
    if (buttonFor.gas) buttonFor.gas.classList.toggle('on', showGas);
  }
  const showBrake = input.brake || pad.brake;
  if (showBrake !== padBrakeShown) {
    padBrakeShown = showBrake;
    if (buttonFor.brake) buttonFor.brake.classList.toggle('on', showBrake);
  }
  const showHandbrake = input.handbrake || pad.handbrake;
  if (showHandbrake !== padHandbrakeShown) {
    padHandbrakeShown = showHandbrake;
    if (buttonFor.handbrake) buttonFor.handbrake.classList.toggle('on', showHandbrake);
  }

  const a = held(0);
  const aHit = a && !padA;
  padA = a;
  const b = held(1);
  const bHit = b && !padB;
  padB = b;

  // Menu cursor: on in the menu, the end card, the pause card and the options
  // panel. It is off while driving, where the same stick steers.
  const navOn = !running || paused || ended || opts.isOpen() || quitAsk;
  let dir = '';
  if (navOn && gp) {
    const ax = axis(0);
    const ay = axis(1);
    if (held(14) || ax < -0.6) dir = 'left';
    else if (held(15) || ax > 0.6) dir = 'right';
    else if (held(12) || ay < -0.6) dir = 'up';
    else if (held(13) || ay > 0.6) dir = 'down';
    nav.move(dir, raw);
  } else {
    nav.reset();
  }

  // Button edges: Start begins a drive, pauses or resumes one, and closes the
  // options panel. A presses the ringed menu button and B closes options.
  // Y changes the view.
  const start = held(9);
  const startHit = start && !padStart;
  if (startHit && gp) {
    if (opts.isOpen()) opts.close();
    else if (quitAsk) closeQuitAsk();
    else if (paused) resumeDrive();
    else if (!starting) {
      if (running && !ended) pauseDrive();
      else startDrive();
    }
  }
  padStart = start;
  if (navOn && gp) {
    if (aHit) nav.select();
    if (bHit) nav.back();
  }
  const view = held(3);
  const viewHit = view && !padView;
  if (viewHit && running && !ended && !paused && !starting && !quitAsk) setView(viewIdx + 1);
  padView = view;

  // Any pad use asks for sound and hides the hints.
  const padActive = pad.gas || pad.brake || pad.handbrake || pad.steer !== 0 || aHit || bHit || startHit || viewHit || dir !== '';
  if (padActive) {
    sound.unlock();
    hintEl.classList.add('hide');
    hidePadHint();
  }
  updateSoundHint();
}

// Short phone vibration and gamepad rumble on a crash or a barrier hit.
// Browsers that do not support them simply skip the call. The options can
// turn both off.
function buzz(ms, strength = 0.6) {
  if (!settings.rumble) return;
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch {
    /* ignore */
  }
  const act = padRef && padRef.vibrationActuator;
  if (act && typeof act.playEffect === 'function') {
    try {
      const p = act.playEffect('dual-rumble', {
        duration: ms + 40,
        strongMagnitude: strength,
        weakMagnitude: strength * 0.5,
      });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* ignore */
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Start menu and run goal                                            */
/* ------------------------------------------------------------------ */

const menu = createMenu({ state, car, onStart: startDrive, onLayout: fitCamera });
// The start countdown shows 3, 2, 1, GO!! and is stepped by the game loop.
const countdown = createCountdown();

// The garage button ends the run and goes back to the car and colour pick.
// A wrong tap is easy on a phone, so it asks first. Bests are kept: they
// are saved while you drive.
const garageBtn = document.getElementById('garage-btn');
garageBtn.addEventListener('click', () => {
  if (!running) return;
  if (ended) showMenu();
  else openQuitAsk();
});

// Options panel: opened from the start menu or from the pause card.
const opts = createOptions({
  settings,
  onChange: (s, key) => {
    saveSettings(s);
    if (key === 'volume') {
      sound.setVolume(s.volume);
      if (s.volume > 0) sound.setMuted(false);
    }
    if (key === 'steer') beginTilt(true);
    else if (key === 'leftHand') applyTouchMode();
  },
});
document.getElementById('menu-opt').addEventListener('click', () => opts.open());
// Apply the saved touch layout and steering choice before the first run.
applyTouchMode();
beginTilt(false);
const goal = createGoal({
  onAgain: startDrive,
  onMenu: showMenu,
  onGoal: () => sound.goal(),
  onGate: (count) => {
    sound.gate();
    if (activeMode(state) === 'race') {
      if (count === RACE_GATES_PER_LAP) showToast('Final lap!', 'gate');
    } else {
      showToast(`Checkpoint ${count} +${SPRINT_BONUS}s`, 'gate');
    }
  },
  toast: showToast,
});

/* ------------------------------------------------------------------ */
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

function clearInput() {
  for (const act of Object.keys(input)) {
    input[act] = false;
    if (buttonFor[act]) buttonFor[act].classList.remove('on');
  }
  steerRelease();
}

function resetRun() {
  clearInput();
  state.speed = 0;
  state.steer = 0;
  tiltSteer = 0;
  tiltZero = null;
  state.gates = 0;
  state.playerX = 0;
  state.vx = 0;
  state.slip = 0;
  state.slipYaw = 0;
  state.handbrake = 0;
  state.drift = 0;
  state.driftDir = 0;
  state.driftPts = 0;
  state.driftFloat = 0;
  state.driftYaw = 0;
  state.driftArmed = true;
  state.driftSteered = false;
  state.spinT = 0;
  state.spinDir = 1;
  state.driftTime = 0;
  state.off = 0;
  state.score = 0;
  state.dist = 0;
  state.crashKick = 0;
  state.crashT = 0;
  state.crashCooldown = 0;
  state.barrierCool = 0;
  state.shake = 0;
  state.dusk = 0;
  const runMode = activeMode(state);
  if (runMode === 'race' || runMode === 'drift') state.pos = 0;
  // The daily challenge uses today's car and today's traffic for everyone.
  // Other modes use the plain traffic layout, the same at the start of every run.
  const daily = runMode === 'daily';
  const today = dayKey();
  if (daily) {
    const ride = dailyRide(today);
    state.type = ride.type;
    state.color = ride.color;
    car.setStyle(state.type, CAR_COLORS[state.color].hex, lookFor(state.type));
  }
  traffic.reset(daily ? dailyTraffic(today, traffic.cars.length) : null);
  race.reset();
  goal.reset(state);
  ghost.reset(state);
  lastScore = '';
  lastKmh = -1;
  toastT = 0;
  smokeT = 0;
  skidT = 0;
  smoke.clear();
  toastEl.classList.remove('show');
  flashEl.classList.remove('on');
  for (const t of traffic.cars) {
    t.prevDelta = wrapDelta(t.s - state.pos);
    t.clean = true;
    t.hitCooldown = 0;
    t.jolt = 0;
    t.laneKick = 0;
  }
}

function beginDrive() {
  paused = false;
  quitAsk = false;
  pauseEl.hidden = true;
  quitEl.hidden = true;
  opts.close();
  // A cup run plays the next round on its own course; a finished cup starts
  // a new series from round 1.
  if (state.mode === 'cup') {
    state.cupRound = beginRound();
    const info = roundInfo(state.cupRound);
    state.course = info.course;
    setCourse(info.course);
  }
  resetRun();
  ended = false;
  running = true;
  holdScreen(true);
  if (state.mode === 'cup') showToast(`Sunset Cup · Round ${state.cupRound + 1} of ${CUP_COUNT}`, 'pass');
  else if (activeMode(state) === 'free') showToast('Free drive · no clock', 'pass');
  else if (activeMode(state) === 'drift') showToast(`Drift · hold DRIFT, stay ${DRIFT_LO * 4}–${DRIFT_HI * 4} km/h`, 'pass');
  else if (ghost.hasGhost()) showToast('Racing your best run', 'pass');
  else if (activeMode(state) === 'daily') showToast(`Daily · ${dayName(dayKey())}`, 'pass');
  goal.hide();
  document.body.classList.remove('run-over');
  hintEl.classList.remove('hide');
  document.body.classList.remove('menu-open');
  menu.hide();
  // Every run start goes through the countdown race-start state.
  starting = true;
  sound.ignition();
  countdown.start();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function startDrive() {
  if (running && !ended) return;
  sound.unlock();
  beginDrive();
}

// Restart run starts the same car and mode again from the start line.
function restartRun() {
  if (!running || starting) return;
  sound.unlock();
  beginDrive();
}

// Pause puts the run on hold: the road, the clock and the rivals stop.
function pauseDrive() {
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

function endRun() {
  ended = true;
  state.timeLeft = 0;
  state.speed = 0;
  state.crashKick = 0;
  state.crashT = 0;
  state.shake = 0;
  state.vx = 0;
  state.slip = 0;
  state.slipYaw = 0;
  state.handbrake = 0;
  state.drift = 0;
  state.driftDir = 0;
  state.driftPts = 0;
  state.driftFloat = 0;
  state.driftYaw = 0;
  state.driftArmed = true;
  state.driftSteered = false;
  state.spinT = 0;
  smoke.clear();
  clearInput();
  holdScreen(false);
  flashEl.classList.remove('on');
  toastT = 0;
  toastEl.classList.remove('show');
  const runMode = activeMode(state);
  if (runMode === 'race') {
    const order = race.order(state, true, state.raceTime);
    state.racePlace = order.findIndex((o) => o.you) + 1;
    state.raceWinner = order[0].you ? 'You' : order[0].name;
  }
  const newBest = goal.end(state);
  ghost.finish(state, newBest);
  const won = runMode === 'race' ? state.racePlace === 1 : runMode === 'goal' ? state.score >= GOAL_POINTS : newBest;
  sound.timeUp(won);
  document.body.classList.add('run-over');
}

function showMenu() {
  if (starting) return;
  running = false;
  ended = false;
  paused = false;
  quitAsk = false;
  pauseEl.hidden = true;
  quitEl.hidden = true;
  holdScreen(false);
  opts.close();
  spinYaw = 0;
  spinVel = 0;
  spinDrag = false;
  goal.hide();
  document.body.classList.remove('run-over');
  document.body.classList.add('menu-open');
  menu.show();
  resetRun();
  menu.refresh();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

// Pause card buttons and the pause button on the right of the screen.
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
});

/* ------------------------------------------------------------------ */
/*  Driving                                                            */
/* ------------------------------------------------------------------ */

// Direction of the next bend for a drift kick: the wheel wins when the player
// holds it, otherwise look a little way up the road so a kick just after a
// bend starts still follows that bend.
function driftKickDir(pos, steer) {
  if (Math.abs(steer) > 0.2) return Math.sign(steer);
  for (let ahead = 8; ahead <= 44; ahead += 6) {
    const k = curveAt(pos + ahead);
    if (Math.abs(k) > DRIFT_DIR_CURVE) return Math.sign(k);
  }
  return 1;
}

// Bank the points of the drift that is ending and straighten the car up.
function endDrift(quiet = false) {
  if (!state.drift) return;
  const earned = state.driftPts;
  state.drift = 0;
  state.driftDir = 0;
  state.driftSteered = false;
  state.driftPts = 0;
  state.driftFloat = 0;
  if (earned > 0 && !quiet) showToast(`Drift +${earned}`, 'drift');
}

// Too fast in a Drift mode slide: the car spins a full 360°, the drift ends
// and the unbanked points from it are lost.
function spinOut() {
  const lost = state.driftPts;
  if (lost > 0) state.score = Math.max(0, state.score - lost);
  state.spinT = DRIFT_SPIN;
  state.spinDir = state.driftDir || Math.sign(state.vx) || Math.sign(state.steer) || 1;
  state.drift = 0;
  state.driftDir = 0;
  state.driftSteered = false;
  state.driftArmed = false;
  state.driftPts = 0;
  state.driftFloat = 0;
  state.speed *= 0.55;
  state.shake = Math.max(state.shake, 0.55);
  sound.crash(0.6);
  buzz(60, 0.6);
  showToast(lost > 0 ? `Spin out! -${lost} pts` : 'Spin out!', 'crash');
  flashEl.classList.remove('on');
  void flashEl.offsetWidth;
  flashEl.classList.add('on');
}

function updateDrive(dt) {
  const h = carHandling(state.type);
  const runMode = activeMode(state);
  const driftMode = runMode === 'drift';
  // Keys give full lock; the slider gives anything between the two ends.
  const keyIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  // A stick gives analogue steering; keys, the touch controls and tilt add up.
  const steerIn = pad.steer !== 0 ? pad.steer : clamp(steerPad + keyIn + tiltSteer, -1, 1);
  // A spin-out leaves the pedals dead until the car stops spinning.
  if (state.spinT > 0) state.spinT = Math.max(0, state.spinT - dt);
  const spinning = state.spinT > 0;
  const gas = !spinning && (input.gas || pad.gas);
  const brake = !spinning && (input.brake || pad.brake);
  state.steer += (steerIn - state.steer) * Math.min(1, dt * 9);
  // The car body angle eases in and out of the drift.
  state.driftYaw += ((state.drift ? DRIFT_YAW : 0) - state.driftYaw) * Math.min(1, dt * 9);

  // Crash timers run down as the car recovers.
  state.crashT = Math.max(0, state.crashT - dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);
  state.crashCooldown = Math.max(0, state.crashCooldown - dt);
  state.barrierCool = Math.max(0, state.barrierCool - dt);

  const pct0 = state.speed / h.maxSpeed;
  if (gas) state.speed += h.accel * (1 - 0.55 * pct0) * dt;
  else if (brake) state.speed -= h.brake * dt;
  else state.speed -= COAST * dt;
  // A drift scrubs off speed, so the throttle and brake set the pace in the
  // band. A spin-out scrubs off much more, and the pedals do nothing.

  // Grass beside the road is slow.
  const off = clamp((Math.abs(state.playerX) - 1.0) / 0.14, 0, 1);
  state.off = off;
  if (off > 0) state.speed -= OFF_DRAG * off * dt;
  state.speed = clamp(state.speed, 0, h.maxSpeed);
  const pct = state.speed / h.maxSpeed;

  // Drift mode: the DRIFT button (Shift, pad RB or the DRIFT touch button)
  // kicks the tail out when the car is moving in the band. The drift holds
  // while the button is held and the speed stays between DRIFT_LO and
  // DRIFT_HI. Too fast spins the car out (360°) and loses the drift points;
  // too slow, or letting go, straightens up and banks them.
  const driftBtn = driftMode && Boolean(input.handbrake || pad.handbrake);
  if (driftMode) {
    // A drift starts with the DRIFT button. Once it has started it stays
    // active on its own: it ends only when the speed is too high (a spin-out),
    // too low (the car straightens up), or the driver straightens the wheels.
    if (!spinning && !state.drift && state.driftArmed && driftBtn && state.speed >= DRIFT_LO) {
      const dir = driftKickDir(state.pos, state.steer);
      state.drift = 1;
      state.driftDir = dir;
      state.driftArmed = false;
      state.driftPts = 0;
      state.driftFloat = 0;
      state.driftSteered = false;
      state.vx -= dir * DRIFT_KICK;
    }
    if (state.drift) {
      if (Math.abs(steerIn) > DRIFT_STEER_SEEN) state.driftSteered = true;
      if (state.speed > DRIFT_HI) spinOut();
      else if (state.speed < DRIFT_LO) {
        endDrift();
        state.driftArmed = false;
      } else if (state.driftSteered && Math.abs(steerIn) < DRIFT_EXIT_STEER) {
        endDrift();
        state.driftArmed = false;
      }
    }
    // Re-arm only after the button is released and the car is not drifting.
    if (!driftBtn && !state.drift && !spinning) state.driftArmed = true;
    if (state.drift) {
      const mid = (DRIFT_LO + DRIFT_HI) / 2;
      const half = (DRIFT_HI - DRIFT_LO) / 2;
      const near = 1 - Math.min(1, Math.abs(state.speed - mid) / half);
      state.driftFloat += DRIFT_POINTS * (0.55 + 0.45 * near) * dt;
      const whole = Math.floor(state.driftFloat);
      if (whole > 0) {
        state.driftFloat -= whole;
        state.driftPts += whole;
        state.score += whole;
      }
    }
  }
  // A drift scrubs off speed, and a spin-out scrubs off much more.
  if (state.drift) state.speed = Math.max(0, state.speed - DRIFT_DRAG * dt);
  if (spinning) state.speed = Math.max(0, state.speed - DRIFT_SPIN_DRAG * dt);
  // Handbrake weight drives the skid marks, smoke and tyre squeal in a drift.
  state.handbrake = state.drift ? clamp(state.speed / 26, 0.45, 1) : 0;

  // Steering works with speed. Bends push the car toward the outside.
  const kappa = curveAt(state.pos + 1.5);
  const grip = clamp(state.speed / 9, 0, 1);
  const pull = ((state.speed * state.speed * kappa) / ROAD_HALF) * h.centrif * grip;
  const steerNow = spinning ? 0 : state.steer;
  const want = steerNow * h.steer * grip * (1 - 0.3 * off) - pull;

  // Tyres hold less at high speed, on grass, under braking and in a drift.
  // The car keeps some of its sideways speed, so it slides a little before
  // it takes the line.
  // Weather cuts grip too: snow the most, heavy rain some and dust a little.
  // A wet road feeds a slide, so it starts sooner and grows stronger. The
  // Weather grip option turns these tyre effects off and leaves the looks.
  const w = weatherNow();
  const weatherOn = settings.weatherGrip;
  const gripW = weatherOn ? weatherGrip(w.kind, w.strength) : 1;
  const slideW = weatherSlide(weatherOn ? w.wet : 0);
  const hold =
    lerp(h.gripLow, h.gripHigh, pct * pct) * (1 - GRIP_GRASS * off) * (brake ? GRIP_BRAKE : 1) * (state.drift ? DRIFT_GRIP : 1) * (spinning ? 2.5 : 1) * gripW;
  state.vx += (want - state.vx) * Math.min(1, dt * hold);
  // In a drift the rear slides outward, so the car needs steering into the
  // bend to hold its line. In a spin-out the sideways speed dies away.
  if (state.drift) state.vx -= state.driftDir * DRIFT_PUSH * dt;
  if (spinning) state.vx *= Math.exp(-dt * 3);

  // Sliding: the gap between the sideways speed the tyres want and the one
  // the car has. It drives the tyre squeal, the smoke and a small speed loss.
  const over = want - state.vx;
  const gap = Math.abs(over);
  const slipStart = SLIP_START * slideW.start;
  const slipFull = Math.max(slipStart + 0.05, SLIP_FULL * slideW.full);
  let slipTarget = clamp(((gap - slipStart) / (slipFull - slipStart)) * slideW.boost, 0, 1) * grip * (1 - off);
  // A drift keeps the tyres lit up even when the sideways speed is small.
  if (state.drift) slipTarget = Math.max(slipTarget, 0.85 * grip * (1 - off));
  state.slip += (slipTarget - state.slip) * Math.min(1, dt * 14);
  state.slipYaw += (clamp(over, -1.8, 1.8) - state.slipYaw) * Math.min(1, dt * 10);
  state.speed = Math.max(0, state.speed - h.slideDrag * state.slip * dt);

  let tryX = state.playerX + state.vx * dt;

  // A crash shoves the car sideways for a short moment.
  if (state.crashKick !== 0) {
    tryX += state.crashKick * dt;
    state.crashKick *= Math.exp(-dt * 5);
    if (Math.abs(state.crashKick) < 0.02) state.crashKick = 0;
  }
  let landed = clamp(tryX, -X_LIMIT, X_LIMIT);

  // Bend barriers block the car on the outside of the turn. The car stops
  // at the rail and loses speed.
  if (Math.abs(kappa) >= BARRIER_MIN_CURVE) {
    const side = kappa > 0 ? -1 : 1; // the outside of the bend
    const limit = side * BARRIER_X;
    const hit = side > 0 ? landed > limit : landed < limit;
    if (hit) {
      landed = limit;
      if (state.barrierCool <= 0 && state.speed > 4) {
        state.speed *= BARRIER_CUT;
        state.shake = Math.max(state.shake, 0.4);
        state.barrierCool = 0.55;
        sound.crash(0.55);
        buzz(35, 0.35);
      }
      state.speed = Math.max(0, state.speed - BARRIER_DRAG * dt);
    }
  }

  // The road edge or a barrier stopped the sideways slide.
  if (landed !== tryX) state.vx = 0;
  state.playerX = landed;

  state.pos = mod(state.pos + state.speed * dt, TRACK_LEN);
  state.dist += state.speed * dt;
}

/* ------------------------------------------------------------------ */
/*  Traffic: crashes, overtakes and near misses                        */
/* ------------------------------------------------------------------ */

function crashInto(t) {
  // The player loses most of the speed and is pushed away from the car.
  state.speed = Math.min(state.speed * 0.2, 11);
  const dir = state.playerX >= t.lane ? 1 : -1;
  state.playerX = clamp(state.playerX + dir * 0.26, -X_LIMIT, X_LIMIT);
  state.crashKick = dir * 1.9;
  state.crashT = state.crashDur;
  state.shake = 0.75;
  state.crashCooldown = 1.0;

  // The traffic car swerves and wobbles, then drives on.
  t.hitCooldown = 1.0;
  t.clean = false;
  t.jolt = 1;
  t.laneKick = -dir * 0.36;

  // A crash breaks the combo chain.
  const lostCombo = goal.breakCombo(state);
  sound.crash();
  buzz(80, 0.8);
  showToast(lostCombo ? 'Crash! Combo lost' : 'Crash!', 'crash');
  flashEl.classList.remove('on');
  void flashEl.offsetWidth;
  flashEl.classList.add('on');
}

function onRivalHit() {
  state.speed = Math.min(state.speed * 0.2, 11);
  state.crashKick = (state.vx >= 0 ? 1 : -1) * 1.9;
  state.crashT = state.crashDur;
  state.shake = 0.75;
  state.crashCooldown = 1.0;
  // A rival hit is a crash too, so it breaks the combo.
  goal.breakCombo(state);
  sound.crash();
  buzz(80, 0.8);
  showToast('Crash!', 'crash');
  flashEl.classList.remove('on');
  void flashEl.offsetWidth;
  flashEl.classList.add('on');
}

// Fast cars that slow traffic gives way to: the player and, in GT Race, the
// rivals coming up behind.
function fastCarsForTraffic() {
  const fast = [];
  if (state.speed > 0.5) {
    // `target` is the lane the car is heading for, so traffic does not move
    // over into the same lane at the same moment.
    fast.push({ s: state.pos, lane: state.playerX, speed: state.speed, target: clamp(state.playerX + state.vx * 0.6, -X_LIMIT, X_LIMIT) });
  }
  if (activeMode(state) === 'race') {
    for (const r of race.rivals) {
      if (!r.finished) fast.push({ s: r.s, lane: r.x, speed: r.speed, target: r.laneTarget });
    }
  }
  return fast;
}

function updateTrafficPlay(dt) {
  const scoring = activeMode(state) !== 'race' && activeMode(state) !== 'free';
  traffic.advance(dt, fastCarsForTraffic());
  for (const t of traffic.cars) {
    const delta = wrapDelta(t.s - state.pos);
    const lateral = Math.abs(state.playerX - t.lane) * ROAD_HALF;
    const hitW = CAR_HALF_W + t.halfW;
    const hitL = 1.95 + t.halfLen;

    // The car is well behind the player again, so it can be scored next time.
    if (delta > 40) t.clean = true;

    // Bump: the cars overlap in both length and width.
    if (t.hitCooldown <= 0 && state.crashCooldown <= 0 && Math.abs(delta) < hitL && lateral < hitW) {
      crashInto(t);
      t.prevDelta = delta;
      continue;
    }

    // The player just moved from behind this car to in front of it.
    const passed = t.prevDelta > 0 && delta <= 0 && t.prevDelta < 30;
    if (passed && t.clean) {
      const gap = lateral - hitW;
      if (gap < NEAR_MISS_GAP) {
        sound.nearMiss();
        if (scoring) goal.award(state, NEAR_MISS_POINTS, 'Near miss!', 'near', showToast);
      } else {
        sound.pass();
        if (scoring) goal.award(state, OVERTAKE_POINTS, 'Overtake', 'pass', showToast);
      }
    }
    t.prevDelta = delta;
  }
}

/* ------------------------------------------------------------------ */
/*  Frame                                                              */
/* ------------------------------------------------------------------ */

function updateHud() {
  const kmh = Math.round(state.speed * KMH_PER_UNIT);
  if (kmh !== lastKmh) {
    speedEl.textContent = String(kmh);
    lastKmh = kmh;
  }
  let scoreText;
  if (activeMode(state) === 'race') {
    const lap = Math.min(RACE_LAPS, Math.floor(state.dist / TRACK_LEN) + 1);
    scoreText = `${lap}/${RACE_LAPS}`;
    const order = race.order(state, ended, state.raceTime);
    state.raceOrder = order;
    state.racePlace = order.findIndex((o) => o.you) + 1;
    state.raceWinner = order[0].you ? 'You' : order[0].name;
  } else {
    scoreText = String(state.score);
  }
  if (scoreText !== lastScore) {
    scoreValEl.textContent = scoreText;
    lastScore = scoreText;
  }
  goal.update(state, running && !ended);
}

function updateScene(t, dt) {
  const pos = state.pos;

  // The sun drops with the run clock, from day at the start to night at the
  // end. Rain starts a little later and wets the road.
  // Sprint and GT Race tie dusk to distance, so every run goes from day into night.
  // Free drive has no clock, so the sky cycles day to night and back over
  // two laps of the road.
  const runMode = activeMode(state);
  state.dusk =
    runMode === 'sprint'
      ? clamp(state.dist / SPRINT_DUSK, 0, 1)
      : runMode === 'race'
        ? clamp(state.dist / RACE_DIST, 0, 1)
        : runMode === 'drift'
          ? clamp(state.dist / DRIFT_DIST, 0, 1)
          : runMode === 'free'
            ? 0.5 - 0.5 * Math.cos((TAU * state.dist) / FREE_CYCLE)
            : clamp(1 - state.timeLeft / RUN_TIME, 0, 1);
  // Music follows the mode, course and time of day: the fast loop for Sprint,
  // GT Race and Drift or Desert Dusk, the slow loop for Frozen Tundra or once
  // night falls, and the original loop elsewhere. In the garage the clock is
  // ignored, so the loop follows the chosen race type and course. Drift loops
  // pass their zone id so the loop follows the zone.
  sound.setMusicScene({ mode: runMode, course: zoneOf(state.course), dusk: running ? state.dusk : 0 });
  const night = nightLevel(state.dusk);
  const wet = rainLevel(state.dusk);
  dusk.update(state.dusk, wet);
  world.update(pos, dusk.tint, wet, dusk.sheen);
  // Drift loops are closed to traffic; other runs show it as usual.
  traffic.setVisible(runMode !== 'drift');
  traffic.place(pos);
  traffic.setNight(night, wet);
  const gateRace = runMode === 'race' || runMode === 'drift';
  gates.update(pos, dusk.tint, (runMode === 'sprint' || gateRace) && running && !ended, state.dist, gateRace);
  race.place(pos, night, running && runMode === 'race');
  ghost.place(pos, running && !ended && runMode !== 'free' && runMode !== 'drift');

  const slope = (elevationAt(pos + 1.6) - elevationAt(pos - 1.6)) / 3.2;
  const px = state.playerX * ROAD_HALF;
  const pct = state.speed / carHandling(state.type).maxSpeed;
  const off = state.off;

  if (running) {
    if (car.parent !== scene) scene.add(car);
    const view = VIEWS[viewIdx].id;
    car.visible = view !== 'hood';
    setFov(cam.fov);

    // Chase camera: behind and above the car, tilted with the hill. The far
    // chase sits further back and higher. The hood camera sits low at the
    // windscreen, with no car in view, so the road fills the screen.
    // The reduce-shake option scales the camera shake down to a quarter.
    const sh = settings.shake ? 0.25 : 1;
    const shake = off * pct * 0.05 * sh;
    const hit = state.shake * sh;
    const shakeX = Math.sin(t * 71) * hit * 0.16;
    const shakeY = Math.sin(t * 53) * shake + Math.sin(t * 67 + 0.8) * hit * 0.12;
    const lookX = px + state.steer * 1.4 * pct + Math.sin(t * 59) * hit * 0.1;
    const lookPitch = slope * cam.lookAhead * 0.7 + Math.sin(t * 47 + 1) * shake + Math.sin(t * 73 + 2) * hit * 0.16;
    if (view === 'hood') {
      camera.position.set(px * 0.96 + shakeX, 1.22 - slope * 0.8 + shakeY, -0.5);
      camera.lookAt(lookX, 1.02 + lookPitch, -cam.lookAhead);
    } else {
      const far = view === 'far';
      const back = far ? cam.back + 5.4 : cam.back;
      const high = far ? cam.height + 2.2 : cam.height;
      camera.position.set(px + shakeX, high - slope * back + 0.03 + shakeY, back);
      camera.lookAt(lookX, cam.lookY + (far ? 0.3 : 0) + lookPitch, -cam.lookAhead);
    }

    // The car sits low in the middle of the screen. It points where it is
    // travelling, plus a little more into the slide. After a crash it wobbles.
    const wob = Math.sin((state.crashDur - state.crashT) * 32) * (state.crashT / state.crashDur);
    const travel = clamp(Math.atan2(state.vx * ROAD_HALF, Math.max(state.speed, 6)), -0.34, 0.34);
    const lean = clamp((state.vx + state.steer * 0.4) * 0.035, -0.095, 0.095);
    // In a drift the body swings into the slide; in a spin-out it turns a
    // full 360° over the spin time.
    const spinAngle = state.spinT > 0 ? state.spinDir * TAU * (1 - state.spinT / DRIFT_SPIN) : 0;
    const slideYaw = state.driftDir * state.driftYaw;
    car.position.set(px, 0.035 + Math.abs(wob) * 0.03, 0);
    car.rotation.set(
      Math.atan(slope) + Math.sin(t * 61) * 0.02 * off * pct,
      -(travel + state.slipYaw * 0.07) - slideYaw + spinAngle + wob * 0.17,
      lean + Math.sin(t * 61) * 0.02 * off * pct + wob * 0.07 + slideYaw * 0.22
    );
    car.scale.setScalar(1);

    // Tyre smoke and dark tyre marks from the rear wheels while the car
    // slides, and all through a drift.
    const skid = !ended && !paused ? Math.max(state.slip, state.handbrake || 0) : 0;
    if (!ended && skid > SMOKE_MIN) {
      smokeT -= dt;
      if (smokeT <= 0) {
        smokeT = SMOKE_EVERY;
        smokeSide = -smokeSide;
        smoke.emit(px + smokeSide * 0.92, 0.5, 1.25, skid, smokeSide * 0.8);
      }
    } else {
      smokeT = 0;
    }
    if (!ended && !paused && skid > SKID_MIN && state.speed > 5 && off < 0.5) {
      skidT -= dt;
      if (skidT <= 0) {
        skidT = SKID_EVERY;
        const len = Math.max(0.7, state.speed * SKID_EVERY * 0.55);
        const carYaw = -(travel + state.slipYaw * 0.07) - slideYaw + spinAngle + wob * 0.17;
        const cosY = Math.cos(carYaw);
        const sinY = Math.sin(carYaw);
        const leftX = -REAR_WHEEL_X * cosY + REAR_WHEEL_Z * sinY;
        const leftZ = REAR_WHEEL_X * sinY + REAR_WHEEL_Z * cosY;
        const rightX = REAR_WHEEL_X * cosY + REAR_WHEEL_Z * sinY;
        const rightZ = -REAR_WHEEL_X * sinY + REAR_WHEEL_Z * cosY;
        smoke.mark(px + leftX, leftZ, len, skid, slope);
        smoke.mark(px + rightX, rightZ, len, skid, slope);
      }
    } else {
      skidT = 0;
    }
  } else {
    // Garage view for the start menu: the car sits in the garage scene,
    // shown from its front-right side and above, facing the camera. A drag
    // across the view spins the car, and it coasts to a stop when let go.
    if (car.parent !== garageScene) garageScene.add(car);
    if (!spinDrag) {
      spinYaw += spinVel * dt;
      spinVel *= Math.exp(-dt * 3.5);
      if (Math.abs(spinVel) < 0.01) spinVel = 0;
    }
    car.visible = true;
    setFov(cam.gFov);
    camera.position.set(cam.gPos[0], cam.gPos[1], cam.gPos[2]);
    camera.lookAt(cam.gLook[0], cam.gLook[1], cam.gLook[2]);
    car.position.set(0, 0.035, 0.2);
    car.rotation.set(0, Math.PI + 0.55 + spinYaw, 0);
    car.scale.setScalar(cam.gScale);
  }

  smoke.update(dt, running && !ended ? state.speed : 0, running && !ended ? state.vx : 0, slope);
  car.setNight(night);
  headlights.update(pos, px, running ? night : 0, wet);
  wetRoad.update(pos, px, wet, night, car.brakeLevel, scene.fog);
  rain.update(dt, camera, wet, running ? state.speed : 0);
  dusk.sky.position.copy(camera.position);
  updateSteerWidget();
  updateHud();
}

const clock = new THREE.Clock();
let simT = 0; // scene time; it stops while the run is paused

function animate() {
  const delta = clock.getDelta();
  const raw = Math.min(delta, 0.05);
  pollGamepad(raw);
  // Race-start state: the loop steps the countdown. While it counts, the
  // race clock, rivals, traffic and car stay on the start line.
  if (starting) {
    countdown.tick(Math.min(delta, 0.25));
    if (!countdown.active) starting = false;
  }
  // While paused or on the End this run? card, time stops: no driving, no
  // clock, no rivals, no rain or smoke.
  const dt = paused || starting || quitAsk ? 0 : raw;
  const driving = running && !ended && !paused && !starting && !quitAsk;
  if (driving) {
    updateDrive(dt);
    if (activeMode(state) !== 'drift') updateTrafficPlay(dt);
    if (activeMode(state) === 'race') race.update(dt, state, traffic, onRivalHit);
    ghost.tick(dt, state);
    if (goal.tick(state, dt)) endRun();
  }

  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) toastEl.classList.remove('show');
  }
  if (!driving) state.handbrake = 0;
  const driftLit = driving && activeMode(state) === 'drift' && (state.drift > 0 || state.spinT > 0);
  car.setBrake(driving && (input.brake || pad.brake || state.crashT > 0.2));
  car.setHandbrake(driftLit);
  sound.setEngine(driving, state.speed / carHandling(state.type).maxSpeed, input.gas || pad.gas);
  sound.setSlip(driving ? Math.max(state.slip, state.handbrake || 0) : 0);
  car.update(dt, driving ? state.speed * dt : 0);
  simT += dt;
  updateScene(simT, dt);
  renderer.render(running ? scene : garageScene, camera);
  if (snapPending) {
    snapPending = false;
    savePostcard();
  }
}

window.addEventListener('resize', fitCamera);
fitCamera();
updateScene(0, 0);
renderer.setAnimationLoop(animate);

// A read-only look at the run for local development checks; the build drops it.
if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, garageScene, car, gates, camera, settings, sound, goal, weather: weatherNow(), smoke };
