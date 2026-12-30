import { zoneOf } from './track.js';

/* ------------------------------------------------------------------ */
/*  Pixel art for the start menu cards: title, race type, course, car  */
/* ------------------------------------------------------------------ */

// Fill a pixel rect.
const P = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

// Horizontal sky bands from the top down.
function bands(g, W, list) {
  let y = 0;
  for (const [h, c] of list) {
    P(g, 0, y, W, h, c);
    y += h;
  }
}

function tri(g, x1, y1, x2, y2, x3, y3, c) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.closePath();
  g.fill();
}

function poly(g, pts, c) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}

function disc(g, cx, cy, r, c) {
  g.fillStyle = c;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
}

function ctx(canvas) {
  const g = canvas.getContext('2d');
  if (g) g.imageSmoothingEnabled = false;
  return g;
}

// A small pixel pine. x is the trunk centre, baseY the foot of the trunk.
function pine(g, x, baseY, h, dark, light) {
  P(g, x - 1, baseY - 3, 3, 3, '#3a2a24');
  const tiers = Math.max(3, Math.round(h / 5));
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const w = Math.round(3 + t * (h * 0.42));
    const y = baseY - h + Math.round(i * ((h - 4) / tiers));
    const th = Math.round((h - 4) / tiers) + 2;
    P(g, x - Math.round(w / 2), y, w, th, light);
    P(g, x - Math.round(w / 2) + 1, y + 1, Math.max(1, w - 3), Math.max(1, th - 1), dark);
  }
}

// A small car from the side, used in the race and daily cards.
function miniCar(g, x, y, body, roof) {
  P(g, x, y + 3, 16, 5, '#1f2a3a');
  P(g, x + 1, y + 3, 14, 4, body);
  P(g, x + 4, y, 8, 4, '#1f2a3a');
  P(g, x + 5, y + 1, 6, 2, roof);
  P(g, x + 2, y + 8, 3, 2, '#1b1e25');
  P(g, x + 11, y + 8, 3, 2, '#1b1e25');
  P(g, x + 1, y + 4, 2, 2, '#ffe6a8');
}

/* ------------------------------------------------------------------ */
/*  Title banner                                                       */
/* ------------------------------------------------------------------ */

export function paintTitle(canvas) {
  const g = ctx(canvas);
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;

  // Sunset sky.
  bands(g, W, [
    [14, '#241d52'],
    [12, '#3a2a70'],
    [12, '#63348a'],
    [12, '#9a4488'],
    [12, '#cf5874'],
    [12, '#f07d4c'],
    [12, '#ffa54e'],
    [16, '#ffcf6e'],
  ]);
  P(g, 0, 102, W, H - 102, '#241d52');

  // Stars in the upper sky.
  for (const [x, y] of [[18, 10], [46, 22], [84, 8], [112, 28], [152, 12], [178, 24], [268, 10], [296, 22], [310, 6]]) {
    P(g, x, y, 2, 2, '#ffe9b0');
  }

  // Retro sun with bands cut across it.
  disc(g, 232, 72, 27, '#ffe49a');
  disc(g, 232, 72, 20, '#fff3c2');
  P(g, 202, 62, 60, 3, '#f07d4c');
  P(g, 200, 70, 64, 3, '#ffa54e');
  P(g, 200, 78, 64, 3, '#ffa54e');
  P(g, 200, 86, 64, 3, '#ffcf6e');

  // Far and near hills.
  tri(g, -10, 102, 58, 84, 126, 102, '#5b3478');
  tri(g, 138, 102, 214, 86, 296, 102, '#5b3478');
  P(g, 0, 100, W, H - 100, '#33224f');
  tri(g, -20, 114, 36, 96, 96, 114, '#3b2458');
  tri(g, 208, 114, 274, 98, 340, 114, '#3b2458');
  P(g, 0, 112, W, H - 112, '#2a1b44');

  // Road from the horizon to the bottom edge.
  const road = '#2c2a44';
  const edge = '#ffe6a8';
  P(g, 228, 100, 8, 6, road);
  P(g, 220, 106, 24, 6, road);
  P(g, 210, 112, 44, 8, road);
  P(g, 198, 120, 66, 10, road);
  P(g, 182, 130, 98, 10, road);
  P(g, 162, 140, 140, 10, road);
  P(g, 227, 102, 1, 4, edge);
  P(g, 219, 108, 1, 4, edge);
  P(g, 209, 114, 1, 6, edge);
  P(g, 197, 122, 2, 8, edge);
  P(g, 181, 132, 2, 8, edge);
  P(g, 161, 142, 2, 8, edge);
  P(g, 236, 102, 1, 4, edge);
  P(g, 244, 108, 1, 4, edge);
  P(g, 253, 114, 1, 6, edge);
  P(g, 263, 122, 2, 8, edge);
  P(g, 277, 132, 2, 8, edge);
  P(g, 299, 142, 2, 8, edge);
  P(g, 231, 106, 2, 3, '#fff0c4');
  P(g, 230, 114, 2, 4, '#fff0c4');
  P(g, 229, 124, 3, 5, '#fff0c4');
  P(g, 227, 136, 4, 7, '#fff0c4');

  // Pines along the hills.
  pine(g, 28, 114, 28, '#182c3c', '#24404c');
  pine(g, 58, 108, 22, '#182c3c', '#24404c');
  pine(g, 104, 114, 24, '#182c3c', '#24404c');
  pine(g, 286, 118, 20, '#182c3c', '#24404c');

  // A small red coupe heading into the sunset.
  miniCar(g, 202, 128, '#e12a1c', '#ff8a5c');
}

