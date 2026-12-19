// Procedural WebAudio: engine hum follows throttle, ring chimes, landing thump,
// crash noise, and a soft sunset pad. Starts only after a user gesture.
export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, engineFilter = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    // gentle pad: two detuned sines on a slow chord
    const padGain = ctx.createGain();
    padGain.gain.value = 0.018;
    padGain.connect(ctx.destination);
    for (const f of [196, 246.9, 293.7]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(padGain);
      o.start();
    }
    return true;
  }

  function setEngine(throttle, speed) {
    if (!ctx || !engineOsc) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(55 + throttle * 95 + speed * 0.35, t, 0.08);
    engineFilter.frequency.setTargetAtTime(300 + throttle * 700, t, 0.1);
    engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + throttle * 0.05, t, 0.1);
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, gain) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(ctx.destination);
    src.start(t);
  }

  return {
    ensure,
    setEngine,
    ringChime() { tone(880, 0.22); tone(1318, 0.3, 'sine', 0.1, 0.07); },
    finalChime() { tone(660, 0.2); tone(880, 0.2, 'sine', 0.11, 0.08); tone(1320, 0.4, 'sine', 0.11, 0.16); },
    thump() { tone(72, 0.25, 'sine', 0.3); noiseBurst(0.12, 0.08); },
    crash() { noiseBurst(0.7, 0.3); tone(55, 0.6, 'triangle', 0.22); },
    toggleMute() { muted = !muted; if (engineGain && ctx) engineGain.gain.setTargetAtTime(muted ? 0 : 0.05, ctx.currentTime, 0.05); return muted; },
    get muted() { return muted; },
  };
}
