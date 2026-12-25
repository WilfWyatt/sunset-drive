import * as THREE from 'three';
import './style.css';
import { TAU, TRACK_LEN, ROAD_HALF, clamp, lerp, mod, curveAt, elevationAt } from './track.js';
import { buildWorld, HAZE } from './world.js';
import { buildCar, CAR_TYPES, CAR_COLORS } from './car.js';

/* ------------------------------------------------------------------ */
/*  Driving constants                                                  */
/* ------------------------------------------------------------------ */

const MAX_SPEED = 46; // road units per second
const ACCEL = 17;
const BRAKE = 36;
const COAST = 6;
const OFF_DRAG = 30;
const STEER_RATE = 1.9; // road half-widths per second at full grip
const CENTRIF = 0.5; // how hard bends push the car outward
const X_LIMIT = 1.42; // how far the car can leave the centre line
const KMH_PER_UNIT = 4;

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

scene.add(new THREE.HemisphereLight(0xe9f4ff, 0x6f9558, 1.55));
const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
sunLight.position.set(-30, 60, 25);
scene.add(sunLight);

const world = buildWorld(scene, renderer);
const car = buildCar(scene, carEnv);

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
  // Showroom camera behind the start menu.
  showFov: 38,
  showPos: [2.2, 1.9, 6.6],
  showLook: [-1.6, 0.65, -1.5],
  showYaw: 0.55,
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
  // wide screens. The showroom camera frames the car in the free space.
  const stacked = w <= 760 && h >= w;
  if (stacked) {
    // Car in the top part of the screen, above the bottom sheet.
    cam.showFov = 52;
    cam.showPos = [0.8, 3.0, 10.8];
    cam.showLook = [0.3, -1.3, -0.6];
  } else {
    // Car in the right part of the screen, beside the left card.
    cam.showFov = 38;
    cam.showPos = [2.2, 1.9, 6.6];
    cam.showLook = [-1.4, 0.65, -1.5];
  }

  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function setFov(fov) {
  if (camera.fov === fov) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/* ------------------------------------------------------------------ */
/*  Game state and input                                               */
/* ------------------------------------------------------------------ */

const state = {
  pos: 0,
  speed: 0,
  playerX: 0,
  steer: 0,
  off: 0,
  type: CAR_TYPES[0].id,
  color: 0,
};

let running = false;

const input = { left: false, right: false, gas: false, brake: false };
const actButtons = [...document.querySelectorAll('#touch button')];
const buttonFor = Object.fromEntries(actButtons.map((b) => [b.dataset.act, b]));
const hintEl = document.getElementById('hint');
const speedEl = document.getElementById('speed-val');

function setAct(act, on) {
  if (input[act] === on) return;
  input[act] = on;
  buttonFor[act].classList.toggle('on', on);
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
};

function onKey(e, down) {
  if (!running) {
    // Enter starts the drive unless a menu button already has the focus.
    if (down && e.code === 'Enter' && !(e.target instanceof Element && e.target.closest('button'))) {
      e.preventDefault();
      startDrive();
    }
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

/* ------------------------------------------------------------------ */
/*  Start menu                                                         */
/* ------------------------------------------------------------------ */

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

startBtn.addEventListener('click', startDrive);
pickType(state.type);
pickColor(state.color);

function startDrive() {
  if (running) return;
  for (const act of Object.keys(input)) {
    input[act] = false;
    buttonFor[act].classList.remove('on');
  }
  running = true;
  hintEl.classList.remove('hide');
  document.body.classList.remove('menu-open');
  menuEl.classList.add('hide');
  menuEl.inert = true;
  startBtn.blur();
}

/* ------------------------------------------------------------------ */
/*  Driving                                                            */
/* ------------------------------------------------------------------ */

function updateDrive(dt) {
  const steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  state.steer += (steerIn - state.steer) * Math.min(1, dt * 9);

  const pct = state.speed / MAX_SPEED;
  if (input.gas) state.speed += ACCEL * (1 - 0.55 * pct) * dt;
  else if (input.brake) state.speed -= BRAKE * dt;
  else state.speed -= COAST * dt;

  // Grass beside the road is slow.
  const off = clamp((Math.abs(state.playerX) - 1.0) / 0.14, 0, 1);
  state.off = off;
  if (off > 0) state.speed -= OFF_DRAG * off * dt;
  state.speed = clamp(state.speed, 0, MAX_SPEED);

  // Steering works with speed. Bends push the car toward the outside.
  const kappa = curveAt(state.pos + 1.5);
  const grip = clamp(state.speed / 9, 0, 1);
  const pull = ((state.speed * state.speed * kappa) / ROAD_HALF) * CENTRIF * grip;
  state.playerX += (steerIn * STEER_RATE * grip * (1 - 0.3 * off) - pull) * dt;
  state.playerX = clamp(state.playerX, -X_LIMIT, X_LIMIT);

  state.pos = mod(state.pos + state.speed * dt, TRACK_LEN);
}

/* ------------------------------------------------------------------ */
/*  Frame                                                              */
/* ------------------------------------------------------------------ */

let lastKmh = -1;

function updateScene(t) {
  const pos = state.pos;
  world.update(pos);

  const slope = (elevationAt(pos + 1.6) - elevationAt(pos - 1.6)) / 3.2;
  const px = state.playerX * ROAD_HALF;
  const pct = state.speed / MAX_SPEED;
  const off = state.off;

  if (running) {
    setFov(cam.fov);

    // Chase camera: behind and above the car, tilted with the hill.
    const shake = off * pct * 0.05;
    camera.position.set(
      px,
      cam.height - slope * cam.back + 0.03 + Math.sin(t * 53) * shake,
      cam.back
    );
    camera.lookAt(
      px + state.steer * 1.4 * pct,
      cam.lookY + slope * cam.lookAhead * 0.7 + Math.sin(t * 47 + 1) * shake,
      -cam.lookAhead
    );

    // The car sits low in the middle of the screen.
    car.position.set(px, 0.035, 0);
    car.rotation.set(
      Math.atan(slope),
      -state.steer * 0.075,
      state.steer * 0.04 + Math.sin(t * 61) * 0.02 * off * pct
    );
  } else {
    // Showroom view for the start menu: rear three-quarter angle.
    setFov(cam.showFov);
    camera.position.set(cam.showPos[0], cam.showPos[1], cam.showPos[2]);
    camera.lookAt(cam.showLook[0], cam.showLook[1], cam.showLook[2]);
    car.position.set(0, 0.035, 0);
    car.rotation.set(0, cam.showYaw, 0);
  }

  world.sky.position.copy(camera.position);

  const kmh = Math.round(state.speed * KMH_PER_UNIT);
  if (kmh !== lastKmh) {
    speedEl.textContent = String(kmh);
    lastKmh = kmh;
  }
}

const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (running) updateDrive(dt);
  car.setBrake(running && input.brake);
  car.update(dt);
  updateScene(clock.elapsedTime);
  renderer.render(scene, camera);
}

window.addEventListener('resize', fitCamera);
fitCamera();
updateScene(0);
renderer.setAnimationLoop(animate);