/* ------------------------------------------------------------------ */
/*  Race type cards                                                    */
/* ------------------------------------------------------------------ */

// Road narrowing to the horizon, drawn from the bottom edge up.
function sideRoad(g, vx, y0, H, roadC, edge, dash) {
  for (let y = y0; y < H; y++) {
    const t = (y - y0) / (H - y0);
    const half = Math.round(2 + t * 26);
    P(g, vx - half, y, half * 2, 1, roadC);
    P(g, vx - half, y, 1, 1, edge);
    P(g, vx + half - 1, y, 1, 1, edge);
  }
  for (let y = y0 + 6; y < H; y += 7) {
    const t = (y - y0) / (H - y0);
    P(g, vx - 1, y, 1 + Math.round(t * 2), 2 + Math.round(t * 3), dash);
  }
}

function clockIcon(g, cx, cy) {
  disc(g, cx, cy, 9, '#1f2a3a');
  disc(g, cx, cy, 7, '#fff6e0');
  P(g, cx - 1, cy - 6, 2, 6, '#1f2a3a');
  P(g, cx, cy - 1, 5, 2, '#e8452a');
  P(g, cx - 2, cy - 11, 4, 2, '#e8452a');
}

function modeSprint(g, W, H) {
  bands(g, W, [[10, '#2f6fb8'], [10, '#4f93d4'], [10, '#8fc8ea'], [8, '#cdeaf6']]);
  P(g, 0, 38, W, H - 38, '#5f9e4e');
  sideRoad(g, 64, 38, H, '#4a5262', '#f4f0e2', '#ffe6a8');
  // Checkpoint gate over the road: the legs stand on the road edges.
  for (const x of [46, 78]) {
    P(g, x, 24, 4, 34, '#fffaf2');
    P(g, x, 31, 4, 4, '#e8452a');
    P(g, x, 40, 4, 4, '#e8452a');
    P(g, x, 49, 4, 4, '#e8452a');
  }
  P(g, 44, 22, 40, 6, '#1f2a3a');
  for (let i = 0; i < 10; i++) P(g, 44 + i * 4, 22, 4, 3, i % 2 ? '#fffaf2' : '#e8452a');
  for (let i = 0; i < 10; i++) P(g, 44 + i * 4, 25, 4, 3, i % 2 ? '#e8452a' : '#fffaf2');
  // Clock.
  clockIcon(g, 22, 18);
  // A car on the road, past the gate.
  miniCar(g, 57, 48, '#e12a1c', '#ff8a5c');
}

function modeGoal(g, W, H) {
  bands(g, W, [[10, '#4a2a70'], [10, '#7b3f8f'], [9, '#c75076'], [9, '#f0804a']]);
  P(g, 0, 38, W, H - 38, '#3f5140');
  sideRoad(g, 64, 38, H, '#2c2a44', '#ffe6a8', '#fff0c4');
  // Target rings in the sky.
  disc(g, 92, 18, 13, '#fff3c2');
  disc(g, 92, 18, 10, '#e8452a');
  disc(g, 92, 18, 7, '#fff3c2');
  disc(g, 92, 18, 4, '#e8452a');
  disc(g, 92, 18, 1.5, '#fff3c2');
  // Sparkles in the sky.
  for (const [x, y] of [[16, 8], [34, 22], [50, 12], [10, 26]]) P(g, x, y, 2, 2, '#ffd479');
  // Score pop over the car.
  P(g, 58, 45, 10, 2, '#ffd479');
  P(g, 62, 41, 2, 10, '#ffd479');
  miniCar(g, 62, 58, '#e12a1c', '#ff8a5c');
}

