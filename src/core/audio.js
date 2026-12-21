import { clamp } from './util.js'

/** Everything is synthesised: no assets, instant load. */
export class Audio {
  constructor() {
    this.ctx = null; this.vol = 0.8; this.mvol = 0.5; this.loops = {}
    try { this.init() } catch { this.ctx = null }
  }
  init() {
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' })
    this.master = c.createGain(); this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.master.connect(this.comp).connect(c.destination)
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master)
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n
    // short bright room for musical one-shots
    const ir = c.createBuffer(2, c.sampleRate * 1.4, c.sampleRate); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2 }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.25; this.rev.connect(rg).connect(this.master)
    this.loop('wind', 'bandpass', 420, 0.7); this.loop('rush', 'bandpass', 900, 0.4); this.loop('city', 'lowpass', 260, 0.3); this.loop('jet', 'highpass', 1500, 0.5); this.loop('foam', 'bandpass', 2600, 1.2); this.loop('roll', 'bandpass', 700, 1.6); this.loop('slide', 'bandpass', 1900, 3)
    this.setVol(this.vol, this.mvol)
  }
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); if (this.ctx && !this.musicOn) { this.musicOn = true; this.step = 0; this.next = this.ctx.currentTime + 0.2; this.timer = setInterval(() => this.music(), 60) } }
  setVol(v, m) { this.vol = v; this.mvol = m; if (this.ctx) { this.sfx.gain.value = v; this.mus.gain.value = m * 0.55 } }
  pause(p) { if (this.ctx) this.master.gain.setTargetAtTime(p ? 0.25 : 1, this.ctx.currentTime, 0.1) }
  loop(name, type, f, q) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(0, Math.random()); this.loops[name] = { g, b } }
  set(name, vol, freq) { const l = this.loops[name]; if (!l) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(vol, t, 0.05); if (freq) l.b.frequency.setTargetAtTime(freq, t, 0.06) }
  tone(f0, f1, dur, vol, type = 'sine', delay = 0, dest = this.sfx) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02); return g }
  hit(freq, q, dur, vol, type = 'bandpass', delay = 0, dest = this.sfx) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * 1.5, dur + 0.05) }
  play(n, k = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const T = (...a) => this.tone(...a), H = (...a) => this.hit(...a), r = 0.92 + Math.random() * 0.16
    switch (n) {
      case 'step': H(320 * r, 1.2, 0.07, 0.3 * k); break
      case 'wallstep': H(520 * r, 1.5, 0.06, 0.22); break
      case 'thump': T(130 * r, 45, 0.18, 0.55 * k); H(400, 0.8, 0.12, 0.45 * k); break
      case 'push': H(700 * r, 0.7, 0.16, 0.3); T(190, 320, 0.12, 0.12, 'triangle'); break
      case 'click': H(3200, 4, 0.04, 0.6); T(1900, 1300, 0.05, 0.16, 'square'); break
      case 'ratchet': H(4200 * r, 6, 0.025, 0.45); break
      case 'rope': H(900 * r, 2, 0.07, 0.25); break
      case 'creak': { const f = 170 * r; for (let i = 0; i < 5; i++) T(f * (1 + i * 0.05), f * (0.9 + i * 0.07), 0.07, 0.13 * k, 'sawtooth', i * 0.055) } break
      case 'ok': T(660, 660, 0.12, 0.18, 'triangle'); T(990, 990, 0.2, 0.16, 'triangle', 0.08); break
      case 'fail': T(260, 180, 0.2, 0.2, 'triangle'); T(200, 130, 0.3, 0.2, 'triangle', 0.14); break
      case 'ding': [1046, 1318, 1568].forEach((f, i) => { const g = T(f, f, 0.55, 0.13, 'sine', i * 0.055); g.connect(this.rev); T(f * 2.01, f * 2, 0.2, 0.035, 'sine', i * 0.055) }); break
      case 'wash': [784, 1175].forEach((f, i) => T(f, f, 0.3, 0.12, 'sine', i * 0.07).connect(this.rev)); break
      case 'fanfare': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => T(f, f, 0.42, 0.14, 'triangle', i * 0.095).connect(this.rev)); break
      case 'snap': H(1800, 0.7, 0.12, 0.9); T(500, 70, 0.22, 0.5, 'sawtooth'); break
      case 'splat': T(95, 28, 0.45, 0.95); H(240, 0.6, 0.35, 0.9, 'lowpass'); H(1300, 0.7, 0.14, 0.4); for (let i = 0; i < 6; i++) H(1500 + Math.random() * 2500, 5, 0.05, 0.16, 'bandpass', 0.15 + Math.random() * 0.5); break
      case 'boing': T(150, 460, 0.32, 0.4, 'triangle'); T(300, 900, 0.28, 0.12, 'sine', 0.02); break
      case 'tweet': for (let i = 0; i < 5; i++) T(2300 + Math.random() * 900, 3100, 0.07, 0.06, 'sine', i * 0.16); break
      case 'lift': T(880, 880, 0.5, 0.14).connect(this.rev); T(698, 698, 0.7, 0.14, 'sine', 0.22).connect(this.rev); break
      case 'flap': for (let i = 0; i < 9; i++) H(800, 1, 0.05, 0.22, 'bandpass', i * 0.06); break
      case 'whoosh': H(600, 0.5, 0.5, 0.35); break
      case 'horn': T(392, 390, 0.5, 0.13, 'sawtooth'); T(494, 492, 0.5, 0.13, 'sawtooth'); break
      case 'squeak': T(1500 * r, 2100 * r, 0.09, 0.035 * k, 'sine'); break
      case 'coin': T(1200, 1200, 0.06, 0.08, 'square'); T(1600, 1600, 0.16, 0.08, 'square', 0.06); break
      case 'scream': this.scream(k); break
    }
  }
  scream(dur = 2) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain(); this.stopScream()
    o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.linearRampToValueAtTime(560, t + 0.25); o.frequency.linearRampToValueAtTime(330, t + dur + 1.5)
    v.frequency.value = 7.5; vg.gain.value = 24; v.connect(vg).connect(o.frequency)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.08)
    for (const [f, q, a] of [[820, 7, 1], [1250, 9, 0.7], [2700, 9, 0.28]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const h = c.createGain(); h.gain.value = a; o.connect(b).connect(h).connect(g) }
    g.connect(this.sfx); g.connect(this.rev); o.start(); v.start(); this.sc = { o, v, g }
  }
  stopScream() { if (!this.sc) return; const t = this.ctx.currentTime, { o, v, g } = this.sc; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.02); o.stop(t + 0.15); v.stop(t + 0.15); this.sc = null }

  // ---- a lazy sunny groove, 92 bpm
  music() {
    const c = this.ctx; if (c.state !== 'running') return
    const six = 60 / 92 / 4, ch = [[57, 60, 64, 67, 71], [62, 65, 69, 72, 76], [55, 59, 62, 65, 69], [60, 64, 67, 71, 74]], F = (m) => 440 * 2 ** ((m - 69) / 12)
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05
    while (this.next < c.currentTime + 0.25) {
      const s = this.step % 16, bar = Math.floor(this.step / 16), C = ch[bar % 4], d = Math.max(0, this.next - c.currentTime) + (s % 2 ? six * 0.22 : 0), D = this.mus, sec = Math.floor(bar / 8) % 4
      if (s === 0 || s === 7 || (s === 10 && bar % 2)) this.tone(F(C[0] - 24), F(C[0] - 24), 0.34, 0.42, 'triangle', d, D)
      if (s === 3 || s === 6 || s === 11) for (const m of C.slice(1)) this.tone(F(m), F(m) * 0.998, 0.26, 0.055, 'triangle', d, D)
      if (sec !== 0) { if (s === 0 || s === 8 || s === 10) this.tone(120, 42, 0.16, 0.55, 'sine', d, D); if (s === 4 || s === 12) { this.hit(1700, 0.8, 0.12, 0.2, 'bandpass', d, D) } }
      this.hit(8500, 2, 0.03, s % 4 === 2 ? 0.075 : 0.03, 'highpass', d, D)
      if (sec >= 2 && [0, 3, 6, 8, 11, 14].includes(s) && ((this.step * 7919) % 13) > 4) { const p = [69, 72, 74, 76, 79, 81][(this.step * 31 + bar * 5) % 6]; const g = this.tone(F(p), F(p), 0.3, 0.075, 'sine', d, D); g.connect(this.rev) }
      this.step++; this.next += six
    }
  }
}
export { clamp }
