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
  [fix(`- **Music:** one synthwave loop with kick, snare, hi-hat, bass, arpeggio and pad. It plays in the garage and on the road.`), fix(`- **Music:** three synthwave loops with kick, snare, hi-hat, bass, arpeggio and pad, plus a lead line on the faster and slower loops. **Cruise** (96 BPM, A minor) plays in the garage, on Sunset Hills and on Forest Road. **Drive** (124 BPM, E minor) plays in Sprint and GT Race, and on Desert Dusk in the other modes. **Midnight** (84 BPM, D minor) plays on Frozen Tundra, and on every road once night falls (at dusk 0.58 of the run). A new loop starts on the next bar line, so it never cuts into the middle of a beat. In the garage the loop follows the race type and course picked in the menu. The Music switch and Music level apply to all three.`)],
  ]
);

patch(
  'src/main.js',
  [
  [fix(`        : clamp(1 - state.timeLeft / RUN_TIME, 0, 1);
  const night = nightLevel(state.dusk);`), fix(`        : clamp(1 - state.timeLeft / RUN_TIME, 0, 1);
  // Music follows the mode, course and time of day: the fast loop for Sprint
  // and GT Race or Desert Dusk, the slow loop for Frozen Tundra or once
  // night falls, and the original loop elsewhere. In the garage the clock
  // is ignored, so the loop follows the chosen race type and course.
  sound.setMusicScene({ mode: state.mode, course: state.course, dusk: running ? state.dusk : 0 });
  const night = nightLevel(state.dusk);`)],
  ]
);

patch(
  'src/sound.js',
  [
  [fix(`import { createMusic } from './music.js';`), fix(`import { createMusic, pickTrack } from './music.js';`)],
  [fix(`  let music = null;
`), fix(`  let music = null;
  let musicTrack = null; // loop id asked for by the game, or null before the first pick
`)],
  [fix(`    music = createMusic(ctx, musicOut);
    music.start();`), fix(`    music = createMusic(ctx, musicOut);
    if (musicTrack) music.setTrack(musicTrack);
    music.start();`)],
  [fix(`
  // The options panel reports each change; keep the music in step with it.`), fix(`
  // Pick the loop that fits the mode, course and time of day. The music
  // module waits for the next bar line before it swaps loops.
  function setMusicScene(scene) {
    const id = pickTrack(scene);
    if (id === musicTrack) return;
    musicTrack = id;
    if (music) music.setTrack(id);
  }

  // The options panel reports each change; keep the music in step with it.`)],
  [fix(`    isMusicOn: () => musicOn,
    isMuted: () => muted,`), fix(`    isMusicOn: () => musicOn,
    setMusicScene,
    getMusicTrack: () => (music ? music.track() : musicTrack),
    getMusicTarget: () => (music ? music.target() : musicTrack),
    isMuted: () => muted,`)],
  ]
);