function modeRace(g, W, H) {
  bands(g, W, [[10, '#2f6fb8'], [10, '#4f93d4'], [10, '#8fc8ea'], [8, '#d6eef8']]);
  // Grass and track.
  P(g, 0, 38, W, H - 38, '#4c8a4a');
  sideRoad(g, 64, 38, H, '#4a5262', '#f4f0e2', '#ffe6a8');
  // Chequered flag on a pole that reaches the ground.
  P(g, 108, 8, 2, 32, '#e9edf2');
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      P(g, 110 + c * 4, 8 + r * 4, 4, 4, (r + c) % 2 ? '#1f2a3a' : '#fffaf2');
    }
  }
  // A pack of three cars on the road.
  miniCar(g, 44, 56, '#2264d4', '#7fa9d8');
  miniCar(g, 68, 56, '#f2bf2c', '#fff0a8');
  miniCar(g, 56, 48, '#e12a1c', '#ff8a5c');
}

// Drift: a car sliding through a corner with smoke and skid marks, with a
// gold loop ring in the sky for the looping drift track.
function modeDrift(g, W, H) {
  bands(g, W, [[12, '#2b2a62'], [10, '#6a3a7a'], [10, '#d95a58'], [8, '#ffb45c']]);
  P(g, 0, 40, W, H - 40, '#3f5140');
  sideRoad(g, 84, 40, H, '#3d4354', '#f4f0e2', '#ffe6a8');
  disc(g, 108, 18, 9, '#ffe08a');
  disc(g, 108, 18, 6, '#fff3c2');
  // Loop ring with an arrow in the sky.
  g.strokeStyle = '#ffd456';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(32, 22, 10, 0.5, Math.PI * 1.75);
  g.stroke();
  tri(g, 28, 7, 39, 10, 31, 17, '#ffd456');
  // Curving skid marks on the road behind the car.
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const y = Math.round(71 - t * 13);
    const x = Math.round(70 + t * 8 + t * t * 6);
    P(g, x, y, 3, 2, '#1f2a3a');
    P(g, x + 8, y, 3, 2, '#1f2a3a');
  }
  // Tyre smoke behind the tail.
  disc(g, 96, 58, 5, 'rgba(244, 244, 250, 0.78)');
  disc(g, 101, 52, 4, 'rgba(244, 244, 250, 0.62)');
  disc(g, 95, 47, 3, 'rgba(244, 244, 250, 0.55)');
  // The car, tail out.
  g.save();
  g.translate(84, 54);
  g.rotate(-0.28);
  miniCar(g, -8, -5, '#e12a1c', '#ff8a5c');
  g.restore();
}

function modeCup(g, W, H) {
  bands(g, W, [[10, '#241d52'], [10, '#3a2a70'], [10, '#7b3f8f'], [8, '#f0804a']]);
  P(g, 0, 38, W, H - 38, '#2f5a3e');
  sideRoad(g, 78, 40, H, '#3a3f52', '#ffe6a8', '#fff0c4');
  // Stars in the sky.
  for (const [x, y] of [[8, 6], [42, 4], [92, 6], [118, 4], [108, 20]]) P(g, x, y, 2, 2, '#ffe9b0');
  // Four flags planted behind the trophy, one for each course.
  for (let i = 0; i < 4; i++) {
    const fx = 16 + i * 14;
    P(g, fx, 14, 2, 24, '#fffaf2');
    P(g, fx + 2, 14, 9, 6, i % 2 ? '#ffd35c' : '#e8452a');
  }
  // Gold cup on a plinth.
  P(g, 32, 28, 26, 4, '#ffe08a');
  P(g, 35, 32, 20, 14, '#ffd35c');
  P(g, 38, 33, 4, 12, '#fff3c2');
  P(g, 35, 42, 20, 4, '#e3a71c');
  P(g, 43, 46, 4, 6, '#e3a71c');
  P(g, 38, 52, 14, 3, '#b5341f');
  P(g, 40, 55, 10, 2, '#7a2412');
  P(g, 28, 32, 4, 8, '#ffd35c');
  P(g, 58, 32, 4, 8, '#ffd35c');
  P(g, 29, 38, 4, 3, '#ffd35c');
  P(g, 57, 38, 4, 3, '#ffd35c');
  // Star on the cup.
  P(g, 44, 33, 2, 2, '#b5341f');
  P(g, 40, 35, 10, 2, '#b5341f');
  P(g, 42, 37, 6, 2, '#b5341f');
  P(g, 42, 39, 2, 2, '#b5341f');
  P(g, 46, 39, 2, 2, '#b5341f');
  // A car on the road to the cup.
  miniCar(g, 70, 52, '#e12a1c', '#ff8a5c');
}

