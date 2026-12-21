import * as THREE from 'three'
import { makeNoise, rng, clamp, TAU } from '../core/util.js'

export function canvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  return c
}
export function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw))
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** RGBA tiling noise: R fbm, G bubble cells, B vertical streaks, A fine grain. Every surface shader samples it. */
export function noiseTexture(size = 512) {
  const n1 = makeNoise(1, 8), n2 = makeNoise(2, 16), n3 = makeNoise(3, 32), n4 = makeNoise(4, 64), n5 = makeNoise(5, 128)
  const st = makeNoise(6, 64), st2 = makeNoise(7, 128)
  const r = rng(9), cells = 14, pts = []
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + r()) / cells, (j + r()) / cells, 0.5 + r() * 0.6])
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, o = (y * size + x) * 4
    const f = n1(u * 8, v * 8) * 0.42 + n2(u * 16, v * 16) * 0.26 + n3(u * 32, v * 32) * 0.17 + n4(u * 64, v * 64) * 0.1 + n5(u * 128, v * 128) * 0.05
    // bubbles: worley distance
    let d1 = 9
    const ci = Math.floor(u * cells), cj = Math.floor(v * cells)
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = pts[((cj + j + cells) % cells) * cells + ((ci + i + cells) % cells)]
      let dx = Math.abs(p[0] - u), dy = Math.abs(p[1] - v)
      dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy)
      d1 = Math.min(d1, Math.hypot(dx, dy) * cells / p[2])
    }
    const s = st(u * 64, v * 4) * 0.6 + st2(u * 128, v * 8) * 0.4
    data[o] = clamp((f - 0.2) * 1.6) * 255
    data[o + 1] = clamp(1 - d1) * 255
    data[o + 2] = clamp((s - 0.15) * 1.4) * 255
    data[o + 3] = 128 + (r() - 0.5) * 120
  }
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true; t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Painterly mottling used as an albedo multiplier on plaster / concrete / metal. */
export function mottled(base, { seed = 1, spots = 240, contrast = 0.08, size = 512, cracks = 0 } = {}) {
  return canvasTex(size, size, (g) => {
    const r = rng(seed)
    g.fillStyle = base; g.fillRect(0, 0, size, size)
    for (let i = 0; i < spots; i++) {
      const x = r() * size, y = r() * size, rad = r.range(12, 90)
      const c = r() < 0.5 ? '255,255,255' : '40,30,60'
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        if (x + ox < -rad || x + ox > size + rad || y + oy < -rad || y + oy > size + rad) continue
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
        gr.addColorStop(0, `rgba(${c},${contrast * r.range(0.4, 1)})`); gr.addColorStop(1, `rgba(${c},0)`)
        g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
      }
    }
    g.strokeStyle = 'rgba(40,30,50,.28)'
    for (let i = 0; i < cracks; i++) {
      let x = r() * size, y = r() * size, a = r() * TAU
      g.lineWidth = r.range(1, 2.4); g.beginPath(); g.moveTo(x, y)
      for (let k = 0; k < 9; k++) { a += r.range(-0.7, 0.7); x += Math.cos(a) * 15; y += Math.sin(a) * 15; g.lineTo(x, y) }
      g.stroke()
    }
  })
}

export function brick(base, mortar, { seed = 3 } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed), rows = 12, cols = 6, bh = h / rows, bw = w / cols
    g.fillStyle = mortar; g.fillRect(0, 0, w, h)
    const col = new THREE.Color(base), c = new THREE.Color()
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const id = ((i + cols) % cols) + j * cols, rr = rng(seed * 100 + id)
      c.copy(col).offsetHSL(rr.range(-0.012, 0.012), rr.range(-0.06, 0.06), rr.range(-0.05, 0.05))
      const x = i * bw + (j % 2 ? bw / 2 : 0) + 2.5, y = j * bh + 2.5
      g.fillStyle = `#${c.getHexString()}`
      g.beginPath(); g.roundRect(x, y, bw - 5, bh - 5, 6); g.fill()
      g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(x + 3, y + 3, bw - 11, 5, 3); g.fill()
      g.fillStyle = 'rgba(30,10,40,.16)'; g.beginPath(); g.roundRect(x + 3, y + bh - 12, bw - 11, 5, 3); g.fill()
    }
  })
}

/** Rope sheath: slanted strands. */
export function ropeTex(a, b) {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 64, 64)
    g.strokeStyle = b; g.lineWidth = 11
    for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 32 - 8, 72); g.lineTo(i * 32 + 40, -8); g.stroke() }
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3
    for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 16 - 8, 72); g.lineTo(i * 16 + 40, -8); g.stroke() }
  })
}