patch(
  'src/music.js',
  [
  [fix(`/*  Music: one generated synthwave loop for the garage and the road    */
/* ------------------------------------------------------------------ */

// A four-bar loop at 96 BPM in A minor: kick, snare, hats, a saw bass, a
// delayed arpeggio and a soft pad. All notes are made in the browser with
// the Web Audio API, so there are no music files. The loop runs on the
// sound module's audio context and plays through a music gain node of its
// own, so the music level and the mute setting work on their own.

const BPM = 96;
const STEP = 60 / BPM / 4; // one sixteenth note, in seconds
const STEPS = 16; // sixteenth notes in a bar
const BARS = [
  { root: 110.0, arp: [220.0, 261.63, 329.63, 440.0], pad: [220.0, 261.63, 329.63] }, // A minor
  { root: 87.31, arp: [174.61, 220.0, 261.63, 349.23], pad: [174.61, 220.0, 261.63] }, // F major
  { root: 130.81, arp: [261.63, 329.63, 392.0, 523.25], pad: [261.63, 329.63, 392.0] }, // C major
  { root: 98.0, arp: [196.0, 246.94, 293.66, 392.0], pad: [196.0, 246.94, 293.66] }, // G major
];
const ARP_ORDER = [0, 1, 2, 3, 2, 1, 0, 2, 3, 2, 1, 2, 0, 1, 2, 3];
const BASS_ORDER = [0, 0, 12, 0, 0, 7, 12, 7]; // semitones above the root, one per eighth note

export function createMusic(ctx, out) {
  const bus = ctx.createGain();
  bus.gain.value = 0.85;
  bus.connect(out);

  // Tempo-synced echo for the arpeggio: dotted eighth notes that fade.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = STEP * 3;
  const echo = ctx.createGain();
  echo.gain.value = 0.34;
  const echoLp = ctx.createBiquadFilter();
  echoLp.type = 'lowpass';
  echoLp.frequency.value = 1700;`), fix(`/*  Music: three generated synthwave loops that fit the drive          */
/* ------------------------------------------------------------------ */

// All notes are made in the browser with the Web Audio API, so there are
// no music files. Three four-bar loops share one step sequencer:
//
//   cruise    A minor, 96 BPM  - the garage, Sunset Hills and Forest Road
//   drive     E minor, 124 BPM - Sprint, GT Race and Desert Dusk
//   midnight  D minor, 84 BPM  - Frozen Tundra, and any road at night
//
// §pickTrack§ reads the race type, course and time of day and names the
// loop. The loop runs on the sound module's audio context and plays through
// a music gain node of its own, so the music level and the mute setting
// work on their own. A new loop starts on the next bar line, so the change
// never lands in the middle of a beat.

const STEPS = 16; // sixteenth notes in a bar
const BARS = 4; // bars in one loop
const LOOP_STEPS = STEPS * BARS;

// Note names such as 'A2' or 'F#4' become frequencies in hertz.
const NOTE_RE = /^([A-G])(#|b)?(-?¦d)¤/;
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function hz(name) {
  const m = NOTE_RE.exec(name);
  const off = SEMITONES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (off + (Number(m[3]) - 4) * 12 - 9) / 12);
}

// The three loops, as notes and settings. Each bar has a bass root, four
// arpeggio notes, a three-note pad chord and a lead line of [step, note,
// length in steps] entries. The other fields shape the voices and the beat.
const DEFS = [
  {
    // The original loop: warm, mid-tempo sunset cruising.
    id: 'cruise',
    bpm: 96,
    bars: [
      { root: 'A2', arp: ['A3', 'C4', 'E4', 'A4'], pad: ['A3', 'C4', 'E4'] }, // A minor
      { root: 'F2', arp: ['F3', 'A3', 'C4', 'F4'], pad: ['F3', 'A3', 'C4'] }, // F major
      { root: 'C3', arp: ['C4', 'E4', 'G4', 'C5'], pad: ['C4', 'E4', 'G4'] }, // C major
      { root: 'G2', arp: ['G3', 'B3', 'D4', 'G4'], pad: ['G3', 'B3', 'D4'] }, // G major
    ],
    arpOrder: [0, 1, 2, 3, 2, 1, 0, 2, 3, 2, 1, 2, 0, 1, 2, 3],
    arpWave: 'triangle', arpLevel: 0.12, arpDur: 0.2, arpCut: 0, arpSend: 0.55,
    echoSteps: 3, echoLevel: 0.34, echoLp: 1700,
    bassPattern: [0, null, 0, null, 12, null, 0, null, 0, null, 7, null, 12, null, 7, null],
    bassWave: 'sawtooth', bassLevel: 0.26, bassDur: 0.24, bassQ: 4, bassCut: [620, 180],
    padWave: 'sawtooth', padLevel: 0.032, padCut: 760, padDetune: 6,
    kickSteps: [0, 4, 8, 12], kickLevel: 0.8, kickDur: 0.26, kickFrom: 135, kickTo: 46,
    snareSteps: [4, 12], snareLevel: 0.26,
    hats: [0, 0.04, 0.1, 0.04, 0, 0.04, 0.1, 0.04, 0, 0.04, 0.1, 0.04, 0, 0.04, 0.1, 0.04],
    openSteps: [], openLevel: 0,
    leadWave: 'sawtooth', leadLevel: 0, leadCut: 0, leadSend: 0,
  },
  {
    // Faster and brighter, with a sixteenth-note bass and a lead hook.
    id: 'drive',
    bpm: 124,
    bars: [
      {
        root: 'E2', arp: ['E4', 'G4', 'B4', 'E5'], pad: ['E3', 'G3', 'B3'], // E minor
        lead: [[0, 'E5', 3], [3, 'D5', 1], [4, 'B4', 2], [6, 'D5', 2], [8, 'E5', 4], [12, 'G5', 2], [14, 'E5', 2]],
      },
      {
        root: 'C2', arp: ['C4', 'E4', 'G4', 'C5'], pad: ['C3', 'E3', 'G3'], // C major
        lead: [[0, 'E5', 2], [2, 'C5', 2], [4, 'G4', 2], [6, 'C5', 2], [8, 'E5', 4], [12, 'D5', 4]],
      },
      {
        root: 'G2', arp: ['G3', 'B3', 'D4', 'G4'], pad: ['G3', 'B3', 'D4'], // G major
        lead: [[0, 'D5', 2], [2, 'B4', 2], [4, 'G4', 2], [6, 'B4', 2], [8, 'D5', 4], [12, 'G5', 4]],
      },
      {
        root: 'D2', arp: ['D4', 'F#4', 'A4', 'D5'], pad: ['D3', 'F#3', 'A3'], // D major
        lead: [[0, 'F#5', 2], [2, 'E5', 2], [4, 'D5', 2], [6, 'A4', 2], [8, 'D5', 4], [12, 'E5', 2], [14, 'F#5', 2]],
      },
    ],
    arpOrder: [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 3, 2, 1, 3, 2, 1],
    arpWave: 'sawtooth', arpLevel: 0.062, arpDur: 0.13, arpCut: 2400, arpSend: 0.45,
    echoSteps: 3, echoLevel: 0.3, echoLp: 2000,
    bassPattern: [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 7, 12, 7],
    bassWave: 'sawtooth', bassLevel: 0.24, bassDur: 0.125, bassQ: 3.5, bassCut: [900, 260],
    padWave: 'sawtooth', padLevel: 0.028, padCut: 900, padDetune: 7,
    kickSteps: [0, 4, 8, 12], kickLevel: 0.78, kickDur: 0.24, kickFrom: 150, kickTo: 48,
    snareSteps: [4, 12], snareLevel: 0.25,
    hats: [0.045, 0.025, 0.09, 0.025, 0.045, 0.025, 0.09, 0.03, 0.045, 0.025, 0.09, 0.025, 0.045, 0.03, 0.07, 0.045],
    openSteps: [14], openLevel: 0.07,
    leadWave: 'sawtooth', leadLevel: 0.07, leadCut: 2200, leadSend: 0.3,
  },
  {
    // Slow and dark for night and snow: half-time kick, soft backbeat,
    // sine arpeggio, long bass notes and a triangle lead.
    id: 'midnight',
    bpm: 84,
    bars: [
      {
        root: 'D2', arp: ['D4', 'F4', 'A4', 'D5'], pad: ['D3', 'F3', 'A3'], // D minor
        lead: [[0, 'A4', 6], [8, 'F4', 4], [12, 'D4', 4]],
      },
      {
        root: 'Bb1', arp: ['Bb3', 'D4', 'F4', 'Bb4'], pad: ['Bb2', 'D3', 'F3'], // Bb major
        lead: [[0, 'Bb4', 6], [8, 'F4', 4], [12, 'D4', 4]],
      },
      {
        root: 'F2', arp: ['F3', 'A3', 'C4', 'F4'], pad: ['F3', 'A3', 'C4'], // F major
        lead: [[0, 'A4', 6], [8, 'C5', 4], [12, 'A4', 4]],
      },
      {
        root: 'C2', arp: ['C4', 'E4', 'G4', 'C5'], pad: ['C3', 'E3', 'G3'], // C major
        lead: [[0, 'G4', 6], [8, 'E4', 4], [12, 'G4', 4]],
      },
    ],
    arpOrder: [0, 2, 3, 2, 1, 2, 3, 2, 0, 2, 3, 2, 1, 3, 2, 1],
    arpWave: 'sine', arpLevel: 0.1, arpDur: 0.42, arpCut: 0, arpSend: 0.7,
    echoSteps: 4, echoLevel: 0.42, echoLp: 1200,
    bassPattern: [0, null, null, null, null, null, null, null, 0, null, null, null, 7, null, null, null],
    bassWave: 'sawtooth', bassLevel: 0.28, bassDur: 0.62, bassQ: 2.5, bassCut: [420, 120],
    padWave: 'sawtooth', padLevel: 0.04, padCut: 620, padDetune: 8,
    kickSteps: [0, 8], kickLevel: 0.62, kickDur: 0.34, kickFrom: 120, kickTo: 42,
    snareSteps: [12], snareLevel: 0.15,
    hats: [0, 0.02, 0.045, 0.02, 0, 0.02, 0.045, 0.02, 0, 0.02, 0.045, 0.02, 0, 0.02, 0.05, 0.02],
    openSteps: [], openLevel: 0,
    leadWave: 'triangle', leadLevel: 0.085, leadCut: 1800, leadSend: 0.6,
  },
];

// Turn the note names into frequencies and work out each track's step time
// and the notes that fall on every sixteenth step of every bar.
function makeTrack(def) {
  const step = 60 / def.bpm / 4;
  const bars = def.bars.map((bar) => {
    const root = hz(bar.root);
    const bass = new Array(STEPS).fill(null);
    for (let s = 0; s < STEPS; s++) {
      const semi = def.bassPattern[s];
      if (semi !== null && semi !== undefined) bass[s] = [root * Math.pow(2, semi / 12), def.bassDur];
    }
    const lead = new Array(STEPS).fill(null);
    for (const [s, name, len] of bar.lead || []) lead[s] = [hz(name), len * step];
    return { arp: bar.arp.map(hz), pad: bar.pad.map(hz), bass, lead };
  });
  return { ...def, step, bars };
}

const TRACKS = {};
for (const def of DEFS) TRACKS[def.id] = makeTrack(def);

export const LOOP_IDS = DEFS.map((d) => d.id);
export const NIGHT_DUSK = 0.58; // dusk level where the midnight loop takes over

// Pick the loop that fits the mode, course and time of day.
//   - Once night falls on the road, every mode and course gets 'midnight'.
//   - Sprint and GT Race get the fast 'drive' loop.
//   - Desert Dusk gets 'drive' in the other modes; Frozen Tundra gets the
//     slow 'midnight' loop.
//   - Sunset Hills, Forest Road and the garage get 'cruise'.
export function pickTrack({ mode = 'goal', course = 'hills', dusk = 0 } = {}) {
  if (dusk >= NIGHT_DUSK) return 'midnight';
  if (mode === 'race' || mode === 'sprint') return 'drive';
  if (course === 'desert') return 'drive';
  if (course === 'tundra') return 'midnight';
  return 'cruise';
}

export function createMusic(ctx, out) {
  const bus = ctx.createGain();
  bus.gain.value = 0.85;
  bus.connect(out);

  // Tempo-synced echo for the arpeggio and lead: dotted eighth notes that
  // fade. The delay time and echo level follow the loop in play.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = TRACKS.cruise.step * TRACKS.cruise.echoSteps;
  const echo = ctx.createGain();
  echo.gain.value = TRACKS.cruise.echoLevel;
  const echoLp = ctx.createBiquadFilter();
  echoLp.type = 'lowpass';
  echoLp.frequency.value = TRACKS.cruise.echoLp;`)],
  [fix(`  // Kick: a sine that falls fast from 135 Hz to 46 Hz.
  function kick(when) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(135, when);
    o.frequency.exponentialRampToValueAtTime(46, when + 0.12);
    const g = ctx.createGain();
    envelope(g, when, 0.006, 0.8, 0.26);
    o.connect(g).connect(bus);
    o.start(when);
    o.stop(when + 0.3);
  }

  // Snare: a bright noise burst with a short low knock under it.
  function snare(when) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    const g = ctx.createGain();
    envelope(g, when, 0.004, 0.26, 0.15);`), fix(`  // Kick: a sine that falls fast from kickFrom to kickTo.
  function kick(when, t) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(t.kickFrom, when);
    o.frequency.exponentialRampToValueAtTime(t.kickTo, when + 0.12);
    const g = ctx.createGain();
    envelope(g, when, 0.006, t.kickLevel, t.kickDur);
    o.connect(g).connect(bus);
    o.start(when);
    o.stop(when + t.kickDur + 0.04);
  }

  // Snare: a bright noise burst with a short low knock under it.
  function snare(when, t) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    const g = ctx.createGain();
    envelope(g, when, 0.004, t.snareLevel, 0.15);`)],
  [fix(`    envelope(og, when, 0.004, 0.16, 0.1);
    o.connect(og).connect(bus);
    o.start(when);
    o.stop(when + 0.14);
  }

  // Hi-hat: a thin band of high noise.
  function hat(when, level) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    envelope(g, when, 0.003, level, 0.045);
    src.connect(hp).connect(g).connect(bus);
    src.start(when, 0.1);
    src.stop(when + 0.07);
  }

  // Bass: a saw through a low-pass filter that closes as the note rings.
  function bass(when, freq) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 4;
    lp.frequency.setValueAtTime(620, when);
    lp.frequency.exponentialRampToValueAtTime(180, when + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.26, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.24);
    o.connect(lp).connect(g).connect(bus);
    o.start(when);
    o.stop(when + 0.27);
  }

  // Arpeggio: a short triangle pluck, with part of it sent to the echo.
  function pluck(when, freq, send) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    envelope(g, when, 0.004, 0.12, 0.2);
    o.connect(g);
    g.connect(bus);
    if (send) {
      const sg = ctx.createGain();
      sg.gain.value = send;
      g.connect(sg).connect(delay);
    }
    o.start(when);
    o.stop(when + 0.24);
  }

  // Pad: a soft detuned saw chord that swells in under the bar.
  function pad(when, freqs) {
    const hold = STEP * STEPS - 0.3;
    for (const f of freqs) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 760;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.032, when + 0.5);
        g.gain.setValueAtTime(0.032, when + hold);`), fix(`    envelope(og, when, 0.004, t.snareLevel * 0.62, 0.1);
    o.connect(og).connect(bus);
    o.start(when);
    o.stop(when + 0.14);
  }

  // Hi-hat: a thin band of high noise. An open hat rings a little longer.
  function hat(when, level, decay) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    envelope(g, when, 0.003, level, decay);
    src.connect(hp).connect(g).connect(bus);
    src.start(when, 0.1);
    src.stop(when + decay + 0.03);
  }

  // Bass: a wave through a low-pass filter that closes as the note rings.
  function bass(when, freq, dur, t) {
    const o = ctx.createOscillator();
    o.type = t.bassWave;
    o.frequency.value = freq;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = t.bassQ;
    lp.frequency.setValueAtTime(t.bassCut[0], when);
    lp.frequency.exponentialRampToValueAtTime(t.bassCut[1], when + Math.min(0.2, dur));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(t.bassLevel, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(lp).connect(g).connect(bus);
    o.start(when);
    o.stop(when + dur + 0.03);
  }

  // Arpeggio: a short pluck, with part of it sent to the echo. Some loops
  // soften the wave with a low-pass filter.
  function pluck(when, freq, t) {
    const o = ctx.createOscillator();
    o.type = t.arpWave;
    o.frequency.value = freq;
    const g = ctx.createGain();
    envelope(g, when, 0.004, t.arpLevel, t.arpDur);
    let node = o;
    if (t.arpCut) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = t.arpCut;
      lp.Q.value = 1;
      node.connect(lp);
      node = lp;
    }
    node.connect(g);
    g.connect(bus);
    if (t.arpSend) {
      const sg = ctx.createGain();
      sg.gain.value = t.arpSend;
      g.connect(sg).connect(delay);
    }
    o.start(when);
    o.stop(when + t.arpDur + 0.04);
  }

  // Lead: a longer note over the bar, with a soft filter and a little echo.
  function lead(when, freq, dur, t) {
    if (!t.leadLevel) return;
    const o = ctx.createOscillator();
    o.type = t.leadWave;
    o.frequency.setValueAtTime(freq * 0.995, when);
    o.frequency.linearRampToValueAtTime(freq, when + 0.05);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = t.leadCut;
    lp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(t.leadLevel, when + 0.02);
    g.gain.exponentialRampToValueAtTime(t.leadLevel * 0.6, when + Math.min(0.18, dur * 0.5));
    g.gain.setValueAtTime(t.leadLevel * 0.6, when + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.12);
    o.connect(lp).connect(g);
    g.connect(bus);
    if (t.leadSend) {
      const sg = ctx.createGain();
      sg.gain.value = t.leadSend;
      g.connect(sg).connect(delay);
    }
    o.start(when);
    o.stop(when + dur + 0.15);
  }

  // Pad: a soft detuned wave chord that swells in under the bar.
  function pad(when, freqs, t) {
    const hold = t.step * STEPS - 0.3;
    for (const f of freqs) {
      for (const det of [-t.padDetune, t.padDetune]) {
        const o = ctx.createOscillator();
        o.type = t.padWave;
        o.frequency.value = f;
        o.detune.value = det;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = t.padCut;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(t.padLevel, when + 0.5);
        g.gain.setValueAtTime(t.padLevel, when + hold);`)],
  ]
);
