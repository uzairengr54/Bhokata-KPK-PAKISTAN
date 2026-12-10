// Fully procedural sound — no asset files needed.
export class GameAudio {
  constructor() { this.ctx = null; this.enabled = true; this.master = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.enabled ? 0.8 : 0; this.master.connect(ctx.destination);
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5; this._brown = this._brown || new Float32Array(d.length); this._brown[i] = last * 3.5; }
    this.noiseBuf = noiseBuf;
    const brown = ctx.createBuffer(1, d.length, ctx.sampleRate); brown.getChannelData(0).set(this._brown); this.brownBuf = brown;
    const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    // wind
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 500; this.windF.Q.value = 0.7;
    this.windG = ctx.createGain(); this.windG.gain.value = 0.15;
    loop(noiseBuf).connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.master);
    // city hum
    const hum = ctx.createBiquadFilter(); hum.type = 'lowpass'; hum.frequency.value = 380; const hg = ctx.createGain(); hg.gain.value = 0.35;
    loop(brown).connect(hum); hum.connect(hg); hg.connect(this.master);
    // kite flutter
    this.flutF = ctx.createBiquadFilter(); this.flutF.type = 'highpass'; this.flutF.frequency.value = 2500;
    this.flutG = ctx.createGain(); this.flutG.gain.value = 0;
    this.flutLFO = ctx.createOscillator(); this.flutLFO.frequency.value = 14; const lg = ctx.createGain(); lg.gain.value = 0.5; this.flutLFO.connect(lg);
    const am = ctx.createGain(); am.gain.value = 0.5; lg.connect(am.gain); this.flutLFO.start();
    loop(noiseBuf).connect(this.flutF); this.flutF.connect(am); am.connect(this.flutG); this.flutG.connect(this.master);
    // string zing
    this.zingO = ctx.createOscillator(); this.zingO.type = 'sawtooth'; this.zingO.frequency.value = 900;
    this.zingF = ctx.createBiquadFilter(); this.zingF.type = 'bandpass'; this.zingF.Q.value = 12; this.zingF.frequency.value = 1800;
    this.zingG = ctx.createGain(); this.zingG.gain.value = 0;
    this.zingO.connect(this.zingF); this.zingF.connect(this.zingG); this.zingG.connect(this.master); this.zingO.start();
  }
  setEnabled(on) { this.enabled = on; if (this.master) this.master.gain.value = on ? 0.8 : 0; if (!on) window.speechSynthesis && window.speechSynthesis.cancel(); }
  update(windKmh, kiteSpeed, pulling, sawing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windG.gain.setTargetAtTime(0.06 + windKmh / 120, t, 0.3);
    this.windF.frequency.setTargetAtTime(350 + windKmh * 20, t, 0.3);
    this.flutG.gain.setTargetAtTime(Math.min(0.09, kiteSpeed * 0.006), t, 0.2);
    this.zingG.gain.setTargetAtTime(sawing ? 0.05 : pulling ? 0.015 : 0, t, 0.05);
    this.zingO.frequency.setTargetAtTime(700 + (sawing ? 900 + Math.random() * 500 : 0), t, 0.03);
  }
  _burst(dur, freq, q, gain, type = 'bandpass') {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  _thump(freq, dur, gain, delay = 0) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq * 2.2, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  snap() { this._burst(0.25, 4500, 1.2, 0.5, 'highpass'); this._thump(300, 0.15, 0.3); }
  dhol() { [0, 0.16, 0.32, 0.48].forEach((d, i) => { this._thump(i % 2 ? 110 : 85, 0.28, 0.6, d); this._burst(0.08, 2200, 1, 0.12, 'bandpass'); }); }
  lose() { this._thump(90, 0.5, 0.5); this._thump(60, 0.7, 0.5, 0.18); }
  click() { this._burst(0.04, 3000, 2, 0.18); }
  spark() { this._burst(0.06, 6000, 3, 0.1, 'highpass'); }
  speak(text) {
    if (!this.enabled || !('speechSynthesis' in window)) return;
    try { const u = new SpeechSynthesisUtterance(text); u.rate = 0.9; u.pitch = 1.1; u.volume = 0.9; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) { /* ignore */ }
  }
}
