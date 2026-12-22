import * as THREE from 'three'
import { canvas } from './textures.js'
import { once } from './facade-kit.js'
import { paintGus as paint } from './facade-gus.js'

// "Gus", a 60 m giraffe who is also in the trade. Drawn in metres, origin bottom-left, y up.
export const MURAL = { w: 15.6, h: 60 }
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
