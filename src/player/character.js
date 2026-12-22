import * as THREE from 'three'
import { clamp, damp, lerp, smooth, TAU } from '../core/util.js'
import { Sink } from './character-geo.js'
import { materials } from './character-mat.js'
import * as Body from './character-body.js'
import { head as buildHead, Mouth, starGeo, EYE, HAT, MO } from './character-head.js'
import { tools as buildTools, gear as buildGear, coil as buildCoil, TIP } from './character-tools.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const { ARM, LEG, JOINTS, FINGERS, F1, THUMB } = Body

/** Four climbers for co-op. Colours plus `style`: build, clothes, helmet, hair and face, so nobody is just a repaint. */
export const OUTFITS = [
  { // Boris: a barrel with a moustache
    jacket: 0xe05c10, yoke: 0x27324f, band: 0xc4c8bd, helmet: 0xe0a406, trousers: 0x33507f, skin: 0xd99a70, hair: 0x6b3418, gloves: 0x4a4f63, palm: 0x8a5a33, boots: 0x7d4826, webbing: 0x157f86, accent: 0xc8362a, scarf: 0x178a8c, lining: 0x8d3a2c, laces: 0xc8362a, bucket: 0xc42f45, pad: 0x3d3b47, iris: 0x3f6f8c,
    style: { jacket: 'classic', collar: 'scarf', hat: 'ribbed', face: 'walrus', hair: 'short', print: 'back0', tag: 'tag0', seat: 'dots', badge: 'smile', stubble: 0.45, brow: 1.15, feather: true, w: 1.02 },
  },
  { // Olaf: hood, ear defenders, a beard you could lose a carabiner in
    jacket: 0x178a7a, yoke: 0x14505a, band: 0xc4c8bd, helmet: 0xcfcabc, trousers: 0x4b4160, skin: 0xc98c68, hair: 0xa8491c, gloves: 0x5a4a3c, palm: 0x3b3a44, boots: 0x55382a, webbing: 0xc9731c, accent: 0xd9641e, scarf: 0xc9a13a, lining: 0xc9a13a, laces: 0xc9a13a, bucket: 0x2f6fb0, pad: 0x54505e, iris: 0x4b7a4a,
    style: { jacket: 'hoodie', collar: 'hood', hat: 'muffs', face: 'beard', hair: 'short', print: 'back1', tag: 'tag1', seat: 'check', badge: 'banana', brow: 1.5, shaggy: 1, w: 1.06, belly: 1.04, jaw: 1.05, nose: 0.92 },
  },
  { // Zoya: puffer jacket, pony tail, zero fear
    jacket: 0xc92f58, yoke: 0x7c2350, band: 0xc4c8bd, helmet: 0x2684b5, trousers: 0x39414f, skin: 0xe0aa84, hair: 0xc98a2b, gloves: 0x33506b, palm: 0xc9a13a, boots: 0x6b4a63, webbing: 0xd9a21c, accent: 0xe0b01c, scarf: 0x3f8f8a, lining: 0xcfbfa4, laces: 0xe0b01c, bucket: 0xd9a21c, pad: 0x2b6f8a, iris: 0x2f7f5a,
    style: { jacket: 'puffer', collar: 'fleece', hat: 'vented', face: 'none', hair: 'tail', print: 'back2', tag: 'tag2', seat: 'dots', badge: 'star', lashes: true, freckles: true, brow: 0.8, jaw: 0.86, nose: 0.72, w: 0.96, lamp: true },
  },
  { // Kofi: vest over a striped sweater, locks, goggles
    jacket: 0x6a47b0, yoke: 0x35275e, band: 0xc4c8bd, helmet: 0xd2611b, trousers: 0x4c5a3f, skin: 0x774729, hair: 0x1d1514, gloves: 0x3a3f4d, palm: 0xb5702c, boots: 0x3f3029, webbing: 0x9fae2f, accent: 0x9fae2f, scarf: 0xc9862a, lining: 0xc8b892, laces: 0x9fae2f, bucket: 0x3b8f5a, pad: 0x3d3b47, iris: 0x4a2a14, blush: 0xa8452c,
    style: { jacket: 'vest', collar: 'bandana', hat: 'wide', face: 'goatee', hair: 'locks', print: 'back3', tag: 'tag3', seat: 'check', badge: 'star', brow: 1.05, jaw: 0.92, w: 0.92, belly: 0.93, lamp: false },
  },
]

// ==================================================================== skeleton layout
const NAMES = [], B = {}, BONES = []
/** inv: where the geometry of this bone has its pivot (geometry is authored in the space of the owner part). */
const bone = (name, parent, pos = [0, 0, 0], inv = [0, 0, 0]) => { B[name] = NAMES.length; NAMES.push(name); BONES.push({ parent, pos, inv }); return B[name] }
bone('hips', 'root'); bone('torso', 'root'); bone('head', 'torso', [0, 0.57, 0.01]); bone('jaw', 'head'); bone('helmet', 'head', HAT); bone('feather', 'helmet', [0.196, 0.1, -0.13])
for (const s of [1, -1]) {
  const n = s > 0 ? 'L' : 'R', e = [EYE[0] * s, EYE[1], EYE[2]], b = [0.08 * s, 0.376, 0.21]
  bone('mo' + n, 'head', MO, MO); bone('brow' + n, 'head', b, b); bone('eye' + n, 'head', e); bone('iris' + n, 'eye' + n); bone('lidU' + n, 'head', e); bone('lidL' + n, 'head', e)
}
for (const i of [0, 1]) {
  for (let k = 0; k < JOINTS; k++) { bone(`arm${i}${k ? '_' + k : ''}`, 'root', [0, 0, 0], [0, 0, ARM * k / (JOINTS - 1)]) }
  for (let k = 0; k < JOINTS; k++) { bone(`leg${i}${k ? '_' + k : ''}`, 'root', [0, 0, 0], [0, 0, LEG * k / (JOINTS - 1)]) }
  const m = i ? -1 : 1, h = 'hand' + i; bone(h, 'root')
  FINGERS.forEach(([x, y, z, l], k) => { const p = [x * m, y, z], q = [x * 1.12 * m, y, z + F1 * l]; bone(`f${i}${k}a`, h, p, p); bone(`f${i}${k}b`, `f${i}${k}a`, [q[0] - p[0], 0, q[2] - p[2]], q) })
  const t = [THUMB[0] * m, THUMB[1], THUMB[2]], t2 = [t[0] + Body.TDIR[0] * 0.044 * m, t[1] + Body.TDIR[1] * 0.044, t[2] + Body.TDIR[2] * 0.044]; bone(`f${i}Ta`, h, t, t); bone(`f${i}Tb`, `f${i}Ta`, [t2[0] - t[0], t2[1] - t[1], t2[2] - t[2]], t2)
  bone('cuff' + i, 'root'); bone('foot' + i, 'root')
}
for (const n of ['bucket', 'cara1', 'cara2', 'rag', 'rag_1']) bone(n, 'root')
for (const n of ['tailA', 'tailB']) for (let k = 0; k < 3; k++) bone(n + (k ? '_' + k : ''), 'root')

