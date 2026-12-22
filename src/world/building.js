import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { WorkMask } from './workmask.js'
import { maskTexture, muralWallMaterial, MURAL } from './facade.js'
import { mat } from './materials.js'
import { rng } from '../core/util.js'
import { Batch, propsMaterial } from './facade-kit.js'
import { tenement, life } from './facade-tenement.js'
import { shopFloor, Prints } from './facade-shops.js'
import { parapet, street } from './facade-street.js'
import { hotel } from './facade-hotel.js'

export const PARAPET = 0.95

/** Box with UVs in metres / s, so tiling textures run seamlessly across merged pieces. */
function wbox(w, h, d, x, y, z, s = 4) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z)
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i) / s, p.getZ(i) / s)
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i) / s, p.getY(i) / s)
    else uv.setXY(i, p.getX(i) / s, p.getY(i) / s)
  }
  return g
}
const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })
const vcMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 })
const mesh = (geo, m, parent, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o }

export class Building {
  constructor(scene, L) {
    this.L = L; this.scene = scene
    this.group = new THREE.Group(); scene.add(this.group)
    this.H = L.H; this.W = L.W; this.D = L.D
    this.strips = L.strips
    this.obstacles = []       // facade protrusions {x0,x1,y0,y1,d}
    this.colliders = [{ min: [-L.W / 2, 0, -L.D], max: [L.W / 2, L.H, 0], main: true }]
    this.edgeZ = 0.16
    this.P = new Batch(); this.prints = new Prints()
    if (L.kind === 'windows') this.buildWindows(); else this.buildMural()
    this.maskTex.needsUpdate = true
    this.buildParapet()
    this.buildStreet()
    this.P.build(propsMaterial(), this.group); this.prints.build(this.group)
  }

  /** How far the facade sticks out at (x, y), sampled with the climber's half-width. */
  bump(x, y, pad = 0.3) {
    let d = 0
    for (const o of this.obstacles) if (x > o.x0 - pad && x < o.x1 + pad && y > o.y0 && y < o.y1 && o.d > d) d = o.d
    return d
  }
  obstacle(x, y, w, h, d) { this.obstacles.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, d }) }

  buildWindows() {
    const { L, group } = this, { W, H, D, floors, floorH, base, strips } = L, r = rng(L.seed)
    const ww = 3.7, wh = 2.15
    const cells = []
    for (let s = 0; s < strips.length; s++) for (let f = 0; f < floors; f++) cells.push({ x: strips[s], y: base + f * floorH + 1.75, w: ww, h: wh, strip: s })
    this.mask = new WorkMask({ x0: -W / 2, y0: base, w: W, h: H - base, ppm: 20, cells, mode: 'glass', seed: L.seed })
    this.maskTex = maskTexture(this.mask)

    // what sticks out: ledges, sills, air conditioners, flower boxes (the climber steps over or pushes off)
    for (let f = 0; f <= floors; f++) this.obstacle(0, base + f * floorH + (f === floors ? 0 : 0.12), W, 0.24, 0.16)
    for (const x of strips) for (let f = 0; f < floors; f++) this.obstacle(x, base + f * floorH + 1.75 - wh / 2 - 0.05, ww + 0.4, 0.18, 0.2)
    const extras = []
    for (let s = 0; s < 3; s++) {
      const used = new Set()
      for (let k = 0; k < 5; k++) {
        const f = 1 + Math.floor(r() * (floors - 2)); if (used.has(f) || used.has(f + 1) || used.has(f - 1)) continue
        used.add(f)
        const x = strips[s] + r.pick([-1.15, 0, 1.15]), y = base + f * floorH + 0.33
        if (k < 3) this.obstacle(x, y, 1.05, 0.62, 0.55); else { this.obstacle(x, y + 0.15, 1.5, 0.4, 0.4); for (let q = 0; q < 80; q++) r() }
        extras.push({ kind: k < 3 ? 'ac' : 'flowers', x, y, seed: s * 7 + k })
      }
    }
    this.obstacle(0, base - 0.15, W, 0.5, 0.27)

    tenement(this, { ww, wh, cells, extras, P: this.P })
    shopFloor(this, this.P)
    life(this, this.P)
  }

  buildMural() {
    const { L, group } = this, { strips } = L, mw = MURAL.w, y0 = L.base
    const cells = [], cw = mw / 3, rows = 12, ch = MURAL.h / rows
    for (let s = 0; s < 3; s++) for (let f = 0; f < rows; f++) cells.push({ x: strips[s], y: y0 + (f + 0.5) * ch, w: cw, h: ch, strip: s })
    this.mask = new WorkMask({ x0: -mw / 2, y0, w: mw, h: MURAL.h, ppm: 18, cells, mode: 'mural', seed: L.seed })
    this.maskTex = maskTexture(this.mask)
    const mm = muralWallMaterial(this.mask, this.maskTex); this.pick = mm.userData.pick
    mesh(wbox(mw, MURAL.h, 1, 0, y0 + MURAL.h / 2, -0.5, 6), mm, group)
    // belt courses to hop over and floodlights on brackets, the only things in the way
    for (const y of [y0 - 0.05, y0 + MURAL.h + 0.12]) this.obstacle(0, y, mw, 0.36, 0.26)
    const lights = [[-6.6, y0 + 41], [-3.9, y0 + 14], [1.3, y0 + 49], [-1.2, y0 + 24], [6.4, y0 + 33], [4.2, y0 + 9]]
    for (const [x, y] of lights) this.obstacle(x, y, 0.5, 0.6, 0.7)
    hotel(this, this.P, this.prints, lights)
  }

  buildParapet() {
    const { L, H, W, D } = this
    const cy = H + PARAPET
    parapet(this.P, L, PARAPET)
    const t = cy + 0.04
    this.colliders.push({ min: [-W / 2 - 0.1, H, -0.42], max: [W / 2 + 0.1, t, 0.14], parapet: true }, { min: [-W / 2, H, -D], max: [W / 2, t, -D + 0.42] }, { min: [-W / 2, H, -D], max: [-W / 2 + 0.42, t, 0] }, { min: [W / 2 - 0.42, H, -D], max: [W / 2, t, 0] })
    this.edgeY = t + 0.03
  }

  buildStreet() {
    const { L } = this, dx = L.door, hx = -L.W / 2 + 0.6, hz = 4.4, bx = L.W / 2 + 0.6
    this.door = new THREE.Vector3(dx, 0, 0.9)
    street(this, this.P, this.prints)
    this.colliders.push({ min: [dx - 1.1, 2.7, 0], max: [dx + 1.1, 3.1, 1.65], bounce: 0.75 })
    this.obstacle(dx, 2.9, 2.0, 0.5, 1.65)
    this.colliders.push({ min: [hx - 1.1, 0, hz - 0.6], max: [hx + 1.1, 1.45, hz + 0.6] }, { min: [bx - 1.1, 0, 2], max: [bx + 1.1, 1.38, 3.2], bounce: 0.5 })
  }

  dispose() { this.scene.remove(this.group) }
}
export { mesh, vcMat, vcMetal, wbox, RoundedBoxGeometry, mat }
