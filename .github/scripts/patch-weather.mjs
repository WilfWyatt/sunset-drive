// Runs once from the patch workflow, then removes itself.
import { readFileSync, writeFileSync } from 'node:fs';

const BT = String.fromCharCode(96);
const D = String.fromCharCode(36);
const DQ = String.fromCharCode(34);
const BS = String.fromCharCode(92);

// Backticks, dollar signs, double quotes and backslashes in the patched
// code are kept as placeholder characters here and swapped back, so this
// script has no literal quote or backslash.
function fix(s) {
  return s
    .replaceAll(String.fromCharCode(167), BT)
    .replaceAll(String.fromCharCode(164), D)
    .replaceAll(String.fromCharCode(182), DQ)
    .replaceAll(String.fromCharCode(166), BS);
}

function patch(file, pairs) {
  let text = readFileSync(file, 'utf8');
  for (const [before, after] of pairs) {
    const at = text.indexOf(before);
    if (at < 0) throw new Error('Missing block in ' + file + ': ' + before.slice(0, 70));
    if (text.indexOf(before, at + 1) >= 0) throw new Error('Block is not unique in ' + file + ': ' + before.slice(0, 70));
    text = text.slice(0, at) + after + text.slice(at + before.length);
  }
  writeFileSync(file, text);
}

patch(
  'README.md',
  [
  [fix(`  - **Vibration and rumble:** when on, crashes and barrier hits vibrate a phone and rumble a gamepad.
  - **Touch steering:** sets how steering works on a touch screen: **Wheel** (drag the knob behind the steering wheel, the default), **Half screen** (touch anywhere on the steering half of the screen and slide left or right; where you touch is the centre, and about a third of that half gives full lock) or **Tilt** (lean the phone left and right). With Tilt, the angle you hold the phone at when a run starts is straight ahead; tap **Tilt** again to set the angle you hold now as straight ahead. A phone browser may ask for motion access when you pick Tilt. If access is off or no sensor answers, a note says so and the wheel still steers.`), fix(`  - **Vibration and rumble:** when on, crashes and barrier hits vibrate a phone and rumble a gamepad.
  - **Weather grip:** when on (the default), snow and heavy rain cut tyre grip, dust cuts it a little, and a wet road makes slides start sooner. Turn it off for full grip in all weather; the weather still looks the same.
  - **Touch steering:** sets how steering works on a touch screen: **Wheel** (drag the knob behind the steering wheel, the default), **Half screen** (touch anywhere on the steering half of the screen and slide left or right; where you touch is the centre, and about a third of that half gives full lock) or **Tilt** (lean the phone left and right). With Tilt, the angle you hold the phone at when a run starts is straight ahead; tap **Tilt** again to set the angle you hold now as straight ahead. A phone browser may ask for motion access when you pick Tilt. If access is off or no sensor answers, a note says so and the wheel still steers.`)],
  [fix(`- **Wet road:** in rain the road turns dark and glossy. Each traffic car leaves two red streaks behind it, your own rear lamps leave a red glow under the car, and the far road picks up the sky colour near the horizon. In a lull the road dries a little; in snow the sheen is lighter; in dust it stays dry.
- **Lights:** headlights and brake lights come on as the sun sinks. Headlight pools glow brighter in rain and dust and softer on snow, and traffic cars switch their lights on too.`), fix(`- **Wet road:** in rain the road turns dark and glossy. Each traffic car leaves two red streaks behind it, your own rear lamps leave a red glow under the car, and the far road picks up the sky colour near the horizon. In a lull the road dries a little; in snow the sheen is lighter; in dust it stays dry.
- **Tyres:** the weather acts on your car. Snow cuts tyre grip the most, heavy rain cuts some, and dust cuts a little, so bends and quick steering slide more. Wet road feeds a slide: it starts sooner and lasts longer. The **Weather grip** option in Options turns these tyre effects off and keeps the weather as looks only.
- **Lights:** headlights and brake lights come on as the sun sinks. Headlight pools glow brighter in rain and dust and softer on snow, and traffic cars switch their lights on too.`)],
  ]
);

patch(
  'index.html',
  [
  [fix(`        </div>
        <div class='opt-row opt-pace opt-steer' role='group' aria-label='Touch steering'>`), fix(`        </div>
        <div class='opt-row'>
          <span class='opt-text'><b>Weather grip</b><small>Snow and heavy rain cut tyre grip; off keeps full grip</small></span>
          <button type='button' id='opt-weather' class='switch' role='switch' aria-checked='true' aria-label='Weather grip'><i></i></button>
        </div>
        <div class='opt-row opt-pace opt-steer' role='group' aria-label='Touch steering'>`)],
  ]
);

patch(
  'src/main.js',
  [
  [fix(`import { createWetRoad } from './wetroad.js';
`), fix(`import { createWetRoad } from './wetroad.js';
import { weatherNow, weatherGrip, weatherSlide } from './weather.js';
`)],
  [fix(`  const hold = lerp(h.gripLow, h.gripHigh, pct * pct) * (1 - GRIP_GRASS * off) * (brake ? GRIP_BRAKE : 1);
  state.vx += (want - state.vx) * Math.min(1, dt * hold);

  // Sliding: the gap between the sideways speed the tyres want and the one
  // the car has. It drives the tyre squeal, the smoke and a small speed loss.
  const over = want - state.vx;
  const gap = Math.abs(over);
  const slipTarget = clamp((gap - SLIP_START) / (SLIP_FULL - SLIP_START), 0, 1) * grip * (1 - off);`), fix(`  // Weather cuts grip too: snow the most, heavy rain some and dust a little.
  // A wet road feeds a slide, so it starts sooner and grows stronger. The
  // Weather grip option turns these tyre effects off and leaves the looks.
  const w = weatherNow();
  const weatherOn = settings.weatherGrip;
  const gripW = weatherOn ? weatherGrip(w.kind, w.strength) : 1;
  const slideW = weatherSlide(weatherOn ? w.wet : 0);
  const hold = lerp(h.gripLow, h.gripHigh, pct * pct) * (1 - GRIP_GRASS * off) * (brake ? GRIP_BRAKE : 1) * gripW;
  state.vx += (want - state.vx) * Math.min(1, dt * hold);

  // Sliding: the gap between the sideways speed the tyres want and the one
  // the car has. It drives the tyre squeal, the smoke and a small speed loss.
  const over = want - state.vx;
  const gap = Math.abs(over);
  const slipStart = SLIP_START * slideW.start;
  const slipFull = Math.max(slipStart + 0.05, SLIP_FULL * slideW.full);
  const slipTarget = clamp(((gap - slipStart) / (slipFull - slipStart)) * slideW.boost, 0, 1) * grip * (1 - off);`)],
  [fix(`if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, gates, camera, settings, sound, goal };`), fix(`if (import.meta.env.DEV) window.__sunset = { state, traffic, race, ghost, renderer, scene, gates, camera, settings, sound, goal, weather: weatherNow() };`)],
  ]
);
