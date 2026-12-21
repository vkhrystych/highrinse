import * as THREE from 'three'
import { Tube } from '../fx/tube.js'
import { tint, rbox, box, cyl, merge } from '../world/city.js'
import { clamp, damp, lerp, smooth, TAU } from '../core/util.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), e1 = new THREE.Euler()

export const OUTFITS = [
  { jacket: 0xff7a2e, band: 0xf6f3d8, helmet: 0xffd23d, trousers: 0x2f4f86, skin: 0xf0b98f, hair: 0x7a3f22, gloves: 0x3a3f4d, boots: 0x7a4a2c },
  { jacket: 0x2fb5a0, band: 0xf6f3d8, helmet: 0xffffff, trousers: 0x4a3f63, skin: 0xb97a50, hair: 0x2a1c18, gloves: 0x3a3f4d, boots: 0x5b3a2a },
  { jacket: 0xe8486a, band: 0xf6f3d8, helmet: 0x3fa7d6, trousers: 0x37404f, skin: 0xf4cba6, hair: 0xd9a441, gloves: 0x3a3f4d, boots: 0x6b4630 },
  { jacket: 0x8a63d2, band: 0xf6f3d8, helmet: 0xff7a2e, trousers: 0x3a4a3f, skin: 0x8a5636, hair: 0x15110f, gloves: 0x3a3f4d, boots: 0x4a3222 },
]
const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 })
const part = (geo, m, parent) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o }
const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 22) => tint(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z), c)

/**
 * The climber. Root origin = hips, +z = forward. Everything is posed procedurally: the controllers feed
 * targets (hands, feet, lean) and this class eases towards them and solves the limbs.
 */
