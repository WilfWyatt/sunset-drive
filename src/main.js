import * as THREE from 'three';
import './style.css';
import { TRACK_LEN, ROAD_HALF, clamp, lerp, mod, curveAt, elevationAt } from './track.js';
import { buildWorld, HAZE } from './world.js';
import { buildCar } from './car.js';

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

const camera = new THREE.PerspectiveCamera(56, 1, 0.3, 2000);

scene.add(new THREE.HemisphereLight(0xe9f4ff, 0x6f9558, 1.55));
const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
sunLight.position.set(-30, 60, 25);
scene.add(sunLight);

const world = buildWorld(scene, renderer);
const car = buildCar(scene);

/* ------------------------------------------------------------------ */
/*  Camera fit                                                         */
/* ------------------------------------------------------------------ */

const cam = { back: 7.2, height: 2.5, lookAhead: 24, lookY: 1.0 };

function fitCamera() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;

  // On tall screens, widen the view and pull the camera back a little.
  const t = clamp((1.05 - aspect) / 0.6, 0, 1);
  camera.fov = lerp(56, 64, t);
  cam.back = lerp(7.2, 8.8, t);
  cam.height = lerp(2.5, 3.2, t);
  cam.lookY = lerp(1.0, 0.9, t);

  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

/* ------------------------------------------------------------------ */
/*  Game state                                                         */
/* ------------------------------------------------------------------ */

const state = { pos: 0, speed: 0, playerX: 0, steer: 0, off: 0 };

/* ------------------------------------------------------------------ */
/*  Input: keyboard and on-screen touch buttons                        */
/* ------------------------------------------------------------------ */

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
  world.sky.position.copy(camera.position);

  // The car sits low in the middle of the screen.
  car.position.set(px, 0.035, 0);
  car.rotation.set(
    Math.atan(slope),
    -state.steer * 0.075,
    state.steer * 0.04 + Math.sin(t * 61) * 0.02 * off * pct
  );

  const kmh = Math.round(state.speed * KMH_PER_UNIT);
  if (kmh !== lastKmh) {
    speedEl.textContent = String(kmh);
    lastKmh = kmh;
  }
}

const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateDrive(dt);
  updateScene(clock.elapsedTime);
  renderer.render(scene, camera);
}

window.addEventListener('resize', fitCamera);
fitCamera();
updateScene(0);
renderer.setAnimationLoop(animate);