function modeDaily(g, W, H) {
  bands(g, W, [[10, '#2f2a62'], [10, '#63348a'], [10, '#c75076'], [8, '#ffb45c']]);
  P(g, 0, 38, W, H - 38, '#3f5140');
  sideRoad(g, 64, 38, H, '#2c2a44', '#ffe6a8', '#fff0c4');
  // Calendar page for today.
  P(g, 10, 12, 28, 26, '#1f2a3a');
  P(g, 12, 14, 24, 22, '#fffaf2');
  P(g, 12, 14, 24, 6, '#e8452a');
  P(g, 17, 10, 3, 6, '#1f2a3a');
  P(g, 28, 10, 3, 6, '#1f2a3a');
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      P(g, 15 + c * 7, 23 + r * 5, 4, 3, r === 1 && c === 1 ? '#ff7a3d' : '#9aa7b8');
    }
  }
  // Rising sun in the top corner.
  disc(g, 106, 16, 8, '#ffd479');
  disc(g, 106, 16, 5, '#fff3c2');
  for (const [dx, dy, w, h] of [[0, -12, 2, 3], [0, 9, 2, 3], [-12, 0, 3, 2], [9, 0, 3, 2]]) {
    P(g, 105 + dx, 15 + dy, w, h, '#ffd479');
  }
  // A car on the road.
  miniCar(g, 55, 54, '#e12a1c', '#ff8a5c');
}

function modeFree(g, W, H) {
  bands(g, W, [[10, '#2f6fb8'], [10, '#4f93d4'], [10, '#8fc8ea'], [8, '#ffe1a8']]);
  P(g, 0, 38, W, H - 38, '#5f9e4e');
  // Open road to the horizon, with no gate and no clock.
  sideRoad(g, 64, 38, H, '#4a5262', '#f4f0e2', '#ffe6a8');
  // Sun and clouds.
  disc(g, 104, 16, 9, '#ffe08a');
  disc(g, 104, 16, 6, '#fff3c2');
  P(g, 10, 12, 16, 3, '#f3f8fc');
  P(g, 16, 9, 14, 3, '#f3f8fc');
  P(g, 40, 20, 12, 3, '#f3f8fc');
  P(g, 44, 17, 8, 3, '#f3f8fc');
  P(g, 68, 10, 10, 2, '#f3f8fc');
  // Trees along the road.
  pine(g, 12, 58, 22, '#24553a', '#367448');
  pine(g, 24, 52, 16, '#24553a', '#367448');
  pine(g, 112, 56, 20, '#24553a', '#367448');
  pine(g, 100, 50, 14, '#24553a', '#367448');
  miniCar(g, 55, 54, '#e12a1c', '#ff8a5c');
}

export function paintModeArt(canvas, id) {
  const g = ctx(canvas);
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  g.clearRect(0, 0, W, H);
  if (id === 'sprint') modeSprint(g, W, H);
  else if (id === 'goal') modeGoal(g, W, H);
  else if (id === 'race') modeRace(g, W, H);
  else if (id === 'drift') modeDrift(g, W, H);
  else if (id === 'cup') modeCup(g, W, H);
  else if (id === 'daily') modeDaily(g, W, H);
  else modeFree(g, W, H);
}

/* ------------------------------------------------------------------ */
/*  Course cards                                                       */
/* ------------------------------------------------------------------ */

// Course road from the horizon to the bottom of the card.
function courseRoad(g, vx, y0, H, W, roadC, edge, dash) {
  for (let y = y0; y < H; y++) {
    const t = (y - y0) / (H - y0);
    const half = Math.round(1 + t * 40);
    P(g, vx - half, y, half * 2, 1, roadC);
    P(g, vx - half, y, 1, 1, edge);
    P(g, vx + half - 1, y, 1, 1, edge);
  }
  for (let y = y0 + 6; y < H; y += 8) {
    const t = (y - y0) / (H - y0);
    P(g, vx - 1, y, 1 + Math.round(t * 2), 2 + Math.round(t * 3), dash);
  }
}

