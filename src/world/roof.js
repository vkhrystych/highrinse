import * as THREE from 'three'
import { PARAPET } from './building.js'
import { canvasTex } from './textures.js'
import { rng } from '../core/util.js'
import { Atlas } from './roof-atlas.js'
import { K, Kit, LIGHTS, MAT, cloth, m, paint, propMaterial, wood } from './roof-kit.js'
import { buildFloor, floorDetails } from './roof-floor.js'
import { BUILD } from './roof-anchors.js'
import { Pigeons, Washing, catGeo } from './roof-life.js'
import { LAYOUT } from './roof-layout.js'
import * as P from './roof-props.js'

/** strength 0..1. Below 0.7 the anchor will let go sooner or later. */
export const ANCHORS = {
  beam: { strength: 1, wobble: 0 }, ring: { strength: 1, wobble: 0 }, post: { strength: 0.95, wobble: 0.004 },
  pipe: { strength: 0.35, wobble: 0.05 }, antenna: { strength: 0.12, wobble: 0.14 }, vent: { strength: 0.2, wobble: 0.09 },
  gnome: { strength: 0.03, wobble: 0.2 }, neon: { strength: 0.3, wobble: 0.06 }, chair: { strength: 0.05, wobble: 0.2 },
}
/** Where a carabiner sits: height, and how far it stands off the middle of the thing. */
const TIE_Z = { beam: 0.16, post: 0.27 }
const TIE = { beam: 0.82, ring: 1.1, post: 0.72, pipe: 0.7, antenna: 0.62, vent: 0.55, gnome: 0.45, neon: 0.78, chair: 0.45 }
const LOOSE = ['antenna', 'pipe', 'gnome', 'chair', 'vent'], cache = {}
let atlas = null

export class Roof {
  constructor(scene, b, level) {
    const L = { ...level, ...LAYOUT[level.id] }
    this.b = b; this.L = L
    const g = this.group = new THREE.Group(); scene.add(g); this.scene = scene
    const { H, W } = b, r = rng(L.seed + 50), at = atlas ??= new Atlas(), mat = this.mat = propMaterial(at.tex)
    this.colliders = []
    const solid = (x, z, w, h, d) => this.colliders.push({ min: [x - w / 2, H, z - d / 2], max: [x + w / 2, H + h, z + d / 2] }), N = L.neon
    LIGHTS.uH.value = H; LIGHTS.uLamp.value.forEach((v) => v.set(0, -999, 0, 0))
    if (N) { LIGHTS.uNeon.value.set(N.x, H + 4.7, N.z + 0.3, 4); LIGHTS.uNeonC.value.set(0xff3a7c).multiplyScalar(1.15) } else LIGHTS.uNeonC.value.set(0)
    buildFloor(L, H, g, N && { tex: cache.sign ??= signPicture(N.text), rect: [N.x - 4.6, H + 3.1, 9.2, 4.0], z: N.z + 0.2 })

    const k = new Kit(at, 150000), add = (geo, cast = true) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o }
    floorDetails(k, L, r); for (const [x, z, w] of L.floor.boards) solid(x, z, w * 0.96, 0.061, 1.1)

    // stair head with the lift
    const [hx, hz] = L.hut; P.hut(k, L, hx, hz, N ? 0.42 : 0); solid(hx, hz, 4.05, 2.9, 3.05)
    this.lift = new THREE.Vector3(hx - 0.6, H, hz + 1.5 + 0.7)

    // rope crate
    const [cx, cz] = L.crate; this.crate = new THREE.Vector3(cx, H, cz); k.at(cx, 0, cz, null, () => P.crate(k, r)); solid(cx, cz, 1.5, 0.6, 0.95)
    this.crateRopes = new THREE.Group(); g.add(this.crateRopes); { const c = new Kit(at, 9000); P.crateCoils(c); const o = add(c.geometry()); o.position.set(cx, H, cz); this.crateRopes.add(o) }

    this.fanAt = []
    for (const [x, z] of L.ac) { P.acUnit(k, x, z, { sticker: z < -9 }); this.fanAt.push([x, 1.27, z]); solid(x, z, 1.95, 1.4, 1.35) }
    this.dress = N ? this.hotel(k, L, solid) : this.sunny(k, L, solid)
    this.static = add(k.geometry()); this.static.position.y = H

