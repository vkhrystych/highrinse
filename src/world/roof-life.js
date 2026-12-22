import * as THREE from 'three'
import { PARAPET } from './building.js'
import { K, Kit, m, cloth, plastic, MAT } from './roof-kit.js'
import { helmet } from './roof-props.js'

const PI = Math.PI, Y = new THREE.Vector3(0, 1, 0), TMP = new THREE.Vector3(), M = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0)

// ------------------------------------------------------------------ pigeons: four instanced draws for the whole flock
function pigeonGeos(atlas) {
  const grey = m(0x7f879a, K.FELT, 0.8), dark = m(0x454b5e, K.FELT, 0.75), green = m(0x2f7d6c, K.PLASTIC, 0.32, 0.35), vio = m(0x7a4f86, K.PLASTIC, 0.35, 0.3), leg = m(0xb8574a, K.PLASTIC, 0.6), pale = m(0x9fa7b6, K.FELT, 0.85)
  const b = new Kit(atlas, 3000)
  b.ball(0.112, 0.105, 0.185, 0, 0.165, 0, grey, { w: 20, h: 14, r: [-0.28, 0, 0], fn: (x, y, z) => 1 + 0.12 * Math.max(0, z) * (y < 0.3 ? 1 : 0) - 0.18 * Math.max(0, -z - 0.4) }); b.tube([[0, 0.2, 0.09], [0, 0.262, 0.112], [0, 0.31, 0.112]], 0.068, green, { seg: 14, smooth: 5, fn: (u) => 1.08 - u * 0.38 }); b.ring(0.063, 0.017, 0, 0.228, 0.101, vio, { r: [PI / 2 - 0.5, 0, 0], n: 16, seg: 7 })
  for (let i = -2; i <= 2; i++) b.box(0.036, 0.009, 0.17, i * 0.021, 0.112 - Math.abs(i) * 0.003, -0.225, i % 2 ? grey : dark, { r: [-0.1, i * 0.10, 0], b: 0.003 }); b.box(0.15, 0.011, 0.03, 0, 0.099, -0.297, dark, { r: [-0.1, 0, 0], b: 0.003 })
  for (const s of [-1, 1]) { b.tube([[s * 0.042, 0.1, 0.01], [s * 0.044, 0.05, 0.0], [s * 0.044, 0.012, 0.014]], 0.0095, leg, { seg: 7, smooth: 2 }); for (const a of [-0.5, 0, 0.5, PI]) b.tube([[s * 0.044, 0.01, 0.014], [s * 0.044 + Math.sin(a) * 0.045, 0.006, 0.014 + Math.cos(a) * (a > 3 ? 0.025 : 0.05)]], 0.006, leg, { seg: 5 }) }
  // folded wings: a shell hugging the flank, two dark bars, primaries crossing over the tail
  for (const s of [-1, 1]) b.at(s * 0.078, 0.178, -0.035, [-0.30, s * 0.17, s * -0.20], () => {
    b.ball(0.040, 0.077, 0.150, 0, 0, 0, pale, { w: 16, h: 12, fn: (x, y, z) => 1 - 0.32 * Math.max(0, -z - 0.2) })
    for (const q of [-0.045, -0.092]) b.tube(Array.from({ length: 7 }, (_, i) => { const y = -0.055 + i * 0.0165, z = q - 0.004 * Math.cos(i), e = 1 - (y / 0.077) ** 2 - (z / 0.150) ** 2, g = 1 - 0.32 * Math.max(0, -z / 0.150 - 0.2); return [s * (0.040 * g * Math.sqrt(Math.max(0, e)) - 0.0045), y * g, z * g] }), 0.0085, dark, { seg: 6 })
    for (let i = 0; i < 4; i++) b.tube([[s * 0.016, 0.012 - i * 0.014, -0.08], [s * 0.012, 0.006 - i * 0.012, -0.16], [s * (0.004 - i * 0.002), -0.004 - i * 0.008, -0.235 + i * 0.02]], 0.0125, dark, { seg: 7, smooth: 3, fn: (u) => 1.1 - u * 0.75 })
  })
  const h = new Kit(atlas, 2000)   // pivot at the neck
  h.ball(0.061, 0.058, 0.066, 0, 0.032, 0.012, m(0x59617a, K.CLOTH, 0.7), { w: 16, h: 12 }); h.tube([[0, 0.028, 0.066], [0, 0.022, 0.092], [0, 0.010, 0.108]], 0.014, m(0x3c3a40, K.PLASTIC, 0.4), { seg: 8, smooth: 3, fn: (u) => 1 - u * 0.6 }); for (const s of [-1, 1]) { h.ball(0.013, 0.009, 0.014, s * 0.008, 0.038, 0.073, m(0xb9b3a8, K.PLASTIC, 0.7), { w: 7, h: 5 }); h.ball(0.017, 0.017, 0.010, s * 0.052, 0.046, 0.034, m(0xd8662a, K.PLASTIC, 0.15), { w: 10, h: 8, r: [0, s * 1.15, 0] }); h.ball(0.009, 0.009, 0.007, s * 0.0592, 0.047, 0.0375, m(0x0c0b0d, K.PLASTIC, 0.08), { w: 8, h: 6, r: [0, s * 1.15, 0] }) }
  const w = new Kit(atlas, 2000)   // folded along +x, pivot at the shoulder
  w.surf((u, v) => { const c = 0.115 * Math.pow(1 - v * 0.75, 0.6) + 0.02, z = 0.075 - u * c * 1.75 - v * v * 0.10; return [v * 0.27, 0.016 * Math.sin(u * PI) * (1 - v * 0.6) + 0.004, z] }, 8, 10, pale, { both: 1, edge: (u, v) => v }); for (const q of [0.35, 0.55]) w.surf((u, v) => [0.03 + v * 0.12, 0.0225 - Math.abs(v - 0.5) * 0.01 + 0.002, 0.075 - q * 0.2 - u * 0.022 - v * 0.01], 2, 5, dark, { both: 1 })
  for (let i = 0; i < 5; i++) w.box(0.12, 0.006, 0.028, 0.22 + i * 0.006, 0.002 - i * 0.001, 0.02 - i * 0.034, dark, { r: [0, 0.22 + i * 0.13, 0], b: 0.002 })
  const hat = new Kit(atlas, 1500); hat.push(0, 0.066, 0.006, [-0.08, 0, 0.12], 0.46); helmet(hat, 0, 0, 0, 0xc9982a); hat.pop()
  return [b, h, w, hat].map((k) => k.geometry())
}

