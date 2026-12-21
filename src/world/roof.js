import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mesh, vcMat, vcMetal, wbox, PARAPET } from './building.js'
import { box, rbox, cyl, merge, tint } from './city.js'
import { mottled, canvasTex } from './textures.js'
import { rng } from '../core/util.js'

/** strength 0..1. Below 0.7 the anchor will let go sooner or later. */
export const ANCHORS = {
  beam: { strength: 1, wobble: 0 }, ring: { strength: 1, wobble: 0 }, post: { strength: 0.95, wobble: 0.004 },
  pipe: { strength: 0.35, wobble: 0.05 }, antenna: { strength: 0.12, wobble: 0.14 }, vent: { strength: 0.2, wobble: 0.09 },
  gnome: { strength: 0.03, wobble: 0.2 }, neon: { strength: 0.3, wobble: 0.06 }, chair: { strength: 0.05, wobble: 0.2 },
}
const steel = 0x5b6b82, rust = 0xa2512d

// each builder returns [geometry, material, tie height]
const BUILD = {
  beam: () => [merge([rbox(3.4, 0.07, 0.34, 0, 0.98, 0, 0xffc53d, 0.02), rbox(3.4, 0.07, 0.34, 0, 0.64, 0, 0xffc53d, 0.02), box(3.4, 0.3, 0.06, 0, 0.81, 0, 0xe9ab22), ...[-1.35, 1.35].flatMap((x) => [rbox(0.3, 0.62, 0.36, x, 0.31, 0, 0x8d8f96, 0.04), rbox(0.7, 0.14, 0.8, x, 0.07, 0, 0x74767d, 0.03), ...[-0.25, 0.25].flatMap((a) => [-0.3, 0.3].map((b) => cyl(0.045, 0.045, 0.08, x + a, 0.17, b, 0xd9dce2, 6)))]), tint(new THREE.TorusGeometry(0.13, 0.035, 8, 18).translate(0, 0.52, 0), 0xd9dce2)]), vcMetal, 0.82],
  ring: () => [merge([rbox(0.95, 0.75, 0.95, 0, 0.375, 0, 0xb9b2a8, 0.07, 0.2), rbox(0.97, 0.12, 0.97, 0, 0.52, 0, 0xffc53d, 0.03), cyl(0.2, 0.2, 0.05, 0, 0.77, 0, 0xd9dce2, 16), tint(new THREE.TorusGeometry(0.15, 0.04, 10, 22).translate(0, 0.93, 0), 0xe6e9ee)]), vcMat, 0.98],
  post: () => [merge([cyl(0.13, 0.13, 1.25, 0, 0.62, 0, steel, 16), cyl(0.36, 0.4, 0.09, 0, 0.045, 0, 0x74767d, 18), cyl(0.18, 0.18, 0.07, 0, 1.26, 0, 0xffc53d, 16), ...[0, 1, 2, 3].map((i) => cyl(0.04, 0.04, 0.08, Math.cos(i * 1.57) * 0.28, 0.12, Math.sin(i * 1.57) * 0.28, 0xd9dce2, 6)), cyl(0.15, 0.15, 0.12, 0, 0.72, 0, 0xffc53d, 16)]), vcMetal, 0.72],
  pipe: () => [merge([cyl(0.075, 0.075, 1.35, 0, 0.67, 0, rust, 12, 0.35), tint(new THREE.TorusGeometry(0.16, 0.075, 10, 14, Math.PI).translate(0.16, 1.34, 0), rust), cyl(0.085, 0.095, 0.16, 0.32, 1.28, 0, 0x7e3b20, 12), cyl(0.12, 0.13, 0.1, 0, 0.05, 0, 0x7e3b20, 10), cyl(0.1, 0.1, 0.07, 0, 0.8, 0, 0x7e3b20, 10), tint(new THREE.TorusGeometry(0.21, 0.05, 6, 14).rotateX(Math.PI / 2).translate(0, 0.03, 0), 0x6b3a22)]), vcMat, 0.7],
  antenna: () => [merge([cyl(0.025, 0.035, 2.9, 0, 1.45, 0, 0xaab0ba, 8), ...[0.9, 0.75, 0.6, 0.45, 0.3].map((l, i) => tint(new THREE.CylinderGeometry(0.014, 0.014, l * 1.6, 6).rotateX(Math.PI / 2).translate(-0.5 + i * 0.25, 2.65, 0), 0xc9cdd4)), tint(new THREE.CylinderGeometry(0.018, 0.018, 1.4, 6).rotateZ(Math.PI / 2).translate(0, 2.65, 0), 0xc9cdd4), rbox(0.34, 0.1, 0.34, 0, 0.05, 0, 0x6f747e, 0.02), rbox(0.1, 0.05, 0.4, 0, 0.6, 0, 0xc94f3a, 0.02)]), vcMetal, 0.62],
  vent: () => [merge([cyl(0.2, 0.2, 0.85, 0, 0.42, 0, 0xeef0ee, 18, 0.15), cyl(0.36, 0.3, 0.12, 0, 0.95, 0, 0xe2e4e2, 18), tint(new THREE.ConeGeometry(0.37, 0.2, 18).translate(0, 1.1, 0), 0xeef0ee), cyl(0.27, 0.27, 0.05, 0, 0.03, 0, 0xcfd2cf, 18)]), vcMat, 0.55],
  gnome: () => [merge([cyl(0.3, 0.34, 0.1, 0, 0.05, 0, 0x6fae5c, 18), tint(new THREE.CapsuleGeometry(0.19, 0.2, 4, 14).translate(0, 0.36, 0), 0x2f6fd0), box(0.4, 0.05, 0.4, 0, 0.32, 0, 0x4a3126), tint(new THREE.SphereGeometry(0.16, 16, 12).translate(0, 0.68, 0), 0xf2bf97), tint(new THREE.SphereGeometry(0.18, 14, 10).scale(1, 1.15, 0.7).translate(0, 0.55, 0.08), 0xfffdf5), tint(new THREE.SphereGeometry(0.05, 10, 8).translate(0, 0.7, 0.17), 0xe88f76), tint(new THREE.ConeGeometry(0.185, 0.52, 18).rotateX(-0.12).translate(0, 1.0, -0.03), 0xe23b32), ...[-1, 1].map((s) => tint(new THREE.CapsuleGeometry(0.055, 0.18, 3, 8).rotateZ(s * 0.7).translate(s * 0.23, 0.4, 0.05), 0x2f6fd0))]), vcMat, 0.45],
  neon: () => [merge([cyl(0.05, 0.05, 2.6, -0.5, 1.3, 0, 0x8a4b33, 8), cyl(0.05, 0.05, 2.6, 0.5, 1.3, 0, 0x8a4b33, 8), box(1.1, 0.07, 0.07, 0, 0.75, 0, 0x8a4b33), tint(new THREE.BoxGeometry(1.45, 0.05, 0.05).rotateZ(1.05).translate(0, 1.4, 0), 0x8a4b33), box(1.1, 0.07, 0.07, 0, 2.1, 0, 0x8a4b33)]), vcMat, 0.78],
  chair: () => [merge([...[-1, 1].flatMap((s) => [tint(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 6).rotateX(0.75).translate(s * 0.32, 0.4, 0), 0xe9ecf0), tint(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 6).rotateX(-0.75).translate(s * 0.32, 0.36, 0), 0xe9ecf0)]), ...[0, 1, 2, 3, 4, 5].map((i) => tint(new THREE.BoxGeometry(0.6, 0.03, 0.19).rotateX(0.55).translate(0, 0.3 + i * 0.09, 0.42 - i * 0.16), i % 2 ? 0xfff4e2 : 0x3fa7d6))]), vcMat, 0.45],
}