    // spinning fans
    const fk = new Kit(at, 1200); for (let i = 0; i < 5; i++) fk.at(0, 0, 0, [0, i * Math.PI * 0.4, 0], () => fk.surf((u, v) => { const q = 0.07 + v * 0.42, a = (u - 0.5) * (0.62 + v * 0.25) + v * 0.35; return [Math.sin(a) * q, (u - 0.5) * 0.13 * (1.2 - v * 0.5), Math.cos(a) * q] }, 5, 5, paint(0x7c838c, 0.3), { both: 1 })); fk.lathe([[0.08, -0.05], [0.08, 0.04], [0.05, 0.07], [0, 0.07]], paint(0x59606a, 0.4))
    this.fans = new THREE.InstancedMesh(fk.geometry(), mat, this.fanAt.length); this.fans.frustumCulled = false; this.fans.receiveShadow = true; g.add(this.fans)

    const [catAt, line, flags] = this.dress; this.cat = add(catGeo(at)); this.cat.position.set(catAt[0], H + catAt[1], catAt[2]); this.cat.rotation.y = catAt[3]
    this.cloth = new Washing(g, mat, at, line, flags, H)

    // anchors
    this.anchors = L.anchors.map(([type, x, z, rot = 0], id) => {
      const geo = (() => { const q = new Kit(at, 14000); q.seed = 11 + id * 131; BUILD[type](q); return q.geometry() })()
      const o = add(geo); o.position.set(x, H, z); o.rotation.y = rot
      if (!LOOSE.includes(type)) solid(x, z, type === 'beam' ? 3 : 0.8, 1, 0.6)
      return { id, type, ...ANCHORS[type], obj: o, tie: new THREE.Vector3(x, H + TIE[type], z + (TIE_Z[type] || 0)), shake: 0, uses: 0, gone: false }
    })

