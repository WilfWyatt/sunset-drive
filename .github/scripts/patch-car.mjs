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
  [fix(`There are three bodies: **Coupe**, **GT** and **Muscle**. Each comes in seven colours and has its own handling. The Coupe is open from the start; the other cars and the last three colours open as you win medals (see Medals and unlocks below). The Coupe is balanced. The GT has the highest top speed and most grip, but heavier steering and a slow start. The Muscle launches hardest, but grips less at speed, slides more and has the lowest top speed. Every car is a 3D model built in code, with pixel-art paint in shade bands. Lamps, spoilers, exhausts and rear wings differ on each body. Player cars have a side stripe, a two-tone roof and their own rim design; the Muscle has a hood scoop. The garage has a pale wall, concrete floor, roller door, lamps, tool chest, tyre stack and paint shelf; drag across the view to spin the car, then let go to coast to a stop.`), fix(`There are four bodies: **Coupe**, **GT**, **Muscle** and **Roadster**. Each comes in seven colours and has its own handling. The Coupe is open from the start; the other cars and the last three colours open as you win medals (see Medals and unlocks below). The Coupe is balanced. The GT has the highest top speed and most grip, but heavier steering and a slow start. The Muscle launches hardest, but grips less at speed, slides more and has the lowest top speed. The Roadster has an open top, the lightest and quickest steering and a brisk launch, with a lower top speed than the Coupe. Every car is a 3D model built in code, with pixel-art paint in shade bands, a lower cabin, wider mudguards with painted arch lips and a sharper spoiler or wing. Lamps, spoilers, exhausts and rear wings differ on each body. Player cars have a side stripe, a darker roof or top section and their own rim design; the Muscle has a hood scoop, and the Roadster has an open cabin with two seats, chrome roll hoops, a chrome windscreen frame and wire wheels. The garage has a pale wall, concrete floor, roller door, lamps, tool chest, tyre stack and paint shelf; drag across the view to spin the car, then let go to coast to a stop.`)],
  [fix(`- **Score run (points):** Coupe 500 / 750 / 1,000 · GT 550 / 800 / 1,000 · Muscle 450 / 700 / 950.
- **Sprint (gates):** Coupe 8 / 12 / 16 · GT 8 / 12 / 16 · Muscle 7 / 11 / 15.`), fix(`- **Score run (points):** Coupe 500 / 750 / 1,000 · GT 550 / 800 / 1,000 · Muscle 450 / 700 / 950 · Roadster 500 / 760 / 1,000.
- **Sprint (gates):** Coupe 8 / 12 / 16 · GT 8 / 12 / 16 · Muscle 7 / 11 / 15 · Roadster 8 / 12 / 16.`)],
  [fix(`- **Muscle:** opens at 5 medals in total.
- **Colours:** the first four colours are open on every car. Lagoon opens at 1 medal with that car, Midnight at 3 and Pearl at 5.`), fix(`- **Muscle:** opens at 5 medals in total.
- **Roadster:** opens at 20 medals in total.
- **Colours:** the first four colours are open on every car. Lagoon opens at 1 medal with that car, Midnight at 3 and Pearl at 5.`)],
  [fix(`The menu bar shows level, rank and XP. Tap it to open the driver card with your stats, your Daily streak and a week row for the last seven days, ten badges and a medal total out of 108, such as **Gate Runner** (8 gates in one Sprint), **Forest Ranger** (set a best on Forest Road), **Tundra Trekker** (set a best on Frozen Tundra) and **Champion** (win a GT Race). The end card shows your level and run XP, with a **Level up!** tag at a new rank. Level and badges come from saved bests and medals, so backup codes keep them too.

## Best results

The game saves your best results in your browser (local storage). Score run and Sprint keep bests for every car and course: a score and distance, or a gate count and distance. GT Race keeps a best place and time per course, plus a best place for each car as its race medal. The Daily challenge keeps a best score and distance for today only, plus your Daily streak and last seven Daily results for the driver card. Old bests count on Sunset Hills and Desert Dusk. Backup codes from before the two new courses, and from before the Daily streak, still load; the new courses and the Daily history start empty. The top of the screen shows bests for the current car, mode and course; the **New best!** tag shows on the end card when you beat one.`), fix(`The menu bar shows level, rank and XP. Tap it to open the driver card with your stats, your Daily streak and a week row for the last seven days, ten badges and a medal total out of 144, such as **Gate Runner** (8 gates in one Sprint), **Forest Ranger** (set a best on Forest Road), **Tundra Trekker** (set a best on Frozen Tundra) and **Champion** (win a GT Race). The end card shows your level and run XP, with a **Level up!** tag at a new rank. Level and badges come from saved bests and medals, so backup codes keep them too.

## Best results

The game saves your best results in your browser (local storage). Score run and Sprint keep bests for every car and course: a score and distance, or a gate count and distance. GT Race keeps a best place and time per course, plus a best place for each car as its race medal. The Daily challenge keeps a best score and distance for today only, plus your Daily streak and last seven Daily results for the driver card. Old bests count on Sunset Hills and Desert Dusk. Backup codes from before the two new courses, before the Daily streak and before the Roadster still load; the new courses, the Daily history and the Roadster start empty. The top of the screen shows bests for the current car, mode and course; the **New best!** tag shows on the end card when you beat one.`)],
  [fix(`- **Per-car feel:** each body has its own top speed, engine push, braking bite, steering rate, tyre grip and slide. Top speeds are about 184 km/h (Coupe), 192 km/h (GT) and 176 km/h (Muscle); the menu note under each body sums up how it drives.`), fix(`- **Per-car feel:** each body has its own top speed, engine push, braking bite, steering rate, tyre grip and slide. Top speeds are about 184 km/h (Coupe), 192 km/h (GT), 176 km/h (Muscle) and 180 km/h (Roadster); the menu note under each body sums up how it drives.`)],
  [fix(`- **Engine:** a low note that rises in pitch with speed. The GT note is higher and smoother; the Muscle is lower and deeper.`), fix(`- **Engine:** a low note that rises in pitch with speed. The GT note is higher and smoother; the Muscle is lower and deeper, and the Roadster is light and bright.`)],
  ]
);

