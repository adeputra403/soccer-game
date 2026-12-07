// All sound is synthesised with WebAudio: no audio files, no network, nothing
// to download. Every method is safe to call before the context exists (the
// first user gesture unlocks it) and safe when audio is unavailable at all.

export function createAudio() {
  let context = null;
  let master = null;
  let crowdGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      crowdGain = context.createGain();
      crowdGain.gain.value = 0.0;
      crowdGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function resume() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freqFrom, freqTo, duration, type, volume, when = 0) {
    if (!ensure()) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, volume, filterFreq, when = 0) {
    if (!ensure()) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + duration + 0.02);
  }

  /** The thump of a kick: a low sine dropping fast, plus a short noise burst. */
  function playThump(power) {
    const strong = power > 0.6;
    tone(strong ? 110 : 130, 55, 0.09, 'sine', strong ? 0.5 : 0.3);
    noise(0.05, strong ? 0.25 : 0.14, 900);
  }

  /** A referee whistle: a square wave with vibrato. times: how many blasts. */
  function playWhistle(times) {
    if (!ensure()) return;
    for (let blast = 0; blast < times; blast += 1) {
      const t0 = context.currentTime + blast * 0.45;
      const osc = context.createOscillator();
      const gain = context.createGain();
      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = 2200;
      lfo.type = 'sine';
      lfo.frequency.value = 28;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
      gain.gain.setValueAtTime(0.22, t0 + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.4);
      lfo.start(t0);
      lfo.stop(t0 + 0.4);
    }
  }

  /** A goal cheer: filtered white noise swelling up and falling over ~2 seconds. */
  function playCheer() {
    noise(2.0, 0.5, 1100);
    noise(1.2, 0.3, 2400, 0.1);
    tone(392, 392, 0.5, 'triangle', 0.08, 0.05);
    tone(523, 523, 0.5, 'triangle', 0.08, 0.12);
  }

  /** Applause after a goal: repeated short noise bursts, fading over ~2.5 s. */
  function playApplause() {
    for (let i = 0; i < 14; i += 1) {
      noise(0.07, 0.22 * (1 - i / 18), 1800 + Math.random() * 1200, i * 0.16);
    }
  }

  /** The tick of the clock in the last ten seconds. */
  function playTick() {
    tone(1500, 1500, 0.05, 'square', 0.12);
  }

  /** A keeper's save: a dull thud. */
  function playSave() {
    tone(90, 45, 0.14, 'sine', 0.45);
    noise(0.08, 0.2, 500);
  }

  /** One firework pop: a short noise burst and a falling sine. */
  function playFireworkPop() {
    noise(0.25, 0.3, 3000);
    tone(600, 120, 0.3, 'sine', 0.2);
  }

  /** A soft UI click for buttons and menus. */
  function playClick() {
    tone(700, 700, 0.05, 'triangle', 0.15);
  }

  /** The crowd's background murmur follows the excitement level, 0 to 1. */
  function setCrowd(level) {
    if (!ensure() || !crowdGain) return;
    crowdGain.gain.setTargetAtTime(0.02 + level * 0.06, context.currentTime, 0.4);
  }

  return { resume, playThump, playWhistle, playCheer, playApplause, playTick, playSave, playFireworkPop, playClick, setCrowd };
}