export class Character {
  constructor(scene, outfit = OUTFITS[0]) {
    const o = this.o = outfit
    this.root = new THREE.Group(); scene.add(this.root); this.scene = scene
    this.squash = 1

    part(merge([ball(0.235, o.trousers, 0, -0.03, 0, 1, 0.85, 0.86), tint(new THREE.TorusGeometry(0.225, 0.035, 8, 26).rotateX(Math.PI / 2).scale(1.03, 1, 0.9).translate(0, 0.07, 0), 0x23262f), rbox(0.1, 0.085, 0.05, 0, 0.07, 0.215, 0xd9dce2, 0.02),
      // bucket of odds and ends on the belt
      tint(new THREE.CylinderGeometry(0.095, 0.075, 0.19, 14).translate(-0.31, -0.1, -0.05), 0xe8385f), cyl(0.1, 0.1, 0.02, -0.31, 0, -0.05, 0xf6f3ea, 14), cyl(0.02, 0.02, 0.2, -0.33, 0.06, -0.05, 0xffd23d, 6), tint(new THREE.TorusGeometry(0.04, 0.012, 6, 14).translate(0.27, -0.02, 0.02), 0xd9dce2), tint(new THREE.TorusGeometry(0.04, 0.012, 6, 14).rotateY(0.5).translate(0.27, -0.07, 0.06), 0x3fa7d6)]), vc, this.root)

    this.torso = new THREE.Group(); this.root.add(this.torso)
    const prof = [[0.0, -0.03], [0.225, -0.02], [0.262, 0.06], [0.275, 0.18], [0.262, 0.32], [0.232, 0.43], [0.17, 0.51], [0.1, 0.56], [0.0, 0.57]].map((p) => new THREE.Vector2(...p))
    const spl = new THREE.SplineCurve(prof).getPoints(26); spl.forEach((p) => { p.x = Math.max(0, p.x) })
    const jacket = tint(new THREE.LatheGeometry(spl, 30).scale(1, 1, 0.84), o.jacket)
    const band = (y, r) => tint(new THREE.CylinderGeometry(r * 0.985, r, 0.055, 30, 1, true).scale(1, 1, 0.845).translate(0, y, 0), o.band)
    const strap = (pts, c, r = 0.022) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 20, r, 6).scale(1, 1, 1), c)
    const st = []
    for (const s of [-1, 1]) st.push(strap([[s * 0.1, 0.02, 0.24], [s * 0.13, 0.2, 0.245], [s * 0.15, 0.36, 0.215], [s * 0.15, 0.49, 0.1], [s * 0.14, 0.49, -0.07], [s * 0.11, 0.34, -0.215], [s * 0.06, 0.12, -0.25]], 0x23262f), band(0, 0).scale(0, 0, 0))
    part(merge([jacket, band(0.12, 0.279), band(0.25, 0.277), ...st, tint(new THREE.TorusGeometry(0.105, 0.045, 8, 22).rotateX(Math.PI / 2).translate(0, 0.55, 0), 0xc94f3a), ball(0.098, o.jacket, -0.205, 0.43, 0, 1, 1, 0.95), ball(0.098, o.jacket, 0.205, 0.43, 0, 1, 1, 0.95), rbox(0.12, 0.05, 0.04, 0, 0.3, 0.235, 0x23262f, 0.015), tint(new THREE.TorusGeometry(0.035, 0.011, 6, 16).translate(0, 0.25, 0.262), 0xe9ecf0)]), vc, this.torso)
    // descender + fall arrester, visible once clipped in
    this.gear = part(merge([rbox(0.09, 0.17, 0.05, 0, 0.13, 0.33, 0xffc53d, 0.02), cyl(0.025, 0.025, 0.06, 0, 0.16, 0.36, 0x23262f, 10), rbox(0.03, 0.03, 0.15, 0.05, 0.1, 0.37, 0xe23b32, 0.012), rbox(0.06, 0.1, 0.045, 0.1, 0.36, 0.3, 0x3fa7d6, 0.015)]), gloss, this.torso); this.gear.visible = false
    // rope coil over the shoulder
    this.coil = part(merge([0, 1, 2].flatMap((i) => [tint(new THREE.TorusGeometry(0.31, 0.03, 8, 30).scale(0.8, 1.1, 1).rotateY(0.12 * i).rotateZ(0.5).rotateX(0.1).translate(0.02 + i * 0.012, 0.2, -0.19 - i * 0.045), i === 1 ? 0x3f8fe0 : 0xff6a3d)])), vc, this.torso); this.coil.visible = false

    // head
    this.head = new THREE.Group(); this.torso.add(this.head); this.head.position.set(0, 0.57, 0.01)
    const HY = 0.2
    part(merge([ball(0.205, o.skin, 0, HY, 0, 1, 1.04, 0.97, 28), ball(0.062, 0xe79873, 0, HY - 0.02, 0.21, 1.05, 0.95, 1), ball(0.045, o.skin, -0.2, HY - 0.01, -0.01, 0.6, 1.2, 1), ball(0.045, o.skin, 0.2, HY - 0.01, -0.01, 0.6, 1.2, 1), ball(0.18, o.hair, 0, HY + 0.01, -0.07, 1.06, 1, 0.86),
      ...[-1, 1].flatMap((s) => [ball(0.07, o.hair, s * 0.062, HY - 0.082, 0.187, 1.25, 0.62, 0.62), ball(0.042, o.hair, s * 0.14, HY - 0.075, 0.165, 1.2, 0.62, 0.7), tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.2, HY + 0.1, 0.02), V(s * 0.198, HY - 0.06, 0.05), V(s * 0.1, HY - 0.205, 0.075), V(0, HY - 0.225, 0.08)]), 12, 0.011, 5), 0x23262f)])]), vc, this.head)
    // helmet
    const dome = new THREE.SphereGeometry(0.238, 30, 14, 0, TAU, 0, Math.PI * 0.52).scale(1, 0.98, 1.08).translate(0, HY + 0.045, -0.01)
    part(merge([tint(dome, o.helmet), tint(new THREE.CylinderGeometry(0.246, 0.262, 0.03, 30).scale(1, 1, 1.1).translate(0, HY + 0.05, 0.0), o.helmet), tint(new THREE.CylinderGeometry(0.16, 0.18, 0.022, 24).scale(1.05, 1, 0.75).rotateX(0.16).translate(0, HY + 0.052, 0.2), o.helmet), ...[-1, 0, 1].map((k) => tint(new THREE.TorusGeometry(0.236, 0.017, 6, 22, Math.PI * 0.86).rotateY(Math.PI / 2).rotateX(0.22).scale(1, 0.98, 1.08).translate(k * 0.066, HY + 0.05 - Math.abs(k) * 0.012, 0.0), o.helmet)), rbox(0.085, 0.06, 0.05, 0, HY + 0.14, 0.235, 0x23262f, 0.018), cyl(0.03, 0.03, 0.02, 0, 0, 0, 0xfff6cf, 14).rotateX(Math.PI / 2).translate(0, HY + 0.14, 0.265)]), gloss, this.head)
    // face
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(s * 0.077, HY + 0.028, 0.163); this.head.add(g)
      part(ball(0.053, 0xffffff, 0, 0, 0, 0.9, 1.12, 0.7), gloss, g)
      const pu = part(ball(0.026, 0x1d1626, 0, 0, 0, 1, 1.15, 0.5), gloss, g); pu.position.z = 0.032
      const lid = part(tint(new THREE.SphereGeometry(0.057, 16, 8, 0, TAU, 0, Math.PI / 2).scale(0.92, 1.12, 0.75), o.skin), vc, g); lid.rotation.x = -0.5
      const brow = part(rbox(0.09, 0.026, 0.03, 0, 0, 0, o.hair, 0.012), vc, this.head); brow.position.set(s * 0.08, HY + 0.108, 0.198)
      return { g, pu, lid, brow, s }
    })
    this.mouth = part(ball(0.05, 0x5a1a26, 0, 0, 0, 1, 1, 0.4), vc, this.head); this.mouth.position.set(0, HY - 0.135, 0.158)

    // limbs
    const mj = new THREE.MeshStandardMaterial({ color: o.jacket, roughness: 0.72 }), mt = new THREE.MeshStandardMaterial({ color: o.trousers, roughness: 0.8 })
    this.arms = [0, 1].map((i) => this.limb(mj, i, true)); this.legs = [0, 1].map((i) => this.limb(mt, i, false))
    this.handT = [V(-0.35, -0.02, 0.05), V(0.35, -0.02, 0.05)]; this.footT = [V(-0.13, -0.86, 0), V(0.13, -0.86, 0)]
    this.hand = this.handT.map((v) => v.clone()); this.foot = this.footT.map((v) => v.clone())
    this.footPitch = [0, 0]; this.footPitchT = [0, 0]; this.footYaw = [-0.12, 0.12]
    this.lean = 0; this.leanT = 0; this.twist = 0; this.twistT = 0; this.roll = 0; this.rollT = 0
    this.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 }
    this.scare = 0; this.scareT = 0; this.happy = 0; this.blink = 2; this.speed = 14
    this.toolDir = V(0, 0, 1); this.toolDirT = V(0, 0, 1)

    this.buildTools()
    this.stars = new THREE.Group(); this.root.add(this.stars); this.stars.visible = false
    const sg = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.1, a = i / 10 * TAU; i ? sg.lineTo(Math.sin(a) * r, Math.cos(a) * r) : sg.moveTo(0, r) }
    const stg = tint(new THREE.ExtrudeGeometry(sg, { depth: 0.025, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2 }), 0xffd23d)
    for (let i = 0; i < 4; i++) part(stg, gloss, this.stars)
    this.phase = 0
  }

  limb(m, side, arm) {
    const tube = new Tube(15, 12, m); this.root.add(tube)
    const s = side ? 1 : -1, end = new THREE.Group(); this.root.add(end)
    if (arm) {
      part(merge([ball(0.074, this.o.gloves, 0, 0, 0.055, 0.92, 0.62, 1.15), ball(0.036, this.o.gloves, -s * 0.06, 0.012, 0.055, 0.9, 0.85, 1.35), tint(new THREE.CylinderGeometry(0.066, 0.06, 0.06, 14).rotateX(Math.PI / 2).translate(0, 0, -0.015), 0xffd23d)]), vc, end)
    } else {
      part(merge([tint(new THREE.CylinderGeometry(0.092, 0.1, 0.13, 16).translate(0, 0.055, -0.01), this.o.boots), ball(0.112, this.o.boots, 0, -0.02, 0.09, 0.92, 0.72, 1.35), rbox(0.2, 0.045, 0.34, 0, -0.085, 0.055, 0x23262f, 0.02), tint(new THREE.TorusGeometry(0.093, 0.02, 6, 16).rotateX(Math.PI / 2).translate(0, 0.115, -0.01), 0xf6f3ea)]), vc, end)
    }
    return { tube, end, s, arm, l: arm ? 0.31 : 0.44, r: arm ? (t) => lerp(0.092, 0.068, t) : (t) => lerp(0.128, 0.094, t) }
  }

  buildTools() {
    const T = this.tools = {}
    const add = (n, geo) => { const g = new THREE.Group(); part(geo, gloss, g); g.visible = false; this.root.add(g); T[n] = g }
    const stick = (l, c, z0 = 0) => tint(new THREE.CylinderGeometry(0.018, 0.018, l, 8).rotateX(Math.PI / 2).translate(0, 0, z0 + l / 2), c)
    add('sponge', merge([stick(0.42, 0xffc53d, -0.12), rbox(0.44, 0.13, 0.07, 0, 0, 0.32, 0x3fa7d6, 0.03), rbox(0.5, 0.2, 0.09, 0, 0, 0.38, 0xf8f4ea, 0.045)]))
    add('squeegee', merge([stick(0.42, 0x23262f, -0.12), tint(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 10).rotateX(Math.PI / 2), 0xe23b32), rbox(0.92, 0.035, 0.035, 0, 0, 0.32, 0xe9ecf0, 0.012), box(0.94, 0.012, 0.07, 0, 0, 0.36, 0x23262f)]))
    add('jet', merge([stick(0.95, 0x9aa3b2, 0.1), rbox(0.06, 0.09, 0.34, 0, 0, 0.02, 0xffc53d, 0.02), rbox(0.045, 0.17, 0.06, 0, -0.1, -0.06, 0x23262f, 0.015), cyl(0.03, 0.022, 0.09, 0, 0, 0, 0x23262f, 10).rotateX(Math.PI / 2).translate(0, 0, 1.06), rbox(0.05, 0.05, 0.12, 0, 0.0, 0.42, 0x23262f, 0.015)]))
    add('roller', merge([stick(0.85, 0xffc53d, -0.1), tint(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 6).rotateZ(Math.PI / 2).translate(0.25, 0, 0.73), 0x9aa3b2), tint(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6).rotateX(Math.PI / 2).translate(0.49, 0, 0.8), 0x9aa3b2), tint(new THREE.CylinderGeometry(0.1, 0.1, 0.92, 18).rotateZ(Math.PI / 2).translate(0, 0, 0.89), 0xfff4e2)]))
    this.tip = { sponge: 0.42, squeegee: 0.39, jet: 1.1, roller: 0.97 }
    this.tool = null; this.toolHand = 0; this.swap = 0
  }
  /** Swap the working hand; the tool glides across instead of teleporting. */
  useHand(i) { if (i !== this.toolHand) { this.toolHand = i; this.swap = 1 } }
  setTool(n) { if (n === this.tool) return; this.tool = n; for (const k in this.tools) this.tools[k].visible = k === n }

  // ---- world helpers
  toLocal(v, out) { return out.copy(v).applyMatrix4(m1.copy(this.root.matrixWorld).invert()) }
  toolTip(out) { return this.tool ? out.set(0, 0, this.tip[this.tool]).applyMatrix4(this.tools[this.tool].matrixWorld) : out.copy(this.root.position) }
  chest(out) { return out.set(0, 0.16, 0.36).applyMatrix4(this.torso.matrixWorld) }
  headPos(out) { return out.set(0, 0.2, 0).applyMatrix4(this.head.matrixWorld) }

  // ---- poses: each sets targets only
  stand(t, v = 0, air = false, dt = 0) {
    this.speed = 16
    this.phase += dt * (v > 0.1 ? 3.2 + v * 1.75 : 0)
    const p = this.phase, k = clamp(v / 4.5), st = Math.sin(p), breathe = Math.sin(t * 2) * 0.006
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, a = p + (i ? Math.PI : 0), sw = Math.sin(a), up = Math.max(0, Math.cos(a))
      if (air) { this.footT[i].set(s * 0.15, -0.66 - i * 0.08, i ? 0.16 : -0.14); this.footPitchT[i] = 0.5; this.handT[i].set(s * 0.52, 0.42, 0.12) } else {
        this.footT[i].set(s * (0.125 - k * 0.03), -0.79 + up * 0.24 * k + (1 - k) * 0, sw * 0.4 * k); this.footPitchT[i] = k * (sw < 0 ? 0.55 * -sw : -0.35 * sw) * (0.4 + up)
        this.handT[i].set(s * (0.34 + 0.02 * k), 0.0 + breathe + k * 0.13 + Math.abs(sw) * 0.05 * k, 0.05 - sw * 0.34 * k)
      }
    }
    this.leanT = 0.02 + k * 0.16; this.twistT = st * 0.16 * k; this.rollT = Math.cos(p) * 0.03 * k
    this.bob = air ? 0 : (Math.abs(Math.cos(p)) - 0.5) * 0.05 * k + breathe * (1 - k)
  }
  /** Hands reach for a world point (anchors, rope edge). */
  reach(world, spread = 0.08) {
    this.toLocal(world, t1)
    const d = t1.length(); if (d > 0.85) t1.multiplyScalar(0.85 / d)
    this.handT[0].set(t1.x - spread, t1.y, t1.z); this.handT[1].set(t1.x + spread, t1.y, t1.z)
    this.leanT = clamp((0.35 - t1.y) * 0.7, 0, 0.75)
  }
  fallPose(t) {
    this.speed = 20; this.bob = 0
    for (const i of [0, 1]) { const s = i ? 1 : -1, a = t * 13 + i * 2.6; this.handT[i].set(s * (0.52 + 0.1 * Math.sin(a)), 0.55 + 0.22 * Math.cos(a), 0.2 * Math.sin(a)); this.footT[i].set(s * 0.24, -0.58 + 0.14 * Math.cos(a * 0.9), 0.32 * Math.sin(a * 0.9)); this.footPitchT[i] = 0.6 }
    this.leanT = -0.15; this.twistT = 0.2 * Math.sin(t * 9); this.rollT = 0
  }
  splatPose() {
    this.speed = 40; this.bob = 0
    for (const i of [0, 1]) { const s = i ? 1 : -1; this.handT[i].set(s * 0.56, 0.78, 0.04); this.footT[i].set(s * 0.42, -0.76, 0.0); this.footPitchT[i] = 1.2 }
    this.leanT = 0; this.twistT = 0; this.rollT = 0
  }

  solve(L, A, Bp, poleX, poleY, poleZ) {
    const l = L.l; t1.subVectors(Bp, A); let d = t1.length()
    const max = l * 2 * 0.998
    if (d > max) { Bp.copy(A).addScaledVector(t1, max / d); t1.subVectors(Bp, A); d = max }
    const h = Math.sqrt(Math.max(0, l * l - d * d / 4))
    t1.divideScalar(d || 1); t2.set(poleX, poleY, poleZ).addScaledVector(t1, -(poleX * t1.x + poleY * t1.y + poleZ * t1.z)).normalize()
    t3.copy(A).addScaledVector(t1, d / 2).addScaledVector(t2, h)       // elbow
    const n = L.tube.n
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), p = L.tube.pts[i]
      if (u < 0.32) p.lerpVectors(A, t3, u / 0.5); else if (u > 0.68) p.lerpVectors(t3, Bp, (u - 0.5) / 0.5)
      else { const w = (u - 0.32) / 0.36; t4.lerpVectors(A, t3, 0.64); p.lerpVectors(t3, Bp, 0.36); const ax = (1 - w) * (1 - w), bx = 2 * w * (1 - w), cx = w * w; p.set(t4.x * ax + t3.x * bx + p.x * cx, t4.y * ax + t3.y * bx + p.y * cx, t4.z * ax + t3.z * bx + p.z * cx) }
    }
    L.tube.commit(L.r)
    return t3
  }

  update(dt, t) {
    const k = this.speed
    for (const i of [0, 1]) {
      const f = 1 - Math.exp(-k * dt)
      this.hand[i].lerp(this.handT[i], f); this.foot[i].lerp(this.footT[i], f)
      this.footPitch[i] = damp(this.footPitch[i], this.footPitchT[i], k, dt)
    }
    this.lean = damp(this.lean, this.leanT, k * 0.7, dt); this.twist = damp(this.twist, this.twistT, k * 0.7, dt); this.roll = damp(this.roll, this.rollT, k * 0.7, dt)
    this.torso.rotation.set(this.lean, this.twist, this.roll)
    this.torso.position.y = this.bob || 0
    const L = this.look; L.yaw = damp(L.yaw, clamp(L.ty, -1.15, 1.15), 10, dt); L.pitch = damp(L.pitch, clamp(L.tp, -0.7, 0.75), 10, dt)
    this.head.rotation.set(L.pitch - this.lean * 0.7, L.yaw - this.twist, -this.roll * 0.6)
    this.torso.updateMatrix(); this.root.scale.y = this.squash; this.root.updateMatrixWorld(true)

    for (const i of [0, 1]) {
      const s = i ? 1 : -1
      // arm
      const A = t4b[0].set(s * 0.215, 0.43, 0).applyMatrix4(this.torso.matrix), h = this.hand[i]
      const arm = this.arms[i]; this.solve(arm, A, h, s * 0.75, -0.6, -0.55)
      const n = arm.tube.n; t1.subVectors(arm.tube.pts[n - 1], arm.tube.pts[n - 3]).normalize()
      arm.end.position.copy(h); arm.end.quaternion.setFromUnitVectors(Z, t1)
      // leg
      const F = this.foot[i], A2 = t4b[1].set(s * 0.115, -0.07 + (this.bob || 0) * 0.5, 0)
      const leg = this.legs[i]; this.solve(leg, A2, F, s * 0.22, 0.15, 1)
      leg.end.position.copy(F); e1.set(this.footPitch[i], this.footYaw[i], 0, 'YXZ'); leg.end.quaternion.setFromEuler(e1)
    }
    if (this.tool) {
      const g = this.tools[this.tool]
      this.toolDir.lerp(this.toolDirT, 1 - Math.exp(-18 * dt)).normalize()
      const W = this.toolHand; this.swap = Math.max(0, this.swap - dt * 6)
      g.position.lerpVectors(this.hand[W], this.hand[1 - W], smooth(0, 1, this.swap)).addScaledVector(this.toolDir, 0.05)
      g.quaternion.setFromRotationMatrix(m1.lookAt(ZERO, t1.copy(this.toolDir).negate(), UP)); if (this.toolRoll) g.rotateZ(this.toolRoll)
      this.arms[W].end.quaternion.copy(g.quaternion)
    }

    // face
    this.scare = damp(this.scare, this.scareT, 8, dt); this.happy = Math.max(0, this.happy - dt)
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3.5
    const closed = this.dead ? 0 : this.blink < 0 ? 1 : 0, sc = this.scare
    for (const e of this.eyes) {
      e.g.scale.setScalar(1 + sc * 0.28); e.lid.rotation.x = closed ? 0.95 : lerp(-0.8, -1.3, sc)
      e.pu.scale.setScalar(1 - sc * 0.4); e.pu.position.x = clamp(L.yaw * 0.02, -0.018, 0.018) + (this.dead ? Math.cos(t * 9) * 0.015 : 0); e.pu.position.y = -clamp(L.pitch * 0.024, -0.02, 0.02) + (this.dead ? Math.sin(t * 9) * 0.015 : 0)
      e.brow.position.y = 0.2 + 0.106 + sc * 0.035 + (this.happy > 0 ? 0.02 : 0); e.brow.rotation.z = e.s * lerp(-0.12, -0.45, sc)
    }
    const open = Math.max(sc, this.happy > 0 ? 0.55 : 0, this.talk || 0)
    this.mouth.scale.set(0.75 + (this.happy > 0 ? 0.5 : 0) + sc * 0.25, 0.12 + open * 1.25, 1)
    this.mouth.position.y = 0.2 - 0.13 - open * 0.03
    if (this.stars.visible) {
      this.headPos(t1); this.stars.position.copy(this.toLocal(t1.setY(t1.y + 0.42), t2)); this.stars.quaternion.copy(q1.copy(this.root.quaternion).invert())
      this.stars.children.forEach((s, i) => { const a = t * 4 + i / 4 * TAU; s.position.set(Math.cos(a) * 0.36, Math.sin(a * 2) * 0.04, Math.sin(a) * 0.36); s.rotation.y = a * 1.5 })
    }
  }
  dispose() { this.scene.remove(this.root) }
}
const t4b = [V(), V()], Z = V(0, 0, 1), UP = V(0, 1, 0), ZERO = V()
export { smooth }