export class Pigeons {
  constructor(group, L, H, W, r, mat, atlas, solids = []) {
    const free = (v) => !solids.some((c) => v.x > c.min[0] - 0.35 && v.x < c.max[0] + 0.35 && v.z > c.min[2] - 0.35 && v.z < c.max[2] + 0.35), spot = () => { const v = new THREE.Vector3(); for (let i = 0; i < 30; i++) if (free(v.set(r.range(-6, 6), H, r.range(-9, -5)))) break; return v }
    const n = L.pigeons ?? 9, [gb, gh, gw, gt] = pigeonGeos(atlas), im = (g, c) => { const o = new THREE.InstancedMesh(g, mat, c); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o }
    this.B = im(gb, n); this.Hd = im(gh, n); this.Wg = im(gw, n * 2); this.Ht = im(gt, 1)
    const ledge = L.strips.flatMap((x) => [x - 0.35, x + 0.35]); this.list = Array.from({ length: n }, (_, i) => {
      const o = new THREE.Object3D(), head = new THREE.Object3D(), w1 = new THREE.Object3D(), w2 = new THREE.Object3D(); o.add(head, w1, w2); head.position.set(0, 0.315, 0.112); w1.position.set(0.075, 0.2, 0); w2.position.set(-0.075, 0.2, 0); w2.scale.x = -1
      let home = spot(); if (i % 3) { home = new THREE.Vector3(0, H + PARAPET + 0.04, -0.1); for (let j = 0; j < 20; j++) { home.x = r.range(-W / 2 + 1, W / 2 - 1); if (ledge.every((x) => Math.abs(x - home.x) > 0.45)) break } ledge.push(home.x) }
      o.position.copy(home); o.rotation.y = r() * 6; o.scale.setScalar(r.range(0.94, 1.12))
      return { o, head, w1, w2, home, vel: new THREE.Vector3(), fly: 0, ph: r() * 9, hop: 0, yaw: o.rotation.y, floor: i % 3 === 0 }
    })
    this.boss = this.list.findIndex((p, i) => i % 3 === 1); this.put(0)
  }
  update(dt, t, playerPos) {
    let scared = false
    for (const p of this.list) {
      const o = p.o
      if (!p.fly && playerPos.distanceTo(o.position) < 2.2) { p.fly = 7 + p.ph * 0.4; p.vel.set(o.position.x - playerPos.x, 2.5, o.position.z - playerPos.z + 1).normalize().multiplyScalar(5.5); scared = true }
      if (p.fly) {
        p.fly -= dt; p.hop = 0
        if (p.fly > 2.5) { p.vel.y += (Math.sin(t + p.ph) * 0.6 + 0.4) * dt * 2; p.vel.applyAxisAngle(Y, dt * 0.55) } else p.vel.lerp(TMP.copy(p.home).sub(o.position).multiplyScalar(1 / Math.max(0.15, p.fly)), Math.min(1, dt * 6))
        o.position.addScaledVector(p.vel, dt); o.rotation.y = p.yaw = Math.atan2(p.vel.x, p.vel.z); o.rotation.x = -0.25
        p.w1.scale.set(1, 1, 1); p.w2.scale.set(-1, 1, 1); const f = Math.sin(t * 34 + p.ph); p.w1.rotation.set(0, 0, f); p.w2.rotation.set(0, 0, -f); p.head.position.z = 0.118; p.head.rotation.set(0.15, 0, 0)
        if (p.fly <= 0) { p.fly = 0; o.position.copy(p.home) }
      } else {
        // folded wings, jerky glances, pecking, now and then a hop sideways
        const q = t * 0.9 + p.ph * 3, st = Math.floor(q), fr = q - st, rnd = (s) => { const v = Math.sin((st + s) * 78.2 + p.ph * 31) * 43758.5; return v - Math.floor(v) }, k = Math.min(1, fr * 9)
        const look = ((rnd(-1) - 0.5) * (1 - k) + (rnd(0) - 0.5) * k) * 2.1, peck = rnd(3) > 0.72 && fr > 0.25 ? Math.max(0, Math.sin((fr - 0.25) / 0.75 * PI * 3)) : 0, step = rnd(5) > 0.6 ? Math.abs(Math.sin(fr * PI * 3)) : 0
        if (rnd(7) > 0.86 && fr < 0.35) { p.hop = Math.sin(fr / 0.35 * PI) * 0.07; p.yaw += dt * 3 * (rnd(8) > 0.5 ? 1 : -1) } else p.hop = 0
        o.position.y = p.home.y + p.hop; o.rotation.set(peck * 0.55, p.yaw, 0); p.head.rotation.set(peck * 0.5, look * (1 - peck), (rnd(9) - 0.5) * 0.4 * (1 - peck)); p.head.position.z = 0.112 + step * 0.028 + peck * 0.03; p.head.position.y = 0.315 - peck * 0.05
        p.w1.scale.setScalar(0); p.w2.scale.setScalar(0)
      }
    }
    this.put(t); return scared
  }
  put() {
    this.list.forEach((p, i) => { p.o.updateMatrixWorld(); this.B.setMatrixAt(i, p.o.matrixWorld); this.Hd.setMatrixAt(i, p.head.matrixWorld); this.Wg.setMatrixAt(i * 2, p.w1.matrixWorld); this.Wg.setMatrixAt(i * 2 + 1, p.w2.matrixWorld); if (i === this.boss) this.Ht.setMatrixAt(0, p.head.matrixWorld) })
    if (this.boss < 0) this.Ht.setMatrixAt(0, HIDE); for (const o of [this.B, this.Hd, this.Wg, this.Ht]) o.instanceMatrix.needsUpdate = true
  }
}

