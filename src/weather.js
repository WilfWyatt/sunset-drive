import { TAU, clamp, mulberry32, activeCourse, zoneOf } from './track.js';

/* ------------------------------------------------------------------ */
/*  Weather: live conditions for the run                               */
/* ------------------------------------------------------------------ */

// Each course has its own weather: rain on Sunset Hills, a dust storm on
// Desert Dusk, rain and low mist on Forest Road and Autumn Valley, and snow
// on Frozen Tundra.
// `rain.update` steps this state every frame; the other modules read the
// live values so the sky, haze, road, lights and particles all agree.
//
// Every run gets a new seeded plan. Weather still builds as the sun sinks,
// but it now swings between lulls and squalls, the wind shifts and gusts,
// and lightning flashes on the rain courses when the rain is heavy.

export const weather = {
  course: '',
  kind: 'rain', // 'rain', 'dust' or 'snow'
  base: 0, // dusk ramp from the game clock, 0 .. 1
  strength: 0, // live weather strength, 0 .. 1
  wet: 0, // live road wetness, 0 .. 1
  flash: 0, // lightning flash, 0 .. 1
  wind: 0, // signed wind across the road, -1 .. 1
  gust: 0, // live gust, 0 .. 1
  strikeId: 0, // rises once per lightning strike
  boltX: 0, // where the bolt sits across the sky, -1 .. 1
  boltSeed: 1,
};

export function weatherNow() {
  return weather;
}

const KIND = { hills: 'rain', desert: 'dust', forest: 'rain', tundra: 'snow', autumn: 'rain' };

// Dusk value where the weather starts and the dusk span to full strength.
const RAMP = {
  hills: { start: 0.1, span: 0.32 },
  desert: { start: 0.1, span: 0.32 },
  forest: { start: 0.06, span: 0.3 },
  tundra: { start: 0.08, span: 0.3 },
  autumn: { start: 0.07, span: 0.3 },
};

// Drift loops share the weather of their zone, so every lookup goes through
// the course's zone id.
export function weatherKind(courseId = activeCourse().id) {
  return KIND[zoneOf(courseId)] || 'rain';
}

// The weather ramp runs 0 .. 1 with the dusk value from the game clock.
export function weatherRamp(dusk, courseId = activeCourse().id) {
  const r = RAMP[zoneOf(courseId)] || RAMP.hills;
  return clamp((dusk - r.start) / r.span, 0, 1);
}

// Extra mist that hangs in Forest Road and Autumn Valley before the rain
// gets heavy.
export function weatherMist(courseId = activeCourse().id) {
  const zone = zoneOf(courseId);
  return zone === 'forest' ? 0.22 : zone === 'autumn' ? 0.18 : 0;
}

/* ------------------------------------------------------------------ */
/*  Weather acts on the tyres                                          */
/* ------------------------------------------------------------------ */

// Snow cuts tyre grip the most, heavy rain cuts some and dust cuts a
// little. A wet road feeds a slide: it starts sooner and grows stronger.
// These helpers are pure so the driving loop and checks can call them.
export const WEATHER_GRIP = {
  snow: 0.3, // share of grip lost in full snow
  rain: 0.2, // share of grip lost in the heaviest rain
  rainStart: 0.25, // rain strength where the grip starts to drop
  dust: 0.08, // share of grip lost in a full dust storm
};

export const WET_SLIDE = {
  start: 0.45, // share of the slide gap removed on a fully wet road
  full: 0.3, // share of the gap to a full slide removed on a fully wet road
  boost: 0.45, // share added to the slide strength on a fully wet road
};

export function weatherGrip(kind = weather.kind, strength = weather.strength) {
  const s = clamp(strength, 0, 1);
  if (s <= 0) return 1;
  if (kind === 'snow') return 1 - WEATHER_GRIP.snow * s;
  if (kind === 'dust') return 1 - WEATHER_GRIP.dust * s;
  const heavy = clamp((s - WEATHER_GRIP.rainStart) / (1 - WEATHER_GRIP.rainStart), 0, 1);
  return 1 - WEATHER_GRIP.rain * heavy * heavy * (3 - 2 * heavy);
}

export function weatherSlide(wet = weather.wet) {
  const w = clamp(wet, 0, 1);
  return {
    start: 1 - WET_SLIDE.start * w,
    full: 1 - WET_SLIDE.full * w,
    boost: 1 + WET_SLIDE.boost * w,
  };
}

let plan = null;
let clock = 0;
let moving = false;
let strikeIn = 9;
let strikeAge = -1;