patch(
  'src/menu.css',
  [
  [fix(`.menu[data-step] .types {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));`), fix(`/* Four car bodies: a two-by-two grid of text tiles. */
.menu[data-step] .types {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));`)],
  [fix(`    gap: 7px;
    padding:
      max(8px, env(safe-area-inset-top))
      12px
      max(8px, env(safe-area-inset-bottom))
      12px;
  }

  .menu[data-step] .screen {
    gap: 6px;`), fix(`    gap: 6px;
    padding:
      7px
      12px
      max(7px, env(safe-area-inset-bottom))
      12px;
  }

  .menu[data-step] .screen {
    gap: 5px;`)],
  [fix(`    gap: 6px;
    padding:
      8px
      12px
      max(8px, env(safe-area-inset-bottom))
      12px;
  }

  .menu[data-step] .types .art-card .card-body {
    min-height: 70px;
    padding: 7px 7px 8px;`), fix(`    gap: 4px;
    padding:
      6px
      12px
      max(6px, env(safe-area-inset-bottom))
      12px;
  }

  .menu[data-step] .types {
    gap: 5px 8px;
  }

  .menu[data-step] .types .art-card .card-body {
    min-height: 50px;
    padding: 5px 7px 6px;`)],
  [fix(`    padding-right: 50px;
  }

  .menu[data-step] .screen {
    gap: 5px;
  }

  .menu[data-step='title'] .screen[data-screen='title'] {
    gap: 7px;`), fix(`    padding-right: 50px;
  }

  .menu[data-step] .screen {
    gap: 4px;
  }

  .menu[data-step='title'] .screen[data-screen='title'] {
    gap: 7px;`)],
  [fix(`    gap: 4px;
    padding:
      8px
      max(14px, env(safe-area-inset-right))
      8px
      max(12px, env(safe-area-inset-left));
    border-top: 0;
    border-right: 1px solid rgba(31, 42, 58, 0.1);
    border-radius: 0;
    box-shadow: 8px 0 28px rgba(22, 46, 82, 0.18);`), fix(`    gap: 3px;
    padding:
      6px
      max(12px, env(safe-area-inset-right))
      6px
      max(10px, env(safe-area-inset-left));
    border-top: 0;
    border-right: 1px solid rgba(31, 42, 58, 0.1);
    border-radius: 0;
    box-shadow: 8px 0 28px rgba(22, 46, 82, 0.18);
  }

  /* Narrow side panels: let the medal groups wrap under the count. */
  .menu[data-step] .medal-row {
    flex-wrap: wrap;
    gap: 2px 6px;
  }

  .menu[data-step] .medal-groups {
    gap: 5px;
  }

  .menu[data-step] .medal-kind {
    font-size: 9px;`)],
  [fix(`  .menu[data-step] .types .art-card .card-body {
    min-height: 0;
    padding: 6px 7px 7px;`), fix(`  .menu[data-step] .types {
    gap: 5px 7px;
  }

  .menu[data-step] .types .art-card .card-body {
    min-height: 0;
    padding: 4px 7px 5px;`)],
  ]
);

