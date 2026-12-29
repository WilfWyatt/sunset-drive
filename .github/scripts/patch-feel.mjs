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
  'index.html',
  [
  [fix(`            <button type='button' data-act='brake' aria-label='Brake'>BRAKE</button>`), fix(`            <button type='button' data-act='brake' class='brake' aria-label='Brake'>BRAKE</button>`)],
  ]
);

patch(
  'src/car.js',
  [
  [fix(`      accel: 17, // engine push
      brake: 36, // braking bite`), fix(`      accel: 10, // engine push
      brake: 22, // braking bite`)],
  [fix(`      accel: 15, // slow off the line
      brake: 38, // strong brakes`), fix(`      accel: 9, // slow off the line
      brake: 23, // strong brakes`)],
  [fix(`      accel: 22, // strongest launch
      brake: 32, // heavy car, so it stops slower`), fix(`      accel: 13, // strongest launch
      brake: 19, // heavy car, so it stops slower`)],
  [fix(`      accel: 19, // light body, brisk launch
      brake: 34, // light car, so it stops well`), fix(`      accel: 11, // light body, brisk launch
      brake: 20, // light car, so it stops well`)],
  ]
);

patch(
  'src/main.js',
  [
  [fix(`const COAST = 6;`), fix(`const COAST = 4;`)],
  [fix(`const REAR_WHEEL_Z = 2.0; // rear wheel position behind the car`), fix(`const REAR_WHEEL_Z = 1.25; // rear wheel position behind the car`)],
  [fix(`        smoke.emit(px + smokeSide * 1.0, 0.5, 2.1, skid, smokeSide * 0.8);`), fix(`        smoke.emit(px + smokeSide * 0.92, 0.5, 1.25, skid, smokeSide * 0.8);`)],
  [fix(`        smoke.mark(px - REAR_WHEEL_X, REAR_WHEEL_Z, len, skid, slope);
        smoke.mark(px + REAR_WHEEL_X, REAR_WHEEL_Z, len, skid, slope);`), fix(`        const carYaw = -(travel + state.slipYaw * 0.07) - slideYaw + spinAngle + wob * 0.17;
        const cosY = Math.cos(carYaw);
        const sinY = Math.sin(carYaw);
        const leftX = -REAR_WHEEL_X * cosY + REAR_WHEEL_Z * sinY;
        const leftZ = REAR_WHEEL_X * sinY + REAR_WHEEL_Z * cosY;
        const rightX = REAR_WHEEL_X * cosY + REAR_WHEEL_Z * sinY;
        const rightZ = -REAR_WHEEL_X * sinY + REAR_WHEEL_Z * cosY;
        smoke.mark(px + leftX, leftZ, len, skid, slope);
        smoke.mark(px + rightX, rightZ, len, skid, slope);`)],
  ]
);

patch(
  'src/style.css',
  [
  [fix(`body:not(.drift-run) #touch button.drift {
  display: none;
}
`), fix(`body:not(.drift-run) #touch button.drift {
  display: none;
}

/* In a Drift run the BRAKE button is not needed: DRIFT and GAS sit side by
   side, so thumbs can reach both. */
body.drift-run #touch button.brake {
  display: none;
}
body.drift-run .pad {
  flex-direction: row;
  align-items: flex-end;
}
body.drift-run .pedals {
  display: contents;
}
body.drift-run #touch button.drift {
  height: 58px;
  min-width: 58px;
  font-size: 13px;
}
`)],
  ]
);
