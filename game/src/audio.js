// Synthesised sound: no audio files, everything is WebAudio oscillators and
// filtered noise, so the game ships zero assets and works offline.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowd = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      // A looping crowd bed: brown-ish noise through a low-pass, kept quiet.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      crowd = { gain, src };
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch { /* audio is decoration, never fatal */ }
  }

  function noiseBurst(dur, vol, freq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq || 900;
      const gain = ac.createGain();
      gain.gain.value = vol || 0.2;
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
    } catch { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (crowd) crowd.gain.gain.value = muted ? 0 : 0.05; return muted; },
    kick(power) { noiseBurst(0.09, 0.12 + power * 0.25, 300); tone(140, 0.08, 'triangle', 0.1, 60); },
    whistle(long) {
      tone(2200, long ? 0.5 : 0.18, 'square', 0.05);
      setTimeout(() => tone(2200, long ? 0.5 : 0.18, 'square', 0.05), long ? 120 : 0);
    },
    goal() {
      // Goal horn + crowd swell.
      tone(392, 0.7, 'sawtooth', 0.09, 392);
      tone(523, 0.7, 'sawtooth', 0.07, 523);
      if (crowd) {
        crowd.gain.gain.setTargetAtTime(muted ? 0 : 0.22, ctx.currentTime, 0.1);
        setTimeout(() => { if (crowd) crowd.gain.gain.setTargetAtTime(muted ? 0 : 0.05, ctx.currentTime, 0.8); }, 1600);
      }
    },
    pass() { tone(520, 0.06, 'sine', 0.06, 700); },
    tackle() { noiseBurst(0.12, 0.15, 500); },
    click() { tone(880, 0.05, 'sine', 0.06); },
  };
}
