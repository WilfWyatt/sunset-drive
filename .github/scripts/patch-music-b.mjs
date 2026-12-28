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
  'src/music.js',
  [
  [fix(`  // One sixteenth note of the loop: who plays on this step, and when.
  function playStep(step, when) {
    const bar = BARS[Math.floor(step / STEPS) % BARS.length];
    const s = step % STEPS;
    if (s % 4 === 0) kick(when);
    if (s === 4 || s === 12) snare(when);
    if (s % 4 === 2) hat(when, 0.1);
    else if (s % 2 === 1) hat(when, 0.04);
    if (s % 2 === 0) bass(when, bar.root * Math.pow(2, BASS_ORDER[s / 2] / 12));
    pluck(when, bar.arp[ARP_ORDER[s]], 0.55);
    if (s === 0) pad(when, bar.pad);
  }

  let timer = 0;
  let nextStep = 0;
  let nextTime = 0;

  // Look a little ahead and put the next notes on the audio clock, so the
  // beat stays steady even when the game frame rate moves.
  function fill() {
    const now = ctx.currentTime;
    if (nextTime < now - 0.2) nextTime = now + 0.06; // catch up after a stall
    while (nextTime < now + 0.22) {
      playStep(nextStep, nextTime);
      nextStep = (nextStep + 1) % (STEPS * BARS.length);
      nextTime += STEP;
    }
  }

  function start() {
    if (timer || ctx.state === 'closed') return;
    nextStep = 0;
    nextTime = ctx.currentTime + 0.08;`), fix(`  let timer = 0;
  let nextStep = 0;
  let nextTime = 0;
  let current = TRACKS.cruise; // the loop that is playing
  let wanted = current; // the loop asked for next; swaps on the next bar line
  let started = false;

  // Point the echo at the loop in play. Called at start and at each swap.
  function applyTrack(immediate) {
    current = wanted;
    const now = ctx.currentTime;
    const d = current.step * current.echoSteps;
    if (immediate) {
      delay.delayTime.value = d;
      echo.gain.value = current.echoLevel;
      echoLp.frequency.value = current.echoLp;
    } else {
      delay.delayTime.setTargetAtTime(d, now, 0.05);
      echo.gain.setTargetAtTime(current.echoLevel, now, 0.05);
      echoLp.frequency.setTargetAtTime(current.echoLp, now, 0.05);
    }
  }

  // One sixteenth note of the loop: who plays on this step, and when.
  function playStep(step, when) {
    const t = current;
    const s = step % STEPS;
    const bar = t.bars[Math.floor(step / STEPS) % BARS];
    if (t.kickSteps.includes(s)) kick(when, t);
    if (t.snareSteps.includes(s)) snare(when, t);
    if (t.hats[s] > 0) hat(when, t.hats[s], 0.045);
    if (t.openSteps.includes(s)) hat(when, t.openLevel, 0.16);
    if (bar.bass[s]) bass(when, bar.bass[s][0], bar.bass[s][1], t);
    pluck(when, bar.arp[t.arpOrder[s]], t);
    if (bar.lead[s]) lead(when, bar.lead[s][0], bar.lead[s][1], t);
    if (s === 0) pad(when, bar.pad, t);
  }

  // Look a little ahead and put the next notes on the audio clock, so the
  // beat stays steady even when the game frame rate moves. A loop asked for
  // by setTrack starts from its first bar at the next bar line.
  function fill() {
    const now = ctx.currentTime;
    if (nextTime < now - 0.2) nextTime = now + 0.06; // catch up after a stall
    while (nextTime < now + 0.22) {
      if (nextStep % STEPS === 0 && wanted !== current) {
        applyTrack(false);
        nextStep = 0;
      }
      playStep(nextStep, nextTime);
      nextStep = (nextStep + 1) % LOOP_STEPS;
      nextTime += current.step;
    }
  }

  function start() {
    if (timer || ctx.state === 'closed') return;
    started = true;
    nextStep = 0;
    nextTime = ctx.currentTime + 0.08;
    applyTrack(true);`)],
  [fix(`  }

  return { start, stop };`), fix(`    started = false;
  }

  // Ask for a loop by id. The change lands on the next bar line; a loop
  // asked for before start() is the one that starts.
  function setTrack(id) {
    const t = TRACKS[id];
    if (!t || t === wanted) return;
    wanted = t;
    if (!started) current = t;
  }

  return { start, stop, setTrack, track: () => current.id, target: () => wanted.id };`)],
  ]
);
