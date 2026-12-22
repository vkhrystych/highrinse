import { clamp, damp, lerp, smooth, TAU } from '../core/util.js'
import { t } from '../core/i18n.js'

// Knots are centrelines plus an over/under order for every crossing, met in rope order.
// The figure-eight is point-symmetric, so only half of it is written down.
const EIGHT = [[0, -4.3], [0, -3.1], [0.02, -1.95], [0.3, -0.75], [0.86, 0.3], [1.12, 1.15], [0.78, 1.86], [0, 2.1], [-0.8, 1.84], [-1.12, 1.12], [-0.72, 0.42]]
const KNOTS = {
  fig8: { double: true, seq: 'OUOUOUOU', pts: [...EIGHT, [0, 0], ...EIGHT.map(([x, y]) => [-x, -y]).reverse().slice(0, -2), [0, 3.15]] },
  bowline: { double: false, seq: 'UOOUUOUO', pts: [[0.45, 4.3], [0.45, 3.0], [0.42, 1.7], [0.2, 0.62], [-0.42, 0.2], [-0.92, 0.62], [-0.55, 1.12], [0.3, 1.0], [1.0, 0.35], [1.42, -0.85], [1.2, -2.1], [0.35, -2.85], [-0.6, -2.7], [-1.18, -1.85], [-1.1, -0.75], [-0.62, 0.3], [-0.4, 1.35], [0.0, 2.2], [0.75, 2.35], [1.08, 1.72], [0.62, 1.0], [0.0, 0.3], [-0.28, -0.65], [-0.3, -1.6]] },
  clip: { double: false, seq: '', device: true, pts: [[-0.1, 4.3], [-0.12, 2.9], [-0.45, 1.75], [-0.98, 1.05], [-0.86, 0.3], [-0.2, 0.02], [0.52, -0.1], [0.98, -0.62], [0.82, -1.25], [0.2, -1.55], [-0.3, -2.0], [-0.34, -2.9], [-0.3, -3.6]] },
}
const COL = { main: ['#ff6a3d', '#ffd9a8', '#a8341a'], backup: ['#3f8fe0', '#dff0ff', '#1d4f94'], clip: ['#ff6a3d', '#ffd9a8', '#a8341a'] }