function courseHills(g, W, H) {
  bands(g, W, [[16, '#3f7fc4'], [14, '#66aae0'], [12, '#a9d6f0'], [10, '#ffe1a8']]);
  disc(g, 126, 40, 15, '#ffe08a');
  disc(g, 126, 40, 11, '#fff3c2');
  P(g, 18, 16, 14, 3, '#f3f8fc');
  P(g, 24, 13, 14, 3, '#f3f8fc');
  P(g, 70, 22, 14, 3, '#f3f8fc');
  P(g, 74, 19, 10, 3, '#f3f8fc');
  // Distant hills.
  tri(g, -20, 54, 38, 38, 96, 54, '#7fb868');
  tri(g, 68, 54, 124, 36, 180, 54, '#7fb868');
  P(g, 0, 52, W, H - 52, '#5f9e4e');
  tri(g, -24, 66, 26, 48, 76, 66, '#4b8a42');
  tri(g, 92, 66, 136, 48, 184, 66, '#4b8a42');
  P(g, 0, 64, W, H - 64, '#5f9e4e');
  // Pines on the roadside.
  pine(g, 10, 72, 22, '#24553a', '#367448');
  pine(g, 24, 68, 18, '#24553a', '#367448');
  pine(g, 40, 74, 24, '#24553a', '#367448');
  pine(g, 54, 68, 16, '#24553a', '#367448');
  pine(g, 148, 72, 22, '#24553a', '#367448');
  pine(g, 134, 68, 18, '#24553a', '#367448');
  pine(g, 120, 72, 22, '#24553a', '#367448');
  pine(g, 108, 66, 15, '#24553a', '#367448');
  courseRoad(g, 80, 52, H, W, '#5a6070', '#f4f0e2', '#ffe6a8');
}

// A saguaro cactus: trunk with two arms that turn up.
function cactus(g, x, baseY) {
  P(g, x, baseY - 18, 3, 18, '#3f6b3a');
  P(g, x, baseY - 18, 1, 18, '#54874a');
  P(g, x - 4, baseY - 10, 4, 3, '#3f6b3a');
  P(g, x - 4, baseY - 16, 3, 7, '#3f6b3a');
  P(g, x - 4, baseY - 16, 1, 5, '#54874a');
  P(g, x + 3, baseY - 8, 4, 3, '#3f6b3a');
  P(g, x + 4, baseY - 13, 3, 6, '#3f6b3a');
  P(g, x + 4, baseY - 13, 1, 4, '#54874a');
}

function courseDesert(g, W, H) {
  bands(g, W, [[14, '#5a3a8f'], [14, '#9a4a8f'], [13, '#dd6f74'], [11, '#f6a25c']]);
  // Sun low over the road.
  disc(g, 80, 44, 12, '#ffe6a8');
  disc(g, 80, 44, 9, '#fff3c2');
  P(g, 0, 52, W, H - 52, '#dea257');
  // Sand dunes.
  tri(g, -10, 74, 40, 60, 96, 74, '#d2954c');
  tri(g, 70, 82, 122, 62, 180, 82, '#c9863f');
  tri(g, 0, 90, 28, 78, 62, 90, '#d2954c');
  // Stepped mesas.
  P(g, 4, 44, 44, 10, '#b5492e');
  P(g, 8, 38, 36, 8, '#b5492e');
  P(g, 14, 33, 24, 6, '#c65a3a');
  P(g, 14, 33, 24, 2, '#d66a3c');
  P(g, 4, 52, 44, 3, '#8f3a2a');
  P(g, 110, 46, 46, 9, '#b5492e');
  P(g, 114, 41, 38, 7, '#b5492e');
  P(g, 120, 36, 26, 6, '#c65a3a');
  P(g, 120, 36, 26, 2, '#d66a3c');
  P(g, 110, 53, 46, 3, '#8f3a2a');
  // Cacti.
  cactus(g, 52, 68);
  cactus(g, 104, 70);
  courseRoad(g, 80, 54, H, W, '#6a5a58', '#ffe6a8', '#ffe6a8');
}

function courseForest(g, W, H) {
  bands(g, W, [[16, '#7fa9a4'], [14, '#9dc0b6'], [12, '#c3d8c8'], [10, '#dde9d5']]);
  // Back row of trees across the horizon.
  for (let x = 2; x < W; x += 11) {
    pine(g, x, 52, 14 + (x % 5), '#3f6e5c', '#568a72');
  }
  P(g, 0, 46, W, 7, 'rgba(214, 229, 210, 0.55)');
  P(g, 0, 52, W, H - 52, '#3f6b4f');
  // Dark pines at the sides.
  pine(g, 8, 76, 28, '#1d3f34', '#2b5746');
  pine(g, 24, 70, 24, '#1d3f34', '#2b5746');
  pine(g, 40, 76, 26, '#1d3f34', '#2b5746');
  pine(g, 52, 68, 18, '#1d3f34', '#2b5746');
  pine(g, 152, 74, 26, '#1d3f34', '#2b5746');
  pine(g, 140, 66, 18, '#1d3f34', '#2b5746');
  courseRoad(g, 80, 52, H, W, '#4d535f', '#e9e4d4', '#f4e6b0');
  // Log pile on the grass beside the road.
  for (const [x, y] of [[128, 82], [138, 82], [148, 82], [133, 77], [143, 77], [138, 72]]) {
    disc(g, x, y, 5, '#5a3a24');
    disc(g, x, y, 4, '#b47a46');
    disc(g, x, y, 1.8, '#8a5a34');
  }
}