patch(
  'src/backup.js',
  [
  [fix(`const VERSION = 3; // version 3 adds the Daily streak and last seven Daily results
const LEGACY_COURSES = ['hills', 'desert'];
const LEGACY_COUNT = 1 + CAR_TYPES.length * LEGACY_COURSES.length * FIELDS.length + LEGACY_COURSES.length * 2 + 3;
const V2_COUNT = 1 + CAR_TYPES.length * COURSES.length * FIELDS.length + COURSES.length * 2 + 3;
const COUNT = V2_COUNT + 2 + DAILY_KEEP * 4; // 102 tokens in a version 3 code`), fix(`const VERSION = 4; // version 4 adds the Roadster records; older codes still load
const LEGACY_COURSES = ['hills', 'desert'];
const OLD_CARS = 3; // car bodies in codes before version 4
const LEGACY_COUNT = 1 + OLD_CARS * LEGACY_COURSES.length * FIELDS.length + LEGACY_COURSES.length * 2 + 3;
const V2_COUNT = 1 + OLD_CARS * COURSES.length * FIELDS.length + COURSES.length * 2 + 3;
const V3_COUNT = V2_COUNT + 2 + DAILY_KEEP * 4; // 102 tokens in a version 3 code
const COUNT = 1 + CAR_TYPES.length * COURSES.length * FIELDS.length + COURSES.length * 2 + 3 + 2 + DAILY_KEEP * 4; // 122 tokens in version 4`)],
  [fix(`// streak and results; version 1 and 2 codes still load.`), fix(`// streak and results, and version 4 adds the Roadster records; version 1, 2
// and 3 codes still load and leave the Roadster empty.`)],
  [fix(`  if (tokens.length !== COUNT && tokens.length !== V2_COUNT && tokens.length !== LEGACY_COUNT) {`), fix(`  if (![COUNT, V3_COUNT, V2_COUNT, LEGACY_COUNT].includes(tokens.length)) {`)],
  [fix(`  if (version !== 1 && version !== 2 && version !== VERSION) {
    return { ok: false, reason: 'This code comes from a newer version of the game.' };
  }
  const legacy = version === 1;
  const expected = legacy ? LEGACY_COUNT : version === 2 ? V2_COUNT : COUNT;
  if (tokens.length !== expected) return { ok: false, reason: BAD_CODE };
  const courseIds = legacy ? LEGACY_COURSES : COURSES.map((c) => c.id);
  let i = 1;
  const garage = {};
  for (const t of CAR_TYPES) {
    garage[t.id] = {};
    for (const c of COURSES) {
      const rec = { score: 0, dist: 0, gates: 0, sdist: 0, rplace: 0 };
      if (courseIds.includes(c.id)) {`), fix(`  if (version !== 1 && version !== 2 && version !== 3 && version !== VERSION) {
    return { ok: false, reason: 'This code comes from a newer version of the game.' };
  }
  const legacy = version === 1;
  const expected = legacy ? LEGACY_COUNT : version === 2 ? V2_COUNT : version === 3 ? V3_COUNT : COUNT;
  if (tokens.length !== expected) return { ok: false, reason: BAD_CODE };
  const courseIds = legacy ? LEGACY_COURSES : COURSES.map((c) => c.id);
  const cars = version === VERSION ? CAR_TYPES : CAR_TYPES.slice(0, OLD_CARS);
  let i = 1;
  const garage = {};
  for (const t of CAR_TYPES) {
    garage[t.id] = {};
    for (const c of COURSES) {
      const rec = { score: 0, dist: 0, gates: 0, sdist: 0, rplace: 0 };
      if (cars.includes(t) && courseIds.includes(c.id)) {`)],
  [fix(`  if (version === VERSION) {`), fix(`  if (version >= 3) {`)],
  ]
);