/** Geometry is heavy to sculpt and never changes: one set per outfit for the whole session. */
const cache = new Map()
function sculpt(o) {
  if (cache.has(o)) return cache.get(o)
  const S = new Sink(); Body.torso(S, B, o); Body.hips(S, B, o)
  for (const i of [0, 1]) { Body.arm(S, B, o, i); Body.leg(S, B, o, i); Body.hand(S, B, o, i); Body.boot(S, B, o, i) }
  Body.danglers(S, B, o); const faceZ = buildHead(S, B, o)
  const r = { body: S.build(), faceZ, tools: buildTools(o), gear: buildGear(o), coil: buildCoil(o), star: starGeo() }
  cache.set(o, r); return r
}

// ==================================================================== scratch
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), vx = V(), vy = V(), vz = V(), axis = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qRoot = new THREE.Quaternion(), qInv = new THREE.Quaternion(), m1 = new THREE.Matrix4(), mInv = new THREE.Matrix4(), e1 = new THREE.Euler()
const AB = [V(), V()], Z = V(0, 0, 1), UP = V(0, 1, 0), DOWN = V(0, -1, 0), ZERO = V(), GRIP = V(0, -0.05, 0.086), seg = Array.from({ length: JOINTS }, () => V())
const spring = (s, target, k, c, dt) => { s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; return s.x }
const SP = () => ({ x: 0, v: 0 })
const frame = (q, x, y, z) => q.setFromRotationMatrix(m1.makeBasis(x, y, z))

/**
 * The climber. Root origin = hips, +z = forward. Everything is posed procedurally: the controllers feed
 * targets (hands, feet, lean) and this class eases towards them, solves the limbs and acts (face, fidgets, loose gear).
 */