    // edge protectors, shown once placed
    const pg = padGeo(at); this.pads = L.strips.map((x) => { const o = add(pg); o.position.set(x, H, 0); o.visible = false; return o })
    this.pigeons = new Pigeons(g, L, H, W, r, mat, at, [...this.colliders, ...this.anchors.map(({ tie: { x, z } }) => ({ min: [x - 0.4, 0, z - 0.4], max: [x + 0.4, 0, z + 0.4] }))])
    this.update(0, 0, FAR)
  }

  /** Sunny residential roof. Returns [cat, laundry line, pennant strings]. */
  sunny(k, L, solid) {
    const [ux, uz] = L.umbrella, [lx, lz] = L.laundry
    P.dish(k, -6.9, 3.0, -10.2, 0.5, 1.1); P.dish(k, -4.2, 3.06, -9.8, -0.6, 0.8, 0x8f9aa0); P.turbine(k, -5.6, 2.96, -10.7)
    P.drum(k, -2.98, -9.85, 0.35); solid(-2.98, -9.85, 0.8, 0.65, 0.8); P.posterBoard(k, 0.05, -10.25, -0.3); solid(0.05, -10.35, 1.2, 1.9, 0.6); P.stool(k, -0.33, -9.25, 0.4, 0x2f7f86); P.junk(k, 0.95, -11.25, -0.2)
    P.duct(k, [[4.4, -11.2], [4.4, -11.72], [-3.55, -11.72]], 0.46, 0.4, 0.5); solid(0.4, -11.72, 8.4, 0.75, 0.55); P.turbine(k, 2.55, 0.0, -11.2, 1.1)
    P.parasol(k, ux, uz); P.lounger(k, ux + 0.72, uz + 0.35, 0.12, 0xb5482f, 0xb9ab8e); solid(ux + 0.72, uz + 0.3, 0.7, 0.35, 1.8)
    k.at(ux - 0.62, 0, uz + 0.42, null, () => { k.lathe([[0.17, 0], [0.16, 0.02], [0.02, 0.04], [0.02, 0.42], [0.24, 0.44], [0.24, 0.46], [0, 0.46]], paint(0x2f7f78, 0.5), { b: 0.006 }); k.lathe([[0, 0], [0.032, 0], [0.036, 0.14], [0.034, 0.14], [0.03, 0.1], [0, 0.1]], m(0xc98a22, K.GLASS, 0.06, 0, 0.05), { x: 0.05, y: 0.46, b: 0.003 }); k.tube([[0.05, 0.5, 0], [0.09, 0.66, 0.02]], 0.004, paint(0xb8352a, 0), { seg: 5 }); k.print('news', 0.25, 0.175, -0.07, 0.4625, 0.05, { r: [-Math.PI / 2, 0, 0.7] }) })
    P.pool(k, 1.25, -8.85, 0.78); solid(1.25, -8.85, 1.4, 0.2, 1.4)
    k.at(8.24, 0, -7.3, [0, -Math.PI / 2, 0], () => P.chimney(k, 0, 0, 1.05)); solid(8.24, -7.3, 0.6, 2, 1.1); P.tomatoes(k, 8.22, -5.3, -Math.PI / 2, 3); solid(8.25, -5.3, 0.4, 1, 1.5)
    P.loft(k, -8.2, -6.3, Math.PI / 2); solid(-8.2, -6.3, 0.6, 2, 1.2); P.solar(k, -8.1, -3.75, Math.PI / 2, 2); solid(-8.2, -3.75, 0.8, 0.9, 2.2); P.telescope(k, 8.05, -0.98, 0.25); solid(8.05, -0.98, 0.3, 1.3, 0.3)
    // clothes line, pennants, bulbs waiting for the evening
    for (const s of [-1, 1]) { k.lathe([[0.16, 0], [0.15, 0.05], [0.05, 0.09]], MAT.concrete, { x: lx + s * 2.02, z: lz, b: 0.01 }); k.cyl(0.032, 0.036, 2.16, lx + s * 2.02, 1.08, lz, paint(0x4f7f88, 0.7), { seg: 12 }); k.cyl(0.02, 0.02, 0.5, lx + s * 2.02, 2.06, lz, paint(0x4f7f88, 0.7), { r: [Math.PI / 2, 0, 0], seg: 8 }) } const ln = []; for (let i = 0; i <= 16; i++) ln.push([lx - 2 + i / 4, 2.03 - 0.09 * Math.sin(Math.PI * i / 16), lz]); k.tube(ln, 0.006, cloth(0xb9ab8e), { seg: 5 })
    k.at(lx + 0.4, 0, lz + 0.42, [0, 0.4, 0], () => { k.lathe([[0, 0.01], [0.2, 0.01], [0.27, 0.24], [0.285, 0.25], [0.26, 0.25], [0.2, 0.05]], m(0xb08a4e, K.ROPE, 0.8, 0, 0.3), { b: 0.006, seg: 26 }); k.ball(0.22, 0.09, 0.2, 0, 0.21, 0, cloth(0xb9ab8e), { fn: (a, b, c) => 1 + 0.1 * Math.sin(a * 7 + c * 5) }); k.ball(0.12, 0.07, 0.1, 0.06, 0.27, 0.03, cloth(0x3a7f96), { fn: (a, b, c) => 1 + 0.12 * Math.sin(a * 6 - c * 7) }) })
    const pole = (x, z, h) => { k.lathe([[0.15, 0], [0.14, 0.05], [0.04, 0.09]], MAT.concrete, { x, z, b: 0.01 }); k.cyl(0.026, 0.03, h, x, h / 2, z, wood(0xa8875a, 0.6), { seg: 10 }) }; pole(3.32, -9.35, 3.1); pole(8.35, -8.9, 3.0)
    P.lights(k, [[-3.45, 2.95, -8.25], [3.32, 3.05, -9.35], [8.35, 2.95, -8.9]], 0)
    return [[1.35, 0.705, -11.7, -0.35], L.laundry, [[[-3.45, 2.8, -8.35], [3.32, 2.7, -9.35]]]]
  }

  /** Hotel roof at golden hour: the sign, the bar, everything lit. */
  hotel(k, L, solid) {
    const N = L.neon, H = this.b.H, [tx, tz] = L.tank, lamp = LIGHTS.uLamp.value
    P.hotelSign(k, N); this.colliders.push({ min: [N.x - 4.4, H, N.z - 0.3], max: [N.x + 4.4, H + 6, N.z + 0.1] }); P.tank(k, tx, tz); solid(tx, tz, 2, 4.4, 2)
    P.dish(k, 5.0, 3.02, -11.5, 0.3, 1.0); P.dish(k, 7.6, 2.98, -12.0, -0.5, 1.25); P.turbine(k, 6.3, 2.94, -12.3)
    P.drum(k, 3.74, -10.95, -0.5); solid(3.74, -10.95, 0.7, 0.65, 0.8); P.posterBoard(k, 2.5, -11.75, -0.08, 0); solid(2.5, -11.85, 1.2, 1.9, 0.6); P.skylight(k, -0.55, -13.2, 2.4, 1.5, 0.3); solid(-0.55, -13.2, 2.5, 0.6, 1.6); P.solar(k, 2.5, -13.6, 0, 2, 0.5); solid(2.5, -13.6, 2.2, 0.9, 1)
    P.duct(k, [[-7.8, -11.0], [-7.8, -11.55], [-5.0, -11.55], [-5.0, -14.1], [-2.1, -14.1]], 0.42, 0.38, 0.5); solid(-6.4, -11.55, 3.2, 0.75, 0.5); solid(-5.0, -12.8, 0.5, 0.75, 2.7)
    P.pool(k, -7.0, -13.3, 0.82); solid(-7.0, -13.3, 1.5, 0.2, 1.5); P.lounger(k, -8.75, -13.2, 0.15, 0xb5482f, 0xb9ab8e); solid(-8.75, -13.2, 0.7, 0.35, 1.8); P.palm(k, -9.05, -11.75, 1.05); solid(-9.05, -11.75, 0.5, 1, 0.5); P.palm(k, -5.75, -14.05, 0.9); P.parasol(k, -8.1, -14.15, 0x2f7f86, 0xb9ab8e, 1)
    P.bar(k, -9.08, -5.55, 2.9); solid(-9.1, -5.55, 1.35, 1.2, 3.0); P.palm(k, -9.15, -3.35, 0.95); solid(-9.15, -3.35, 0.5, 1, 0.5)
    k.at(9.22, 0, -8.55, [0, -Math.PI / 2, 0], () => P.chimney(k, 0, 0, 1.05)); solid(9.22, -8.55, 0.6, 2, 1.1); P.loft(k, 9.2, -6.6, -Math.PI / 2); solid(9.2, -6.6, 0.6, 2, 1.2); P.telescope(k, 9.05, -0.98, -0.2); solid(9.05, -0.98, 0.3, 1.3, 0.3); P.tomatoes(k, 9.25, -4.0, -Math.PI / 2, 2); solid(9.3, -4.0, 0.4, 1, 1.1); P.junk(k, 8.55, -10.7, -0.6); P.stool(k, 1.35, -9.9, 0.7, 0x2f7f86)
    const pole = (x, z, h) => { k.lathe([[0.15, 0], [0.14, 0.05], [0.04, 0.09]], MAT.concrete, { x, z, b: 0.01 }); k.cyl(0.026, 0.03, h, x, h / 2, z, wood(0x8a6844, 0.5), { seg: 10 }) }; pole(-8.7, -3.75, 3.4); pole(9.3, -5.2, 3.2)
    P.lights(k, [[-8.7, 3.35, -3.75], [-6.45, 3.15, -8.9], [4.0, 3.0, -9.75], [9.3, 3.15, -5.2]], 0.36); P.lights(k, [[-8.7, 3.3, -3.75], [4.0, 3.02, -9.72]], 0.36); P.lights(k, [[-8.76, 2.25, -4.1], [-8.76, 2.25, -7.0]], 0.36, 0.36)
    ;[[-8.75, 1.9, -5.5, 1.5], [6.82, 1.95, -9.8, 1.2], [-0.55, 0.95, -13.1, 1.0], [-2.4, 2.35, -7.0, 1.1], [6.6, 2.5, -7.4, 0.8]].forEach(([x, y, z, w], i) => lamp[i].set(x, H + y, z, w))
    return [[-8.93, 1.04, -4.42, 1.35], null, [[[4.0, 2.75, -9.85], [9.3, 2.9, -5.2]]]]
  }

  update(dt, t, playerPos) {
    this.fanAt.forEach(([x, y, z], i) => this.fans.setMatrixAt(i, M.makeRotationY(-t * (8 + i * 1.7) + i).setPosition(x, this.b.H + y, z))); this.fans.instanceMatrix.needsUpdate = true
    this.cloth.update(t)
    const br = Math.sin(t * 1.5); this.cat.scale.set(1 + br * 0.008, 1 + br * 0.03, 1 + br * 0.008)
    for (const a of this.anchors) {
      if (a.gone) continue
      a.shake = Math.max(0, a.shake - dt)
      const k = a.shake * a.wobble * 4
      a.obj.rotation.x = Math.sin(t * 28) * k; a.obj.rotation.z = Math.cos(t * 23) * k
    }
    return this.pigeons.update(dt, t, playerPos)
  }
  dispose() { this.scene.remove(this.group) }
}
const M = new THREE.Matrix4(), FAR = new THREE.Vector3(0, -999, 0)