function newPlan() {
  const r = mulberry32((Math.random() * 4294967296) >>> 0);
  plan = {
    w1: 0.16 + r() * 0.2,
    w2: 0.42 + r() * 0.36,
    w3: 1.0 + r() * 0.8,
    p1: r() * TAU,
    p2: r() * TAU,
    p3: r() * TAU,
    bw: 0.09 + r() * 0.09,
    bp: r() * TAU,
    gw: 0.5 + r() * 0.7,
    gp: r() * TAU,
    dir: r() < 0.5 ? -1 : 1,
    strikeWait: 6 + r() * 10,
  };
  strikeIn = plan.strikeWait;
  strikeAge = -1;
  weather.flash = 0;
}

// Step the weather. dt is 0 while paused, so the weather holds still.
// level is the weather ramp from the run clock; speed tells a new run
// from the menu or the end card.
export function stepWeather(dt, level, speed = 0) {
  const course = activeCourse().id;
  const kind = weatherKind(course);
  const changed = course !== weather.course;
  weather.course = course;
  weather.kind = kind;
  if (!plan || (changed && weather.base <= 0.001)) {
    newPlan();
    clock = 0;
    weather.strength = 0;
    weather.wet = 0;
  }

  // A new run starts when the car moves again after standing still.
  const mov = speed > 0.6;
  if (mov && !moving) {
    newPlan();
    clock = 0;
  }
  moving = mov;
  if (dt > 0) clock += dt;

  const base = clamp(level, 0, 1);
  weather.base = base;
  const p = plan;
  const t = clock;

  // Slow fronts, a faster ripple and a short squall pulse make the
  // weather rise and fall through the run instead of a steady ramp.
  const front = clamp(
    0.5 + 0.3 * Math.sin(t * p.w1 + p.p1) + 0.2 * Math.sin(t * p.w2 + p.p2) + 0.1 * Math.sin(t * p.w3 + p.p3),
    0,
    1
  );
  const burst = Math.pow(Math.max(0, Math.sin(t * p.bw + p.bp)), 6);
  const swell = 0.34 + 0.72 * front + 0.26 * burst;
  const target = clamp(base * swell, 0, 1);
  const k = dt > 0 ? 1 - Math.exp(-dt * 1.7) : 0;
  weather.strength += (target - weather.strength) * k;
  if (base <= 0.001 && dt > 0) weather.strength *= Math.exp(-dt * 5);

  // Wind swings across the road and gusts with the squalls.
  const gw = 0.5 + 0.5 * Math.sin(t * p.gw + p.gp);
  weather.gust = clamp(gw * 0.55 + burst * 0.7, 0, 1);
  weather.wind = p.dir * (0.35 + 0.65 * weather.gust);

  // Road wetness follows the showers but keeps a damp film in the lulls.
  // Dust leaves the road dry; snow leaves a little icy sheen.
  let wetTarget = 0;
  if (kind === 'rain') wetTarget = clamp(0.14 * base + 0.92 * weather.strength, 0, 1);
  else if (kind === 'snow') wetTarget = clamp(0.1 * base + 0.72 * weather.strength, 0, 0.85);
  const kw = dt > 0 ? 1 - Math.exp(-dt * 0.9) : 0;
  weather.wet += (wetTarget - weather.wet) * kw;
  if (kind === 'dust') weather.wet = 0;
  if (base <= 0.001 && dt > 0) weather.wet *= Math.exp(-dt * 3);

  // Lightning on the rain courses. The timer always runs once the weather
  // starts, so a strike waits for the next heavy moment instead of being
  // lost in a lull.
  if (strikeAge >= 0) strikeAge += dt;
  if (kind === 'rain' && base > 0.12) {
    if (dt > 0) strikeIn -= dt;
    if (strikeIn <= 0 && weather.strength > 0.32) {
      strikeIn = 7 + Math.random() * 11;
      strikeAge = 0;
      weather.strikeId++;
      weather.boltX = Math.random() * 2 - 1;
      weather.boltSeed = (Math.random() * 65536) | 0;
    }
  } else if (kind !== 'rain') {
    strikeAge = -1;
  }
  if (strikeAge >= 0 && strikeAge < 1.2) {
    const f1 = Math.exp(-strikeAge * 12);
    const f2 = strikeAge > 0.12 ? Math.exp(-(strikeAge - 0.12) * 9) * 0.65 : 0;
    weather.flash = Math.min(1, (f1 + f2) * (0.6 + 0.4 * weather.strength));
  } else {
    weather.flash = 0;
    if (strikeAge >= 1.2) strikeAge = -1;
  }
}

weather.course = activeCourse().id;
weather.kind = weatherKind(weather.course);