patch(
  'src/medals.js',
  [
  [fix(`};

// Cars open at a number of medals won in total. The Coupe is open from the start.
export const CAR_UNLOCK = { coupe: 0, gt: 2, muscle: 5 };`), fix(`  roadster: { score: [500, 760, 1000], gates: [8, 12, 16] },
};

// Cars open at a number of medals won in total. The Coupe is open from the start.
export const CAR_UNLOCK = { coupe: 0, gt: 2, muscle: 5, roadster: 20 };`)],
  ]
);

patch(
  'src/shell.js',
  [
  [fix(`  { id: 'garage', name: 'Full Garage', note: 'Open all three cars', test: (s) => s.carsOpen >= CAR_TYPES.length },`), fix(`  { id: 'garage', name: 'Full Garage', note: 'Open all four cars', test: (s) => s.carsOpen >= CAR_TYPES.length },`)],
  [fix(`      let tip = ¶Play today's Daily to start a streak.¶;
      if (p.dailyPlayed) tip = ¶Today's Daily is done.¶;
      else if (p.dailyStreak > 0) tip = ¶Play today's Daily to keep the streak.¶;`), fix(`      let tip = §Play today's Daily to start a streak.§;
      if (p.dailyPlayed) tip = §Today's Daily is done.§;
      else if (p.dailyStreak > 0) tip = §Play today's Daily to keep the streak.§;`)],
  ]
);

