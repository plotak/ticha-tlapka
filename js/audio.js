/* Tichá tlapka – zvuky syntetizované přes WebAudio (žádné soubory) */
(function () {
  'use strict';
  const TT = (window.TT = window.TT || {});
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('tt.muted') === '1'; } catch (e) { /* nic */ }

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(type, f0, f1, dur, vol, delay) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, ftype, f0, f1, delay, q) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + (delay || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = ftype; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.05);
  }
  function meow(pitch, len, delay) {
    const c = ac(); if (!c) return;
    pitch = pitch || 1; len = len || 0.5;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator(); o.type = 'sawtooth';
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 6; lg.gain.value = 12 * pitch;
    lfo.connect(lg); lg.connect(o.frequency);
    o.frequency.setValueAtTime(420 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(760 * pitch, t + len * 0.3);
    o.frequency.exponentialRampToValueAtTime(480 * pitch, t + len);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(700 * pitch, t);
    f.frequency.exponentialRampToValueAtTime(1900 * pitch, t + len * 0.35);
    f.frequency.exponentialRampToValueAtTime(800 * pitch, t + len);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.05);
    g.gain.setValueAtTime(0.32, t + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); o.stop(t + len + 0.05); lfo.start(t); lfo.stop(t + len + 0.05);
  }
  function purr(dur) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
    const g = c.createGain(); g.gain.value = 0;
    const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 24;
    const lg = c.createGain(); lg.gain.value = 0.35;
    lfo.connect(lg); lg.connect(g.gain);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.9, t + 0.1); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(env); env.connect(master);
    src.start(t); src.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
  }

  const pitchOf = (kind) => (TT.Art && TT.Art.CATS[kind] ? TT.Art.CATS[kind].pitch : 1);

  const SND = {
    click() { tone('triangle', 660, 880, 0.06, 0.12); },
    plan() { tone('sine', 520, 700, 0.07, 0.12); },
    undo() { tone('sine', 600, 380, 0.08, 0.1); },
    lock() { tone('triangle', 520, 780, 0.1, 0.16); tone('triangle', 780, 1040, 0.1, 0.12, 0.09); },
    tap() { tone('sine', 240, 120, 0.09, 0.18); },
    pop() { tone('sine', 500, 1000, 0.1, 0.15); },
    crunch() { noise(0.1, 0.3, 'bandpass', 2600, 1400, 0, 2); noise(0.08, 0.22, 'bandpass', 2000, 1100, 0.07, 2); tone('sine', 880, 1320, 0.08, 0.08, 0.02); },
    bonk() { tone('sine', 240, 70, 0.3, 0.45); noise(0.08, 0.12, 'lowpass', 900, 300); },
    whoosh() { noise(0.28, 0.16, 'bandpass', 500, 2600, 0, 1.5); },
    hiss() { noise(0.5, 0.18, 'highpass', 3500, 6000); },
    meow(kind, p) { meow(pitchOf(kind) * (p || 1), 0.5); },
    laugh(kind) { const p = pitchOf(kind) * 1.25; meow(p, 0.14); meow(p * 1.05, 0.14, 0.17); meow(p * 1.1, 0.16, 0.34); },
    purr() { purr(1.1); },
    zap() { tone('sawtooth', 1900, 140, 0.45, 0.16); tone('square', 950, 70, 0.45, 0.06); },
    vacuum() { noise(0.7, 0.14, 'bandpass', 500, 700, 0, 3); tone('sawtooth', 110, 95, 0.7, 0.05); },
    ritual() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, null, 0.35, 0.13, i * 0.12)); tone('sine', 130, 90, 1.2, 0.12); },
    item() { [784, 988, 1319].forEach((f, i) => tone('triangle', f, null, 0.18, 0.12, i * 0.07)); },
    tick() { tone('square', 1300, null, 0.03, 0.05); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, null, 0.3, 0.15, i * 0.11)); },
    lose() { [523, 440, 349, 262].forEach((f, i) => tone('triangle', f, null, 0.3, 0.12, i * 0.14)); },
    start() { [392, 523, 659].forEach((f, i) => tone('triangle', f, null, 0.2, 0.12, i * 0.09)); },
    bulb() { tone('sine', 1200, 1800, 0.12, 0.12); tone('sine', 1800, 1200, 0.15, 0.08, 0.12); },
    // Noční loupež
    creak() { tone('sawtooth', 180, 120, 0.35, 0.08); tone('square', 95, 140, 0.3, 0.04, 0.05); noise(0.3, 0.05, 'bandpass', 900, 500, 0, 6); },
    rattle() { for (let i = 0; i < 4; i++) noise(0.06, 0.22, 'bandpass', 2200, 1800, i * 0.07, 4); tone('square', 160, 90, 0.25, 0.06); },
    clink() { tone('triangle', 1700, 1500, 0.08, 0.08); },
    beep() { tone('square', 1046, null, 0.07, 0.06); },
    unlock() { tone('triangle', 784, null, 0.1, 0.12); tone('triangle', 1175, null, 0.14, 0.12, 0.09); noise(0.05, 0.12, 'highpass', 3000, null, 0.02); },
    fridge() { noise(0.5, 0.1, 'lowpass', 400, 200); tone('sine', 120, 120, 0.8, 0.05); tone('triangle', 660, 990, 0.2, 0.1, 0.1); },
    crash() { noise(0.35, 0.3, 'highpass', 2500, 6000); [2400, 3100, 1900].forEach((f, i) => tone('triangle', f, f * 0.8, 0.15, 0.08, i * 0.05)); },
    mumble() { tone('sine', 140, 110, 0.5, 0.18); tone('sine', 180, 130, 0.4, 0.1, 0.35); },
    rustle() { noise(0.6, 0.08, 'bandpass', 1500, 900, 0, 0.8); },
    alarm() { for (let i = 0; i < 6; i++) tone('square', 1400, null, 0.08, 0.08, i * 0.16); },
    caught() { tone('sawtooth', 300, 150, 0.5, 0.14); noise(0.3, 0.1, 'lowpass', 800, 300); },
    sniff() { noise(0.12, 0.12, 'highpass', 2500, null); noise(0.12, 0.12, 'highpass', 2500, null, 0.16); },
  };

  TT.Sound = {
    play(name, a, b) { if (muted) return; try { SND[name] && SND[name](a, b); } catch (e) { /* zvuk není kritický */ } },
    unlock() { ac(); },
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem('tt.muted', muted ? '1' : '0'); } catch (e) { /* nic */ } return muted; },
  };
})();