export class Roof {
  constructor(scene, b, L) {
    this.b = b
    const g = this.group = new THREE.Group(); scene.add(g); this.scene = scene
    const { H, W, D } = b, r = rng(L.seed + 50)
    this.colliders = []
    const solid = (x, z, w, h, d) => this.colliders.push({ min: [x - w / 2, H, z - d / 2], max: [x + w / 2, H + h, z + d / 2] })

    // felt with seams and paint
    const floor = canvasTex(1024, 1024 * D / W | 0, (c, w, h) => {
      c.drawImage(mottled(L.roofColor, { seed: 21, contrast: 0.12, cracks: 9 }).image, 0, 0, w, h)
      const s = w / W
      c.strokeStyle = 'rgba(30,20,50,.22)'; c.lineWidth = 3
      for (let x = 0; x < W; x += 1.2) { c.beginPath(); c.moveTo(x * s, 0); c.lineTo(x * s, h); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.10)'; c.beginPath(); c.moveTo(x * s + 3, 0); c.lineTo(x * s + 3, h); c.stroke(); c.strokeStyle = 'rgba(30,20,50,.22)' }
      for (let i = 0; i < 7; i++) { const x = r.range(0.1, 0.9) * w, y = r.range(0.1, 0.8) * h, q = r.range(40, 110), gr = c.createRadialGradient(x, y, q * 0.2, x, y, q); gr.addColorStop(0, 'rgba(60,70,100,.28)'); gr.addColorStop(1, 'rgba(60,70,100,0)'); c.fillStyle = gr; c.fillRect(x - q, y - q, q * 2, q * 2) }
      // hazard line and strip numbers by the edge
      const y0 = h - 1.35 * s
      c.fillStyle = 'rgba(255,197,61,.9)'; c.fillRect(0, y0 - 0.1 * s, w, 0.12 * s)
      L.strips.forEach((x, i) => {
        const cx = (x + W / 2) * s, cy = h - 2.25 * s
        c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.arc(cx, cy, 0.62 * s, 0, 7); c.fill()
        c.fillStyle = L.roofInk; c.font = `800 ${0.85 * s}px "Unbounded Variable", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(cx, cy); c.rotate(Math.PI); c.fillText(i + 1, 0, 0.04 * s); c.restore()
        c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.moveTo(cx - 0.35 * s, y0 + 0.2 * s); c.lineTo(cx + 0.35 * s, y0 + 0.2 * s); c.lineTo(cx, y0 + 0.62 * s); c.fill()
      })
    }, { repeat: false })
    const fg = new THREE.PlaneGeometry(W - 0.3, D - 0.3).rotateX(-Math.PI / 2).translate(0, H + 0.005, -D / 2)
    const fm = mesh(fg, new THREE.MeshStandardMaterial({ map: floor, roughness: 0.92 }), g, false); fm.receiveShadow = true

    // stair head with the lift
    const hx = L.hut[0], hz = L.hut[1], hw = 4, hd = 3, hh = 2.9
    mesh(mergeGeometries([wbox(hw, hh, hd, hx, H + hh / 2, hz, 4)]), new THREE.MeshStandardMaterial({ map: mottled(L.hutColor, { seed: 31, contrast: 0.12, cracks: 4 }), roughness: 0.9 }), g)
    solid(hx, hz, hw, hh, hd)
    this.lift = new THREE.Vector3(hx - 0.6, H, hz + hd / 2 + 0.7)
    const p = [rbox(hw + 0.5, 0.2, hd + 0.6, hx, H + hh + 0.08, hz + 0.05, L.coping, 0.05), rbox(1.7, 2.35, 0.12, hx - 0.6, H + 1.17, hz + hd / 2 + 0.03, 0x2d3346, 0.04), rbox(0.7, 2.1, 0.08, hx - 0.98, H + 1.06, hz + hd / 2 + 0.09, 0xc8ced8, 0.02), rbox(0.7, 2.1, 0.08, hx - 0.22, H + 1.06, hz + hd / 2 + 0.09, 0xc8ced8, 0.02), rbox(0.6, 0.2, 0.07, hx - 0.6, H + 2.5, hz + hd / 2 + 0.05, 0xff7a3d, 0.03), tint(new THREE.SphereGeometry(0.14, 14, 10).translate(hx + 1.1, H + 2.2, hz + hd / 2 + 0.08), 0xfff0c0)]

    // rope crate
    const cx = L.crate[0], cz = L.crate[1]
    this.crate = new THREE.Vector3(cx, H, cz)
    p.push(rbox(1.5, 0.12, 0.95, cx, H + 0.1, cz, 0xb67a46, 0.03), ...[-1, 1].flatMap((s) => [rbox(1.5, 0.5, 0.07, cx, H + 0.35, cz + s * 0.45, 0xc98a52, 0.02), rbox(0.07, 0.5, 0.9, cx + s * 0.72, H + 0.35, cz, 0xb67a46, 0.02)]))
    solid(cx, cz, 1.5, 0.6, 0.95)
    this.crateRopes = new THREE.Group(); g.add(this.crateRopes)
    const coil = (c, ox) => { const q = []; for (let i = 0; i < 6; i++) q.push(tint(new THREE.TorusGeometry(0.24 + (i % 2) * 0.03, 0.045, 8, 26).rotateX(Math.PI / 2).rotateZ((i % 3 - 1) * 0.08).translate(cx + ox, H + 0.24 + i * 0.075, cz), c)); return merge(q) }
    mesh(coil(0xff6a3d, -0.33), vcMat, this.crateRopes); mesh(coil(0x3f8fe0, 0.33), vcMat, this.crateRopes)

    // clutter
    const fans = this.fans = []
    const ac = (x, z) => {
      p.push(rbox(1.9, 1.15, 1.3, x, H + 0.72, z, 0xe6e4dc, 0.08, 0.15), box(1.7, 0.14, 1.1, x, H + 0.08, z, 0x6f747e), cyl(0.5, 0.5, 0.1, x, H + 1.33, z, 0x59606e, 24), ...[-0.35, -0.12, 0.12, 0.35].map((k) => box(1.92, 0.06, 1.0, x, H + 0.75 + k, z, 0xc9c7bf)))
      const f = mesh(merge([0, 1, 2, 3].map((i) => tint(new THREE.BoxGeometry(0.9, 0.02, 0.16).rotateX(0.4).rotateY(i * Math.PI / 4), 0xd9dce2))), vcMetal, g, false); f.position.set(x, H + 1.41, z); fans.push(f)
      solid(x, z, 1.95, 1.4, 1.35)
    }
    L.ac.forEach(([x, z]) => ac(x, z))
    if (L.tank) {
      const [x, z] = L.tank
      for (const a of [-1, 1]) for (const b2 of [-1, 1]) p.push(cyl(0.07, 0.07, 1.7, x + a * 0.8, H + 0.85, z + b2 * 0.8, 0x4d5566, 8))
      p.push(cyl(1.2, 1.2, 2.1, x, H + 2.7, z, 0xb67a46, 22, 0.25), tint(new THREE.ConeGeometry(1.35, 0.7, 22).translate(x, H + 4.1, z), 0x4d5566), cyl(1.23, 1.23, 0.08, x, H + 2.1, z, 0x4d5566, 22), cyl(1.23, 1.23, 0.08, x, H + 3.3, z, 0x4d5566, 22))
      solid(x, z, 2, 4.4, 2)
    }
    if (L.umbrella) {
      const [x, z] = L.umbrella
      p.push(cyl(0.035, 0.035, 2.3, x, H + 1.15, z, 0xf4f0e6, 8), cyl(0.3, 0.34, 0.12, x, H + 0.06, z, 0x74767d, 16), rbox(0.6, 0.05, 0.6, x + 0.9, H + 0.45, z + 0.3, 0x3aa6a0, 0.02), cyl(0.03, 0.03, 0.45, x + 0.9, H + 0.22, z + 0.3, 0x3aa6a0, 6), cyl(0.06, 0.05, 0.17, x + 0.85, H + 0.56, z + 0.3, 0xffd23d, 10))
      for (let i = 0; i < 10; i++) p.push(tint(new THREE.ConeGeometry(1.45, 0.5, 3, 1, true, i * Math.PI / 5, Math.PI / 5).translate(x, H + 2.35, z), i % 2 ? 0xfff4e2 : 0xf2543d))
    }
    // clothes line
    if (L.laundry) {
      const [x, z] = L.laundry, cs = [0xf2543d, 0xfff4e2, 0x3fa7d6, 0xffc53d, 0x7a5bc4]
      p.push(cyl(0.04, 0.04, 2.1, x - 2, H + 1.05, z, 0x5b6b82, 8), cyl(0.04, 0.04, 2.1, x + 2, H + 1.05, z, 0x5b6b82, 8), box(4, 0.015, 0.015, x, H + 2.0, z, 0xe9ecf0))
      this.cloth = []
      for (let i = 0; i < 5; i++) { const w = r.range(0.45, 0.65), h = r.range(0.6, 0.95); const m = mesh(new THREE.PlaneGeometry(w, h, 1, 4).translate(0, -h / 2, 0), new THREE.MeshStandardMaterial({ color: cs[i], side: THREE.DoubleSide, roughness: 0.95 }), g); m.position.set(x - 1.5 + i * 0.75, H + 2.0, z); this.cloth.push(m) }
    }
    mesh(merge(p), vcMat, g)
    if (L.neon) this.sign(L.neon, H)

    // anchors
    this.anchors = L.anchors.map(([type, x, z, rot = 0], id) => {
      const [geo, m, th] = BUILD[type]()
      const o = mesh(geo, m, g); o.position.set(x, H, z); o.rotation.y = rot
      if (!['antenna', 'pipe', 'gnome', 'chair', 'vent'].includes(type)) solid(x, z, type === 'beam' ? 3 : 0.8, 1, 0.6)
      return { id, type, ...ANCHORS[type], obj: o, tie: new THREE.Vector3(x, H + th, z), shake: 0, uses: 0, gone: false }
    })

    // edge protectors, shown once placed
    this.pads = L.strips.map((x) => {
      const q = [rbox(1.0, 0.07, 0.85, 0, PARAPET + 0.085, -0.13, 0x2b2f3a, 0.03), rbox(1.0, 0.5, 0.06, 0, PARAPET - 0.16, 0.24, 0x2b2f3a, 0.02), rbox(1.0, 0.5, 0.06, 0, PARAPET - 0.16, -0.5, 0x2b2f3a, 0.02), rbox(1.02, 0.075, 0.12, 0, PARAPET + 0.088, -0.13, 0xffc53d, 0.02), rbox(1.02, 0.1, 0.065, 0, PARAPET - 0.2, 0.243, 0xffc53d, 0.02)]
      const m = mesh(merge(q), vcMat, g); m.position.set(x, H, 0); m.visible = false
      return m
    })

    this.pigeons = this.makePigeons(L, H, r)
  }

  sign(L, H) {
    const c = canvasTex(1024, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.font = '900 170px "Unbounded Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.lineWidth = 26; g.strokeStyle = '#7a1f4d'; g.lineJoin = 'round'; g.strokeText(L.text, w / 2, h / 2); g.fillStyle = '#ffd2e4'; g.fillText(L.text, w / 2, h / 2)
    }, { repeat: false })
    for (const s of [0, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), new THREE.MeshStandardMaterial({ map: c, emissiveMap: c, emissive: 0xff5fa8, emissiveIntensity: 1.6, transparent: true, alphaTest: 0.3 }))
      m.position.set(L.x, H + 5.2, L.z); m.rotation.y = s ? Math.PI : 0; m.position.z += s ? -0.03 : 0.03; m.castShadow = true
      this.group.add(m)
    }
    const p = []
    for (let i = -3; i <= 3; i++) p.push(cyl(0.05, 0.05, 6.2, L.x + i * 1.4, H + 3.1, L.z - 0.15, 0x4d5566, 6), tint(new THREE.CylinderGeometry(0.04, 0.04, 4.4, 6).rotateX(-0.6).translate(L.x + i * 1.4, H + 1.8, L.z - 1.4), 0x4d5566))
    for (const y of [2.4, 4.2, 6.2]) p.push(box(8.6, 0.08, 0.08, L.x, H + y, L.z - 0.15, 0x4d5566))
    mesh(merge(p), vcMat, this.group)
    this.colliders.push({ min: [L.x - 4.4, H, L.z - 0.3], max: [L.x + 4.4, H + 6, L.z + 0.1] })
  }

  makePigeons(L, H, r) {
    const geo = merge([
      tint(new THREE.SphereGeometry(0.13, 12, 10).scale(0.8, 0.85, 1.35).translate(0, 0.15, 0), 0x8b93a8), tint(new THREE.SphereGeometry(0.075, 12, 10).translate(0, 0.31, 0.12), 0x6d7590),
      tint(new THREE.SphereGeometry(0.085, 10, 8).scale(0.95, 1, 0.95).translate(0, 0.23, 0.08), 0x4f9c8c), tint(new THREE.ConeGeometry(0.022, 0.07, 6).rotateX(Math.PI / 2).translate(0, 0.3, 0.22), 0xf2b632), tint(new THREE.BoxGeometry(0.1, 0.025, 0.2).rotateX(0.2).translate(0, 0.13, -0.22), 0x5c647c),
      ...[-1, 1].flatMap((s) => [tint(new THREE.SphereGeometry(0.018, 6, 5).translate(s * 0.06, 0.33, 0.16), 0xff7a3d), box(0.015, 0.08, 0.015, s * 0.04, 0.03, 0.02, 0xe07a5a)]),
    ])
    const wing = tint(new THREE.SphereGeometry(0.12, 8, 6).scale(1.5, 0.12, 0.85).translate(0.16, 0, 0), 0xa5adc0)
    return Array.from({ length: L.pigeons ?? 9 }, (_, i) => {
      const o = new THREE.Group(); mesh(geo, vcMat, o)
      const w1 = mesh(wing, vcMat, o), w2 = mesh(wing, vcMat, o); w1.position.set(0.06, 0.2, 0); w2.position.set(-0.06, 0.2, 0); w2.scale.x = -1
      const onEdge = i % 3 !== 0
      const home = onEdge ? new THREE.Vector3(r.range(-this.b.W / 2 + 1, this.b.W / 2 - 1), H + PARAPET + 0.04, -0.1) : new THREE.Vector3(r.range(-6, 6), H, r.range(-9, -5))
      o.position.copy(home); o.rotation.y = r() * 6; this.group.add(o)
      return { o, w1, w2, home, vel: new THREE.Vector3(), fly: 0, ph: r() * 9 }
    })
  }

  update(dt, t, playerPos) {
    for (const f of this.fans) f.rotation.y += dt * 9
    this.cloth?.forEach((c, i) => { c.rotation.x = Math.sin(t * 1.9 + i) * 0.22 + 0.15 })
    for (const a of this.anchors) {
      if (a.gone) continue
      a.shake = Math.max(0, a.shake - dt)
      const k = a.shake * a.wobble * 4
      a.obj.rotation.x = Math.sin(t * 28) * k; a.obj.rotation.z = Math.cos(t * 23) * k
    }
    let scared = false
    for (const p of this.pigeons) {
      const o = p.o
      if (!p.fly && playerPos.distanceTo(o.position) < 2.2) { p.fly = 7 + p.ph * 0.4; p.vel.set(o.position.x - playerPos.x, 2.5, o.position.z - playerPos.z + 1).normalize().multiplyScalar(5.5); scared = true }
      if (p.fly) {
        p.fly -= dt
        if (p.fly > 2.5) { p.vel.y += (Math.sin(t + p.ph) * 0.6 + 0.4) * dt * 2; p.vel.applyAxisAngle(Y, dt * 0.55) } else p.vel.lerp(TMP.copy(p.home).sub(o.position).multiplyScalar(1 / Math.max(0.15, p.fly)), Math.min(1, dt * 6))
        o.position.addScaledVector(p.vel, dt); o.rotation.y = Math.atan2(p.vel.x, p.vel.z)
        const f = Math.sin(t * 34 + p.ph) * 1.0; p.w1.rotation.z = f; p.w2.rotation.z = -f
        if (p.fly <= 0) { p.fly = 0; o.position.copy(p.home); p.w1.rotation.z = -1.25; p.w2.rotation.z = 1.25 }
      } else {
        p.w1.rotation.z = -1.25; p.w2.rotation.z = 1.25
        o.rotation.x = Math.max(0, Math.sin(t * 1.4 + p.ph * 3) - 0.75) * 2.6
        if (Math.sin(t * 0.7 + p.ph * 5) > 0.985) o.rotation.y += dt * 6
      }
    }
    return scared
  }
  dispose() { this.scene.remove(this.group) }
}
const Y = new THREE.Vector3(0, 1, 0), TMP = new THREE.Vector3()
