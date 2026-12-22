import * as THREE from 'three'
import { canvas } from './textures.js'
import { once } from './facade-kit.js'
import { rng, TAU } from '../core/util.js'

// "Gus", a 60 m giraffe who is also in the trade. Drawn in metres, origin bottom-left, y up.
export const MURAL = { w: 15.6, h: 60 }
const INK = '#1d2446'

function neckX(y) { return 5.6 + Math.sin(y * 0.045) * 1.5 + y * 0.012 }
function neckW(y) { return 2.0 + 2.6 * Math.pow(Math.max(0, 1 - y / 46), 1.7) }

function paint(g, sketch) {
  const r = rng(12)
  const shape = (fill, path, lw = 0.17) => {
    g.beginPath(); path()
    if (!sketch && fill) { g.fillStyle = fill; g.fill() }
    if (lw) { g.lineWidth = sketch ? 0.1 : lw; g.strokeStyle = sketch ? '#000' : INK; g.stroke() }
  }
  const poly = (pts) => { g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) } g.closePath() }
  g.lineJoin = g.lineCap = 'round'

  // sky: stacked wavy bands
  const bands = ['#0f7f8c', '#17a3a0', '#43c1ad', '#8fd8b4', '#ffe3a3', '#ffc27a', '#ff9c6e', '#f5736f', '#c9508a']
  bands.forEach((c, i) => shape(c, () => {
    const y = i === 0 ? -1 : 6 + i * 6
    g.moveTo(-1, y)
    for (let x = -1; x <= 17; x += 0.5) g.lineTo(x, y + (i ? Math.sin(x * 0.55 + i * 1.7) * 0.9 : 0))
    g.lineTo(17, 61); g.lineTo(-1, 61); g.closePath()
  }, i ? 0.08 : 0))

  // sun
  for (const [rad, c] of [[5.2, '#ffd98a'], [4.2, '#ffe9b0'], [3.2, '#fff6d6']]) shape(c, () => g.arc(12.2, 51.2, rad, 0, TAU), 0.1)
  // clouds
  const cloud = (x, y, s) => shape('#fff7e8', () => { g.moveTo(x - 2.4 * s, y); g.arc(x - 1.5 * s, y + 0.3 * s, 0.9 * s, Math.PI, 0.5, true); g.arc(x, y + 0.9 * s, 1.25 * s, Math.PI, 0, true); g.arc(x + 1.5 * s, y + 0.3 * s, 0.85 * s, 2.4, -0.3, true); g.closePath() })
  cloud(12.4, 38.5, 1.1); cloud(1.6, 30.5, 0.9); cloud(13.2, 25, 0.8); cloud(1.8, 54.5, 0.8)
  // birds
  for (const [x, y, s] of [[2.6, 43, 0.7], [3.8, 44.6, 0.5], [12.6, 45, 0.6], [11.4, 31.8, 0.55], [2.2, 37, 0.5]]) shape(null, () => { g.moveTo(x - 1.1 * s, y + 0.4 * s); g.quadraticCurveTo(x - 0.5 * s, y + 0.9 * s, x, y); g.quadraticCurveTo(x + 0.5 * s, y + 0.9 * s, x + 1.1 * s, y + 0.4 * s) }, 0.2)

  // mane, then neck
  shape('#a8452c', () => { g.moveTo(neckX(0) - neckW(0) - 0.9, -1); for (let y = 0; y <= 46; y += 1.15) g.quadraticCurveTo(neckX(y) - neckW(y) - 1.35, y + 0.35, neckX(y + 1.15) - neckW(y + 1.15) - 0.45, y + 1.15); g.lineTo(neckX(46), 46); g.lineTo(neckX(0), -1); g.closePath() })
  const neck = () => { g.moveTo(neckX(0) - neckW(0), -1); for (let y = 0; y <= 47; y++) g.lineTo(neckX(y) - neckW(y), y); for (let y = 47; y >= 0; y--) g.lineTo(neckX(y) + neckW(y), y); g.lineTo(neckX(0) + neckW(0), -1); g.closePath() }
  shape('#ffc94d', neck)
  // spots, clipped to the neck
  g.save(); g.beginPath(); neck(); g.clip()
  if (!sketch) { g.fillStyle = 'rgba(214,110,40,.28)'; g.beginPath(); for (let y = 0; y <= 47; y++) g.lineTo(neckX(y) + neckW(y) * 0.45, y); for (let y = 47; y >= 0; y--) g.lineTo(neckX(y) + neckW(y) + 1, y); g.fill() }
  for (let y = 0.6, row = 0; y < 46; y += 2.35, row++) {
    const n = neckW(y) > 3.4 ? 4 : neckW(y) > 2.5 ? 3 : 2
    for (let k = 0; k < n; k++) {
      const cx = neckX(y) + ((k + 0.5 + (row % 2 ? 0.28 : -0.12)) / n - 0.5) * neckW(y) * 2.1, s = (neckW(y) * 2 / n) * 0.42
      const pts = []; for (let a = 0; a < 6; a++) pts.push([cx + Math.cos(a / 6 * TAU + r()) * s * r.range(0.8, 1.15), y + Math.sin(a / 6 * TAU + r() * 0.4) * Math.min(1.05, s * 1.1)])
      shape('#c65a2b', () => poly(pts), 0.12)
    }
  }
  g.restore(); shape(null, neck)

  // head
  const hx = neckX(47), hy = 47.5
  for (const s of [-0.75, 0.75]) { shape('#ffc94d', () => { g.moveTo(hx + s - 0.28, hy + 3); g.lineTo(hx + s * 1.25 - 0.22, hy + 6.1); g.lineTo(hx + s * 1.25 + 0.22, hy + 6.1); g.lineTo(hx + s + 0.28, hy + 3); g.closePath() }); shape('#a8452c', () => g.arc(hx + s * 1.25, hy + 6.3, 0.5, 0, TAU)) }
  shape('#ffc94d', () => g.ellipse(hx - 3.1, hy + 2.7, 1.75, 0.8, -0.45, 0, TAU)); shape('#f58f7c', () => g.ellipse(hx - 3.1, hy + 2.7, 1.05, 0.38, -0.45, 0, TAU), 0.08)
  shape('#ffc94d', () => { g.moveTo(hx - 2.3, hy - 0.6); g.bezierCurveTo(hx - 2.9, hy + 3.2, hx - 1.2, hy + 4.4, hx + 0.6, hy + 4.1); g.bezierCurveTo(hx + 2.6, hy + 3.7, hx + 3.2, hy + 1.6, hx + 5.2, hy + 0.9); g.bezierCurveTo(hx + 7, hy + 0.3, hx + 6.7, hy - 2.1, hx + 4.8, hy - 2.2); g.bezierCurveTo(hx + 2.6, hy - 2.3, hx + 1.2, hy - 1.9, hx + 0.2, hy - 1.7); g.bezierCurveTo(hx - 1.2, hy - 1.6, hx - 2.1, hy - 1.8, hx - 2.3, hy - 0.6); g.closePath() })
  shape('#ffe6b0', () => { g.moveTo(hx + 4.0, hy + 1.35); g.bezierCurveTo(hx + 7.2, hy + 0.5, hx + 6.8, hy - 2.1, hx + 4.8, hy - 2.2); g.bezierCurveTo(hx + 3, hy - 2.2, hx + 2.9, hy + 0.9, hx + 4.0, hy + 1.35); g.closePath() })
  shape(INK, () => g.ellipse(hx + 5.6, hy + 0.2, 0.16, 0.28, 0.5, 0, TAU), 0); shape(null, () => { g.moveTo(hx + 3.3, hy - 1.15); g.quadraticCurveTo(hx + 4.9, hy - 1.75, hx + 6.1, hy - 0.9) }, 0.16)
  // leaf in the mouth
  shape('#43b86a', () => { g.moveTo(hx + 5.6, hy - 1.2); g.quadraticCurveTo(hx + 7.4, hy - 1.2, hx + 7.6, hy - 3.2); g.quadraticCurveTo(hx + 5.9, hy - 3, hx + 5.6, hy - 1.2); g.closePath() })
  // shades
  shape('#e8385f', () => g.roundRect(hx - 0.7, hy + 0.7, 2.6, 1.7, 0.6)); shape('#e8385f', () => g.roundRect(hx + 2.15, hy + 0.55, 1.75, 1.5, 0.55)); shape(null, () => { g.moveTo(hx + 1.9, hy + 1.7); g.lineTo(hx + 2.2, hy + 1.6); g.moveTo(hx - 0.7, hy + 1.8); g.lineTo(hx - 2.3, hy + 2.2) }, 0.3)
  if (!sketch) { g.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, w] of [[hx - 0.2, 0.45], [hx + 0.55, 0.22], [hx + 2.5, 0.35]]) { g.beginPath(); g.moveTo(x, hy + 0.95); g.lineTo(x + w, hy + 0.95); g.lineTo(x + w + 0.6, hy + 2.1); g.lineTo(x + 0.6, hy + 2.1); g.fill() } }
  // helmet
  shape('#ffffff', () => { g.moveTo(hx - 2.75, hy + 3.05); g.bezierCurveTo(hx - 2.6, hy + 5.9, hx + 2.3, hy + 5.9, hx + 2.7, hy + 3.05); g.closePath() }); shape('#ff7a3d', () => g.roundRect(hx - 3.1, hy + 2.75, 6.7, 0.6, 0.3)); shape('#ff7a3d', () => g.roundRect(hx - 0.5, hy + 3.3, 0.9, 1.9, 0.4))

  // a tiny colleague hanging off the neck
  const cx = 12.2, cy = 19.5
  shape(null, () => { g.moveTo(cx, cy + 1.4); g.lineTo(cx - 0.4, hy - 2.3) }, 0.14)
  shape('#ff7a3d', () => g.roundRect(cx - 0.75, cy - 0.9, 1.5, 1.9, 0.6)); shape('#2f6fd0', () => g.roundRect(cx - 0.8, cy - 2.4, 0.65, 1.7, 0.3)); shape('#2f6fd0', () => g.roundRect(cx + 0.15, cy - 2.4, 0.65, 1.7, 0.3)); shape('#f6c79c', () => g.arc(cx, cy + 1.6, 0.72, 0, TAU)); shape('#ffe14d', () => { g.arc(cx, cy + 1.75, 0.8, 0, Math.PI); g.closePath() }); shape('#e8385f', () => g.roundRect(cx + 1.0, cy - 1.7, 0.95, 0.9, 0.12))

  // jungle
  const leaf = (x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); shape(c, () => { g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, w, l, 0); g.quadraticCurveTo(l * 0.45, -w, 0, 0); g.closePath() }); shape(null, () => { g.moveTo(0, 0); g.lineTo(l * 0.85, 0) }, 0.09); g.restore() }
  const greens = ['#0d5a55', '#14776a', '#1f9a6e', '#54bd68', '#0f6a77']
  for (let k = 0; k < 34; k++) { const side = k % 2, x = side ? r.range(8.6, 15.8) : r.range(-0.4, 4.4); leaf(x, r.range(-1.5, 5), Math.PI / 2 + r.range(-0.9, 0.9), r.range(4, 9.5), r.range(1, 1.9), r.pick(greens)) }
  for (let k = 0; k < 9; k++) leaf(-0.2, 15 + k * 1.6, r.range(-0.5, 0.9), r.range(1.6, 2.7), 0.6, r.pick(greens))
  for (const [x, y, s, c] of [[3.0, 6.8, 1.1, '#f5436f'], [12.8, 8.6, 1.3, '#ff8f3d'], [10.4, 3.4, 1.0, '#ffd23d'], [1.2, 2.4, 0.9, '#c86ae0'], [14.6, 3.2, 0.9, '#f5436f']]) { for (let a = 0; a < 6; a++) shape(c, () => g.ellipse(x + Math.cos(a / 6 * TAU) * s * 0.75, y + Math.sin(a / 6 * TAU) * s * 0.75, s * 0.6, s * 0.42, a / 6 * TAU, 0, TAU)); shape('#fff2c8', () => g.arc(x, y, s * 0.42, 0, TAU)) }
}

function make(w, h, y0, y1, sketch) {
  const s = w / MURAL.w
  const c = canvas(w, h, (g) => {
    if (sketch) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h) }
    g.setTransform(s, 0, 0, -h / (y1 - y0), 0, h * y1 / (y1 - y0))
    paint(g, sketch)
  })
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  if (!sketch) t.colorSpace = THREE.SRGBColorSpace
  return t
}
export const muralTextures = () => once('mural', () => {
  const color = [make(2048, 3938, 0, 30, false), make(2048, 3938, 30, 60, false)], sketch = make(1024, 3938, 0, 60, true)
  const w = 78, h = 300, data = canvas(w, h, (g) => { g.drawImage(color[1].image, 0, 0, w, h / 2); g.drawImage(color[0].image, 0, h / 2, w, h / 2) }).getContext('2d').getImageData(0, 0, w, h).data
  return { color, sketch, small: { data, w, h } }
})