/** Rope guard: folded canvas over a rubber core, stitched, with a pair of tie-off eyelets. */
function padGeo(at) {
  const k = new Kit(at, 5000), cv = cloth(0x3a4356), edge = cloth(0xc07a22), th = cloth(0xc9b98f), T = PARAPET + 0.055
  // cross-section wrapped over the coping, from the roof side to the facade side
  const S = [[-0.525, T - 0.52], [-0.525, T - 0.1], [-0.515, T - 0.01], [-0.46, T + 0.03], [-0.13, T + 0.038], [0.2, T + 0.03], [0.256, T - 0.01], [0.266, T - 0.1], [0.266, T - 0.5]], cr = new THREE.CatmullRomCurve3(S.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), n = 34, Q = cr.getSpacedPoints(n), Lg = cr.getLength()
  const nrm = (i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n, i + 1)], dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dy, dz); return [dz / l, -dy / l] }, pt = (i, o) => { const [ny, nz] = nrm(i); return [Q[i].y + ny * o, Q[i].z + nz * o] }
  const strip = (x0, x1, off, mt, puff = 0) => { for (const s of [1, -1]) k.surf((u, v) => { const f = v * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, o = s > 0 ? off + puff * Math.pow(Math.max(0, Math.sin(u * Math.PI * 4)), 0.5) * (Math.sin(v * Math.PI) > 0.02 ? 1 : 0) : 0, a = pt(i, o), b = pt(i + 1, o); return [x0 + (x1 - x0) * u, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }, puff ? 24 : 3, n, mt, { flip: s > 0, uv: [x1 - x0, Lg] }) }
  strip(-0.48, 0.48, 0.012, cv, 0.012); for (const s of [-1, 1]) { strip(s * 0.49 - 0.035, s * 0.49 + 0.035, 0.033, edge); const L2 = []; for (let i = 0; i <= n; i++) { const a = pt(i, 0.010); L2.push([s * 0.523, a[0], a[1]]) } k.tube(L2, 0.028, edge, { seg: 8 }) }
  for (const i of [0, n]) { const a = pt(i, 0.010); k.tube([[-0.52, a[0], a[1]], [0.52, a[0], a[1]]], 0.028, edge, { seg: 8 }) }
  for (const x of [-0.462, 0.462, -0.24, 0, 0.24]) for (let i = 1; i < n; i += 1) { const a = pt(i, Math.abs(x) > 0.4 ? 0.036 : 0.0135), [ny, nz] = nrm(i); k.box(0.007, 0.006, Lg / n * 0.55, x, a[0], a[1], th, { r: [Math.atan2(nz, ny) + 0, 0, 0], flat: 1 }) }
  for (const s of [-1, 1]) { const a = pt(2, 0.028); k.ring(0.024, 0.008, s * 0.4, a[0] + 0.03, a[1] - 0.004, MAT.brass, { n: 14, seg: 6 }) } k.print('brand', 0.42, 0.112, 0, T - 0.27, 0.266 + 0.034)
  return k.geometry()
}
/** Soft image of the lit sign for puddles. */
function signPicture(text) {
  return canvasTex(512, 224, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.font = '900 118px "Unbounded Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const s = Math.min(1, 440 / c.measureText(text).width); c.translate(w / 2, h * 0.56); c.scale(s, 1.05); c.shadowColor = '#ff2f78'; c.shadowBlur = 18; c.lineWidth = 10; c.strokeStyle = '#ff4d8c'; c.strokeText(text, 0, 0); c.fillStyle = '#ff9a50'; c.fillText(text, 0, 0) }, { repeat: false })
}
