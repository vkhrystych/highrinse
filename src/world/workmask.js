import { clamp, makeNoise } from '../core/util.js'

/**
 * CPU-side state of the working facade: RGBA8 = dirt, foam, paint, wetness.
 * Cells are the scoring units (a window or a wall panel). No three.js in here so it can be unit-tested and,
 * later, run on a multiplayer host.
 *
 * mode 'glass': foam -> squeegee.  mode 'mural': jet -> roller.
 */
export class WorkMask {
  constructor({ x0, y0, w, h, ppm = 20, cells, mode, seed = 1 }) {
    Object.assign(this, { x0, y0, w, h, ppm, mode })
    this.W = Math.round(w * ppm); this.H = Math.round(h * ppm)
    this.data = new Uint8Array(this.W * this.H * 4)
    this.cellOf = new Int16Array(this.W * this.H).fill(-1)
    this.cells = cells.map((c, i) => ({ ...c, i, n: 0, dirt: 0, foam: 0, paint: 0, dirt0: 1, washed: false, done: false, finishing: 0 }))
    const noise = makeNoise(seed, 64)
    this.cells.forEach((c, i) => {
      const [a, b, d, e] = this.rect(c.x - c.w / 2, c.y - c.h / 2, c.x + c.w / 2, c.y + c.h / 2)
      for (let y = b; y < e; y++) for (let x = a; x < d; x++) {
        const k = y * this.W + x
        this.cellOf[k] = i
        const v = 205 + 50 * noise(x / ppm * 1.3, y / ppm * 1.3)
        this.data[k * 4] = v
        c.dirt += this.data[k * 4]; c.n++
      }
      c.dirt0 = c.dirt
    })
    this.dirty = true
    this.events = []
    this.scan = 0
  }

  rect(x0, y0, x1, y1) {
    const p = this.ppm
    return [clamp(Math.floor((x0 - this.x0) * p), 0, this.W), clamp(Math.floor((y0 - this.y0) * p), 0, this.H),
      clamp(Math.ceil((x1 - this.x0) * p), 0, this.W), clamp(Math.ceil((y1 - this.y0) * p), 0, this.H)]
  }

