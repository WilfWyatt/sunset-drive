/* ------------------------------------------------------------------ */
/*  Sound: engine, tyres, whooshes, crash, goal tones and music       */
/* ------------------------------------------------------------------ */

// All sounds are made in the browser with the Web Audio API. There are no
// sound files. The browser starts audio after the first tap or key press.
// Engine and effects share one gain node. The music has a second gain node
// of its own, so the Music level and the Music switch work apart from them.

import { createMusic } from './music.js';
import { settings, onSettingsChange } from './settings.js';

const MUTE_KEY = 'sunset-drive-muted-v1'; // local storage key for the mute setting
const MASTER_LEVEL = 0.9;
const MUSIC_TRIM = 1.5; // lifts the music above the engine at the same slider levels
const ENGINE_TRIM = 0.6; // holds the engine hum under the music

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    /* Storage is blocked, so start with sound on. */
    return false;
  }
}

function clampLevel(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
}

function noiseBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 0.8);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function createSound(initialVolume = 1) {
  const muteBtn = document.getElementById('mute');
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let noise = null;
  let eng = null;
  let squeal = null;
  let engineOn = false;
  let muted = readMuted();
  let level = clampLevel(initialVolume);
  let musicLevel = clampLevel(settings.musicVolume);
  let musicOn = settings.music !== false;
  let musicOut = null;
  let music = null;

  // Mute wins over both level sliders. The Music switch wins over its slider.
  const gainNow = () => (muted ? 0 : MASTER_LEVEL * level);
  const musicGainNow = () => (muted || !musicOn ? 0 : MASTER_LEVEL * MUSIC_TRIM * musicLevel);

  const showMute = () => muteBtn.setAttribute('aria-pressed', String(muted));
  showMute();
  muteBtn.addEventListener('click', toggle);

  // Build the audio graph on the first tap, click or key press.
  function ensure() {
    if (ctx) return true;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
    } catch {
      ctx = null;
      return false;
    }
    master = ctx.createGain();
    master.gain.value = gainNow();
    master.connect(ctx.destination);
    noise = noiseBuffer(ctx);

    // The synthwave loop starts with the rest of the sound and plays on.
    // A gentle limiter catches the tallest music peaks at a high Music level.
    musicOut = ctx.createGain();
    musicOut.gain.value = musicGainNow();
    if (ctx.createDynamicsCompressor) {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;
      musicOut.connect(limiter);
      limiter.connect(ctx.destination);
    } else {
      musicOut.connect(ctx.destination);
    }
    music = createMusic(ctx, musicOut);
    music.start();

    // Engine: a saw and a square an octave apart, through a low-pass filter.
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = 46;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 23;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.4;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 320;
    low.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    saw.connect(low);
    sub.connect(subGain).connect(low);
    low.connect(gain).connect(master);
    saw.start();
    sub.start();
    eng = { saw, sub, low, gain };

    // Tyre squeal: a thin band of high noise under a gain that follows the slide.
    const sq = ctx.createBufferSource();
    sq.buffer = noise;
    sq.loop = true;
    const sqBp = ctx.createBiquadFilter();
    sqBp.type = 'bandpass';
    sqBp.frequency.value = 1500;
    sqBp.Q.value = 3.5;
    const sqPeak = ctx.createBiquadFilter();
    sqPeak.type = 'peaking';
    sqPeak.frequency.value = 2600;
    sqPeak.Q.value = 2.5;
    sqPeak.gain.value = 6;
    const sqGain = ctx.createGain();
    sqGain.gain.value = 0;
    sq.connect(sqBp).connect(sqPeak).connect(sqGain).connect(master);
    sq.start();
    squeal = { bp: sqBp, gain: sqGain };
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  // Engine note: pitch and tone rise with speed. Gas adds a little more.
  function setEngine(on, pct, gas) {
    if (!ctx || !eng) return;
    const now = ctx.currentTime;
    if (on) {
      const p = Math.min(1, Math.max(0, pct));
      const f = 46 + 152 * p + (gas ? 9 : 0);
      eng.saw.frequency.setTargetAtTime(f, now, 0.05);
      eng.sub.frequency.setTargetAtTime(f * 0.5, now, 0.05);
      eng.low.frequency.setTargetAtTime(300 + 1500 * p + (gas ? 450 : 0), now, 0.06);
      eng.gain.gain.setTargetAtTime((0.04 + 0.06 * p + (gas ? 0.015 : 0)) * ENGINE_TRIM, now, 0.06);
    } else if (engineOn) {
      eng.gain.gain.setTargetAtTime(0, now, 0.08);
    }
    engineOn = on;
  }

  // Tyre squeal: amount runs 0 .. 1 and follows how hard the tyres slide.
  function setSlip(amount) {
    if (!ctx || !squeal) return;
    const a = Math.min(1, Math.max(0, amount));
    const now = ctx.currentTime;
    squeal.gain.gain.setTargetAtTime(0.2 * a * a, now, 0.05);
    squeal.bp.frequency.setTargetAtTime(1500 + 1000 * a, now, 0.08);
  }

  // A band of noise that sweeps up and back down: the sound of a car going by.
  function whoosh(dur, f0, f1, f2, level, q) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, now);
    bp.frequency.exponentialRampToValueAtTime(f1, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(f2, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(level, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp).connect(g).connect(master);
    src.start(now, Math.random() * 0.4);
    src.stop(now + dur + 0.03);
  }

  // A traffic car goes by: a short, soft whoosh.
  function pass() {
    whoosh(0.34, 360, 900, 320, 0.4, 0.8);
  }

  // A near miss: a longer, brighter whoosh.
  function nearMiss() {
    whoosh(0.5, 650, 3000, 900, 0.65, 1.3);
  }

  function tone(freq, at, dur, level, type = 'triangle') {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + dur + 0.03);
  }

  // Crash or barrier hit. level 1 is a full crash; a lower level is a lighter hit.
  function crash(level = 1) {
    if (!ctx || muted) return;
    const v = Math.max(0.1, Math.min(1, level));
    const now = ctx.currentTime;

    // Low thump: a sine that falls from 160 Hz to 38 Hz.
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(160, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.35);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.exponentialRampToValueAtTime(0.7 * v, now + 0.015);
    tg.gain.exponentialRampToValueAtTime(0.35 * v, now + 0.09);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    thump.connect(tg).connect(master);
    thump.start(now);
    thump.stop(now + 0.53);

    // Crunch: a noise burst with a falling low-pass filter.
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, now);
    lp.frequency.exponentialRampToValueAtTime(200, now + 0.45);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(0.6 * v, now + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.25 * v, now + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    src.connect(lp).connect(ng).connect(master);
    src.start(now, Math.random() * 0.2);
    src.stop(now + 0.53);
  }

  // Checkpoint gate: a bright two-note blip.
  function gate() {
    if (!ctx || muted) return;
    const now = ctx.currentTime + 0.01;
    tone(880, now, 0.14, 0.16);
    tone(1318.5, now + 0.07, 0.22, 0.16);
  }

  // Goal reached: a short rising chime.
  function goal() {
    if (!ctx || muted) return;
    const now = ctx.currentTime + 0.02;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => tone(f, now + i * 0.09, i === notes.length - 1 ? 0.45 : 0.22, 0.14));
  }

  // Time is up: a rising chord when the goal was reached, falling notes when not.
  function timeUp(reached) {
    if (!ctx || muted) return;
    const now = ctx.currentTime + 0.03;
    if (reached) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone(f, now + i * 0.1, i === notes.length - 1 ? 0.7 : 0.3, 0.13));
      tone(261.63, now, 0.8, 0.08, 'sine');
    } else {
      tone(392, now, 0.34, 0.13);
      tone(329.63, now + 0.2, 0.36, 0.13);
      tone(261.63, now + 0.42, 0.62, 0.14);
    }
  }

  function applyGain() {
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(gainNow(), now, 0.02);
    if (musicOut) musicOut.gain.setTargetAtTime(musicGainNow(), now, 0.03);
  }

  function setMuted(v) {
    const m = Boolean(v);
    if (m === muted) return;
    muted = m;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      /* The mute button still works without storage. */
    }
    applyGain();
    showMute();
  }

  function toggle() {
    setMuted(!muted);
  }

  // Sound level runs 0 .. 1 and scales the engine and effects.
  function setVolume(v) {
    level = clampLevel(v);
    applyGain();
  }

  // Music level runs 0 .. 1 and scales the music only.
  function setMusicVolume(v) {
    musicLevel = clampLevel(v);
    applyGain();
  }

  // The Music switch turns the music off and on without touching the effects.
  function setMusicOn(v) {
    musicOn = Boolean(v);
    applyGain();
  }

  // The options panel reports each change; keep the music in step with it.
  onSettingsChange((s, key) => {
    if (key === 'music') setMusicOn(s.music);
    else if (key === 'musicVolume') setMusicVolume(s.musicVolume);
  });

  // Phone browsers pause audio in the background. Resume on the next touch or key.
  const wake = () => {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  };
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake);

  return {
    unlock,
    setEngine,
    setSlip,
    pass,
    nearMiss,
    crash,
    gate,
    goal,
    timeUp,
    toggle,
    setMuted,
    setVolume,
    getVolume: () => level,
    setMusicVolume,
    getMusicVolume: () => musicLevel,
    setMusicOn,
    isMusicOn: () => musicOn,
    isMuted: () => muted,
    // True when the context exists but the browser still blocks it.
    isBlocked: () => Boolean(ctx) && ctx.state !== 'running',
  };
}
