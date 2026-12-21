import { clamp, damp, lerp, smooth, TAU } from '../core/util.js'
import { t } from '../core/i18n.js'

// Knots are centrelines plus an over/under order for every crossing, met in rope order.
const KNOTS = {
  fig8: { double: true, seq: 'OUOUOUOU', pts: [[0.15, -3.3], [0.12, -2.2], [0.25, -1.2], [0.72, -0.1], [1.0, 1.0], [0.62, 1.85], [-0.1, 2.05], [-0.8, 1.7], [-0.95, 0.9], [-0.45, 0.05], [0.45, -0.75], [0.98, -1.35], [0.7, -2.0], [-0.1, -2.2], [-0.85, -1.9], [-1.0, -1.15], [-0.6, -0.3], [-0.12, 0.6], [0.0, 1.6], [0.02, 2.7], [0.0, 3.3]] },
  bowline: { double: false, seq: 'UOOUUOUO', pts: [[0.35, 3.3], [0.35, 2.2], [0.3, 1.2], [0.05, 0.35], [-0.55, 0.0], [-0.85, 0.5], [-0.45, 0.98], [0.3, 0.85], [0.95, 0.35], [1.35, -0.7], [1.25, -2.0], [0.55, -2.9], [-0.4, -2.95], [-1.1, -2.2], [-1.05, -1.1], [-0.6, -0.2], [-0.32, 0.6], [-0.35, 1.5], [0.05, 2.15], [0.75, 2.1], [0.95, 1.55], [0.5, 1.05], [-0.1, 0.5], [-0.25, -0.5], [-0.1, -1.5]] },
  clip: { double: false, seq: '', device: true, pts: [[-0.1, 3.3], [-0.15, 2.3], [-0.5, 1.6], [-0.95, 1.0], [-0.85, 0.35], [-0.2, 0.05], [0.5, -0.05], [0.95, -0.5], [0.85, -1.15], [0.2, -1.4], [-0.35, -1.75], [-0.3, -2.4], [-0.1, -3.3]] },
}
const COL = { main: ['#ff6a3d', '#ffd9a8', '#a8341a'], backup: ['#3f8fe0', '#dff0ff', '#1d4f94'], clip: ['#ff6a3d', '#ffd9a8', '#a8341a'] }

function curve(pts, n = 420) {
  const P = [pts[0], ...pts, pts.at(-1)], out = [], seg = pts.length - 1
  for (let i = 0; i <= n; i++) {
    const u = i / n * seg, k = Math.min(seg - 1, Math.floor(u)), f = u - k, [a, b, c, d] = [P[k], P[k + 1], P[k + 2], P[k + 3]]
    const h = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3)
    out.push([h(0), h(1)])
  }
  return out
}
function heights(P, seq) {
  const hits = [], n = P.length
  for (let i = 0; i < n - 1; i++) for (let j = i + 8; j < n - 1; j++) {
    const [a, b, c, d] = [P[i], P[i + 1], P[j], P[j + 1]], D = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(D) < 1e-12) continue
    const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D, v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / D
    if (u >= 0 && u < 1 && v >= 0 && v < 1) hits.push([i, j])
  }
  const order = hits.flatMap(([i, j], k) => [[i, k], [j, k]]).sort((x, y) => x[0] - y[0]), z = new Float32Array(n), seen = {}
  order.forEach(([i, k], q) => { const s = k in seen ? -seen[k] : (seen[k] = (seq[q] ?? 'O') === 'O' ? 1 : -1); for (let d = -26; d <= 26; d++) { const w = Math.cos(d / 26 * Math.PI / 2), m = i + d; if (m >= 0 && m < n && Math.abs(s * w) > Math.abs(z[m])) z[m] = s * w } })
  return { z, count: hits.length }
}