  /** Swept brush from (ax,ay) to (bx,by). Returns how much changed (0..1-ish) for sound and particles. */
  stroke(tool, ax, ay, bx, by, dt) {
    const R = TOOLS[tool].r, p = this.ppm, W = this.W, D = this.data
    const [x0, y0, x1, y1] = this.rect(Math.min(ax, bx) - R, Math.min(ay, by) - R, Math.max(ax, bx) + R, Math.max(ay, by) + R)
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9
    let change = 0, refused = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const k = y * W + x, ci = this.cellOf[k]
      if (ci < 0) continue
      const c = this.cells[ci]
      const wx = this.x0 + (x + 0.5) / p, wy = this.y0 + (y + 0.5) / p
      const t = clamp(((wx - ax) * dx + (wy - ay) * dy) / L2)
      const d = Math.hypot(wx - ax - dx * t, wy - ay - dy * t) / R
      if (d >= 1) continue
      const o = k * 4, dirt = D[o], foam = D[o + 1], paint = D[o + 2]
      let nd = dirt, nf = foam, np = paint
      if (tool === 'sponge') {
        if (c.done) continue
        nf = Math.min(255, foam + (1 - d * d * 0.6) * 2600 * dt)
        nd = Math.max(Math.min(dirt, 150), dirt - 260 * dt)
      } else if (tool === 'squeegee') {
        if (foam > 70 || dirt < 20) { nd = 0; nf = 0 } else { nd = Math.max(Math.min(dirt, 165), dirt - 500 * dt); refused += dirt > 60 ? 1 : 0 }
        D[o + 3] = Math.max(D[o + 3], 120)
      } else if (tool === 'jet') {
        const s = 1 - d * d
        nd = Math.max(0, dirt - s * 2300 * dt)
        D[o + 3] = Math.min(255, D[o + 3] + s * 2600 * dt)
      } else if (tool === 'roller') {
        if (dirt > 95) { refused++; continue }
        np = Math.min(255, paint + (d < 0.85 ? 3600 : 1500) * dt)
      }
      if (nd !== dirt || nf !== foam || np !== paint) {
        nd = nd | 0; nf = nf | 0; np = np | 0
        change += Math.abs(nd - dirt) + Math.abs(nf - foam) * 0.5 + Math.abs(np - paint)
        c.dirt += nd - dirt; c.foam += nf - foam; c.paint += np - paint
        D[o] = nd; D[o + 1] = nf; D[o + 2] = np
      }
      this.dirty = true
    }
    this.check()
    return { change: change / 255 / (p * p), refused: refused / (p * p) }
  }

  progress(c) {
    if (c.done) return 1
    const clean = clamp(1 - (c.dirt + c.foam * 0.6) / c.dirt0)
    if (this.mode === 'glass') return clean
    const wash = c.washed ? 1 : clamp(1 - c.dirt / c.dirt0)
    return wash * 0.5 + (c.paint / (c.n * 255)) * 0.5
  }

  check() {
    for (const c of this.cells) {
      if (c.done) continue
      if (this.mode === 'glass') {
        if (c.dirt / c.dirt0 < 0.13 && c.foam < c.n * 255 * 0.16) { c.done = true; c.finishing = 1; this.events.push({ type: 'done', cell: c }) }
      } else {
        if (!c.washed && c.dirt / c.dirt0 < 0.14) { c.washed = true; c.finishing = 1; this.events.push({ type: 'washed', cell: c }) }
        if (c.washed && c.paint > c.n * 255 * 0.86) { c.done = true; c.finishing = 1; this.events.push({ type: 'done', cell: c }) }
      }
    }
  }

  /** Finish nearly-done cells, dry the wall around the player. */
  update(dt, py = null) {
    const D = this.data
    for (const c of this.cells) {
      if (!c.finishing) continue
      c.finishing = Math.max(0, c.finishing - dt * 2)
      const [a, b, d, e] = this.rect(c.x - c.w / 2, c.y - c.h / 2, c.x + c.w / 2, c.y + c.h / 2)
      const s = Math.ceil(700 * dt), last = c.finishing === 0
      c.dirt = c.foam = 0; if (c.done) c.paint = 0
      for (let y = b; y < e; y++) for (let x = a; x < d; x++) {
        const o = (y * this.W + x) * 4
        D[o] = last ? 0 : Math.max(0, D[o] - s); D[o + 1] = last ? 0 : Math.max(0, D[o + 1] - s)
        c.dirt += D[o]; c.foam += D[o + 1]
        if (c.done && this.mode === 'mural') { D[o + 2] = last ? 255 : Math.min(255, D[o + 2] + s); c.paint += D[o + 2] }
      }
      this.dirty = true
    }
    if (py !== null) {
      const rows = 24, lo = clamp(Math.floor((py - 10 - this.y0) * this.ppm), 0, this.H), hi = clamp(Math.floor((py + 14 - this.y0) * this.ppm), 0, this.H)
      if (hi - lo > rows) {
        this.scan = (this.scan + rows) % (hi - lo)
        for (let y = lo + this.scan, n = 0; n < rows && y < hi; y++, n++) for (let x = 0; x < this.W; x++) {
          const o = (y * this.W + x) * 4 + 3
          if (D[o]) { D[o] = Math.max(0, D[o] - 7); this.dirty = true }
        }
      }
    }
  }

  /** Test / debug helper. */
  finishCell(i) {
    const c = this.cells[i]
    if (this.mode === 'glass') { this.fill(c, 0, 0, 0) } else { this.fill(c, 0, 0, 255) }
    this.check(); this.check()
  }
  fill(c, d, f, p) {
    const [a, b, x1, e] = this.rect(c.x - c.w / 2, c.y - c.h / 2, c.x + c.w / 2, c.y + c.h / 2)
    for (let y = b; y < e; y++) for (let x = a; x < x1; x++) { const o = (y * this.W + x) * 4; this.data[o] = d; this.data[o + 1] = f; this.data[o + 2] = p }
    c.dirt = d * c.n; c.foam = f * c.n; c.paint = p * c.n
    this.dirty = true
  }

  total() { let s = 0; for (const c of this.cells) s += this.progress(c); return s / this.cells.length }
  stripDone(s) { return this.cells.filter((c) => c.strip === s).every((c) => c.done) }
}

// r: brush radius in metres, reach: how far from the shoulder it can work
export const TOOLS = {
  sponge: { r: 0.62, reach: 2.5 },
  squeegee: { r: 0.54, reach: 2.5 },
  jet: { r: 0.98, reach: 4.8 },
  roller: { r: 0.88, reach: 3.3 },
}