patch(
  'src/car.js',
  [
  [fix(`      slideDrag: 3.4, // slides scrub more speed
    },`), fix(`      slideDrag: 3.4, // slides scrub more speed
    },
  },
  {
    id: 'roadster',
    name: 'Roadster',
    note: 'Open top. Light and sharp, quick steering.',
    handling: {
      maxSpeed: 45, // top speed (180 km/h)
      accel: 19, // light body, brisk launch
      brake: 34, // light car, so it stops well
      steer: 2.1, // lightest and quickest wheel
      centrif: 0.5,
      gripLow: 11.5,
      gripHigh: 4.2,
      slideDrag: 2.8,
    },`)],
  [fix(`// on the GT, and five wide chrome spokes on the Muscle.`), fix(`// on the GT, five wide chrome spokes on the Muscle and eight thin wire spokes
// on the Roadster.`)],
  [fix(`    addMesh(parent, new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, 0.06, 14), M.trim, faceX + side * 0.024, radius, z, 0, 0, Math.PI / 2);
  } else {`), fix(`    addMesh(parent, new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, 0.06, 14), M.trim, faceX + side * 0.024, radius, z, 0, 0, Math.PI / 2);
  } else if (style === 'roadster') {
    // Classic wire wheel: eight thin chrome spokes, a chrome rim and hub.
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.66, radius * 0.7, 0.03, 24), M.trim, faceX, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.02, 24), M.dish, faceX + side * 0.008, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.TorusGeometry(radius * 0.68, radius * 0.045, 8, 28), M.chrome, faceX + side * 0.012, radius, z, 0, Math.PI / 2, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      spoke(M.chrome, radius * 0.56, 0.028, 0.02, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34, a);
    }
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.2, radius * 0.22, 0.05, 16), M.chrome, faceX + side * 0.022, radius, z, 0, 0, Math.PI / 2);
    addMesh(parent, new THREE.CylinderGeometry(radius * 0.08, radius * 0.1, 0.065, 12), M.trim, faceX + side * 0.025, radius, z, 0, 0, Math.PI / 2);
  } else {`)],
  [fix(`  addMesh(parent, new THREE.BoxGeometry(w, h, 0.025), M.chrome, x, y, z);
}`), fix(`  addMesh(parent, new THREE.BoxGeometry(w, h, 0.025), M.chrome, x, y, z);
}

// Painted wheel arch lip: a short ring over the top of a wheel on the flank.
function addArch(parent, M, x, z, radius, tube) {
  const span = Math.PI * 0.64; // only the top arc, so the ends end in the haunch
  const arch = addMesh(parent, new THREE.TorusGeometry(radius, tube, 8, 24, span), M.paint, x, radius - 0.04, z, 0, Math.PI / 2, (Math.PI - span) / 2);
  arch.scale.x = 1.1; // a little longer over the wheel than it is tall
  return arch;
}

// Chrome roll hoop behind a seat: a half ring standing across the car.
function addRollHoop(parent, M, x, y, z, r) {
  addMesh(parent, new THREE.TorusGeometry(r, 0.028, 8, 20, Math.PI), M.chrome, x, y, z);
}`)],
  [fix(`        [-1.96, 0.32], [-2.02, 0.5], [-1.92, 0.66], [-1.42, 0.74], [-0.62, 0.82],
        [0.3, 0.88], [1.35, 0.92], [1.94, 0.88], [2.02, 0.68], [2.0, 0.38],
        [1.72, 0.26], [-1.62, 0.26],
      ],
      1.76,`), fix(`        [-1.98, 0.3], [-2.03, 0.46], [-1.98, 0.62], [-1.72, 0.7], [-1.3, 0.75],
        [-0.78, 0.81], [-0.5, 0.85], [0.25, 0.9], [1.05, 0.94], [1.6, 0.97],
        [1.9, 0.95], [2.02, 0.82], [2.03, 0.58], [1.98, 0.38], [1.72, 0.26],
        [-1.64, 0.26],
      ],
      1.8,`)],
  [fix(`        [-0.72, 0.84], [-0.1, 1.2], [0.5, 1.23], [1.38, 0.94], [1.22, 0.84], [-0.42, 0.8],
      ],
      1.36,
      0.055,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.5, 1.23, 1.38, 0.94, 1.08, 0.069);
  addWindscreen(g, M.glass, -0.72, 0.84, -0.1, 1.2, 1.08, 0.069);
  addSideGlass(g, 0.684, [[-0.42, 0.9], [-0.04, 1.17], [0.48, 1.19], [0.95, 0.96]], M.glass);

  // Sculpted haunches over the wheels.
  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.67, 0.62, 1.2).scale.set(0.3, 0.31, 0.86);
    addMesh(g, haunch, paint, s * 0.67, 0.6, -1.32).scale.set(0.25, 0.29, 0.74);`), fix(`        [-0.56, 0.86], [0.04, 1.13], [0.62, 1.16], [1.44, 0.95], [1.28, 0.86], [-0.26, 0.83],
      ],
      1.38,
      0.055,
      paint
    )
  );
  addRearGlass(g, M.glass, 0.62, 1.16, 1.44, 0.95, 1.1, 0.069);
  addWindscreen(g, M.glass, -0.56, 0.86, 0.04, 1.13, 1.1, 0.069);
  addSideGlass(g, 0.694, [[-0.26, 0.91], [0.1, 1.1], [0.6, 1.12], [1.04, 0.96]], M.glass);

  // Sculpted haunches over the wheels, with painted arch lips.
  const haunch = new THREE.SphereGeometry(1, 28, 18);
  for (const s of [-1, 1]) {
    addMesh(g, haunch, paint, s * 0.7, 0.63, 1.22).scale.set(0.34, 0.34, 0.92);
    addMesh(g, haunch, paint, s * 0.7, 0.61, -1.32).scale.set(0.29, 0.31, 0.78);
    addArch(g, M, s * 1.0, 1.25, 0.43, 0.036);
    addArch(g, M, s * 0.95, -1.3, 0.43, 0.036);`)],
  ]
);