/** Full-screen mini-game: trace, tighten, lock. Resolves to { knot, lock }. */
export class KnotGame {
  constructor(audio) {
    this.audio = audio
    this.el = document.createElement('div'); this.el.className = 'knot'; this.el.hidden = true
    this.el.innerHTML = '<div class="kcard"><div class="khead"><span class="kstep"></span><h2></h2><p></p></div><canvas></canvas><div class="kfoot"><button class="ghost kenough"></button><div class="kverdict"></div><button class="ghost kagain"></button><button class="kdone"></button></div></div>'
    document.body.append(this.el)
    this.cv = this.el.querySelector('canvas'); this.c = this.cv.getContext('2d')
    this.mouse = { x: 0, y: 0, down: false }
    const pos = (e) => { const r = this.cv.getBoundingClientRect(); this.mouse.x = (e.clientX - r.left) / r.width * 900; this.mouse.y = (e.clientY - r.top) / r.height * 560 }
    this.cv.addEventListener('pointerdown', (e) => { pos(e); this.mouse.down = true; this.press = true; try { this.cv.setPointerCapture(e.pointerId) } catch {} })
    addEventListener('pointermove', (e) => { if (!this.el.hidden) pos(e) }); addEventListener('pointerup', () => { this.mouse.down = false })
    this.el.querySelector('.kenough').onclick = () => this.enough(); this.el.querySelector('.kdone').onclick = () => this.finish(); this.el.querySelector('.kagain').onclick = () => this.begin()
  }
  get open() { return !this.el.hidden }
  start(kind, color) {
    this.kind = kind; this.k = KNOTS[kind]; this.col = COL[color]
    this.P = curve(this.k.pts); this.z = heights(this.P, this.k.seq).z
    this.el.hidden = false; const dpr = Math.min(2, devicePixelRatio); this.cv.width = 900 * dpr; this.cv.height = 560 * dpr; this.dpr = dpr
    this.el.querySelector('.kenough').textContent = t('k_enough'); this.el.querySelector('.kagain').textContent = t('k_again'); this.el.querySelector('.kdone').textContent = t('k_done')
    this.begin()
    return new Promise((r) => { this.resolve = r })
  }
  begin() { this.i = 6; this.off = this.P.map(() => [0, 0]); this.err = 0; this.errN = 0; this.pull = 0; this.pullQ = 0; this.tight = 0; this.ang = null; this.turn = 0; this.wait = 0; this.setPhase('trace') }
  setPhase(p) {
    this.phase = p; this.mouse.down = false; this.press = false
    const q = (s) => this.el.querySelector(s), steps = { trace: 1, pull: 2, lock: 3, done: 3 }
    q('.kstep').textContent = `${t('k_step')} ${steps[p]}/3`; q('h2').textContent = t('k_' + this.kind); q('.khead p').textContent = p === 'done' ? '' : t('k_' + p)
    q('.kenough').hidden = p === 'done'; q('.kdone').hidden = q('.kagain').hidden = p !== 'done'
    const v = q('.kverdict'); v.textContent = ''
    if (p === 'done') { const r = this.result(), m = Math.min(r.knot, r.lock); const k = m >= 0.88 ? 'perfect' : m >= 0.7 ? 'good' : m >= 0.4 ? 'sloppy' : 'bad'; v.textContent = t('k_' + k); v.dataset.k = k; this.audio.play(m >= 0.7 ? 'ding' : 'fail') }
  }
  traceQ() { const cover = this.i >= this.P.length - 2 ? 1 : 0.55 * this.i / this.P.length; return clamp(1.06 - Math.max(0, this.err / Math.max(1, this.errN) - 5) / 34) * cover }
  result() { return { knot: clamp(Math.min(this.traceQ(), 0.35 + 0.65 * this.pullQ)), lock: clamp(this.turn / (TAU * 2)) } }
  enough() { this.audio.play('click'); if (this.phase === 'trace') this.setPhase('pull'); else if (this.phase === 'pull') { this.pullQ = Math.max(this.pullQ, this.pull > 0.05 ? this.gradePull() : 0); this.setPhase('lock') } else this.setPhase('done') }
  finish() { this.el.hidden = true; this.resolve(this.result()) }
  gradePull() { const d = Math.abs(this.pull - 0.78); return d < 0.08 ? 1 : clamp(1 - (d - 0.08) * 1.7) }