/** Natural cubic spline through the points, resampled so that the points sit at equal distances: no kinks, no bunching. */
function curve(pts, n = 420) {
  const m = pts.length, T = [0]; for (let i = 1; i < m; i++) T.push(T[i - 1] + Math.sqrt(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])))
  const M = [0, 1].map((k) => {
    const a = Array(m).fill(0), c = Array(m).fill(0), d = Array(m).fill(0), M = Array(m).fill(0)
    for (let i = 1; i < m - 1; i++) { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], r = 6 * ((pts[i + 1][k] - pts[i][k]) / h1 - (pts[i][k] - pts[i - 1][k]) / h0), w = 2 * (h0 + h1) - h0 * c[i - 1]; a[i] = w; c[i] = h1 / w; d[i] = (r - h0 * d[i - 1]) / w }
    for (let i = m - 2; i > 0; i--) M[i] = d[i] - c[i] * M[i + 1]
    return M
  })
  const at = (t) => { let i = 0; while (i < m - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = (T[i + 1] - t) / h, v = (t - T[i]) / h; return [0, 1].map((k) => u * pts[i][k] + v * pts[i + 1][k] + ((u ** 3 - u) * M[k][i] + (v ** 3 - v) * M[k][i + 1]) * h * h / 6) }
  const N = 4000, fine = Array.from({ length: N + 1 }, (_, i) => at(T[m - 1] * i / N)), S = [0]; for (let i = 1; i <= N; i++) S.push(S[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]))
  const out = []; for (let i = 0, j = 0; i <= n; i++) { const s = S[N] * i / n; while (j < N - 1 && S[j + 1] < s) j++; const f = clamp((s - S[j]) / (S[j + 1] - S[j] || 1)); out.push([lerp(fine[j][0], fine[j + 1][0], f), lerp(fine[j][1], fine[j + 1][1], f)]) }
  return out
}
/** Every crossing as { over, under }: indices of the two strands. */
function crossings(P, seq) {
  const hits = [], n = P.length
  for (let i = 0; i < n - 1; i++) for (let j = i + 8; j < n - 1; j++) {
    const [a, b, c, d] = [P[i], P[i + 1], P[j], P[j + 1]], D = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(D) < 1e-12) continue
    const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D, v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / D
    if (u >= 0 && u < 1 && v >= 0 && v < 1) hits.push([i, j])
  }
  const order = hits.flatMap(([i, j], k) => [[i, k], [j, k]]).sort((x, y) => x[0] - y[0]), first = {}
  order.forEach(([, k], q) => { first[k] ??= (seq[q] ?? 'O') === 'O' })
  return hits.map(([i, j], k) => (first[k] ? { over: i, under: j } : { over: j, under: i }))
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
    this.P = curve(this.k.pts); this.X = crossings(this.P, this.k.seq); this.i0 = this.P.findIndex((p) => Math.abs(p[1]) < 3.2)
    this.el.hidden = false; const dpr = Math.min(2, devicePixelRatio); this.cv.width = 900 * dpr; this.cv.height = 560 * dpr; this.dpr = dpr
    this.el.querySelector('.kenough').textContent = t('k_enough'); this.el.querySelector('.kagain').textContent = t('k_again'); this.el.querySelector('.kdone').textContent = t('k_done')
    this.begin()
    return new Promise((r) => { this.resolve = r })
  }
  begin() { this.i = this.i0; this.off = this.P.map(() => [0, 0]); this.err = 0; this.errN = 0; this.pull = 0; this.pullQ = 0; this.tight = 0; this.ang = null; this.turn = 0; this.wait = 0; this.setPhase('trace') }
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
  px(i, raw) { const s = 74 * (1 - 0.2 * this.tight), p = this.P[i], o = raw ? [0, 0] : this.off[i], k = 1 - this.tight * 0.75, y = p[1] + Math.sign(p[1]) * Math.max(0, Math.abs(p[1]) - 2.2) * this.tight * 0.55; return [330 + p[0] * s * (this.k.double ? 1.12 : 1) * (1 - this.tight * 0.12) + o[0] * k, 280 - y * s + o[1] * k] }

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

  /** The rope up to point e: once along the whole path, then again on top wherever it passes over itself. */
  rope(e) {
    const c = this.c, W = this.k.double ? 22 : 27, P = [], INK = '#2a1838', cols = this.col
    for (let i = 0; i <= e; i++) P.push(this.px(i))
    const N = P.map((_, i) => { const a = P[Math.max(0, i - 3)], b = P[Math.min(e, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
    const S = [0]; for (let i = 1; i <= e; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
    const line = (a, b, f, col, w, al = 1) => { c.beginPath(); for (let i = a; i <= b; i++) { const o = f(i), x = P[i][0] + N[i][0] * o, y = P[i][1] + N[i][1] * o; i === a ? c.moveTo(x, y) : c.lineTo(x, y) } c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.globalAlpha = 1 }
    const side = (i) => N[i][0] * -0.55 + N[i][1] * -0.83, offs = this.k.double ? [-13.5, 13.5] : [0], full = offs.length * W + (offs.length - 1) * 5
    const piece = (a, b) => {
      c.lineCap = 'butt'; c.lineJoin = 'round'
      for (const o of offs) line(a, b, () => o, INK, W + 9)
      for (const o of offs) {
        line(a, b, () => o, cols[0], W)
        // sheath: pairs of slanted threads at equal steps along the rope
        c.strokeStyle = cols[1]; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath()
        const step = 15; for (let i = a, k = Math.ceil(S[a] / step); i < b; i++) while (k * step < S[i + 1]) { if (k * step >= S[i]) { const h = W * 0.36, t = [N[i][1], -N[i][0]], x = P[i][0] + N[i][0] * o, y = P[i][1] + N[i][1] * o; c.moveTo(x + N[i][0] * h - t[0] * 5, y + N[i][1] * h - t[1] * 5); c.lineTo(x - N[i][0] * h + t[0] * 5, y - N[i][1] * h + t[1] * 5) } k++ }
        c.stroke(); c.lineCap = 'butt'
        line(a, b, (i) => o - side(i) * W * 0.3, cols[2], W * 0.36, 0.36); line(a, b, (i) => o + side(i) * W * 0.24, '#fff', W * 0.18, 0.34)
      }
    }
    c.save(); c.translate(5, 8); c.lineCap = 'butt'; c.lineJoin = 'round'; line(0, e, () => 0, '#5a3228', full + 8, 0.16); c.restore()
    piece(0, e)
    const ds = S[e] / Math.max(1, e), w = Math.ceil((full / 2 + 13) / ds)
    for (const { over, under } of this.X) if (Math.max(over, under) < e - 2) {
      const a = Math.max(0, over - w), b = Math.min(e, over + w), g = Math.ceil((full / 2 + 4) / ds)
      line(Math.max(0, over - g), Math.min(e, over + g), () => 0, INK, full + 24, 0.2); piece(a, b)
    }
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
    const e = Math.min(n - 1, this.i); this.rope(e)
    // working end
    const [hx, hy] = this.px(e), [gx, gy] = this.px(Math.max(0, e - 3)), a = Math.atan2(hy - gy, hx - gx)
    c.save(); c.translate(hx, hy); c.rotate(a)
    if (this.k.double) { for (const [w, col] of [[31, '#2a1838'], [22, this.col[0]]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(-1, 0, 13.5, -Math.PI / 2, Math.PI / 2); c.stroke() } } else { c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(-4, -18, 24, 36, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, -13, 15, 26, 5); c.fill() }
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
export { KNOTS, curve, crossings, smooth }
