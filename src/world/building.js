import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { WorkMask } from './workmask.js'
import { maskTexture, glassMaterial, muralWallMaterial, MURAL } from './facade.js'
import { mottled, brick, canvasTex } from './textures.js'
import { mat } from './materials.js'
import { box, rbox, cyl, merge, tint } from './city.js'
import { rng } from '../core/util.js'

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
    if (L.kind === 'windows') this.buildWindows(); else this.buildMural()
    this.maskTex.needsUpdate = true
    this.buildParapet()
    this.buildStreet()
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

    const wall = [], trim = []
    // side and back
    wall.push(wbox(W - 0.02, H, D - 0.4, 0, H / 2, -D / 2 - 0.2))
    // front skin: piers and spandrels
    const xs = [-W / 2, ...strips.flatMap((x) => [x - ww / 2, x + ww / 2]), W / 2]
    for (let i = 0; i < xs.length; i += 2) wall.push(wbox(xs[i + 1] - xs[i], H - base, 0.4, (xs[i] + xs[i + 1]) / 2, (H + base) / 2, -0.2))
    for (const x of strips) for (let f = 0; f <= floors; f++) {
      const y0 = f === 0 ? base : base + (f - 1) * floorH + 1.75 + wh / 2, y1 = f === floors ? H : base + f * floorH + 1.75 - wh / 2
      wall.push(wbox(ww, y1 - y0, 0.4, x, (y0 + y1) / 2, -0.2))
    }
    mesh(mergeGeometries(wall), new THREE.MeshStandardMaterial({ map: brick(L.brick, L.mortar), roughness: 0.88 }), group)

    // trims: ledges, frames, sills, quoins
    const TR = L.trim
    for (let f = 0; f <= floors; f++) { const y = base + f * floorH + (f === floors ? 0 : 0.12); trim.push(rbox(W + 0.24, 0.2, 0.32, 0, y, 0, TR, 0.05)); this.obstacle(0, y, W, 0.24, 0.16) }
    for (const x of strips) for (let f = 0; f < floors; f++) {
      const y = base + f * floorH + 1.75, t = 0.13
      trim.push(rbox(ww + t * 2, t, 0.34, x, y + wh / 2 + t / 2, -0.08, 0xfffaf0, 0.03), rbox(t, wh, 0.34, x - ww / 2 - t / 2, y, -0.08, 0xfffaf0, 0.03), rbox(t, wh, 0.34, x + ww / 2 + t / 2, y, -0.08, 0xfffaf0, 0.03))
      trim.push(rbox(ww + 0.46, 0.14, 0.5, x, y - wh / 2 - 0.07, 0, 0xfffaf0, 0.05)); this.obstacle(x, y - wh / 2 - 0.05, ww + 0.4, 0.18, 0.2)
    }
    for (const sx of [-1, 1]) for (let y = base + 0.5, k = 0; y < H - 0.4; y += 0.55, k++) trim.push(rbox(k % 2 ? 0.75 : 0.5, 0.5, 0.12, sx * (W / 2 - (k % 2 ? 0.375 : 0.25)), y, 0.02, TR, 0.04))
    mesh(merge(trim), vcMat, group)

    // glass
    const g = [], aWin = [], aLoc = []
    cells.forEach((c, i) => {
      g.push(new THREE.PlaneGeometry(ww, wh).translate(c.x, c.y, -0.17))
      for (const [u, v] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { aWin.push(ww, wh, i * 1.37 + L.seed, 0); aLoc.push(u * ww / 2, v * wh / 2) }
    })
    const gg = mergeGeometries(g)
    gg.setAttribute('aWin', new THREE.Float32BufferAttribute(aWin, 4)); gg.setAttribute('aLocal', new THREE.Float32BufferAttribute(aLoc, 2))
    mesh(gg, glassMaterial(this.mask, this.maskTex, L.env), group, false)

    // obstacles: air conditioners, flower boxes, a satellite dish or two
    const parts = []
    for (let s = 0; s < 3; s++) {
      const used = new Set()
      for (let k = 0; k < 5; k++) {
        const f = 1 + Math.floor(r() * (floors - 2)); if (used.has(f) || used.has(f + 1) || used.has(f - 1)) continue
        used.add(f)
        const x = strips[s] + r.pick([-1.15, 0, 1.15]), y = base + f * floorH + 0.33
        if (k < 3) {
          parts.push(rbox(1.05, 0.62, 0.5, x, y, 0.28, 0xf3f1ea, 0.07), tint(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 20).rotateX(Math.PI / 2).translate(x - 0.2, y, 0.54), 0x59606e), tint(new THREE.TorusGeometry(0.24, 0.025, 6, 20).translate(x - 0.2, y, 0.56), 0xd9d6cc), box(0.24, 0.05, 0.03, x + 0.3, y + 0.12, 0.54, 0x9aa0aa), box(0.24, 0.05, 0.03, x + 0.3, y, 0.54, 0x9aa0aa), box(0.24, 0.05, 0.03, x + 0.3, y - 0.12, 0.54, 0x9aa0aa))
          this.obstacle(x, y, 1.05, 0.62, 0.55)
        } else {
          parts.push(rbox(1.5, 0.3, 0.36, x, y + 0.12, 0.2, 0xb8593a, 0.05))
          for (let q = 0; q < 16; q++) { const px = x + r.range(-0.68, 0.68), pz = 0.2 + r.range(-0.12, 0.14); parts.push(tint(new THREE.IcosahedronGeometry(r.range(0.08, 0.14), 1).translate(px, y + r.range(0.28, 0.42), pz), r.pick([0x3f9b57, 0x57b566, 0x3f9b57, 0xf5436f, 0xffd23d, 0xff8fb8]))) }
          this.obstacle(x, y + 0.15, 1.5, 0.4, 0.4)
        }
      }
    }
    if (parts.length) mesh(merge(parts), vcMat, group)

    // shop floor
    const shop = [rbox(W + 0.3, 0.5, 0.5, 0, base - 0.15, 0.02, TR, 0.08), box(W, 0.6, 0.12, 0, 0.3, 0.04, 0x55494a)]
    this.obstacle(0, base - 0.15, W, 0.5, 0.27)
    for (const x of [-5.4, 0, 5.4]) shop.push(rbox(4.1, 3.1, 0.12, x, 2.35, 0.03, 0x2f4a4a, 0.05))
    mesh(merge(shop), vcMat, group)
    const shopTex = canvasTex(1536, 288, (c, w, h) => {
      const names = L.shops
      for (let i = 0; i < 3; i++) {
        const x = i * w / 3, gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, ['#ffe0a0', '#bfe8ef', '#ffc9b8'][i]); gr.addColorStop(1, ['#e79a55', '#6fb2c4', '#d9716a'][i])
        c.fillStyle = gr; c.fillRect(x, 0, w / 3, h)
        c.fillStyle = ['#8a3f2a', '#1f5a6e', '#7a2440'][i]; c.fillRect(x, 0, w / 3, 70)
        c.fillStyle = '#fff6e4'; c.font = '700 40px "Unbounded Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(names[i], x + w / 6, 38)
        c.fillStyle = 'rgba(40,20,30,.35)'; c.fillRect(x, 230, w / 3, 58)
        const q = rng(i + 4); for (let k = 0; k < 14; k++) { c.fillStyle = q.pick(['#fff3d6', '#e8503a', '#35b39a', '#f2b632', '#7a5bc4']); c.beginPath(); c.roundRect(x + 30 + k * 32, 230 - q.range(30, 90), 24, 90, 8); c.fill() }
        c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(x + 120, 70); c.lineTo(x + 230, 70); c.lineTo(x + 110, h); c.lineTo(x, h); c.fill()
      }
    })
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.PlaneGeometry(3.9, 2.9); const uv = pg.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + i) / 3)
      mesh(pg.translate([-5.4, 0, 5.4][i], 2.35, 0.1), new THREE.MeshStandardMaterial({ map: shopTex, roughness: 0.2, emissiveMap: shopTex, emissive: 0xffffff, emissiveIntensity: 0.25 }), group, false)
    }
  }

  buildMural() {
    const { L, group } = this, { W, H, D, strips } = L, mw = MURAL.w, y0 = L.base
    const cells = [], cw = mw / 3, rows = 12, ch = MURAL.h / rows
    for (let s = 0; s < 3; s++) for (let f = 0; f < rows; f++) cells.push({ x: strips[s], y: y0 + (f + 0.5) * ch, w: cw, h: ch, strip: s })
    this.mask = new WorkMask({ x0: -mw / 2, y0, w: mw, h: MURAL.h, ppm: 18, cells, mode: 'mural', seed: L.seed })
    this.maskTex = maskTexture(this.mask)
    const conc = mottled('#e9e0d2', { seed: 7, contrast: 0.1, cracks: 5 })
    const concDark = new THREE.MeshStandardMaterial({ map: mottled('#cdbfae', { seed: 9, contrast: 0.12 }), roughness: 0.9 })
    const mm = muralWallMaterial(this.mask, this.maskTex, conc); this.pick = mm.userData.pick
    mesh(wbox(mw, MURAL.h, 1, 0, y0 + MURAL.h / 2, -0.5, 6), mm, group)
    mesh(mergeGeometries([wbox(mw, H - y0 - MURAL.h, 1, 0, (H + y0 + MURAL.h) / 2, -0.5, 6), wbox(W - 0.1, H, D - 1, 0, H / 2, -D / 2 - 0.5, 6), wbox(0.7, H, 0.9, -W / 2 + 0.35, H / 2, -0.55, 6), wbox(0.7, H, 0.9, W / 2 - 0.35, H / 2, -0.55, 6)]), concDark, group)
    // glazed slots on both sides of the mural
    const glass = [], trim = []
    for (const sx of [-1, 1]) {
      const x = sx * (mw / 2 + (W - mw) / 4 - 0.18)
      glass.push(new THREE.PlaneGeometry(1.7, H - 2).translate(x, H / 2, -0.62))
      for (let y = 1.6; y < H - 1; y += 1.65) trim.push(rbox(1.75, 0.12, 0.3, x, y, -0.5, 0x3a4356, 0.03))
      trim.push(rbox(0.1, H - 2, 0.3, x, H / 2, -0.52, 0x3a4356, 0.03))
    }
    mesh(mergeGeometries(glass), new THREE.MeshStandardMaterial({ color: 0x2c5b78, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.8 }), group, false)
    // belt courses: small ledges to hop over
    for (const y of [y0 - 0.05, y0 + MURAL.h + 0.12]) { trim.push(rbox(mw + 0.3, 0.3, 0.5, 0, y, 0, 0xf6efe2, 0.08)); this.obstacle(0, y, mw, 0.36, 0.26) }
    // floodlights on brackets, the only things in the way
    for (const [x, y] of [[-6.6, y0 + 41], [-3.9, y0 + 14], [1.3, y0 + 49], [-1.2, y0 + 24], [6.4, y0 + 33], [4.2, y0 + 9]]) {
      trim.push(rbox(0.12, 0.12, 0.5, x, y, 0.22, 0x3a4356, 0.03), tint(new THREE.CylinderGeometry(0.22, 0.34, 0.42, 16).rotateX(1.1).translate(x, y - 0.04, 0.56), 0x3a4356), tint(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 16).rotateX(1.1).translate(x, y - 0.13, 0.75), 0xfff0c0))
      this.obstacle(x, y, 0.5, 0.6, 0.7)
    }
    // lobby
    for (let i = -3; i <= 3; i++) trim.push(rbox(0.5, y0 - 0.5, 0.5, i * 2.5, (y0 - 0.5) / 2, 0.05, 0xf6efe2, 0.08))
    for (const y of [3.2, 6.4]) trim.push(rbox(mw, 0.2, 0.3, 0, y, 0.08, 0x3a4356, 0.04))
    mesh(merge(trim), vcMat, group)
    const lob = canvasTex(1024, 640, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f7b267'); gr.addColorStop(1, '#8d3b56'); c.fillStyle = gr; c.fillRect(0, 0, w, h)
      const q = rng(2); for (let k = 0; k < 9; k++) { c.fillStyle = '#ffe9b8'; c.beginPath(); c.arc(60 + k * 113, q.range(80, 220), q.range(12, 26), 0, 7); c.fill(); c.fillRect(59 + k * 113, 0, 3, 90) }
      for (let k = 0; k < 8; k++) { c.fillStyle = q.pick(['#2c7d68', '#1f5d5a', '#3f9b57']); for (let a = -3; a <= 3; a++) { c.save(); c.translate(70 + k * 126, 600); c.rotate(a * 0.32); c.beginPath(); c.ellipse(0, -80, 15, 80, 0, 0, 7); c.fill(); c.restore() } }
    })
    mesh(new THREE.PlaneGeometry(mw, y0 - 0.4).translate(0, (y0 - 0.4) / 2, 0.02), new THREE.MeshStandardMaterial({ map: lob, roughness: 0.12, emissive: 0xffffff, emissiveMap: lob, emissiveIntensity: 0.35 }), group, false)
  }

  buildParapet() {
    const { L, group, H, W, D } = this
    const p = [], y = H + PARAPET / 2 - 0.02
    p.push(rbox(W + 0.24, PARAPET, 0.5, 0, y, -0.13, L.parapet, 0.04), rbox(W + 0.24, PARAPET, 0.4, 0, y, -D + 0.2, L.parapet, 0.04), rbox(0.4, PARAPET, D, -W / 2 + 0.2, y, -D / 2, L.parapet, 0.04), rbox(0.4, PARAPET, D, W / 2 - 0.2, y, -D / 2, L.parapet, 0.04))
    // metal coping
    const cy = H + PARAPET
    p.push(rbox(W + 0.4, 0.08, 0.66, 0, cy, -0.13, L.coping, 0.03), rbox(W + 0.4, 0.08, 0.56, 0, cy, -D + 0.2, L.coping, 0.03), rbox(0.56, 0.08, D, -W / 2 + 0.2, cy, -D / 2, L.coping, 0.03), rbox(0.56, 0.08, D, W / 2 - 0.2, cy, -D / 2, L.coping, 0.03))
    mesh(merge(p), vcMat, group)
    const t = cy + 0.04
    this.colliders.push({ min: [-W / 2 - 0.1, H, -0.42], max: [W / 2 + 0.1, t, 0.14], parapet: true }, { min: [-W / 2, H, -D], max: [W / 2, t, -D + 0.42] }, { min: [-W / 2, H, -D], max: [-W / 2 + 0.42, t, 0] }, { min: [W / 2 - 0.42, H, -D], max: [W / 2, t, 0] })
    this.edgeY = t + 0.03
  }

  buildStreet() {
    const { L, group } = this
    const p = []
    // lift lobby door
    const dx = L.door
    this.door = new THREE.Vector3(dx, 0, 0.9)
    p.push(rbox(1.9, 2.75, 0.3, dx, 1.37, 0.06, 0x2d3346, 0.06), rbox(0.76, 2.3, 0.1, dx - 0.4, 1.2, 0.2, 0xc8ced8, 0.03), rbox(0.76, 2.3, 0.1, dx + 0.4, 1.2, 0.2, 0xc8ced8, 0.03), rbox(0.5, 0.26, 0.08, dx, 2.55, 0.23, 0xff7a3d, 0.04))
    mesh(merge(p), vcMetal, group)
    // striped canopy: soft landing if you are lucky
    const can = []
    for (let i = 0; i < 6; i++) can.push(tint(new THREE.BoxGeometry(0.37, 0.07, 1.6).rotateX(0.22).translate(dx - 0.925 + i * 0.37, 3.05, 0.85), i % 2 ? 0xfff4e2 : 0xf2543d), rbox(0.37, 0.26, 0.05, dx - 0.925 + i * 0.37, 2.76, 1.64, i % 2 ? 0xfff4e2 : 0xf2543d, 0.02))
    mesh(merge(can), vcMat, group)
    this.colliders.push({ min: [dx - 1.1, 2.7, 0], max: [dx + 1.1, 3.1, 1.65], bounce: 0.75 })
    this.obstacle(dx, 2.9, 2.0, 0.5, 1.65)

    // hot-dog cart, bench, bins
    const s = [], hx = -L.W / 2 + 0.6, hz = 4.4
    s.push(rbox(2.1, 0.85, 1.05, hx, 0.95, hz, 0xffc53d, 0.12), rbox(2.2, 0.08, 1.15, hx, 1.42, hz, 0xe9ecf0, 0.03), rbox(1.1, 0.24, 0.12, hx, 0.98, hz + 0.54, 0xe8503a, 0.05), cyl(0.03, 0.03, 1.5, hx, 2.1, hz, 0xd0d4da, 8))
    for (let i = 0; i < 8; i++) s.push(tint(new THREE.ConeGeometry(1.5, 0.55, 4, 1, true, i * Math.PI / 4, Math.PI / 4).translate(hx, 2.95, hz), i % 2 ? 0xfff4e2 : 0xe8503a))
    for (const o of [-0.7, 0.7]) s.push(tint(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 18).rotateX(Math.PI / 2).translate(hx + o, 0.34, hz + 0.5), 0x2b2b33))
    s.push(tint(new THREE.CapsuleGeometry(0.1, 0.5, 4, 10).rotateZ(Math.PI / 2).translate(hx + 0.3, 1.55, hz), 0xc8472f), tint(new THREE.CapsuleGeometry(0.13, 0.42, 4, 10).rotateZ(Math.PI / 2).translate(hx + 0.3, 1.5, hz), 0xf0b767))
    const bx = L.W / 2 + 0.6
    s.push(rbox(2.2, 1.15, 1.2, bx, 0.72, 2.6, 0x2f8f6b, 0.08), rbox(2.3, 0.1, 1.3, bx, 1.34, 2.6, 0x26765a, 0.04), box(0.1, 0.7, 1.22, bx - 0.5, 0.8, 2.6, 0x26765a), box(0.1, 0.7, 1.22, bx + 0.5, 0.8, 2.6, 0x26765a))
    for (const [x, z, q] of [[bx - 1.7, 2.4, 0.42], [bx - 1.5, 3.1, 0.34]]) s.push(tint(new THREE.SphereGeometry(q, 14, 10).scale(1, 0.85, 1).translate(x, q * 0.8, z), 0x33343f), tint(new THREE.ConeGeometry(0.1, 0.2, 8).translate(x, q * 1.72, z), 0x33343f))
    mesh(merge(s), vcMat, group)
    this.colliders.push({ min: [hx - 1.1, 0, hz - 0.6], max: [hx + 1.1, 1.45, hz + 0.6] }, { min: [bx - 1.1, 0, 2], max: [bx + 1.1, 1.38, 3.2], bounce: 0.5 })
  }

  dispose() { this.scene.remove(this.group) }
}
export { mesh, vcMat, vcMetal, wbox, RoundedBoxGeometry, mat }
