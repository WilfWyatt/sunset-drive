/* ------------------------------------------------------------------ */
/*  Music: one generated synthwave loop for the garage and the road    */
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
  echoLp.frequency.value = 1700;
  delay.connect(echoLp).connect(echo).connect(delay);
  delay.connect(bus);

  // One short noise buffer feeds the snare and the hats.
  const noiseLen = Math.floor(ctx.sampleRate * 0.3);
  const noise = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

  function envelope(g, when, attack, level, decay) {
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(level, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  }

  // Kick: a sine that falls fast from 135 Hz to 46 Hz.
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
    envelope(g, when, 0.004, 0.26, 0.15);
    src.connect(hp).connect(g).connect(bus);
    src.start(when, 0);
    src.stop(when + 0.2);

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(190, when);
    o.frequency.exponentialRampToValueAtTime(120, when + 0.08);
    const og = ctx.createGain();
    envelope(og, when, 0.004, 0.16, 0.1);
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
        g.gain.setValueAtTime(0.032, when + hold);
        g.gain.exponentialRampToValueAtTime(0.0001, when + hold + 0.7);
        o.connect(lp).connect(g).connect(bus);
        o.start(when);
        o.stop(when + hold + 0.75);
      }
    }
  }

  // One sixteenth note of the loop: who plays on this step, and when.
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
    nextTime = ctx.currentTime + 0.08;
    fill();
    timer = setInterval(fill, 45);
  }

  function stop() {
    clearInterval(timer);
    timer = 0;
  }

  return { start, stop };
}