// A snow-capped rock with a lit top.
function rock(g, x, y, w) {
  const h = Math.max(5, Math.round(w * 0.6));
  poly(g, [[x, y + h], [x + 2, y + 1], [x + w - 3, y], [x + w, y + h]], '#8a9db5');
  poly(g, [[x + 2, y + 1], [x + w - 3, y], [x + w - 5, y + 3], [x + 3, y + 3]], '#a3b6cd');
  P(g, x + Math.round(w * 0.3), y + 1, Math.max(2, Math.round(w * 0.3)), 2, '#c6d5e6');
  P(g, x, y + h, w, 1, '#bfd2e5');
}

function courseTundra(g, W, H) {
  bands(g, W, [[14, '#5b8fd0'], [14, '#87b6e4'], [13, '#bcdaf2'], [11, '#e3f1fb']]);
  // Snow peaks with shaded sides.
  tri(g, 2, 54, 38, 24, 74, 54, '#dfeaf6');
  tri(g, 38, 24, 74, 54, 56, 54, '#aec9e2');
  tri(g, 44, 54, 88, 16, 134, 54, '#f2f8ff');
  tri(g, 88, 16, 134, 54, 108, 54, '#b6d0e8');
  tri(g, 118, 54, 146, 30, 174, 54, '#dfeaf6');
  // Snow ground with a soft horizon ridge.
  P(g, 0, 52, W, H - 52, '#e2edf8');
  P(g, 0, 52, W, 1, '#c3d8ec');
  // Snow drifts.
  tri(g, 4, 68, 28, 61, 52, 68, '#cfe0f2');
  tri(g, 108, 70, 130, 63, 156, 70, '#cfe0f2');
  tri(g, 120, 88, 138, 81, 158, 88, '#d6e4f2');
  // Rocks.
  rock(g, 20, 72, 10);
  rock(g, 132, 78, 8);
  rock(g, 146, 70, 6);
  // Falling snow.
  for (const [x, y] of [[12, 12], [34, 8], [58, 18], [78, 10], [102, 20], [126, 10], [148, 22], [96, 34], [28, 30], [140, 34]]) {
    P(g, x, y, 2, 2, '#ffffff');
  }
  courseRoad(g, 80, 52, H, W, '#6f88a4', '#ffffff', '#e8f2fc');
}

// Round maple tree with amber or red crowns, for the Autumn Valley card.
function maple(g, x, baseY, h, dark, light) {
  const r = Math.max(5, Math.round(h * 0.32));
  const cy = baseY - h + r;
  P(g, x - 1, cy + r - 2, 3, baseY - (cy + r - 2), '#4a3020');
  disc(g, x, cy, r, dark);
  disc(g, x - Math.round(r * 0.4), cy - Math.round(r * 0.35), Math.max(3, Math.round(r * 0.62)), light);
  disc(g, x + Math.round(r * 0.45), cy + Math.round(r * 0.15), Math.max(3, Math.round(r * 0.52)), dark);
}

function courseAutumn(g, W, H) {
  bands(g, W, [[14, '#3f6a9e'], [14, '#7d88b4'], [13, '#d99a86'], [11, '#ffcf8c']]);
  disc(g, 126, 44, 13, '#ffe6a8');
  // Rolling amber valley walls.
  tri(g, -20, 56, 40, 34, 100, 56, '#c78a4c');
  tri(g, 72, 56, 128, 36, 184, 56, '#c78a4c');
  P(g, 0, 52, W, H - 52, '#a8863f');
  tri(g, -24, 68, 28, 46, 80, 68, '#987436');
  tri(g, 90, 68, 136, 46, 186, 68, '#987436');
  // Rows of maples beside the road.
  maple(g, 10, 72, 26, '#a8381c', '#e0702a');
  maple(g, 26, 66, 20, '#b87620', '#f0b040');
  maple(g, 42, 74, 28, '#a8381c', '#e0702a');
  maple(g, 56, 66, 17, '#b87620', '#f0b040');
  maple(g, 148, 72, 26, '#a8381c', '#e0702a');
  maple(g, 134, 66, 20, '#b87620', '#f0b040');
  maple(g, 120, 72, 24, '#a8381c', '#e0702a');
  maple(g, 108, 64, 15, '#b87620', '#f0b040');
  // A hay bale and fallen leaves.
  P(g, 8, 82, 14, 7, '#e0b44c');
  P(g, 8, 82, 14, 2, '#f0cd6a');
  P(g, 11, 82, 2, 7, '#8a6428');
  P(g, 17, 82, 2, 7, '#8a6428');
  P(g, 8, 87, 14, 2, '#b98c34');
  for (const [x, y, c] of [[14, 16, '#e88532'], [48, 26, '#d4622a'], [92, 14, '#f2b84c'], [146, 30, '#d4622a'], [106, 24, '#e88532'], [70, 10, '#c0471f']]) {
    P(g, x, y, 2, 2, c);
  }
  courseRoad(g, 80, 52, H, W, '#5a5a60', '#f4f0e2', '#ffe6a8');
}