export class Character {
  constructor(scene, outfit = OUTFITS[0]) {
    const o = this.o = outfit, G = sculpt(o), M = materials()
    this.root = new THREE.Group(); scene.add(this.root); this.scene = scene
    this.squash = 1
    // ---- one skinned body
    const bones = this.bones = NAMES.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(BONES[i].pos); return b })
    bones.forEach((b, i) => { const p = BONES[i].parent; (p === 'root' ? this.root : bones[B[p]]).add(b) })
    const mesh = this.body = new THREE.SkinnedMesh(G.body, M.skin); this.root.add(mesh)
    mesh.bind(new THREE.Skeleton(bones, BONES.map((b) => new THREE.Matrix4().makeTranslation(-b.inv[0], -b.inv[1], -b.inv[2]))), new THREE.Matrix4())
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
    this.torso = bones[B.torso]; this.head = bones[B.head]; this.hips = bones[B.hips]
    const part = (geo, parent) => { const m = new THREE.Mesh(geo, M.solid); m.castShadow = m.receiveShadow = true; parent.add(m); return m }
    this.gear = part(G.gear, this.torso); this.gear.visible = false      // descender + back-up device, shown once clipped in
    this.coil = part(G.coil, this.torso); this.coil.visible = false      // ropes over the shoulder
    this.mouth = new Mouth(G.faceZ, o, M.solid); this.head.add(this.mouth.mesh)
    this.tools = {}; for (const n in G.tools) { const g = new THREE.Group(); part(G.tools[n], g); g.visible = false; this.root.add(g); this.tools[n] = g }
    this.tip = { ...TIP }; this.tool = null; this.toolHand = 0; this.swap = 0
    this.stars = new THREE.Group(); this.root.add(this.stars); this.stars.visible = false; for (let i = 0; i < 5; i++) part(G.star, this.stars)

    // ---- limbs
    const limb = (n, i, l) => { const end = new THREE.Object3D(); this.root.add(end); return { b0: B[n + i], l, end, mid: V() } }
    this.arms = [0, 1].map((i) => limb('arm', i, ARM / 2)); this.legs = [0, 1].map((i) => limb('leg', i, LEG / 2))
    this.handT = [V(-0.33, -0.1, 0.06), V(0.33, -0.1, 0.06)]; this.footT = [V(-0.13, -0.79, 0), V(0.13, -0.79, 0)]
    this.hand = this.handT.map((v) => v.clone()); this.foot = this.footT.map((v) => v.clone()); this.wrist = [V(), V()]
    this.handQ = [new THREE.Quaternion(), new THREE.Quaternion()]; this.curl = [0.35, 0.35]; this.curlT = [0.35, 0.35]; this.gripW = [0, 0]
    this.footPitch = [0, 0]; this.footPitchT = [0, 0]; this.footYaw = [-0.16, 0.16]
    this.lean = 0; this.leanT = 0; this.twist = 0; this.twistT = 0; this.roll = 0; this.rollT = 0; this.bob = 0
    this.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 }
    this.scare = 0; this.scareT = 0; this.happy = 0; this.blink = 2; this.speed = 14; this.work = 0; this.dead = false
    this.toolDir = V(0, 0, 1); this.toolDirT = V(0, 0, 1); this.phase = 0

    // ---- acting state
    this.fx = { hatX: SP(), hatZ: SP(), hatY: SP(), mo: SP(), moY: SP(), sq: SP(), fe: SP() }
    this.eff = 0; this.joy = 0; this.falling = 0; this.lastP = V(); this.vel = V(); this.acc = V(); this.first = true
    this.gaze = { x: 0, y: 0, jx: 0, jy: 0, t: 1 }; this.fid = { t: 3, k: null, u: 0 }; this.rest = 0; this.whistle = 0
    this.mp = [0.05, 0.002, 0.002, 0.012, 0.1, 0, 0]; this.lid = [0.6, 0.6, -0.75]; this.br = [0, 0, 0, 0]
    // ---- loose things. a: anchor in the space of `on`, out: where the body is not, m: least outward slant
    const D = (b, on, a, l, out, m, drag = 1.6, yaw = 0) => ({ bone: bones[B[b]], on: bones[B[on]], a: V(...a), l, out: V(...out), m, drag, yaw, p: V(), o: V(), d: V(0, -1, 0) })
    const hl = o.style.collar === 'scarf' ? ['torso', [-0.135, 0.53, -0.172], [-0.105, 0.545, -0.185]] : o.style.hair === 'tail' ? ['head', [0, 0.3, -0.235], [0, 0.3, -0.235]] : ['head', [0.085, 0.225, -0.205], [-0.085, 0.225, -0.205]]
    this.pend = [D('bucket', 'torso', [-0.292, -0.028, -0.085], 0.24, [-1, 0, -0.15], 0.17, 1.2, 1.35), D('cara1', 'torso', [0.283, -0.03, -0.12], 0.08, [1, 0, -0.5], 0.06, 2, 0.9), D('cara2', 'torso', [0.303, -0.03, 0.045], 0.14, [1, 0, 0], 0.16, 2, 1.5)]
    const ch = (n, k, a, on, l, out, m, drag) => ({ b: Array.from({ length: k }, (_, i) => bones[B[n] + i]), on: bones[B[on]], a: V(...a), l, out: V(...out), m, drag, p: Array.from({ length: k }, () => V()), o: Array.from({ length: k }, () => V()) })
    this.chains = [ch('rag', 2, [0.112, -0.066, -0.243], 'hips', 0.09, [0, 0, -1], 0.16, 4), ch('tailA', 3, hl[1], hl[0], 0.1, [0, 0, -1], hl[0] === 'head' ? 0.05 : 0.14, 3), ch('tailB', 3, hl[2], hl[0], 0.1, [0, 0, -1], hl[0] === 'head' ? 0.05 : 0.2, 3)]
  }
  /** Swap the working hand; the tool glides across instead of teleporting. */
  useHand(i) { if (i !== this.toolHand) { this.toolHand = i; this.swap = 1 } }
  setTool(n) { if (n === this.tool) return; this.tool = n; for (const k in this.tools) this.tools[k].visible = k === n }

  // ---- world helpers
  toLocal(v, out) { return out.copy(v).applyMatrix4(m1.copy(this.root.matrixWorld).invert()) }
  toolTip(out) { return this.tool ? out.set(0, 0, this.tip[this.tool]).applyMatrix4(this.tools[this.tool].matrixWorld) : out.copy(this.root.position) }
  chest(out) { return out.set(0, 0.16, 0.36).applyMatrix4(this.torso.matrixWorld) }
  headPos(out) { return out.set(0, 0.26, 0).applyMatrix4(this.head.matrixWorld) }

  // ---- poses: each sets targets only
  stand(t, v = 0, air = false, dt = 0) {
    this.speed = 16
    this.phase += dt * (v > 0.1 ? 3.2 + v * 1.75 : 0)
    const p = this.phase, k = clamp(v / 4.5), run = clamp((v - 4) / 2), st = Math.sin(p), breathe = Math.sin(t * 2) * 0.006, idle = 1 - k
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, a = p + (i ? Math.PI : 0), sw = Math.sin(a), up = Math.max(0, Math.cos(a))
      if (air) { this.footT[i].set(s * 0.17, -0.62 - i * 0.1, i ? 0.2 : -0.16); this.footPitchT[i] = 0.5; this.handT[i].set(s * 0.56, 0.46, 0.1); this.curlT[i] = 0.05 } else {
        this.footT[i].set(s * (0.13 - k * 0.035), -0.79 + up * (0.2 + run * 0.12) * k, sw * (0.38 + run * 0.06) * k); this.footPitchT[i] = k * (sw < 0 ? 0.6 * -sw : -0.4 * sw) * (0.4 + up)
        this.handT[i].set(s * (0.345 - 0.03 * k), -0.1 + breathe * 1.5 + k * (0.17 + run * 0.1) + Math.abs(sw) * 0.06 * k, 0.05 - sw * (0.32 + run * 0.08) * k + 0.05 * k); this.curlT[i] = 0.4 + k * 0.3
      }
    }
    this.leanT = 0.02 + k * 0.13 + run * 0.08; this.twistT = st * 0.2 * k + Math.sin(t * 0.7) * 0.02 * idle; this.rollT = Math.cos(p) * 0.055 * k + Math.sin(t * 0.5) * 0.012 * idle
    this.bob = air ? 0 : (Math.abs(Math.cos(p)) - 0.5) * 0.065 * k + breathe * idle
    this.fidget(dt, v < 0.1 && !air, t)
  }
  /** Little habits while nobody asks anything of him. */
  fidget(dt, idle, t) {
    const F = this.fid
    if (!idle || this.scareT > 0.3 || this.dead) { F.k = null; F.t = 2.2 + Math.random() * 2; return }
    if (!F.k) { F.t -= dt; if (F.t < 0) { const K = ['helmet', 'bum', 'around', 'brow', 'whistle', 'stretch'].filter((n) => n !== F.last); F.k = F.last = K[Math.floor(Math.random() * K.length)]; F.u = 0; F.h = Math.random() < 0.5 ? 0 : 1; F.d = { helmet: 1.9, bum: 2.2, around: 3, brow: 1.8, whistle: 4, stretch: 2.6 }[F.k] } return }
    F.u += dt / F.d; const u = F.u, w = smooth(0, 0.2, u) * smooth(1, 0.8, u), h = this.handT[F.h], s = F.h ? 1 : -1
    if (F.k === 'helmet') { h.lerp(t1.set(s * 0.27, 0.93 + 0.012 * Math.sin(t * 16) * w, 0.16), w); this.curlT[F.h] = 0.55; this.fx.hatZ.v += Math.sin(t * 16) * w * dt * 26; this.fx.hatX.v -= w * dt * 1.2 } else if (F.k === 'bum') { h.lerp(t1.set(s * 0.17, -0.1 + 0.035 * Math.sin(t * 17), -0.27), w); this.curlT[F.h] = 0.6; this.leanT += 0.08 * w; this.twistT -= s * 0.16 * w } else if (F.k === 'around') { this.eyeRoam = Math.sin(u * TAU) * w } else if (F.k === 'brow') { h.lerp(t1.set(s * (0.13 - 0.12 * Math.sin(u * 9)), 0.93, 0.3), w); this.curlT[F.h] = 0.3; this.headTilt = -0.12 * w } else if (F.k === 'whistle') { this.whistle = w; this.rollT += Math.sin(t * 5) * 0.03 * w; this.footPitchT[F.h] = -0.32 * Math.max(0, Math.sin(t * 9)) * w } else { for (const i of [0, 1]) { this.handT[i].lerp(t1.set((i ? 1 : -1) * 0.2, 0.15, -0.26), w); this.curlT[i] = 0.7 } this.leanT -= 0.2 * w; this.headTilt = -0.22 * w }
    if (u >= 1) { F.k = null; F.t = 3 + Math.random() * 5 }
  }
  /** Hands reach for a world point (anchors, rope edge). */
  reach(world, spread = 0.08) {
    this.toLocal(world, t1)
    const d = t1.length(); if (d > 0.85) t1.multiplyScalar(0.85 / d)
    this.handT[0].set(t1.x - spread, t1.y, t1.z); this.handT[1].set(t1.x + spread, t1.y, t1.z); this.curlT[0] = this.curlT[1] = 0.8
    this.leanT = clamp((0.35 - t1.y) * 0.7, 0, 0.75); this.work = 0.7
  }
  fallPose(t) {
    this.speed = 20; this.bob = 0; this.falling = 1
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, a = t * 14.5 + i * 2.6, b = t * 11 + i * Math.PI
      this.handT[i].set(s * (0.5 + 0.12 * Math.sin(a)), 0.6 + 0.3 * Math.cos(a), 0.05 + 0.3 * Math.sin(a)); this.curlT[i] = 0.05 + 0.25 * Math.max(0, Math.sin(a * 1.7))
      this.footT[i].set(s * (0.24 + 0.06 * Math.sin(b * 0.7)), -0.56 + 0.17 * Math.cos(b), 0.36 * Math.sin(b)); this.footPitchT[i] = 0.5 + 0.5 * Math.sin(b + 1)
    }
    this.leanT = -0.12 + 0.12 * Math.sin(t * 6); this.twistT = 0.26 * Math.sin(t * 9); this.rollT = 0.12 * Math.sin(t * 7.3)
  }
  splatPose() {
    this.speed = 40; this.bob = 0
    for (const i of [0, 1]) { const s = i ? 1 : -1; this.handT[i].set(s * 0.56, 0.78, 0.04); this.footT[i].set(s * 0.42, -0.76, 0.0); this.footPitchT[i] = 1.2; this.curlT[i] = 0 }
    this.leanT = 0; this.twistT = 0; this.rollT = 0
  }

  // ---- limbs
  /** Two-bone IK drawn as a soft curve through the joint chain. The limb may stretch a little instead of letting go. */
  solve(L, A, E, px, py, pz) {
    t1.subVectors(E, A); const d = Math.max(0.02, t1.length()), l = Math.max(L.l, d / 1.996), h = Math.sqrt(Math.max(0, l * l - d * d / 4))
    t1.divideScalar(d); t2.set(px, py, pz).addScaledVector(t1, -(px * t1.x + py * t1.y + pz * t1.z)).normalize()
    t3.copy(A).addScaledVector(t1, d / 2).addScaledVector(t2, h); L.mid.copy(t3)
    axis.crossVectors(t1, t2)                                             // normal of the bending plane, never degenerate along the limb
    for (let i = 0; i < JOINTS; i++) {
      const u = i / (JOINTS - 1), p = seg[i]
      if (u < 0.3) p.lerpVectors(A, t3, u * 2); else if (u > 0.7) p.lerpVectors(t3, E, u * 2 - 1)
      else { const w = (u - 0.3) / 0.4; t4.lerpVectors(A, t3, 0.6); t5.lerpVectors(t3, E, 0.4); p.set(0, 0, 0).addScaledVector(t4, (1 - w) * (1 - w)).addScaledVector(t3, 2 * w * (1 - w)).addScaledVector(t5, w * w) }
    }
    for (let i = 0; i < JOINTS; i++) {
      const b = this.bones[L.b0 + i]; b.position.copy(seg[i]); vz.subVectors(seg[Math.min(JOINTS - 1, i + 1)], seg[Math.max(0, i - 1)]).normalize()
      vy.crossVectors(axis, vz); vx.crossVectors(vy, vz); frame(b.quaternion, vx, vy, vz)
    }
  }
  fingers(i, c, spread) {
    const b = this.bones, m = i ? -1 : 1
    for (let k = 0; k < 3; k++) { const o = B[`f${i}${k}a`], w = c + (1 - c) * 0.12 * (k - 1); b[o].rotation.set(w * 1.35, (k - 1) * 0.17 * spread * m, 0); b[o + 1].rotation.x = 0.12 + w * 1.6 }
    const T = B[`f${i}Ta`]; b[T].rotation.set(c * 0.75, -c * 0.7 * m + spread * 0.2 * m, -c * 0.45 * m); b[T + 1].rotation.set(c * 0.35, -c * 0.75 * m, 0)
  }

  update(dt, t) {
    const k = this.speed, bones = this.bones, f = 1 - Math.exp(-k * dt), hang = this.gear.visible, F = this.fx, H = Math.min(dt, 1 / 30)
    // ---- how is he being thrown about? (world velocity and acceleration, seen from the body)
    if (this.first || this.lastP.distanceToSquared(this.root.position) > 4) { this.first = false; this.vel.set(0, 0, 0); this.acc.set(0, 0, 0); this.lastP.copy(this.root.position); this.reset = true }
    if (dt > 1e-5) { t1.subVectors(this.root.position, this.lastP).divideScalar(dt); t2.subVectors(t1, this.vel).divideScalar(dt).clampLength(0, 90); this.acc.lerp(t2, 1 - Math.exp(-30 * dt)); this.vel.copy(t1); this.lastP.copy(this.root.position) }
    qRoot.copy(this.root.quaternion); qInv.copy(qRoot).invert(); const la = t5.copy(this.acc).applyQuaternion(qInv), ax = la.x, ay = la.y, az = la.z, side = t5.copy(this.vel).applyQuaternion(qInv).x

    this.joy = damp(this.joy, this.happy > 0 ? 1 : 0, 9, dt); this.eff = damp(this.eff, this.work, 7, dt); this.falling = Math.max(0, this.falling - dt * 5)
    for (const i of [0, 1]) { this.hand[i].lerp(this.handT[i], f); this.foot[i].lerp(this.footT[i], f); this.footPitch[i] = damp(this.footPitch[i], this.footPitchT[i], k, dt) }
    // a satisfied little wiggle, a sway on the rope, elbow grease while scrubbing
    const jig = this.joy * Math.sin(t * 13) * 0.05, grease = this.eff * Math.sin(t * 10) * 0.018, sway = hang ? Math.sin(t * 1.1) * 0.02 - clamp(side * 0.03, -0.12, 0.12) : 0
    this.lean = damp(this.lean, this.leanT, k * 0.7, dt); this.twist = damp(this.twist, this.twistT, k * 0.7, dt); this.roll = damp(this.roll, this.rollT, k * 0.7, dt)
    const br = Math.sin(t * (2 + this.scare * 7 + this.eff * 2)) * (0.009 + this.scare * 0.006)
    this.torso.rotation.set(this.lean, this.twist + grease, this.roll + jig + sway); this.torso.position.y = this.bob || 0; this.torso.scale.set(1 + br, 1, 1 + br * 1.4)
    this.hips.position.y = (this.bob || 0) * 0.7; this.hips.rotation.set(this.lean * 0.75, -this.twist * 0.4, this.roll * 0.4 - jig * 0.6 + sway)
    // head: leads with the eyes, turns to show off when a window is done
    const L = this.look; let ty = L.ty, tp = L.tp
    if (hang && this.happy > 0) { ty = (this.toolHand ? -1 : 1) * 1.15; tp = -0.05 + Math.sin(t * 13) * 0.07 }
    if (this.eyeRoam) ty = clamp(ty + this.eyeRoam * 0.9, -1.15, 1.15)
    tp += (this.headTilt || 0) - this.whistle * 0.12
    L.yaw = damp(L.yaw, clamp(ty, -1.2, 1.2), 10, dt); L.pitch = damp(L.pitch, clamp(tp, -0.7, 0.75), 10, dt)
    const shake = this.scare * Math.sin(t * 47) * 0.02
    this.head.rotation.set(L.pitch - this.lean * 0.7, L.yaw - this.twist + shake, -this.roll * 0.6 - jig * 1.5 - L.yaw * 0.07 + sway * -0.6); this.head.position.y = 0.57 - this.scare * 0.022 + br * 0.3
    // squash keeps the volume; jolts add some of their own
    spring(F.sq, clamp(ay * 0.0016 + Math.abs(az) * 0.0011, -0.07, 0.07), 260, 17, H)
    const sq = this.squash * (1 + F.sq.x), wide = Math.min(1.42, 1 / Math.sqrt(sq)); this.root.scale.set(wide, sq, wide)
    this.root.updateMatrixWorld(true); mInv.copy(this.root.matrixWorld).invert()

    // ---- arms and legs
    this.torso.updateMatrix(); this.hips.updateMatrix()
    const rope = t4.set(0, 0.16, 0.36).applyMatrix4(this.torso.matrix), rx = rope.x, rz = rope.z
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, W = i === this.toolHand && this.tool, h = this.hand[i], A = AB[0].set(s * 0.215, 0.43, 0).applyMatrix4(this.torso.matrix)
      t1.subVectors(h, A); const d = t1.length(); if (d > 0.619) h.copy(A).addScaledVector(t1, 0.619 / d)
      if (W) {
        this.toolDir.lerp(this.toolDirT, 1 - Math.exp(-18 * dt)).normalize(); this.swap = Math.max(0, this.swap - dt * 6)
        const g = this.tools[this.tool]; g.position.lerpVectors(h, this.hand[1 - i], smooth(0, 1, this.swap)).addScaledVector(this.toolDir, 0.05)
        g.quaternion.setFromRotationMatrix(m1.lookAt(ZERO, t1.copy(this.toolDir).negate(), UP)); if (this.toolRoll) g.rotateZ(this.toolRoll)
      }
    }
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, W = i === this.toolHand && this.tool, h = this.hand[i], arm = this.arms[i], A = AB[0].set(s * 0.215, 0.43, 0).applyMatrix4(this.torso.matrix), centre = AB[1].copy(h)
      let want = 0
      if (W) { want = 1; axis.copy(this.toolDir); centre.addScaledVector(this.toolDir, 0.0) } else if (hang && Math.abs(h.x - rx) < 0.2 && h.y > 0.25 && h.z > 0.12) { want = smooth(0.2, 0.12, Math.abs(h.x - rx)); axis.copy(UP).applyQuaternion(qInv); centre.x = lerp(h.x, rx, want); centre.z = lerp(h.z, rz - (h.y - 0.16) * 0.05, want) }
      const g = this.gripW[i] = damp(this.gripW[i], want, 16, dt)
      // forearm direction from where the elbow was: one frame old, good enough and stable
      vz.subVectors(h, arm.mid); if (vz.lengthSq() < 1e-4) vz.set(0, -1, 0); vz.normalize()
      vy.set(s, 0.12, -0.35 - 0.4 * this.falling).addScaledVector(vz, -(s * vz.x + 0.12 * vz.y + (-0.35 - 0.4 * this.falling) * vz.z)).normalize(); vx.crossVectors(vy, vz); frame(q1, vx, vy, vz)
      if (g > 0.01 && want > 0) {
        // fist round a stick: thumb towards the tip, knuckles along the forearm
        const al = vz.dot(axis); vx.copy(axis).multiplyScalar(-s); vz.y -= 0.42; vz.x -= s * 0.1; vz.addScaledVector(axis, -vz.dot(axis)).normalize(); vz.addScaledVector(axis, clamp(al, -0.75, 0.75) * 0.95).normalize()   // a straight arm lets the stick lie across the palm
        vx.addScaledVector(vz, -vx.dot(vz)).normalize(); vy.crossVectors(vz, vx); frame(q2, vx, vy, vz); q1.slerp(q2, g)
      }
      this.handQ[i].slerp(q1, 1 - Math.exp(-26 * dt)); if (W) this.handQ[i].slerp(q1, 0.5)
      t1.copy(GRIP).applyQuaternion(this.handQ[i]); t2.set(0, 0, 0.05).applyQuaternion(this.handQ[i]); this.wrist[i].copy(centre).addScaledVector(t1, -g).addScaledVector(t2, -(1 - g))
      this.solve(arm, A, this.wrist[i], s * 0.75, -0.6, -0.55)
      const hb = bones[B['hand' + i]]; hb.position.copy(this.wrist[i]); hb.quaternion.copy(this.handQ[i])
      // the knit cuff bends between the sleeve and the glove
      const cb = bones[B['cuff' + i]]; cb.position.copy(this.wrist[i]); vz.set(0, 0, 1).applyQuaternion(bones[arm.b0 + JOINTS - 1].quaternion); t1.set(0, 0, 1).applyQuaternion(hb.quaternion); cb.quaternion.setFromUnitVectors(t1, vz).multiply(hb.quaternion)
      this.curl[i] = damp(this.curl[i], g > 0.5 ? 0.98 : this.curlT[i], 14, dt); this.fingers(i, this.curl[i], 1 - this.curl[i] + this.falling * 0.6)
      // the hose hangs from the grip of the lance
      if (W && this.tool === 'jet') { const q = this.tools.jet; arm.end.position.set(0, -0.2, -0.1).applyQuaternion(q.quaternion).add(q.position) } else arm.end.position.copy(centre)
      // leg
      const P = this.foot[i], A2 = AB[1].set(s * 0.115, -0.07, 0).applyMatrix4(this.hips.matrix), leg = this.legs[i]
      t1.subVectors(P, A2); const d2 = t1.length(); if (d2 > 0.878) P.copy(A2).addScaledVector(t1, 0.878 / d2)
      const fp = this.footPitch[i]; e1.set(fp, this.footYaw[i] * (hang ? 2.2 : 1), 0, 'YXZ'); const fb = bones[B['foot' + i]]; fb.position.copy(P); fb.quaternion.setFromEuler(e1)
      t4.set(0, 0.095, -0.024).applyQuaternion(fb.quaternion).add(P)        // the trouser leg ends round the boot shaft and turns with it
      const T = AB[0].copy(t4); this.solve(leg, A2, T, s * (hang ? 0.62 : 0.2), 0.15, 1); leg.end.position.copy(P)
      const cuff = bones[leg.b0 + JOINTS - 1].quaternion; vz.set(0, -1, 0).applyQuaternion(fb.quaternion); vx.set(1, 0, 0).applyQuaternion(fb.quaternion); vy.crossVectors(vz, vx); cuff.slerp(frame(q1, vx, vy, vz), 0.85)
    }
    this.face(dt, t, H, ax, ay, az)
    this.dangle(H, t)
    if (this.stars.visible) {
      this.headPos(t1); this.stars.position.copy(t2.copy(t1.setY(t1.y + 0.46)).applyMatrix4(mInv)); this.stars.quaternion.copy(qInv)
      this.stars.children.forEach((s, i) => { const a = t * 4 + i / 5 * TAU; s.position.set(Math.cos(a) * 0.38, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.38); s.rotation.set(0.2, a * 1.5, Math.sin(t * 5 + i) * 0.4); s.scale.setScalar(0.8 + 0.3 * Math.sin(t * 6 + i * 2)) })
    }
    this.work = 0; this.eyeRoam = 0; this.headTilt = (this.woozy || 0) * 0.2 * Math.sin(t * 2.4); this.whistle = damp(this.whistle, 0, 3, dt)
  }

  // ==================================================================== acting
  face(dt, t, H, ax, ay, az) {
    const b = this.bones, F = this.fx, L = this.look, hang = this.gear.visible
    this.scare = damp(this.scare, this.dead ? 0 : this.scareT, 8, dt); this.happy = Math.max(0, this.happy - dt)
    const sc = this.scare, joy = this.joy * (1 - sc), eff = this.eff * (1 - sc) * (1 - joy), scream = smooth(0.8, 1, sc), worry = smooth(0.1, 0.4, sc) * (1 - scream), dead = this.dead ? 1 : 0
    const wo = this.woozy = damp(this.woozy || 0, this.stars.visible && !dead ? 1 : 0, 3, dt), roll = Math.max(dead, wo)     // up again, but the city is still turning
    this.blink -= dt; if (this.blink < -0.13) this.blink = Math.random() < 0.18 ? 0.12 : 1.4 + Math.random() * 3.6
    const shut = !dead && scream < 0.5 && this.blink < 0 ? Math.sin(clamp(-this.blink / 0.13) * Math.PI) ** 0.6 : 0
    // gaze: the tool when working, down when afraid, otherwise a step ahead of the head, with small darts
    const g = this.gaze; g.t -= dt; if (g.t < 0) { g.t = 0.5 + Math.random() * 1.8; g.jx = (Math.random() - 0.5) * 0.24; g.jy = (Math.random() - 0.5) * 0.14 }
    let gx = clamp((L.ty - L.yaw) * 0.7 + L.yaw * 0.22, -0.5, 0.5) + g.jx, gy = clamp((L.tp - L.pitch) * 0.6 + L.pitch * 0.25, -0.4, 0.4) + g.jy
    if (this.eyeRoam) gx += this.eyeRoam * 0.4
    if (this.tool && this.eff > 0.3 && sc < 0.5) { const T = this.tools[this.tool]; t1.set(0, 0, this.tip[this.tool]).applyQuaternion(T.quaternion).add(T.position); t2.set(0, 0.86, 0.08).applyQuaternion(q1.copy(this.torso.quaternion)); t1.sub(t2).applyQuaternion(q1.multiply(this.head.quaternion).invert()); gx = clamp(Math.atan2(t1.x, Math.max(0.12, t1.z)), -0.55, 0.55); gy = clamp(Math.atan2(-t1.y, Math.hypot(t1.x, t1.z)), -0.45, 0.45) } else if (worry > 0.2) gy = lerp(gy, 0.42 * (Math.sin(t * 2.3) > -0.4 ? 1 : 0), worry)
    if (joy > 0.4 && hang) gx = (this.toolHand ? -1 : 1) * 0.34
    if (scream > 0.3) { gx = Math.sin(t * 31) * 0.07; gy = 0.1 + Math.sin(t * 27) * 0.06 }
    g.x = damp(g.x, gx, 24, dt); g.y = damp(g.y, gy, 24, dt)
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', a = t * 7 * s + (s > 0 ? 0 : 2), ex = lerp(g.y, Math.sin(a) * 0.42, roll), ey = lerp(g.x - s * 0.035, Math.cos(a) * 0.42, roll)
      b[B['eye' + n]].rotation.set(ex, ey, 0); const ir = 1 - sc * 0.36 + joy * 0.1 - roll * 0.3; b[B['iris' + n]].scale.set(ir, ir, 1 + (1 - ir) * 0.1)
      b[B['eye' + n]].scale.setScalar(1 + sc * 0.07)
      const smug = joy * (s > 0 ? 0.62 : 0.3), up = lerp(0.82, 1.15, sc) - eff * (s > 0 ? 0.36 : 0.12) - smug - g.y * 0.55 + dead * 0.3 - this.whistle * 0.12 - wo * (s > 0 ? 0.42 : 0.05), lo = lerp(-0.74, -1.0, sc) + eff * 0.24 + joy * 0.34 - Math.max(0, g.y) * 0.3
      b[B['lidU' + n]].rotation.set(-lerp(up, -0.36, shut), 0, -s * (worry * 0.16 + scream * 0.1 - eff * 0.14)); b[B['lidL' + n]].rotation.set(-lerp(lo, -0.4, shut), 0, 0)
      b[B['lidU' + n]].scale.setScalar(1 + sc * 0.07); b[B['lidL' + n]].scale.setScalar(1 + sc * 0.07)
      const i = s > 0 ? 0 : 2, by = sc * 0.028 + joy * (s > 0 ? 0.004 : 0.026) - eff * (s > 0 ? 0.016 : 0.002) + this.whistle * 0.014 + dead * 0.02 - g.y * 0.012, bz = -s * (0.05 + worry * 0.42 + scream * 0.34 + dead * 0.3) + s * eff * 0.26 + joy * (s > 0 ? 0.1 : -0.12)
      this.br[i] = damp(this.br[i], by, 14, dt); this.br[i + 1] = damp(this.br[i + 1], bz, 14, dt)
      const w = b[B['brow' + n]]; w.position.y = 0.376 + this.br[i] + Math.sin(t * 23 + s) * 0.0025 * scream; w.rotation.z = this.br[i + 1]
    }
    // mouth: half width, upper, lower opening, smile, smirk, tongue, teeth
    const m = this.mp, blow = this.whistle > 0.3 && sc < 0.2 ? 1 : 0, set = (w, u, l, sm, sk, tg, te, jaw) => { const v = [w, u, l, sm, sk, tg, te]; for (let i = 0; i < 7; i++) m[i] = damp(m[i], v[i], 16, dt); this.jaw = damp(this.jaw || 0, jaw, 16, dt) }
    if (dead) set(0.04, 0.004, 0.018, -0.004, 0.4, 1, 1, 0.01); else if (scream > 0.3) set(0.06 + 0.005 * Math.sin(t * 29), 0.016, 0.066 + 0.006 * Math.sin(t * 37), -0.004, 0, 0, 1, 0.036); else if (worry > 0.35) set(0.06, 0.009, 0.013, -0.006 + 0.003 * Math.sin(t * 21), 0.15, 0, 1.6, 0.004); else if (wo > 0.4) set(0.05, 0.004, 0.015, -0.006 + 0.006 * Math.sin(t * 5), 0.4 * Math.sin(t * 2.4), 1, 1, 0.008); else if (joy > 0.3) set(0.074, 0.003, 0.026, 0.022, 0.3, 0, 1, 0.01); else if (blow) set(0.016, 0.009, 0.011 + 0.003 * Math.sin(t * 9), 0, 0, 0, 0, 0.004); else if (this.eff > 0.4) set(0.044, 0.002, 0.007, 0.002, 0.5, 1, 0, 0.004); else set(0.052, 0.0012, 0.0014, 0.013, 0.25, 0, 0, 0)
    if (this.talk) m[2] = Math.max(m[2], this.talk * 0.04)
    b[B.jaw].position.y = -this.jaw; this.mouth.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0.112 - this.jaw * 0.3, this.jaw)
    // ---- things on the head that arrive a moment later
    const fall = this.falling, hv = (L.yaw - (this.py ?? L.yaw)) / Math.max(dt, 1e-3), pv = (L.pitch - (this.pp ?? L.pitch)) / Math.max(dt, 1e-3); this.py = L.yaw; this.pp = L.pitch
    spring(F.hatZ, clamp(hv * 0.012 - ax * 0.004, -0.16, 0.16), 150, 9, H); spring(F.hatX, clamp(-pv * 0.03 + az * 0.004, -0.16, 0.14) - fall * 0.12, 150, 9, H); spring(F.hatY, clamp(-ay * 0.0007, -0.006, 0.02) + fall * 0.045, 200, 12, H)
    const hat = b[B.helmet]; hat.position.y = HAT[1] + Math.max(-0.004, F.hatY.x) + sc * 0.01; hat.rotation.set(-0.19 + F.hatX.x + fall * Math.sin(t * 19) * 0.05 + dead * 0.2, F.hatZ.x * 0.8, 0.02 + F.hatZ.x + fall * Math.sin(t * 23) * 0.05 + dead * 0.12)
    spring(F.mo, clamp(hv * 0.05 - ax * 0.01, -0.35, 0.35), 120, 7, H); spring(F.moY, clamp(-ay * 0.006, -0.4, 0.5) + fall * 0.5 + scream * 0.12 - joy * 0.16 + blow * 0.1, 130, 7, H)
    const tw = this.eff * Math.sin(t * 9) * 0.05 + joy * Math.sin(t * 13) * 0.06
    b[B.moL].rotation.set(0, F.mo.x * 0.5, F.moY.x + F.mo.x * 0.4 + tw + joy * 0.2); b[B.moR].rotation.set(0, F.mo.x * 0.5, -F.moY.x + F.mo.x * 0.4 + tw - joy * 0.2); b[B.moL].position.y = b[B.moR].position.y = MO[1] + scream * 0.016 + joy * 0.004 + blow * 0.006
    spring(F.fe, clamp(-hv * 0.1 - ax * 0.02, -0.6, 0.6) + Math.sin(t * 3.1) * 0.05 + fall * Math.sin(t * 40) * 0.2, 170, 5, H); b[B.feather].rotation.set(-0.42 + F.fe.x * 0.4 - ay * 0.004, 0.5, -0.42 + F.fe.x)
  }

  /** Verlet pendulums for everything that hangs off him. */
  dangle(dt, t) {
    const G = -13 * dt * dt, windy = clamp(this.root.position.y / 30) * 0.8 + 0.2, wx = (Math.sin(t * 1.3) + Math.sin(t * 2.9 + 1)) * 1.6 * windy, wz = (0.6 + Math.sin(t * 1.9)) * 1.2 * windy, reset = this.reset; this.reset = false
    const place = (b, a, dir, yaw) => { b.position.copy(a); b.quaternion.setFromUnitVectors(DOWN, dir); if (yaw) b.quaternion.multiply(q2.setFromAxisAngle(UP, yaw)) }
    /** one link: world anchor A, particle p with history o; result dir (root space) */
    const link = (A, p, o, l, out, m, drag, wind, dir) => {
      if (reset) { p.copy(A).addScaledVector(DOWN, l); o.copy(p) }
      const k = Math.exp(-drag * dt); t1.subVectors(p, o).multiplyScalar(k).clampLength(0, 0.6); o.copy(p); p.add(t1); p.y += G; p.x += wx * wind * dt * dt; p.z += wz * wind * dt * dt
      dir.subVectors(p, A).normalize().applyQuaternion(qInv); const e = dir.dot(out); if (e < m) dir.addScaledVector(out, m - e).normalize()
      p.copy(dir).applyQuaternion(qRoot).multiplyScalar(l).add(A)
    }
    const root = this.root
    for (const s of this.pend) {
      t3.copy(s.a).applyMatrix4(s.on.matrix); t4.copy(t3).applyMatrix4(root.matrixWorld)
      link(t4, s.p, s.o, s.l, s.out, s.m, s.drag, 0.25, s.d); place(s.bone, t3, s.d, s.yaw)
    }
    for (const c of this.chains) {
      t4.copy(c.a).applyMatrix4(c.on.matrixWorld)
      for (let i = 0; i < c.p.length; i++) { link(t4, c.p[i], c.o[i], c.l, c.out, i ? c.m * 0.35 : c.m, c.drag, 2.4 + i, vx); t3.copy(t4).applyMatrix4(mInv); place(c.b[i], t3, vx, 0); t4.copy(c.p[i]) }
    }
  }
  dispose() { this.scene.remove(this.root); this.body.skeleton.dispose(); this.mouth.g.dispose() }
}
export { smooth }