// ------------------------------------------------------------------ a cat, asleep
export function catGeo(atlas) {
  const k = new Kit(atlas, 5000), f = cloth(0xc07a35), s = cloth(0x8a4d20), w = cloth(0xc9b79a), pink = plastic(0xb86a60, 0.6)
  const body = (a, r) => [Math.sin(a) * r * 1.12, 0, Math.cos(a) * r]   // curled ring
  const P = []; for (let i = 0; i <= 12; i++) { const a = -2.5 + i / 12 * 4.4, [x, , z] = body(a, 0.145); P.push([x, 0.105 + 0.02 * Math.sin(i / 12 * PI), z]) } k.tube(P, 0.112, f, { seg: 18, smooth: 3, fn: (u) => 0.72 + 0.36 * Math.sin(Math.min(1, u * 1.15 + 0.12) * PI) }); k.ball(0.13, 0.075, 0.12, 0, 0.07, 0, f, { w: 14, h: 8 })
  for (let i = 2; i < 11; i++) { const [x, y, z] = P[i], a = -2.5 + i / 12 * 4.4, R = 0.1145 * (0.72 + 0.36 * Math.sin(Math.min(1, i / 12 * 1.15 + 0.12) * PI)); const S = []; for (let j = 0; j <= 8; j++) { const t = -0.25 + j / 8 * 2.1, q = Math.cos(t) * R; S.push([x + Math.sin(a) * 1.0 * q, y + Math.sin(t) * R, z + Math.cos(a) * q]) } k.tube(S, 0.011, s, { seg: 6, fn: (u) => Math.sin(PI * u) * 0.9 + 0.15 }) }
  // tail around the front, head resting on it
  k.tube([[-0.14, 0.06, -0.14], [-0.24, 0.05, 0.0], [-0.2, 0.045, 0.17], [-0.04, 0.042, 0.255], [0.09, 0.045, 0.25]], 0.034, f, { seg: 10, smooth: 6, fn: (u) => 1 - u * 0.25 }); k.ball(0.036, 0.034, 0.04, 0.1, 0.046, 0.247, w, { w: 10, h: 8 })
  k.at(0.17, 0.135, 0.13, [0.25, 0.5, 0.16], () => { k.ball(0.092, 0.076, 0.086, 0, 0, 0, f, { w: 18, h: 12 }); k.ball(0.036, 0.026, 0.03, 0.017, -0.02, 0.07, w, { w: 10, h: 8 }); k.ball(0.036, 0.026, 0.03, -0.017, -0.02, 0.07, w, { w: 10, h: 8 }); k.ball(0.012, 0.009, 0.009, 0, 0.0, 0.098, pink, { w: 8, h: 6 }); for (const q of [-1, 1]) { k.surf((u, v) => { const a = u * PI * 2, r = 0.036 * (1 - v); return [q * 0.056 + Math.sin(a) * r + q * v * 0.018, 0.052 + v * 0.068, Math.cos(a) * r * 0.55] }, 10, 4, f); k.tube([[q * 0.056, 0.014, 0.078], [q * 0.04, 0.005, 0.0855], [q * 0.022, 0.012, 0.0865]], 0.0042, m(0x3a2214, K.PLASTIC, 0.7), { seg: 5, smooth: 3 }); for (const e of [-0.1, 0.06, 0.22]) k.tube([[q * 0.03, -0.015, 0.088], [q * 0.12, -0.012 + e * 0.12, 0.085]], 0.0014, m(0xb9b0a0, K.PLASTIC), { seg: 4 }) } for (const q of [-0.024, 0, 0.024]) k.box(0.009, 0.004, 0.05, q, 0.0745 - Math.abs(q) * 0.25, 0.02, s, { r: [0.25, 0, 0], flat: 1 }) })
  return k.geometry()
}

