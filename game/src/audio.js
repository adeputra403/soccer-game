// Liga Senja — every sound is synthesised with WebAudio: no audio files, no
// network. The context starts on the first user gesture; screenshots stay silent.
import { createRandom } from './random.js';

const NOISE_SEED = 20261207;

export function createAudio() {
  const random = createRandom(NOISE_SEED);
  let context = null;
  let noiseBuffer = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      const length = context.sampleRate * 2;
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = random.next() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function noiseSource() {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    return source;
  }

  function envelope(gain, peak, attack, decay) {
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    enabled() {
      return context !== null;
    },
    /** A kick: a low sine thump plus a short noise burst. Harder kicks go lower. */
    playKick(power) {
      const ctx = ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(power > 650 ? 110 : 150, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
      const gain = ctx.createGain();
      envelope(gain, power > 650 ? 0.5 : 0.3, 0.005, 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      const burst = noiseSource();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const burstGain = ctx.createGain();
      envelope(burstGain, 0.18, 0.003, 0.05);
      burst.connect(filter).connect(burstGain).connect(ctx.destination);
      burst.start(now);
      burst.stop(now + 0.06);
    },
    /** A whistle: a bright square tone with vibrato. `times` blows, 1 or 3. */
    playWhistle(times) {
      const ctx = ensure();
      if (!ctx) return;
      for (let blow = 0; blow < times; blow += 1) {
        const start = ctx.currentTime + blow * 0.45;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 2150;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 28;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 90;
        lfo.connect(lfoGain).connect(osc.frequency);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
        gain.gain.setValueAtTime(0.16, start + 0.28);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
        lfo.start(start);
        lfo.stop(start + 0.4);
      }
    },
    /** The crowd roars when the ball crosses the line: filtered noise swelling up. */
    playGoalCheer() {
      const ctx = ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const cheer = noiseSource();
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 800;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.55, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      cheer.connect(filter).connect(gain).connect(ctx.destination);
      cheer.start(now);
      cheer.stop(now + 2.3);
    },
    /** Applause after a goal: repeated short bursts, fading over a few seconds. */
    playApplause() {
      const ctx = ensure();
      if (!ctx) return;
      for (let clap = 0; clap < 14; clap += 1) {
        const start = ctx.currentTime + 0.15 + clap * 0.16 + random.next() * 0.05;
        const burst = noiseSource();
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1200;
        const gain = ctx.createGain();
        const peak = 0.22 * (1 - clap / 18);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.02), start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
        burst.connect(filter).connect(gain).connect(ctx.destination);
        burst.start(start);
        burst.stop(start + 0.09);
      }
    },
    /** A firework pop: a noise crack plus a falling sine. */
    playFireworkPop() {
      const ctx = ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const burst = noiseSource();
      const gain = ctx.createGain();
      envelope(gain, 0.3, 0.004, 0.25);
      burst.connect(gain).connect(ctx.destination);
      burst.start(now);
      burst.stop(now + 0.3);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.4);
      const oscGain = ctx.createGain();
      envelope(oscGain, 0.2, 0.01, 0.4);
      osc.connect(oscGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    },
    /** A quiet tick for the last ten seconds of the match. */
    playTick() {
      const ctx = ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 950;
      const gain = ctx.createGain();
      envelope(gain, 0.12, 0.002, 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    },
    /** A goalkeeper's save: a dull thud. */
    playSave() {
      const ctx = ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.1);
      const gain = ctx.createGain();
      envelope(gain, 0.35, 0.005, 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    },
  };
}