// A dark badge with a gold loop ring and arrow for the drift loop cards.
function loopBadge(g, W) {
  const x = W - 46;
  const y = 5;
  g.fillStyle = 'rgba(31, 42, 58, 0.86)';
  g.fillRect(x, y, 38, 18);
  g.fillStyle = '#ffd456';
  g.fillRect(x, y, 38, 2);
  g.fillRect(x, y + 16, 38, 2);
  g.strokeStyle = '#ffd456';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(x + 19, y + 9, 5, 0.6, Math.PI * 1.8);
  g.stroke();
  tri(g, x + 21, y + 2, x + 27, y + 5, x + 22, y + 8, '#ffd456');
}

export function paintCourseArt(canvas, id) {
  const g = ctx(canvas);
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  g.clearRect(0, 0, W, H);
  // Drift loops paint the art of their zone, plus a loop badge.
  const zone = zoneOf(id);
  if (zone === 'desert') courseDesert(g, W, H);
  else if (zone === 'forest') courseForest(g, W, H);
  else if (zone === 'tundra') courseTundra(g, W, H);
  else if (zone === 'autumn') courseAutumn(g, W, H);
  else courseHills(g, W, H);
  if (zone !== id) loopBadge(g, W);
}

/* ------------------------------------------------------------------ */
/*  Car cards                                                          */
/* ------------------------------------------------------------------ */

function mixHex(hex, f) {
  const r = (hex >> 16) & 255;
  const gr = (hex >> 8) & 255;
  const b = hex & 255;
  const fn = (v) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return `rgb(${fn(r)}, ${fn(gr)}, ${fn(b)})`;
}

function wheel(g, x, y) {
  disc(g, x, y, 9, '#1b1e25');
  disc(g, x, y, 5, '#c9d2dc');
  disc(g, x, y, 2, '#1b1e25');
}