// ------------------------------------------------------------------ laundry and pennants, moved on the CPU so the shadows are right
export class Washing {
  constructor(group, mat, atlas, line, flags, H) {
    const k = new Kit(atlas, 9000), P = PI
    if (line) {
      const [x0, z] = line, Yl = 2.02, top = (x) => Yl - 0.09 * Math.sin(Math.max(0, Math.min(1, (x - x0 + 2) / 4)) * P), sheet = (cx, w, h, c, shape, nu = 8, nv = 9) => k.surf((u, v) => { const [a, b] = shape ? shape(u, v) : [u, v], x = cx + (a - 0.5) * w; return [x, top(x) - b * h - 0.012 * Math.sin(u * P * 3) * (1 - v), z + 0.02 * Math.sin(u * P * 5) * (0.3 + v)] }, nu, nv, c, { both: 1, flip: 1, uv: [w, h] })
      // striped sheet, T-shirt, long johns, odd socks, one very confident pair of pants
      const st = [0x3a7f96, 0xb9b098]; for (let i = 0; i < 8; i++) sheet(x0 - 1.72 + i * 0.112 + 0.03, 0.112, 1.12, cloth(st[i % 2]), null, 3, 12)
      const tee = (u, v) => [0.5 + (u - 0.5) * (v < 0.34 ? 1 : 0.62), v]; const c = cloth(0xc05a2a); k.surf((u, v) => { const wd = v < 0.3 ? 0.76 - v * 0.2 : 0.48 + 0.04 * v, x = x0 - 0.45 + (u - 0.5) * wd, y = top(x) - v * 0.68 - Math.abs(u - 0.5) * (v < 0.3 ? 0.16 : 0) + (v < 0.05 ? -0.05 * Math.max(0, 1 - Math.abs(u - 0.5) * 7) : 0); return [x, y, z + 0.018 * Math.sin(u * 9)] }, 14, 14, c, { both: 1, flip: 1, uv: [0.6, 0.7] }); void tee
      for (const s of [-1, 1]) k.surf((u, v) => { const x = x0 + 0.28 + s * 0.085 * (0.3 + 0.75 * v) + (u - 0.5) * 0.19 * (1 - v * 0.3); return [x, top(x) - v * 1.02, z + 0.02 * Math.cos((u - 0.5) * 3) + 0.004 * s] }, 5, 12, cloth(0xb9ab8e), { both: 1, flip: 1, uv: [0.2, 1] })
      ;[[0.72, 0xb23428], [0.9, 0x3f7a58], [1.06, 0xb23428]].forEach(([d, cc]) => k.surf((u, v) => { const x = x0 + d + (u - 0.5) * 0.095 + (v > 0.68 ? (v - 0.68) * 0.32 : 0); return [x, top(x) - v * 0.42 + (v > 0.68 ? (u - 0.2) * 0.05 : 0), z] }, 4, 10, cloth(cc), { both: 1, flip: 1, uv: [0.1, 0.4] }))
      k.surf((u, v) => { const e = Math.abs(u - 0.5) * 2, x = x0 + 1.5 + (u - 0.5) * (0.5 + 0.08 * v); return [x, top(x) - v * (0.40 - 0.09 * Math.pow(1 - e, 3)), z] }, 12, 8, cloth(0xb9b0a4), { both: 1, flip: 1, uv: [0.5, 0.4] }); for (const [a, b] of [[-0.15, 0.1], [0.05, 0.14], [0.17, 0.26], [-0.06, 0.24], [-0.19, 0.28]]) for (const f of [0.012, -0.012]) k.at(x0 + 1.5 + a, top(x0 + 1.5) - b, z + f, [0, f < 0 ? P : 0, 0], () => k.plate([[0, -0.035], [0.032, 0.005], [0.017, 0.028], [0, 0.014], [-0.017, 0.028], [-0.032, 0.005]], 0.003, 0, 0, 0, cloth(0xb23a3f)))
      for (const d of [-1.66, -1.24, -0.95, -0.7, -0.2, 0.16, 0.4, 0.72, 0.9, 1.06, 1.3, 1.7]) k.box(0.018, 0.075, 0.03, x0 + d, top(x0 + d) + 0.004, z, m(0xb98f55, K.WOOD, 0.8), { b: 0.004 })
    }
    this.fix = k.n
    for (const [a, b] of flags) { const d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.floor(d / 0.34), an = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), sag = d * 0.06, f = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(P * t) * sag, a[2] + (b[2] - a[2]) * t]; k.tube(Array.from({ length: 15 }, (_, i) => f(i / 14)), 0.005, cloth(0xb5a98e), { seg: 4 }); for (let i = 0; i < n; i++) { const [x, y, z] = f((i + 0.5) / n); k.at(x, y, z, [0, an, 0], () => k.surf((u, v) => [(u - 0.5) * 0.24 * (1 - v), -v * 0.28, 0.0001 * v], 3, 4, cloth([0xb5402e, 0xc99a35, 0x2f7f86, 0xb9ab8e][i % 4]), { both: 1, flip: 1, uv: [0.2, 0.3] })) } }
    this.g = k.geometry(); this.mesh = new THREE.Mesh(this.g, mat); this.mesh.position.y = H; this.mesh.castShadow = this.mesh.receiveShadow = true; group.add(this.mesh)
    this.p0 = this.g.attributes.position.array.slice(); this.n0 = this.g.attributes.normal.array.slice(); this.line = line
  }
  update(t) {
    const p = this.g.attributes.position, n = this.g.attributes.normal, A = p.array, N = n.array, P0 = this.p0, N0 = this.n0, L = this.line, gust = 0.55 + 0.45 * Math.sin(t * 0.43) * Math.sin(t * 0.17 + 1), C = p.count
    for (let i = 0; i < C; i++) {
      const o = i * 3, x = P0[o], y = P0[o + 1]; if (i >= this.fix || !L) { const w = Math.sin(t * 3.1 + x * 2.1 + P0[o + 2] * 1.7) * 0.012; A[o + 2] = P0[o + 2] + w; A[o + 1] = y + w * 0.5; continue }
      const d = Math.max(0, 1.98 - y), a = t * 2.1 - x * 1.15, amp = d * (0.05 + 0.17 * gust), s = Math.sin(a + d * 1.9), c = Math.cos(a + d * 1.9), z = amp * (s + 0.75) + d * d * 0.07 * gust
      A[o + 2] = P0[o + 2] + z; A[o + 1] = y + z * z * 0.35; const sg = N0[o + 2] < 0 ? -1 : 1, dx = amp * c * -1.15, dy = -(0.05 + 0.17 * gust) * (s + 0.75) - amp * c * 1.9; if (Math.abs(N0[o + 2]) > 0.4) { N[o] = N0[o] - sg * dx; N[o + 1] = N0[o + 1] - sg * dy; N[o + 2] = N0[o + 2] }
    }
    p.needsUpdate = n.needsUpdate = true
  }
}
void MAT