  /** Autopilot for tests and the menu demo. */
  auto(q = 1) { this.i = this.P.length; this.errN = 1; this.err = (1 - q) * 45; this.pullQ = q; this.turn = TAU * 2 * q; this.finish() }

  /** Screen position of path point i; raw = the ideal line without the hand's wobble. */
  px(i, raw) { const s = 74 * (1 - 0.2 * this.tight), p = this.P[i], o = raw ? [0, 0] : this.off[i], k = 1 - this.tight * 0.75, y = Math.abs(p[1]) > 2.6 ? p[1] * (1 + this.tight * 0.2) : p[1]; return [330 + p[0] * s * (this.k.double ? 1.12 : 1) * (1 - this.tight * 0.12) + o[0] * k, 280 - y * s + o[1] * k] }

  update(dt) {
    if (!this.open) return
    const m = this.mouse, n = this.P.length
    if (this.phase === 'trace') {
      if (m.down) {
        const [hx, hy] = this.px(Math.min(n - 1, this.i)); const near = Math.hypot(m.x - hx, m.y - hy)
        if (near < 80) for (let s = 0; s < 14 && this.i < n - 1; s++) {
          const [ax, ay] = this.px(this.i, true), [bx, by] = this.px(this.i + 1, true), tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty) || 1
          if (((m.x - ax) * tx + (m.y - ay) * ty) / l < l * 0.5) break
          this.i++
          const dx = m.x - bx, dy = m.y - by, side = (dx * -ty + dy * tx) / l, w = clamp(side, -34, 34)
          this.off[this.i] = [-ty / l * w * 0.85, tx / l * w * 0.85]; this.err += Math.abs(side); this.errN++
          if (this.i % 24 === 0) this.audio.play('rope')
        }
        // smooth the wobble behind the hand
        for (let q = Math.max(1, this.i - 40); q < this.i - 1; q++) for (const c of [0, 1]) this.off[q][c] = lerp(this.off[q][c], (this.off[q - 1][c] + this.off[q + 1][c]) / 2, 0.3)
      }
      if (this.i >= n - 1) { this.audio.play('click'); this.setPhase('pull') }
    } else if (this.phase === 'pull') {
      if (m.down) { this.held = true; this.pull = Math.min(1, this.pull + dt * (0.35 + this.pull * 0.75)); if ((this.snd = (this.snd || 0) - dt) < 0) { this.audio.play('creak', 0.4); this.snd = 0.16 } } else if (this.held) { this.held = false; this.pullQ = this.gradePull(); this.wait = 0.45; this.audio.play(this.pullQ > 0.8 ? 'ok' : 'fail') }
      this.tight = damp(this.tight, this.pull, 14, dt)
      if (this.wait > 0 && (this.wait -= dt) <= 0) this.setPhase('lock')
    } else if (this.phase === 'lock') {
      if (m.down) { const a = Math.atan2(m.y - 280, m.x - 690); if (this.ang !== null) { let d = a - this.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); const o = this.turn; this.turn = clamp(this.turn + Math.abs(d), 0, TAU * 2); if (Math.floor(o * 3) !== Math.floor(this.turn * 3)) this.audio.play('ratchet') } this.ang = a } else this.ang = null
      if (this.turn >= TAU * 2 - 0.001) { this.audio.play('click'); this.setPhase('done') }
    }
    this.press = false
    this.draw()
  }

  strand(from, to, ox) {
    const c = this.c, W = this.k.double ? 21 : 26, segs = [], step = 6
    const at = (i) => { const [x, y] = this.px(i); if (!ox) return [x, y]; const a = this.px(Math.max(0, i - 2)), b = this.px(Math.min(this.P.length - 1, i + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / l * ox, y + (b[0] - a[0]) / l * ox] }
    for (let i = from; i < to; i += step) segs.push([i, Math.min(to, i + step), this.z[Math.min(to, i + 3)]])
    segs.sort((a, b) => a[2] - b[2])
    return segs.map(([a, b, z]) => ({ z, draw: () => {
      const path = (e) => { c.beginPath(); for (let i = Math.max(from, a - e); i <= Math.min(to, b + e); i++) { const p = at(i); i === Math.max(from, a - e) ? c.moveTo(...p) : c.lineTo(...p) } }
      c.lineCap = 'butt'; c.lineJoin = 'round'
      path(1); c.strokeStyle = '#2a1838'; c.lineWidth = W + 8; c.stroke()
      path(2); c.strokeStyle = this.col[0]; c.lineWidth = W; c.stroke()
      c.strokeStyle = this.col[2]; c.globalAlpha = 0.35; c.lineWidth = W * 0.3; c.save(); c.translate(0, W * 0.3); path(2); c.stroke(); c.restore(); c.globalAlpha = 1
      for (let i = a; i < b; i += 3) { const p = at(i), q = at(Math.min(to, i + 3)), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * W * 0.44, ny = dx / l * W * 0.44; c.strokeStyle = this.col[1]; c.lineWidth = 4.5; c.beginPath(); c.moveTo(p[0] + nx - dx / l * 5, p[1] + ny - dy / l * 5); c.lineTo(p[0] - nx + dx / l * 5, p[1] - ny + dy / l * 5); c.stroke() }
    } }))
  }

  draw() {
    const c = this.c, n = this.P.length; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.fillStyle = '#f3dfc0'; c.fillRect(0, 0, 900, 560)
    c.strokeStyle = 'rgba(120,70,50,.10)'; c.lineWidth = 2; for (let x = 30; x < 900; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 560); c.stroke() } for (let y = 30; y < 560; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(900, y); c.stroke() }
    if (this.k.device) this.device()
    // ghost
    if (this.phase === 'trace') {
      c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (let i = this.i; i < n; i++) { const p = this.px(i); i === this.i ? c.moveTo(...p) : c.lineTo(...p) }
      c.strokeStyle = 'rgba(90,50,80,.16)'; c.lineWidth = this.k.double ? 58 : 36; c.stroke(); c.setLineDash([3, 15]); c.strokeStyle = 'rgba(90,50,80,.75)'; c.lineWidth = 5; c.stroke(); c.setLineDash([])
      for (let i = this.i + 22; i < n - 4; i += 44) { const p = this.px(i), q = this.px(i + 3), a = Math.atan2(q[1] - p[1], q[0] - p[0]); c.save(); c.translate(...p); c.rotate(a); c.fillStyle = 'rgba(90,50,80,.8)'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-6, -8); c.lineTo(-6, 8); c.fill(); c.restore() }
    }
    const e = Math.min(n - 1, this.i), S = this.k.double ? [...this.strand(0, e, -13), ...this.strand(0, e, 13)] : this.strand(0, e, 0)
    S.sort((a, b) => a.z - b.z).forEach((s) => s.draw())
    // working end
    const [hx, hy] = this.px(e), [gx, gy] = this.px(Math.max(0, e - 3)), a = Math.atan2(hy - gy, hx - gx)
    c.save(); c.translate(hx, hy); c.rotate(a)
    if (this.k.double) { for (const [w, col] of [[29, '#2a1838'], [21, this.col[0]]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, 13, -Math.PI / 2, Math.PI / 2); c.stroke() } } else { c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(-4, -18, 24, 36, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, -13, 15, 26, 5); c.fill() }
    c.restore()
    if (this.phase === 'trace') { const pu = 1 + Math.sin(performance.now() / 160) * 0.12; c.strokeStyle = this.mouse.down ? '#2fb573' : '#2a1838'; c.lineWidth = 5; c.beginPath(); c.arc(hx, hy, (this.mouse.down ? 34 : 42) * pu, 0, TAU); c.stroke() }
    this.biner(); if (this.phase === 'pull' || this.phase === 'lock' || this.phase === 'done') this.gauge()
  }
  device() {
    const c = this.c, s = 74 * (1 - 0.2 * this.tight); c.save(); c.translate(330, 280); c.scale(s / 74, s / 74)
    c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(-128, -145, 256, 300, 50); c.fill(); c.fillStyle = '#ffc53d'; c.beginPath(); c.roundRect(-120, -137, 240, 284, 44); c.fill(); c.fillStyle = '#eaa722'; c.beginPath(); c.roundRect(-120, 60, 240, 87, 44); c.fill()
    for (const [x, y] of [[-14, -62], [18, 50]]) { c.fillStyle = '#2a1838'; c.beginPath(); c.arc(x, y, 39, 0, TAU); c.fill(); c.fillStyle = '#d9dce2'; c.beginPath(); c.arc(x, y, 32, 0, TAU); c.fill(); c.fillStyle = '#8d93a6'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill() }
    c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(100, 70, 130, 38, 18); c.fill(); c.fillStyle = '#e23b32'; c.beginPath(); c.roundRect(106, 76, 118, 26, 13); c.fill(); c.restore()
  }
  biner() {
    const c = this.c, x = 690, y = 280, k = clamp(this.turn / (TAU * 2)), act = this.phase === 'lock'
    c.save(); c.translate(x, y); c.globalAlpha = act || this.phase === 'done' ? 1 : 0.4
    const body = () => { c.beginPath(); c.moveTo(-52, -120); c.bezierCurveTo(-40, -170, 52, -170, 62, -112); c.lineTo(46, 118); c.bezierCurveTo(40, 160, -44, 164, -52, 112); c.closePath() }
    c.lineJoin = 'round'; body(); c.strokeStyle = '#2a1838'; c.lineWidth = 38; c.stroke(); body(); c.strokeStyle = '#c9d0dc'; c.lineWidth = 26; c.stroke(); c.save(); c.translate(-3, -3); body(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 6; c.stroke(); c.restore()
    // gate and sleeve
    const sy = lerp(58, -44, k); c.save(); c.translate(-52, 0); c.fillStyle = '#e8503a'; c.fillRect(-9, -100, 18, 60); c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(-27, sy - 48, 54, 96, 12); c.fill(); c.fillStyle = k > 0.98 ? '#2fb573' : '#ffc53d'; c.beginPath(); c.roundRect(-21, sy - 42, 42, 84, 8); c.fill()
    c.save(); c.beginPath(); c.roundRect(-21, sy - 42, 42, 84, 8); c.clip(); c.strokeStyle = 'rgba(42,24,56,.35)'; c.lineWidth = 4; for (let i = -3; i < 5; i++) { const yy = sy - 42 + i * 18 + (this.turn * 14) % 18; c.beginPath(); c.moveTo(-21, yy + 9); c.lineTo(21, yy - 9); c.stroke() } c.restore(); c.restore()
    if (act) { c.strokeStyle = 'rgba(42,24,56,.18)'; c.lineWidth = 16; c.beginPath(); c.arc(0, 0, 196, 0, TAU); c.stroke(); c.strokeStyle = '#2fb573'; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 196, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); const a = this.ang ?? performance.now() / 500; c.fillStyle = '#2a1838'; c.beginPath(); c.arc(Math.cos(a) * 196, Math.sin(a) * 196, 17, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(Math.cos(a) * 196, Math.sin(a) * 196, 9, 0, TAU); c.fill() }
    c.restore()
  }
  gauge() {
    if (this.phase !== 'pull') return
    const c = this.c, x = 60, y = 60, h = 440; c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(x - 6, y - 6, 52, h + 12, 16); c.fill(); c.fillStyle = '#fff6e4'; c.beginPath(); c.roundRect(x, y, 40, h, 11); c.fill()
    const Y = (v) => y + h * (1 - v); c.fillStyle = '#ffc53d'; c.fillRect(x, Y(0.93), 40, h * 0.35); c.fillStyle = '#2fb573'; c.fillRect(x, Y(0.86), 40, h * 0.16); c.fillStyle = '#e8503a'; c.fillRect(x, y + 8, 40, h * 0.05)
    c.fillStyle = '#2a1838'; c.beginPath(); c.moveTo(x + 62, Y(this.pull)); c.lineTo(x + 86, Y(this.pull) - 13); c.lineTo(x + 86, Y(this.pull) + 13); c.fill(); c.fillRect(x - 4, Y(this.pull) - 3, 60, 6)
  }
}
export { KNOTS, curve, heights, smooth }