export function paintCarArt(canvas, id, hex) {
  const g = ctx(canvas);
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  g.clearRect(0, 0, W, H);

  // Garage wall and floor.
  bands(g, W, [[8, '#f7f1e7'], [12, '#efe6d8'], [12, '#e6dac9'], [12, '#dccfbb'], [8, '#c8bba9'], [12, '#b6a997']]);
  P(g, 0, 43, W, 2, '#c7b9a7');
  P(g, 0, 10, W, 1, '#e2d7c6');
  P(g, 0, 22, W, 1, '#dbcfbd');
  P(g, 18, 51, 94, 4, 'rgba(31, 42, 58, 0.15)');
  P(g, 26, 53, 78, 2, 'rgba(31, 42, 58, 0.1)');

  const ink = '#1f2a3a';
  const dark = mixHex(hex, -0.32);
  const light = mixHex(hex, 0.38);
  const glass = '#2b3550';
  const glint = '#7fa9d8';

  if (id === 'roadster') {
    // Low open-top roadster with a chrome windscreen and roll hoops.
    poly(g, [[10, 47], [10, 42], [16, 40], [42, 39], [58, 34], [80, 34], [98, 39], [112, 40], [116, 43], [116, 47]], ink);
    poly(g, [[13, 45], [13, 43], [17, 41], [43, 41], [59, 36], [79, 36], [97, 41], [111, 41], [113, 44], [113, 45]], hex);
    P(g, 18, 41, 22, 2, light);
    P(g, 62, 36, 16, 2, light);
    P(g, 14, 44, 96, 2, dark);
    // Windscreen, chrome frame and roll hoops.
    poly(g, [[49, 40], [55, 31], [61, 31], [62, 40]], glass);
    P(g, 54, 31, 8, 1, '#d6dde6');
    P(g, 57, 32, 2, 8, '#d6dde6');
    P(g, 68, 31, 2, 5, '#d6dde6');
    P(g, 76, 31, 2, 5, '#d6dde6');
    // Round lights and chrome bumpers.
    P(g, 111, 40, 3, 2, '#ffe6a8');
    P(g, 12, 40, 2, 3, '#e8452a');
    P(g, 108, 44, 5, 2, '#d6dde6');
    P(g, 12, 44, 4, 2, '#d6dde6');
    wheel(g, 36, 48);
    wheel(g, 98, 48);
  } else if (id === 'gt') {
    // Low, wide GT car with a rear wing.
    poly(g, [[8, 47], [8, 42], [18, 40], [40, 40], [46, 34], [52, 29], [80, 29], [90, 34], [104, 36], [116, 39], [120, 43], [120, 47]], ink);
    poly(g, [[11, 45], [11, 43], [19, 41], [41, 41], [47, 35], [53, 31], [79, 31], [88, 35], [103, 38], [114, 40], [117, 44], [117, 45]], hex);
    P(g, 54, 31, 24, 2, light);
    P(g, 44, 40, 52, 2, light);
    P(g, 10, 43, 108, 2, dark);
    // Wing.
    P(g, 8, 34, 26, 3, ink);
    P(g, 8, 35, 24, 1, dark);
    P(g, 12, 37, 2, 5, ink);
    P(g, 28, 37, 2, 5, ink);
    // Windows.
    poly(g, [[50, 37], [54, 32], [63, 32], [63, 37]], glass);
    poly(g, [[66, 32], [76, 32], [85, 37], [66, 37]], glass);
    P(g, 55, 32, 5, 2, glint);
    // Race roundel.
    disc(g, 72, 42, 4, '#fffaf2');
    P(g, 70, 41, 4, 2, '#e8452a');
    // Lights.
    P(g, 115, 41, 3, 2, '#ffe6a8');
    P(g, 9, 43, 2, 3, '#e8452a');
    wheel(g, 36, 48);
    wheel(g, 98, 48);
  } else if (id === 'muscle') {
    // Boxy muscle car with a stripe and a hood scoop.
    poly(g, [[12, 47], [12, 39], [18, 36], [44, 36], [52, 27], [86, 27], [92, 36], [114, 37], [118, 41], [118, 47]], ink);
    poly(g, [[15, 45], [15, 40], [20, 38], [45, 38], [53, 29], [85, 29], [90, 38], [112, 39], [115, 43], [115, 45]], hex);
    P(g, 16, 44, 98, 2, dark);
    // Stripes over the hood and roof.
    P(g, 22, 38, 20, 2, '#fffaf2');
    P(g, 56, 29, 22, 2, '#fffaf2');
    P(g, 94, 38, 16, 2, '#fffaf2');
    // Hood scoop and chrome bumpers.
    P(g, 94, 35, 10, 3, ink);
    P(g, 96, 36, 6, 1, dark);
    P(g, 112, 44, 5, 2, '#d6dde6');
    P(g, 11, 44, 4, 2, '#d6dde6');
    // Windows.
    poly(g, [[55, 37], [56, 31], [66, 31], [66, 37]], glass);
    poly(g, [[69, 31], [80, 31], [86, 37], [69, 37]], glass);
    P(g, 57, 31, 6, 2, glint);
    // Lights.
    P(g, 114, 40, 3, 2, '#ffe6a8');
    P(g, 13, 40, 2, 3, '#e8452a');
    wheel(g, 36, 48);
    wheel(g, 98, 48);
  } else {
    // Coupe: fastback roof.
    poly(g, [[12, 47], [12, 40], [20, 38], [46, 37], [62, 25], [86, 25], [102, 37], [114, 39], [118, 43], [118, 47]], ink);
    poly(g, [[15, 45], [15, 41], [22, 39], [48, 38], [64, 27], [85, 27], [100, 38], [113, 40], [115, 44], [113, 45]], hex);
    P(g, 22, 39, 26, 2, light);
    P(g, 66, 27, 18, 2, light);
    P(g, 16, 44, 98, 2, dark);
    // Windows.
    poly(g, [[62, 37], [66, 29], [73, 29], [73, 37]], glass);
    poly(g, [[76, 29], [84, 29], [93, 37], [76, 37]], glass);
    P(g, 66, 29, 5, 2, glint);
    // Door seam and lights.
    P(g, 74, 38, 1, 7, dark);
    P(g, 113, 41, 3, 2, '#ffe6a8');
    P(g, 13, 41, 2, 3, '#e8452a');
    wheel(g, 36, 48);
    wheel(g, 98, 48);
  }
}
