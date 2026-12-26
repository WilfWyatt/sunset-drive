import * as THREE from 'three';
import { PX, playerSprite } from './carsprite.js';

/* ------------------------------------------------------------------ */
/*  Choices shown in the start menu                                    */
/* ------------------------------------------------------------------ */

// Each body has its own handling numbers. Speeds are in road units per
// second, and one road unit is 4 km/h. A Sprint gate is 167 units away, so
// a top speed of 46 covers it in about 3.6 seconds.
export const CAR_TYPES = [
  {
    id: 'coupe',
    name: 'Coupe',
    note: 'Fastback. Balanced speed, grip and steering.',
    handling: {
      maxSpeed: 46, // top speed (184 km/h)
      accel: 17, // engine push
      brake: 36, // braking bite
      steer: 1.9, // steering rate at full grip
      centrif: 0.5, // how hard bends push the car out
      gripLow: 11, // tyre grip near walking pace
      gripHigh: 4, // tyre grip at top speed
      slideDrag: 3, // speed lost per second in a full slide
    },
  },
  {
    id: 'gt',
    name: 'GT',
    note: 'Rear wing. Fastest, best grip, heavy steering.',
    handling: {
      maxSpeed: 48, // top speed (192 km/h)
      accel: 15, // slow off the line
      brake: 38, // strong brakes
      steer: 1.6, // long nose and wide tyres: heavier wheel
      centrif: 0.46,
      gripLow: 10,
      gripHigh: 4.6, // sticks hard at speed
      slideDrag: 2.4,
    },
  },
  {
    id: 'muscle',
    name: 'Muscle',
    note: 'Big engine. Hard launch, loose tail.',
    handling: {
      maxSpeed: 44, // top speed (176 km/h)
      accel: 22, // strongest launch
      brake: 32, // heavy car, so it stops slower
      steer: 1.8,
      centrif: 0.54, // heavy car, so bends push it wider
      gripLow: 9,
      gripHigh: 3.2, // loose rear at speed
      slideDrag: 3.4, // slides scrub more speed
    },
  },
];

// Handling numbers for the chosen body.
export function carHandling(typeId) {
  const type = CAR_TYPES.find((t) => t.id === typeId);
  return (type || CAR_TYPES[0]).handling;
}

export const CAR_COLORS = [
  { name: 'Sunset Red', hex: 0xe12a1c },
  { name: 'Tangerine', hex: 0xff7a1f },
  { name: 'Sunburst', hex: 0xf2bf2c },
  { name: 'Ocean Blue', hex: 0x2264d4 },
  { name: 'Lagoon', hex: 0x1aae9a },
  { name: 'Midnight', hex: 0x2a3142 },
  { name: 'Pearl', hex: 0xeeeae0 },
];

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.save();
  g.translate(128, 64);
  g.scale(1, 0.5);
  const gr = g.createRadialGradient(0, 0, 4, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255, 120, 70, 0.95)');
  gr.addColorStop(0.22, 'rgba(255, 64, 32, 0.6)');
  gr.addColorStop(0.55, 'rgba(255, 36, 18, 0.2)');
  gr.addColorStop(1, 'rgba(255, 30, 15, 0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, 128, 0, TAU);
  g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(10,14,24,0.55)');
  gr.addColorStop(0.6, 'rgba(10,14,24,0.32)');
  gr.addColorStop(1, 'rgba(10,14,24,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TAIL_OFF = new THREE.Color(0x5e0f0b);
const TAIL_ON = new THREE.Color(0xff3b22);

/* ------------------------------------------------------------------ */
/*  Car                                                                */
/* ------------------------------------------------------------------ */

export function buildCar(scene) {
  const root = new THREE.Group();

  // The car is a flat pixel-art sprite, like the trees. Two planes make it
  // up: the body, and a lamp overlay just in front of it that holds only
  // the lamp pixels. The overlay colour changes with the night and the
  // brake pedal, and a soft additive glow sits on top of both.
  const bodyMat = new THREE.MeshBasicMaterial({ alphaTest: 0.5 });
  const lampMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({
    map: makeGlowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // A unit plane with its origin at the bottom centre, so the sprite
  // stands on the road and leans on its tyres.
  const plane = new THREE.PlaneGeometry(1, 1);
  plane.translate(0, 0.5, 0);

  const body = new THREE.Mesh(plane, bodyMat);
  const lamp = new THREE.Mesh(plane, lampMat);
  lamp.position.z = 0.012;
  lamp.renderOrder = 1;

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.2), glowMat);
  glow.position.set(0, 0.58, 0.05);
  glow.renderOrder = 6;

  root.add(body, lamp, glow);

  // Soft shadow under the car.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 3.6),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, 0.35);
  shadow.renderOrder = 2;
  root.add(shadow);

  let brakeTarget = 0;
  let brakeLevel = 0;
  let nightTarget = 0;
  let nightLevel = 0;
  root.brakeLevel = 0; // read by the wet road, to mirror the brake lamps

  // The chosen body, colour and view. The sheets hold three views: straight
  // rear, left turn and right turn. Changing any of them swaps the textures.
  let curType = CAR_TYPES[0].id;
  let curColor = CAR_COLORS[0].hex;
  let curView = 'rear';

  const applyStyle = () => {
    const spr = playerSprite(curType, curColor, curView);
    bodyMat.map = spr.body;
    lampMat.map = spr.lamp;
    bodyMat.needsUpdate = true;
    lampMat.needsUpdate = true;
    body.scale.set(spr.w * PX, spr.h * PX, 1);
    lamp.scale.set(spr.w * PX, spr.h * PX, 1);
  };

  root.setStyle = (typeId, colorHex) => {
    curType = typeId;
    curColor = colorHex;
    applyStyle();
  };

  root.setView = (view) => {
    if (view === curView) return;
    curView = view;
    applyStyle();
  };

  root.setBrake = (on) => {
    brakeTarget = on ? 1 : 0;
  };

  // Night runs 0 .. 1: the running lamps come on, and braking glows more.
  // `tint` is the dusk shade multiplier, the same one the trees use.
  root.setNight = (v, tint = null) => {
    nightTarget = v;
    if (tint) bodyMat.color.copy(tint);
  };

  root.update = (dt) => {
    nightLevel += (nightTarget - nightLevel) * Math.min(1, dt * 6);
    if (Math.abs(nightTarget - nightLevel) < 0.002) nightLevel = nightTarget;
    brakeLevel += (brakeTarget - brakeLevel) * Math.min(1, dt * (brakeTarget > brakeLevel ? 26 : 9));
    if (Math.abs(brakeTarget - brakeLevel) < 0.002) brakeLevel = brakeTarget;

    // Tail lamps: dark red lenses in the day, bright red at night, and
    // hot red-orange under braking.
    const lit = mix(0.34, 1, nightLevel);
    const power = mix(mix(0.9, 1.2, nightLevel), mix(2.0, 2.3, nightLevel), brakeLevel);
    lampMat.color.copy(TAIL_OFF).lerp(TAIL_ON, lit).multiplyScalar(power);
    glowMat.opacity = mix(brakeLevel * 0.85, 0.22 + brakeLevel * 0.78, nightLevel);
    root.brakeLevel = brakeLevel;
  };

  root.setStyle(CAR_TYPES[0].id, CAR_COLORS[0].hex);
  scene.add(root);
  return root;
}
