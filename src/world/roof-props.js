import { K, m, paint, plastic, wood, cloth, glow, MAT } from './roof-kit.js'

const PI = Math.PI, BRICK = 0x9c4f36
const felt = (c) => m(c, K.FELT, 0.9, 0, 0.3)
const rope = (c) => m(c, K.ROPE, 0.72, 0, 0.75)

// ------------------------------------------------------------------ small gear
/** Flat coil of rope: jittered loops, tail end hanging out. */
export function coil(k, x, y, z, R, loops, c, o = {}) {
  const P = [], r = o.t ?? 0.019, n = 14
  for (let i = 0; i <= loops * n; i++) { const a = i / n * PI * 2, l = i / n, q = R + 0.02 * Math.sin(l * 2.3 + 1) + (Math.floor(l) % 3 - 1) * r * 1.3; P.push([Math.cos(a) * q, l * r * (o.pack ?? 0.95) + 0.006 * Math.sin(a * 2 + l), Math.sin(a) * q * (o.oval ?? 1)]) }
  const e = P[P.length - 1]; P.push([e[0] + 0.03, e[1] + 0.01, e[2] + 0.12], [e[0] - 0.05, e[1] - 0.04, e[2] + 0.24])
  k.at(x, y, z, o.r, () => { k.tube(P, r, rope(c), { seg: 7 }); if (o.wrap !== 0) for (let i = 0; i < 5; i++) k.ring(loops * r * 0.36 + r * 1.5, r * 0.95, R + 0.0, loops * r * 0.42, (i - 2) * r * 1.9, rope(c), { n: 14, seg: 6, sy: 1.15 }) })
}
export function helmet(k, x, y, z, c, ry = 0, rx = 0) {
  const h = plastic(c, 0.26); k.at(x, y, z, [rx, ry, 0], () => {
    k.ball(0.145, 0.125, 0.17, 0, 0.0, 0, h, { w: 22, h: 14, fn: (a, b, d) => (b < 0 ? 0.985 : 1) + (b > 0.2 ? 0.05 * Math.max(0, Math.cos(a * 22) - 0.5) * (Math.abs(a) < 0.5 ? 1 : 0) : 0) }); k.lathe([[0.13, -0.012], [0.178, -0.016], [0.182, -0.006], [0.14, 0.012]], h, { b: 0.004, seg: 26, fn: (t) => 1 + 0.16 * Math.max(0, Math.cos(t)) }); k.print('heart', 0.045, 0.045, 0.1, 0.06, 0.115, { r: [-0.45, 0.72, 0] })
  })
}
export function bucket(k, x, y, z, c, o = {}) {
  const b = plastic(c, 0.4), h = 0.27; k.at(x, y, z, o.r, () => {
    k.lathe([[0, 0.005], [0.105, 0.005], [0.108, 0.02], [0.142, h - 0.03], [0.156, h - 0.028], [0.158, h], [0.142, h + 0.002], [0.137, h - 0.03], [0.105, 0.03]], b, { b: 0.004, seg: 22 }); k.lathe([[0.125, 0], [0, 0]], o.fill ?? m(0x9fb8bc, K.WATER, 0.12, 0, 0), { y: o.lvl ?? h * 0.72, seg: 18, b: 0 })
    const H = []; for (let i = 0; i <= 10; i++) { const a = PI * i / 10; H.push([Math.cos(a) * 0.155, h - 0.025 + Math.sin(a) * 0.02, Math.sin(a) * 0.15]) } k.tube(H, 0.0055, MAT.zinc, { seg: 6 }); k.cyl(0.012, 0.012, 0.09, 0, h - 0.004, 0.151, plastic(0xc9bfa6), { r: [0, 0, PI / 2], seg: 8 })
  })
}
const squeegee = (k, x, y, z, r, c = 0x2f7f92) => k.at(x, y, z, r, () => { k.cyl(0.012, 0.014, 0.34, 0, 0.17, 0, m(c, K.PLASTIC, 0.5), { seg: 9 }); k.cyl(0.013, 0.013, 0.05, 0, 0.36, 0, MAT.brass, { seg: 9 }); k.box(0.32, 0.026, 0.02, 0, 0.39, 0, MAT.brass, { b: 0.005 }); k.box(0.33, 0.034, 0.006, 0, 0.416, 0, MAT.rubber, { b: 0.002 }) })
export function stool(k, x, z, ry, c) {
  k.at(x, 0, z, [0, ry, 0], () => { const t = m(0x8d949c, K.ZINC, 0.4, 0.7); for (const s of [-1, 1]) { k.tube([[s * 0.17, 0.02, 0.18], [s * 0.17, 0.44, -0.17]], 0.013, t, { seg: 7 }); k.tube([[s * 0.15, 0.02, -0.18], [s * 0.15, 0.44, 0.17]], 0.013, t, { seg: 7 }) } for (const z2 of [0.18, -0.18]) k.tube([[-0.16, 0.03, z2], [0.16, 0.03, z2]], 0.013, t, { seg: 7 }); k.surf((u, v) => [(u - 0.5) * 0.36, 0.455 - 0.045 * Math.sin(PI * v) * (0.6 + 0.4 * Math.sin(PI * u)), (v - 0.5) * 0.38], 6, 8, cloth(c), { both: 1, flip: 1, uv: [0.36, 0.38] }) })
}
const mug = (k, x, y, z, c) => { k.lathe([[0.034, 0], [0.038, 0.09], [0.034, 0.09], [0.031, 0.075], [0, 0.075]], m(c, K.GLAZE, 0.2, 0, 0.2), { x, y, z, seg: 14, b: 0.003 }); k.ring(0.024, 0.006, x + 0.045, y + 0.045, z, m(c, K.GLAZE, 0.2, 0, 0.2), { n: 10, seg: 6 }) }
const caged = (k, x, y, z, on = 0) => k.at(x, y, z, null, () => { k.box(0.16, 0.16, 0.05, 0, 0, 0.025, paint(0x3d424d), { b: 0.012 }); k.cyl(0.055, 0.06, 0.05, 0, 0, 0.07, paint(0x3d424d), { r: [PI / 2, 0, 0] }); k.ball(0.05, 0.05, 0.075, 0, 0, 0.13, on ? glow(0xffb258, on) : m(0xb0a48a, K.GLASS, 0.15, 0, 0.02)); for (let i = 0; i < 4; i++) { const a = i * PI / 4, c = Math.cos(a) * 0.064, s = Math.sin(a) * 0.064; k.tube([[c, s, 0.08], [c, s, 0.15], [c * 0.5, s * 0.5, 0.215], [-c * 0.5, -s * 0.5, 0.215], [-c, -s, 0.15], [-c, -s, 0.08]], 0.0045, MAT.steel, { seg: 5, smooth: 2 }) } k.ring(0.066, 0.0045, 0, 0, 0.14, MAT.steel, { n: 16, seg: 5 }) })

// ------------------------------------------------------------------ the tool station
export function crate(k, r) {
  const wd = (i) => wood([0xa8743f, 0xb58148, 0x99693a, 0xad7a45][i % 4], 0.35), W = 1.5, D = 0.95
  for (const x of [-0.55, 0, 0.55]) k.box(0.12, 0.09, D - 0.04, x, 0.045, 0, wood(0x7d5a38, 0.6), { b: 0.01 })
  k.box(W - 0.08, 0.03, D - 0.08, 0, 0.115, 0, wood(0x8a6238, 0.5), { b: 0.006 })
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { k.box(W - r.range(0, 0.012), 0.148, 0.034, 0, 0.19 + i * 0.158, s * (D / 2 - 0.02), wd(i + (s > 0 ? 0 : 2)), { b: 0.008, rich: 1, r: [0, 0, r.range(-0.004, 0.004)] }); k.box(0.034, 0.148, D - 0.08, s * (W / 2 - 0.02), 0.19 + i * 0.158, 0, wd(i + 1), { b: 0.008, r: [r.range(-0.004, 0.004), 0, 0] }) } for (const x of [-0.42, 0.42]) k.box(0.1, 0.5, 0.022, x, 0.345, s * (D / 2 + 0.008), wd(3), { b: 0.006 }) }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0.15, 0.55]) { k.box(0.1, 0.1, 0.012, a * (W / 2 - 0.05), y, b * (D / 2 + 0.003), MAT.steel, { b: 0.004 }); k.box(0.012, 0.1, 0.1, a * (W / 2 + 0.003), y, b * (D / 2 - 0.05), MAT.steel, { b: 0.004 }); k.hex(0.011, 0.008, a * (W / 2 - 0.05), y, b * (D / 2 + 0.009), MAT.zinc, { r: [b * PI / 2, 0, 0] }) }
  for (const s of [-1, 1]) k.tube([[s * 0.757, 0.47, -0.14], [s * 0.80, 0.4, -0.09], [s * 0.82, 0.36, 0], [s * 0.80, 0.4, 0.09], [s * 0.757, 0.47, 0.14]], 0.017, rope(0xb59d6c), { seg: 8, smooth: 4 })
  k.print('brand', 0.62, 0.166, 0, 0.4, D / 2 + 0.0195); k.box(0.64, 0.19, 0.014, 0, 0.4, D / 2 + 0.004, m(0x1f5f73, K.PAINT, 0.5, 0, 0.6), { b: 0.004 }); k.print('fragile', 0.17, 0.12, 0.6, 0.36, D / 2 + 0.0025, { r: [0, 0, 0.06] })
  // lid leaning back, tools strapped inside
  k.at(0, 0.6, -D / 2 - 0.02, [-0.34, 0, 0], () => {
    for (let i = 0; i < 3; i++) k.box(W, 0.235, 0.03, 0, 0.13 + i * 0.245, 0, wd(i + 1), { b: 0.008 }); for (const x of [-0.5, 0.5]) k.box(0.1, 0.72, 0.022, x, 0.375, -0.026, wd(0), { b: 0.006 }); for (const x of [-0.5, 0.5]) k.box(0.05, 0.12, 0.012, x, 0.03, 0.02, MAT.steel, { b: 0.003 })
    k.box(1.3, 0.045, 0.01, 0, 0.36, 0.022, cloth(0xb5482f), { b: 0.003 }); squeegee(k, -0.42, 0.16, 0.035, [0, 0, 0.05]); squeegee(k, -0.05, 0.14, 0.035, [0, 0, -0.04], 0xb5482f); for (const [x, c] of [[0.28, 0xc9962e], [0.4, 0xa8432f], [0.52, 0x4a79a8]]) k.at(x, 0.36, 0.045, [0, 0, 0.1 - x * 0.2], () => { k.tube([[-0.03, 0.07, 0], [-0.034, -0.05, 0], [0, -0.08, 0], [0.032, -0.05, 0], [0.028, 0.07, 0], [0, 0.09, 0]], 0.009, m(c, K.ZINC, 0.28, 0.6), { seg: 7, smooth: 3, closed: true }) })
    k.print('note', 0.13, 0.13, 0.58, 0.62, 0.0175, { warp: 0.02, r: [0, 0, -0.08] })
  })
}
export function crateCoils(k) { coil(k, -0.36, 0.17, 0.06, 0.24, 13, 0xd9572e, { t: 0.024, pack: 1.0 }); coil(k, 0.34, 0.17, 0.04, 0.24, 13, 0x3677bd, { t: 0.024, pack: 1.0, r: [0, 2.2, 0] }) }

/** Cable-drum table with everything that matters: radio, tea, lunch. */
export function drum(k, x, z, ry = 0) {
  k.at(x, 0, z, [0, ry, 0], () => {
    for (const y of [0.05, 0.6]) { for (let i = 0; i < 5; i++) { const q = (i - 2) * 0.158, l = 2 * Math.sqrt(0.4 * 0.4 - q * q * 0.86); k.box(0.15, 0.045, l, q, y, 0, wood([0xa98456, 0xb8935f, 0x9d7a4e][i % 3], 0.6), { b: 0.007 }) } } k.lathe([[0.2, 0.07], [0.2, 0.58]], wood(0x8f6c45, 0.6), { seg: 18 }); for (const a of [0.4, 2.5, 4.4]) k.bolt(Math.cos(a) * 0.1, 0.622, Math.sin(a) * 0.1, 0.014)
    k.at(-0.13, 0.622, -0.12, [0, 0.35, 0], () => { k.box(0.36, 0.2, 0.1, 0, 0.1, 0, plastic(0xb8432f, 0.35), { b: 0.022, rich: 1 }); k.print('radio', 0.32, 0.165, 0, 0.1, 0.0515); k.tube([[-0.13, 0.2, 0], [-0.13, 0.25, 0], [0.13, 0.25, 0], [0.13, 0.2, 0]], 0.008, MAT.dark, { seg: 6 }); k.tube([[0.15, 0.2, -0.02], [0.3, 0.56, -0.06]], 0.004, MAT.chrome, { seg: 5 }) })
    k.at(0.2, 0.622, -0.06, null, () => { k.lathe([[0, 0], [0.052, 0], [0.052, 0.21], [0.04, 0.235]], m(0x3b6b4c, K.PAINT, 0.35, 0.1, 0.45), { b: 0.006, seg: 18 }); for (const y of [0.03, 0.17]) k.lathe([[0.0525, y], [0.0545, y], [0.0545, y + 0.014], [0.0525, y + 0.014]], MAT.chrome, { b: 0.001, seg: 18 }); k.lathe([[0.04, 0.23], [0.044, 0.236], [0.04, 0.3], [0, 0.302]], MAT.chrome, { b: 0.005, seg: 16 }); k.ring(0.045, 0.008, 0.075, 0.12, 0, MAT.dark, { n: 12, seg: 6, sy: 1.4 }) })
    mug(k, 0.04, 0.622, 0.16, 0xc9b98f); k.lathe([[0.03, 0], [0, 0]], m(0x4a2a17, K.PLASTIC, 0.15), { x: 0.04, y: 0.7, z: 0.16, seg: 12 })
    k.at(0.19, 0.622, 0.17, [0, -0.5, 0], () => { k.box(0.2, 0.05, 0.14, 0, 0.025, 0, plastic(0x3a7fa0), { b: 0.014 }); k.box(0.14, 0.022, 0.1, -0.01, 0.056, 0.0, m(0xc49a5c, K.FELT, 0.9), { b: 0.01, r: [0, 0.1, 0.03] }); k.box(0.15, 0.008, 0.11, -0.01, 0.07, 0, m(0x6c9a3f, K.LEAF, 0.8), { b: 0.003, r: [0, 0.3, 0.02] }); k.box(0.13, 0.011, 0.095, -0.01, 0.079, 0, m(0xb8402e, K.PLASTIC, 0.4), { b: 0.004 }); k.box(0.14, 0.022, 0.1, -0.008, 0.095, 0.0, m(0xc49a5c, K.FELT, 0.9), { b: 0.01, r: [0, 0.14, 0.05] }) })
    k.print('news', 0.26, 0.18, -0.14, 0.6245, 0.17, { r: [-PI / 2, 0, 0.5] })
  })
}
export function posterBoard(k, x, z, ry, days = 1) {
  k.at(x, 0, z, [0, ry, 0], () => {
    const w = wood(0x9b7347, 0.5); for (const s of [-1, 1]) { k.box(0.06, 1.95, 0.045, s * 0.52, 0.97, 0, w, { b: 0.009, r: [-0.06, 0, 0] }); k.box(0.05, 1.5, 0.04, s * 0.52, 0.72, -0.36, w, { b: 0.009, r: [0.34, 0, 0] }) }
    k.at(0, 1.28, 0.012, [-0.06, 0, 0], () => { k.box(1.14, 1.16, 0.03, 0, 0, 0.0, m(0x8a5f3c, K.CLOTH, 0.95), { b: 0.006 }); for (const s of [-1, 1]) { k.box(0.055, 1.24, 0.05, s * 0.57, 0, 0.006, w, { b: 0.01 }); k.box(1.19, 0.055, 0.05, 0, s * 0.59, 0.006, w, { b: 0.01 }) }
      k.print('safety', 0.72, 0.96, -0.14, 0.0, 0.022, { warp: 0.03 }); k.print('note', 0.16, 0.16, 0.4, 0.4, 0.022, { warp: 0.05, r: [0, 0, -0.1] }); k.print('keep', 0.2, 0.2, 0.4, 0.13, 0.021); if (days) k.print('days', 0.26, 0.18, 0.4, -0.16, 0.021, { r: [0, 0, 0.03] })
      for (const [a, b, c] of [[-0.46, 0.45, 0xb8352a], [0.18, 0.45, 0x3a7fa0], [0.4, 0.46, 0xc9a02e], [0.4, 0.21, 0xb8352a]]) k.ball(0.014, 0.014, 0.011, a, b, 0.034, plastic(c, 0.25), { w: 8, h: 6 })
      k.box(0.05, 0.05, 0.05, 0.4, -0.42, 0.045, MAT.steel, { b: 0.008 }) })
    helmet(k, 0.4, 0.74, 0.12, 0xc9402e, 0.2, 0.75); helmet(k, 0.02, 0.74, 0.12, 0xc99a22, -0.1, 0.8)
    k.box(1.0, 0.03, 0.05, 0, 0.66, 0.05, w, { b: 0.006 })
  })
}

// ------------------------------------------------------------------ machinery
export function acUnit(k, x, z, o = {}) {
  k.at(x, 0, z, [0, o.ry || 0, 0], () => {
    const bd = paint(o.c ?? 0xa9a695, 0.5, 0.5), ed = paint(0x8a897e, 0.6), W = 1.9, D = 1.3
    for (const s of [-1, 1]) { k.box(0.16, 0.12, D + 0.1, s * 0.7, 0.06, 0, m(0x8b8578, K.STONE, 0.95, 0, 0.6), { b: 0.015 }); k.box(0.1, 0.035, D, s * 0.7, 0.137, 0, MAT.rubber, { b: 0.008 }) }
    k.box(W, 1.02, D, 0, 0.67, 0, bd, { b: 0.05, rich: 1 }); k.box(W + 0.04, 0.05, D + 0.04, 0, 1.18, 0, ed, { b: 0.014 }); k.box(W + 0.03, 0.05, D + 0.03, 0, 0.18, 0, ed, { b: 0.012 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.07, 0.98, 0.07, a * (W / 2 - 0.022), 0.68, b * (D / 2 - 0.022), ed, { b: 0.02 })
    // louvred front with a recess, access panel, plate
    k.box(1.08, 0.78, 0.012, -0.32, 0.68, D / 2 - 0.001, m(0x23252b, K.PLASTIC, 0.9), { b: 0.003 }); for (let i = 0; i < 9; i++) k.box(1.08, 0.075, 0.012, -0.32, 0.335 + i * 0.086, D / 2 + 0.018, bd, { b: 0.004, r: [0.62, 0, i === 5 ? 0.02 : 0] }); for (const s of [-0.87, 0.23]) k.box(0.05, 0.84, 0.05, s, 0.68, D / 2 + 0.012, ed, { b: 0.01 })
    k.box(0.52, 0.72, 0.02, 0.58, 0.72, D / 2 + 0.006, bd, { b: 0.006 }); k.box(0.09, 0.03, 0.03, 0.58, 0.5, D / 2 + 0.026, MAT.dark, { b: 0.008 }); k.print('acplate', 0.28, 0.112, 0.55, 0.95, D / 2 + 0.0175); k.print('volt', 0.1, 0.1, 0.75, 0.76, D / 2 + 0.0175); if (o.sticker !== 0) k.print('banana', 0.11, 0.08, 0.42, 0.62, D / 2 + 0.0175, { r: [0, 0, 0.3] }); for (const a of [0.36, 0.8]) for (const b of [0.4, 1.04]) k.hex(0.013, 0.01, a, b, D / 2 + 0.015, MAT.zinc, { r: [PI / 2, 0, 0] })
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.box(0.012, 0.06, 0.95, s * (W / 2 + 0.012), 0.38 + i * 0.1, 0, bd, { b: 0.003, r: [0, 0, s * -0.6] })
    // fan cowl and guard
    k.lathe([[0.6, 0], [0.585, 0.12], [0.55, 0.13], [0.53, 0.12], [0.53, 0.02]], ed, { y: 1.2, b: 0.008, seg: 32 }); k.lathe([[0.53, 0], [0, 0]], m(0x101116, K.PLASTIC, 1), { y: 1.21, seg: 24 }); for (const q of [0.14, 0.27, 0.4, 0.52]) k.ring(q, 0.006, 0, 1.335 + (0.52 - q) * 0.06, 0, MAT.steel, { r: [PI / 2, 0, 0], n: 28, seg: 5 }); for (let i = 0; i < 6; i++) { const a = i * PI / 6; k.tube([[Math.cos(a) * 0.55, 1.33, Math.sin(a) * 0.55], [0, 1.37, 0], [-Math.cos(a) * 0.55, 1.33, -Math.sin(a) * 0.55]], 0.006, MAT.steel, { seg: 5 }) } k.lathe([[0.07, 0], [0.06, 0.02], [0, 0.025]], ed, { y: 1.365 })
    for (const [q, h, c] of [[0.0, 0.34, 0x2c2d33], [0.1, 0.28, 0xb1773f]]) k.tube([[W / 2 - 0.02, h, -0.25 + q], [W / 2 + 0.14, h, -0.25 + q], [W / 2 + 0.17, h - 0.08, -0.25 + q], [W / 2 + 0.17, 0.02, -0.25 + q]], c === 0x2c2d33 ? 0.03 : 0.016, c === 0x2c2d33 ? MAT.rubber : m(c, K.ZINC, 0.35, 0.7), { seg: 8, smooth: 4 })
  })
}
/** Rectangular duct along a polyline of axis-aligned runs at height y; flanges every 1.1 m, feet underneath. */
export function duct(k, pts, w, h, y, o = {}) {
  const z = MAT.zinc, fl = m(0x959ca4, K.ZINC, 0.45, 0.7, 0.8)
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax)
    k.at((ax + bx) / 2, y, (az + bz) / 2, [0, a, 0], () => {
      const n = Math.max(1, Math.round(L / 1.15)); for (let j = 0; j < n; j++) { const x = (j + 0.5) / n * L - L / 2; k.box(L / n - 0.03, h, w, x, 0, 0, z, { b: 0.012 }); for (const s of [-1, 1]) for (const d of [0.55, -0.55]) k.box(L / n * 0.93, 0.008, 0.012, x, 0, s * (w / 2 + 0.001), z, { b: 0.003, r: [0, 0, d * Math.min(1, h / (L / n))] }) }
      for (let j = 0; j <= n; j++) { const x = j / n * L - L / 2; k.box(0.05, h + 0.07, w + 0.07, x, 0, 0, fl, { b: 0.008 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.hex(0.013, 0.012, x + 0.028, s * h * 0.42, q * (w / 2 + 0.018), z, { r: [0, 0, -PI / 2] }) }
      if (o.feet !== 0) for (let j = 0; j < n; j += 1) { const x = (j + 0.5) / n * L - L / 2; for (const s of [-1, 1]) k.box(0.035, y - h / 2, 0.035, x, -(y + h / 2) / 2, s * w * 0.42, fl, { b: 0.005 }); k.box(0.05, 0.035, w + 0.08, x, -h / 2 - 0.016, 0, fl, { b: 0.006 }); k.box(0.16, 0.04, w + 0.14, x, -y + 0.02, 0, m(0x8b8578, K.STONE, 0.95, 0, 0.6), { b: 0.012 }) }
    })
    if (i) k.box(w + 0.02, h + 0.02, w + 0.02, ax, y, az, z, { b: 0.012 })
  }
}
export function turbine(k, x, y, z, s = 1) { k.at(x, y, z, null, () => { k.lathe([[0.2, 0], [0.2, 0.03], [0.13, 0.05], [0.13, 0.26], [0.16, 0.28]], MAT.zinc, { b: 0.006 }); k.ball(0.19, 0.17, 0.19, 0, 0.42, 0, MAT.zinc, { w: 48, h: 10, fn: (a, b, c) => 1 + 0.07 * Math.sin(Math.atan2(a, c) * 12 + b * 2) * (1 - b * b) }); k.lathe([[0.05, 0], [0.04, 0.02], [0, 0.03]], MAT.zinc, { y: 0.585 }) }, s) }
export function tank(k, x, z) {
  k.at(x, 0, z, null, () => {
    const st = paint(0x46505f, 0.75), P = 0.86
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(0.12, 1.66, 0.12, a * P, 0.84, b * P, st, { b: 0.012 }); k.box(0.34, 0.05, 0.34, a * P, 0.026, b * P, st, { b: 0.008 }); for (const q of [-0.12, 0.12]) k.bolt(a * P + q, 0.05, b * P - q, 0.018) }
    for (let i = 0; i < 4; i++) k.at(0, 0, 0, [0, i * PI / 2, 0], () => { for (const s of [-1, 1]) k.box(2.12, 0.05, 0.02, 0, 0.88, P + s * 0.02 + 0.03, st, { b: 0.004, r: [0, 0, s * 0.63] }); k.box(1.9, 0.13, 0.08, 0, 1.66, P, st, { b: 0.01 }); k.lathe([[0.06, 0], [0.06, 0.02], [0, 0.02]], MAT.zinc, { y: 0.88, z: P + 0.06, r: [PI / 2, 0, 0], b: 0.003 }) })
    for (let i = -4; i <= 4; i++) k.box(0.2, 0.05, 2.1, i * 0.225, 1.75, 0, wood(0x6f5238, 0.7), { b: 0.008 })
    const n = 30, R = 1.16; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; k.box(2 * PI * R / n - 0.012, 2.02, 0.05, Math.sin(a) * R, 2.79, Math.cos(a) * R, wood([0x9a5f38, 0xa66a3e, 0x8d5532, 0xb0764a][Math.floor(k.rnd(0, 4))], 0.4), { r: [0, a, 0], b: 0.012 }) } k.lathe([[1.1, 0], [1.1, 1.9]], m(0x2a1c14, K.PLASTIC, 1), { y: 1.8, seg: 24 })
    for (const y of [1.95, 2.3, 2.7, 3.15, 3.6]) { k.lathe([[R + 0.026, -0.03], [R + 0.042, -0.026], [R + 0.042, 0.026], [R + 0.026, 0.03]], m(0x5b4a44, K.RUST, 0.8, 0.2, 0.7), { y, b: 0.003, seg: 36 }); k.box(0.1, 0.05, 0.05, Math.sin(y * 4) * (R + 0.05), y, Math.cos(y * 4) * (R + 0.05), MAT.zinc, { r: [0, y * 4, 0], b: 0.006 }) }
    // shingled cone roof
    for (let j = 0; j < 5; j++) { const r0 = 1.4 - j * 0.27, y0 = 3.78 + j * 0.155; k.lathe([[r0 - 0.03, y0 - 0.02], [r0, y0], [r0 - 0.27, y0 + 0.185]], paint(0x4b5768, 0.6), { b: 0.008, seg: 28, fn: (t) => 1 + 0.008 * Math.sin(t * 28 + j) }) } k.lathe([[0.1, 0], [0.09, 0.08], [0.04, 0.12], [0.03, 0.3], [0, 0.31]], MAT.zinc, { y: 4.52 }); k.ball(0.07, 0.07, 0.07, 0, 4.86, 0, paint(0xb8452f, 0.4))
    for (const s of [-1, 1]) k.tube([[s * 0.17, 0.02, 1.52], [s * 0.17, 3.9, 1.36]], 0.018, st, { seg: 7 }); for (let i = 0; i < 13; i++) k.tube([[-0.17, 0.3 + i * 0.28, 1.508 - i * 0.0115], [0.17, 0.3 + i * 0.28, 1.508 - i * 0.0115]], 0.013, st, { seg: 6 })
    k.tube([[-0.6, 1.7, 0], [-0.6, 1.2, 0], [-0.55, 0.3, 0.1], [-0.55, 0.02, 0.1]], 0.05, m(0x6e7f8a, K.RUST, 0.7, 0.2, 0.7), { seg: 10, smooth: 4 }); k.cyl(0.05, 0.05, 0.05, -0.48, 0.9, 0.05, paint(0xb8352a), { r: [PI / 2, 0, 0] }); k.ring(0.08, 0.012, -0.55, 0.9, 0.13, paint(0xb8352a), { n: 16 })
    k.print('smile', 0.62, 0.62, 0, 2.95, 0, { curve: R + 0.034, r: [0, 0.5, 0], m: m(0xd9cba8, K.PRINT, 0.8, 0, 0.9) })
  })
}
export function chimney(k, x, z, w = 1.0, pots = 3) {
  k.at(x, 0, z, null, () => {
    const br = [0x9c4f36, 0xa8593c, 0x8c4430, 0xb06a48], d = 0.52, h = 0.078, n = Math.round(w / 0.25), bw = w / n
    k.box(w - 0.03, 1.62, d - 0.03, 0, 0.81, 0, m(0x8f857a, K.STONE, 0.95, 0, 0.4), { b: 0.004 })
    for (let j = 0; j < 19; j++) { const y = 0.05 + j * (h + 0.008), o = j % 2 ? bw / 2 : 0; for (let i = 0; i < n + (j % 2 ? 1 : 0); i++) { let x0 = -w / 2 + i * bw - o, x1 = x0 + bw; x0 = Math.max(x0, -w / 2); x1 = Math.min(x1, w / 2); if (x1 - x0 < 0.05) continue; const c = m(br[Math.floor(k.rnd(0, 4))], K.STONE, 0.9, 0, 0.5); k.box(x1 - x0 - 0.01, h, d + k.rnd(-0.004, 0.01), (x0 + x1) / 2, y, 0, c, { b: 0.007 }) } }
    k.box(w + 0.12, 0.07, d + 0.12, 0, 1.68, 0, m(0xa39a8c, K.STONE, 0.95, 0, 0.7), { b: 0.015, rich: 1 }); k.lathe([[0.7, 0], [0.55, 0.05], [0.42, 0.06]], MAT.zinc, { y: 0.0, seg: 4, r: [0, PI / 4, 0], b: 0.004 })
    for (let i = 0; i < pots; i++) { const X = (i - (pots - 1) / 2) * w / pots, H = [0.42, 0.55, 0.36][i % 3], c = m([0xb06a42, 0xa35c3a, 0xb87a50][i % 3], K.STONE, 0.85, 0, 0.5); k.lathe([[0.14, 0], [0.115, 0.05], [0.1, H * 0.7], [0.105, H * 0.8], [0.135, H * 0.86], [0.13, H], [0.09, H], [0.085, H * 0.6]], c, { x: X, y: 1.71, b: 0.008, seg: 20, r: [0, 0, (i - 1) * 0.03] }); k.lathe([[0.09, 0], [0, 0]], m(0x0c0b0d, K.PLASTIC, 1), { x: X, y: 1.71 + H * 0.75, seg: 14 }) }
  })
}
export function dish(k, x, y, z, ry, s = 1, c = 0xa9a69c) { k.at(x, y, z, [0, ry, 0], () => { k.tube([[0, 0, 0], [0, 0.34, 0], [0, 0.42, 0.06]], 0.024, MAT.steel, { seg: 9, smooth: 3 }); k.lathe([[0.1, 0], [0.1, 0.015], [0, 0.015]], MAT.steel, { b: 0.004 }); k.at(0, 0.48, 0.1, [-0.55 + PI / 2, 0, 0], () => { k.lathe([[0, 0], [0.12, 0.012], [0.25, 0.055], [0.38, 0.13], [0.392, 0.135]], paint(c, 0.5), { soft: 1, seg: 28 }); k.lathe([[0.392, 0.135], [0.38, 0.142], [0.25, 0.068], [0.12, 0.026], [0, 0.014]], paint(c, 0.35), { soft: 1, seg: 28 }); k.tube([[0, 0.12, -0.375], [0, 0.42, 0.02]], 0.011, MAT.steel, { seg: 6 }); k.cyl(0.035, 0.03, 0.09, 0, 0.43, 0.03, MAT.dark, { r: [0.4, 0, 0], seg: 12 }) }) }, s) }
export function solar(k, x, z, ry, n = 2, tilt = 0.45) {
  k.at(x, 0, z, [0, ry, 0], () => { for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 1.12; k.at(X, 0.42, 0, [tilt - PI / 2, 0, 0], () => { k.box(1.08, 1.08, 0.045, 0, 0, 0, MAT.zinc, { b: 0.008 }); k.print('solar', 1.02, 1.02, 0, 0, 0.0265, { m: m(0xffffff, K.PRINT, 0.12, 0.25, 0.15) }) }); for (const s of [-0.42, 0.42]) { k.box(0.035, 0.035, 1.0, X + s, 0.03, 0, MAT.steel, { b: 0.005 }); k.box(0.03, 0.62, 0.03, X + s, 0.32, -0.42, MAT.steel, { b: 0.004 }); k.box(0.16, 0.08, 0.3, X + s, 0.045, 0.38, MAT.concrete, { b: 0.012 }) } } })
}
export function skylight(k, x, z, w, d, lit = 0.12) {
  k.at(x, 0, z, null, () => {
    const fr = paint(0x5d6b66, 0.65); k.box(w, 0.26, 0.09, 0, 0.13, d / 2, MAT.zinc, { b: 0.01 }); k.box(w, 0.26, 0.09, 0, 0.13, -d / 2, MAT.zinc, { b: 0.01 }); for (const s of [-1, 1]) k.box(0.09, 0.26, d, s * w / 2, 0.13, 0, MAT.zinc, { b: 0.01 }); k.box(w + 0.16, 0.035, d + 0.2, 0, 0.27, 0, fr, { b: 0.008 })
    const H = 0.42, a = Math.atan2(H, d / 2), l = Math.hypot(H, d / 2), gl = m(0x8a6a3c, K.GLASS, 0.08, 0, lit), n = Math.round(w / 0.5)
    for (const s of [-1, 1]) k.at(0, 0.29 + H / 2, s * d / 4, [s * a, 0, 0], () => { k.box(w - 0.03, 0.012, l - 0.02, 0, 0, 0, gl, { flat: 1 }); for (let i = 0; i <= n; i++) k.box(0.04, 0.05, l, -w / 2 + i * w / n, 0.01, 0, fr, { b: 0.006 }); k.box(w, 0.045, 0.035, 0, 0.01, l * 0.05, fr, { b: 0.006 }) })
    for (const s of [-1, 1]) k.plate([[-d / 2, 0], [d / 2, 0], [0, H]], 0.02, s * (w / 2 - 0.01), 0.29, 0, m(0x8a6a3c, K.GLASS, 0.1, 0, lit * 0.8), { r: [0, PI / 2, 0] }); k.cyl(0.04, 0.04, w + 0.1, 0, 0.29 + H + 0.012, 0, fr, { r: [0, 0, PI / 2], seg: 12 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.05, 0.05, l + 0.06, s * (w / 2 + 0.005), 0.29 + H / 2 + 0.01, q * d / 4, fr, { r: [q * a, 0, 0], b: 0.008 })
  })
}

// ------------------------------------------------------------------ lift hut
export function hut(k, L, x, z, lamp) {
  const W = 4, D = 3, Hh = 2.72, f = D / 2, dx = -0.6
  k.at(x, 0, z, null, () => {
    const wl = m(L.hutColor, K.STUCCO, 0.92, 0, 0.62), trim = m(L.trim, K.STONE, 0.9, 0, 0.6), st = paint(0x5f7480, 0.55), fr = paint(0x3a4250, 0.6), tin = paint(L.coping, 0.8, 0.4)
    k.box(W, Hh, D, 0, Hh / 2, 0, wl, { b: 0.025, rich: 1 }); k.box(W + 0.12, 0.26, D + 0.12, 0, 0.13, 0, m(0x8f8779, K.STONE, 0.95, 0, 0.7), { b: 0.03, rich: 1 })
    for (const s of [-1, 1]) for (const q of [-1, 1]) for (let i = 0; i < 6; i++) k.box(i % 2 ? 0.26 : 0.4, 0.36, i % 2 ? 0.4 : 0.26, s * (W / 2 + 0.028 - (i % 2 ? 0.13 : 0.2)), 0.47 + i * 0.4, q * (D / 2 + 0.028 - (i % 2 ? 0.2 : 0.13)), trim, { b: 0.022 })
    // corrugated tin roof on rafters, sloping back, gutter behind
    const RW = W + 0.7, RD = D + 0.9, sl = 0.13; k.at(0, Hh + 0.28, 0, [-sl, 0, 0], () => {
      k.surf((u, v) => [(u - 0.5) * RW, 0.03 * Math.sin(u * PI * 2 * 26), (0.5 - v) * RD], 156, 3, tin, { both: 1, edge: (u, v) => (v < 0.01 || v > 0.99 ? 1 : 0) }); for (let i = -3; i <= 3; i++) k.box(0.09, 0.14, RD - 0.12, i * 0.68, -0.115, 0, wood(0x7a5a3b, 0.6), { b: 0.01 })
      for (let i = -6; i <= 6; i++) for (const q of [-0.42, 0.02, 0.45]) k.lathe([[0.026, 0], [0.018, 0.012], [0, 0.015]], MAT.zinc, { x: i * 0.352, y: 0.032, z: q * RD, seg: 8, b: 0.002 }); k.box(1.5, 0.018, 0.9, 1.2, 0.046, 0.35, paint(0x9a5a3c, 1), { b: 0.004, r: [0, 0.07, 0] }) })
    k.box(W + 0.5, 0.17, 0.05, 0, Hh + 0.4, f + 0.4, wood(0x8a6844, 0.6), { b: 0.012 }); for (const s of [-1, 1]) k.plate([[-D / 2 - 0.02, 0], [D / 2 + 0.02, 0], [D / 2 + 0.02, 0.42], [-D / 2 - 0.02, 0.06]], 0.08, s * (W / 2 - 0.05), Hh - 0.02, 0, wl, { r: [0, -PI / 2, 0] }); k.box(W - 0.1, 0.42, 0.06, 0, Hh + 0.18, f - 0.05, wl, { b: 0.01 })
    // lift doors: steel portal, two leaves with ribs and round windows, kick plates, sill
    k.at(dx, 0, f, null, () => {
      k.box(1.94, 0.2, 0.2, 0, 2.38, 0.06, fr, { b: 0.02, rich: 1 }); for (const s of [-1, 1]) { k.box(0.17, 2.3, 0.2, s * 0.885, 1.15, 0.06, fr, { b: 0.02, rich: 1 }); for (const y of [0.35, 1.2, 2.05]) k.bolt(s * 0.885, y, 0.16, 0.018, { r: [PI / 2, 0, 0] }) } k.box(1.7, 0.05, 0.34, 0, 0.026, 0.12, MAT.zinc, { b: 0.01 }); k.print('hazard', 1.56, 0.07, 0, 0.0525, 0.24, { r: [-PI / 2, 0, 0] })
      for (const s of [-1, 1]) k.at(s * 0.402, 1.17, 0.045, null, () => {
        k.box(0.79, 2.24, 0.05, 0, 0, 0, st, { b: 0.01, rich: 1 }); for (const [y, h] of [[0.52, 0.72], [-0.36, 0.72]]) { k.box(0.6, h, 0.014, 0, y, 0.03, st, { b: 0.006 }); for (const q of [-1, 1]) { k.box(0.62, 0.02, 0.014, 0, y + q * h / 2, 0.034, st, { b: 0.006 }); k.box(0.02, h, 0.014, q * 0.31, y, 0.034, st, { b: 0.006 }) } }
        k.lathe([[0.15, 0], [0.19, 0], [0.19, 0.03], [0.15, 0.035]], fr, { y: 0.54, z: 0.034, r: [PI / 2, 0, 0], b: 0.008, seg: 26 }); k.lathe([[0, 0.02], [0.155, 0.02]].reverse(), m(0x5a4a30, K.GLASS, 0.1, 0, lamp ? 0.10 : 0.03), { y: 0.54, z: 0.034, r: [PI / 2, 0, 0], seg: 22 })
        k.box(0.7, 0.26, 0.008, 0, -0.93, 0.029, MAT.steel, { b: 0.003 }); k.box(0.03, 0.5, 0.02, -s * 0.36, 0.02, 0.034, MAT.rubber, { b: 0.006 }) })
      k.print('fall', 0.17, 0.153, -0.4, 1.1, 0.0875, { r: [0, 0, 0.05] }); k.print('heart', 0.08, 0.08, 0.58, 1.32, 0.0725, { r: [0, 0, -0.2] })
      // floor dial above the doors
      k.lathe([[0.3, 0], [0.31, 0.03], [0.28, 0.05]], MAT.brass, { y: 2.55, z: 0.13, r: [PI / 2, 0, 0], a0: PI / 2, a1: PI * 1.5, b: 0.008, seg: 24 }); k.at(0, 2.55, 0.17, null, () => { for (let i = 0; i <= 8; i++) { const a = PI * i / 8; k.box(0.008, 0.035, 0.006, Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.0, MAT.dark, { r: [0, 0, a - PI / 2], flat: 1 }) } k.box(0.016, 0.23, 0.012, -0.075, 0.075, 0.012, paint(0xb8352a, 0.2), { r: [0, 0, 0.8], b: 0.004 }); k.ball(0.028, 0.028, 0.02, 0, 0, 0.012, MAT.brass) }) })
    // buttons, sign, lamp, meter, extinguisher, posters
    k.at(0.62, 1.18, f, null, () => { k.box(0.17, 0.32, 0.05, 0, 0, 0.02, MAT.steel, { b: 0.012, rich: 1 }); for (const [y, on] of [[0.06, 1], [-0.07, 0]]) { k.lathe([[0.04, 0], [0.038, 0.014], [0.03, 0.016]], MAT.chrome, { y, z: 0.045, r: [PI / 2, 0, 0], b: 0.003 }); k.lathe([[0.029, 0], [0.027, 0.018], [0, 0.021]], on ? glow(0xff8a35, 0.14, 0.1) : plastic(0xb9b3a4), { y, z: 0.045, r: [PI / 2, 0, 0], b: 0.003 }) } })
    k.box(0.44, 0.44, 0.03, 1.05, 1.98, f + 0.03, fr, { b: 0.01 }); k.print('lift', 0.4, 0.4, 1.05, 1.98, f + 0.0465); caged(k, 0.62, 1.98, f, lamp); k.tube([[0.62, 2.06, f + 0.03], [0.62, 2.5, f + 0.03], [0.62, 2.66, f + 0.03]], 0.012, MAT.steel, { seg: 7 })
    k.at(1.52, 1.35, f, null, () => { k.box(0.5, 0.66, 0.17, 0, 0, 0.085, paint(0x6d7f72, 0.7), { b: 0.02, rich: 1 }); k.box(0.42, 0.58, 0.014, 0, 0, 0.176, paint(0x788b7d, 0.7), { b: 0.006 }); k.box(0.24, 0.26, 0.02, 0, 0.1, 0.186, fr, { b: 0.006 }); k.print('meter', 0.2, 0.22, 0, 0.1, 0.198, { m: MAT.gloss }); k.print('volt', 0.12, 0.12, 0.05, -0.16, 0.1855); k.box(0.02, 0.09, 0.03, -0.15, -0.14, 0.19, MAT.dark, { b: 0.006 }); for (const s of [-0.12, 0.05]) { k.tube([[s, -0.33, 0.07], [s, -0.7, 0.07], [s, -1.05, 0.07]], 0.022, MAT.steel, { seg: 8 }); k.cyl(0.03, 0.03, 0.04, s, -0.35, 0.07, MAT.zinc, { seg: 8 }) } k.box(0.24, 0.02, 0.04, -0.03, -0.62, 0.06, MAT.steel, { b: 0.004 }); k.tube([[0.14, 0.33, 0.07], [0.14, 1.0, 0.05], [0.14, 1.2, 0.05]], 0.02, MAT.steel, { seg: 8 }) })
    k.print('lost', 0.27, 0.374, -1.86 + 0.1, 1.5, f + 0.006, { warp: 0.06, r: [0, 0, 0.04] }); k.print('found', 0.2, 0.167, -1.75, 1.2, f + 0.007, { warp: 0.05, r: [0, 0, -0.07] })
    // side facing the crate: window, brush, ladder, wall art
    k.at(W / 2, 0, 0, [0, PI / 2, 0], () => {
      k.box(1.0, 0.8, 0.03, 0.55, 1.65, 0.0, m(0x3b4a52, K.GLASS, 0.07, 0, lamp ? 0.14 : 0.0), { b: 0.004 }); for (const s of [-1, 1]) { k.box(1.16, 0.09, 0.09, 0.55, 1.65 + s * 0.42, 0.02, trim, { b: 0.015 }); k.box(0.09, 0.92, 0.09, 0.55 + s * 0.54, 1.65, 0.02, trim, { b: 0.015 }) } for (let i = -3; i <= 3; i++) k.cyl(0.011, 0.011, 0.8, 0.55 + i * 0.14, 1.65, 0.055, fr, { seg: 7 }); k.box(1.24, 0.06, 0.2, 0.55, 1.2, 0.07, trim, { b: 0.015 })
      for (const [a, c] of [[0.2, 0xb8452f], [0.55, 0xc99a55], [0.85, 0x6f8f9c]]) { k.lathe([[0.05, 0], [0.068, 0.1], [0.075, 0.1], [0.075, 0.125], [0.06, 0.125], [0.055, 0.1]], m(0xa35c3a, K.STONE, 0.85, 0, 0.4), { x: a, y: 1.23, z: 0.09, b: 0.004, seg: 14 }); for (let i = 0; i < 6; i++) { const t = i * 1.05; k.ball(0.036, 0.03, 0.036, a + Math.sin(t) * 0.045, 1.39 + (i % 3) * 0.028, 0.09 + Math.cos(t) * 0.04, i % 2 ? m(c, K.LEAF, 0.6) : MAT.leaf, { w: 8, h: 6 }) } }
      k.at(-0.85, 0, 0.12, [-0.1, 0, 0.0], () => { for (const s of [-1, 1]) k.box(0.05, 2.5, 0.03, s * 0.19, 1.26, 0, wood(0xb08b52, 0.5), { b: 0.007 }); for (let i = 0; i < 8; i++) k.cyl(0.016, 0.016, 0.38, 0, 0.25 + i * 0.3, 0, wood(0xa37d47, 0.5), { r: [0, 0, PI / 2], seg: 8 }) }) })
    // fire bucket corner
    k.at(-1.78, 0, f + 0.22, null, () => { k.lathe([[0, 0], [0.085, 0], [0.09, 0.02], [0.09, 0.42], [0.06, 0.49], [0.03, 0.5], [0.03, 0.54], [0, 0.55]], paint(0xb5281f, 0.35, 0.28), { b: 0.008, seg: 18 }); k.tube([[0.03, 0.54, 0], [0.09, 0.52, 0.03], [0.11, 0.35, 0.05], [0.1, 0.14, 0.05]], 0.011, MAT.rubber, { seg: 6, smooth: 4 }); k.box(0.12, 0.018, 0.02, -0.03, 0.57, 0, MAT.dark, { b: 0.005, r: [0, 0, 0.3] }); k.print('fragile', 0.1, 0.08, 0, 0.28, 0, { curve: 0.0935 }) })
    k.at(dx, 0.066, f + 0.62, [0, 0.03, 0], () => { k.box(1.24, 0.026, 0.62, 0, 0.004, 0, m(0x2c2b30, K.PLASTIC, 0.9), { b: 0.01 }); k.box(1.16, 0.022, 0.54, 0, 0.016, 0, m(0x8a6440, K.FELT, 1), { b: 0.008 }); k.print('mat', 1.1, 0.48, 0, 0.0285, 0, { r: [-PI / 2, 0, 0], m: m(0xffffff, K.PRINT, 0.95, 0, 0.45) }) })
  })
}

// ------------------------------------------------------------------ rooftop life
export function parasol(k, x, z, a = 0xb8432f, b = 0xc9bfa6, closed = 0) {
  k.at(x, 0, z, closed ? null : [0.05, 0.2, 0.06], () => {
    k.lathe([[0, 0], [0.3, 0], [0.31, 0.03], [0.28, 0.09], [0.06, 0.12], [0.05, 0.26], [0, 0.26]], MAT.concrete, { b: 0.012 }); k.cyl(0.025, 0.025, 2.4, 0, 1.3, 0, wood(0xb18e60, 0.3), { seg: 12 }); k.ball(0.04, 0.05, 0.04, 0, 2.62, 0, wood(0x9c7444, 0.3))
    const n = 10, R = closed ? 0.16 : 1.45, dr = closed ? 1.3 : 0.52; for (let i = 0; i < n; i++) { const c = cloth(i % 2 ? b : a), t0 = i / n * PI * 2, t1 = (i + 1) / n * PI * 2; const f = (u, v) => { const t = t0 + (t1 - t0) * u, sag = 1 - 0.045 * Math.sin(PI * u) * v, q = R * v * sag, y = 2.56 - dr * Math.pow(v, 1.5) - 0.05 * Math.sin(PI * u) * v * v; return [Math.sin(t) * q, y, Math.cos(t) * q] }; k.surf(f, 5, 7, c, { both: 1, flip: 1, pole: [0, 1, 0], uv: [0.9, 1.5] }); k.surf((u, v) => { const e = f(u, 1), l = 0.13 + 0.035 * Math.cos(u * PI * 2 + PI); return [e[0] * (1 + v * 0.008), e[1] - v * l, e[2] * (1 + v * 0.008)] }, 6, 2, c, { both: 1, uv: [0.9, 0.14], flip: 1 }); if (!closed) k.tube([[0, 2.5, 0], [Math.sin(t0) * R * 0.5, 2.36, Math.cos(t0) * R * 0.5], [Math.sin(t0) * R * 0.99, 2.03, Math.cos(t0) * R * 0.99]], 0.009, MAT.steel, { seg: 5, smooth: 2 }) }
  })
}
export function lounger(k, x, z, ry, c = 0x2f7f92, towel = 0) {
  k.at(x, 0, z, [0, ry, 0], () => {
    const w = wood(0xb08a58, 0.45); for (const s of [-1, 1]) { k.box(0.05, 0.05, 1.25, s * 0.3, 0.3, 0.3, w, { b: 0.01 }); for (const q of [-0.22, 0.85]) k.box(0.05, 0.3, 0.05, s * 0.3, 0.15, q, w, { b: 0.01 }); k.box(0.045, 0.045, 0.75, s * 0.3, 0.52, -0.57, w, { b: 0.01, r: [0.72, 0, 0] }) } for (let i = 0; i < 9; i++) k.box(0.56, 0.02, 0.1, 0, 0.33, 0.85 - i * 0.133, w, { b: 0.006 }); for (let i = 0; i < 6; i++) k.box(0.56, 0.1, 0.02, 0, 0.37 + i * 0.082, -0.33 - i * 0.093, w, { b: 0.006, r: [0.72 - PI / 2 + PI / 2 - 0.85, 0, 0] })
    k.surf((u, v) => { const l = v * 1.95, x2 = (u - 0.5) * 0.5; return l < 1.12 ? [x2, 0.365 + 0.02 * Math.sin(u * PI) + 0.006 * Math.sin(l * 14), 0.86 - l] : [x2, 0.365 + 0.02 * Math.sin(u * PI) + (l - 1.12) * 0.66, -0.26 - (l - 1.12) * 0.75] }, 5, 20, cloth(c), { both: 1, uv: [0.5, 1.95] }); if (towel) k.surf((u, v) => [0.18 + u * 0.3 + 0.0 * v, 0.395 - Math.max(0, u - 0.4) * 0.42 + 0.004 * Math.sin(v * 18), 0.5 - v * 0.42], 8, 6, cloth(towel), { both: 1, uv: [0.3, 0.4] })
  })
}
export function pool(k, x, z, R = 0.85) {
  k.at(x, 0, z, null, () => {
    for (let i = 0; i < 3; i++) { const c = [0x2f86a8, 0xc9c0a8, 0xc65a3c][i]; k.ring(R - i * 0.012, 0.085, 0, 0.08 + i * 0.13, 0, plastic(c, 0.22), { r: [PI / 2, 0, 0], n: 36, seg: 12 }) }
    k.lathe([[R - 0.02, 0], [0, 0]], m(0x3a93a6, K.WATER, 0.05, 0.12, 0), { y: 0.27, seg: 32 })
    k.at(0.22, 0.27, 0.12, [0, 0.6, 0.05], () => { const y = plastic(0xd8a516, 0.22); k.ball(0.12, 0.085, 0.15, 0, 0.05, 0, y, { w: 18, h: 12, fn: (a, b, c) => 1 + (c < -0.6 && b > 0 ? (-c - 0.6) * 0.5 : 0) }); k.ball(0.078, 0.076, 0.078, 0, 0.175, 0.075, y, { w: 16, h: 11 }); k.ball(0.036, 0.013, 0.04, 0, 0.165, 0.155, plastic(0xc8541f, 0.25), { w: 10, h: 6 }); k.ball(0.034, 0.012, 0.03, 0, 0.152, 0.145, plastic(0xc8541f, 0.25), { w: 10, h: 6 }); for (const s of [-1, 1]) { k.ball(0.011, 0.014, 0.008, s * 0.034, 0.195, 0.142, plastic(0x17171a, 0.1), { w: 8, h: 6 }); k.ball(0.03, 0.045, 0.085, s * 0.112, 0.07, -0.02, y, { w: 10, h: 8, r: [0.3, 0, 0] }) } })
    k.at(-0.35, 0.272, -0.2, [0, 0, 0], () => k.ring(0.15, 0.05, 0, 0.02, 0, plastic(0xc34a58, 0.25), { r: [PI / 2, 0, 0], n: 20, seg: 10 }))
  })
}
export function tomatoes(k, x, z, ry, n = 3) {
  k.at(x, 0, z, [0, ry, 0], () => {
    for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 0.5, H = 1.0 + (i % 2) * 0.18, c = [0x3c6f97, 0xb5482f, 0x9c9a88][i % 3]; bucket(k, X, 0, k.rnd(-0.05, 0.05), c, { fill: m(0x3a281c, K.FELT, 1), lvl: 0.24, r: [0, k.rnd(0, 6), 0] }); for (const [a, b] of [[-0.06, 0.03], [0.07, -0.03]]) k.cyl(0.008, 0.008, H + 0.15, X + a, 0.24 + H / 2, b, wood(0xb49a62, 0.4), { seg: 6 }); k.tube([[X, 0.24, 0], [X + 0.03, 0.55, 0.02], [X - 0.02, 0.24 + H * 0.7, 0], [X + 0.01, 0.24 + H, 0.01]], 0.012, m(0x5c7f33, K.LEAF, 0.8), { seg: 6, smooth: 3, fn: (u) => 1.1 - u * 0.6 })
      for (let j = 0; j < 15; j++) { const y = 0.36 + j / 15 * H * 0.93, a = j * 2.4, l = 0.24 - j * 0.007, dx = Math.sin(a), dz = Math.cos(a), g = m([0x4a7f2e, 0x5a9436, 0x3f7030][j % 3], K.LEAF, 0.7); k.surf((u, v) => { const w = Math.sin(PI * Math.pow(v, 0.75)) * (0.052 + 0.02 * Math.sin(v * 24)), s = (u - 0.5) * 2 * w; return [X + dx * l * v + dz * s, y + 0.07 * Math.sin(v * 2.6) - 0.05 * v * v - Math.abs(u - 0.5) * 0.05, dz * l * v - dx * s] }, 4, 7, g, { both: 1 }) }
      for (let j = 0; j < 6; j++) { const a = j * 2.1 + i, y = 0.42 + j * 0.13; const q = 0.03 + (j % 3) * 0.006, X2 = X + Math.sin(a) * 0.1, Z2 = Math.cos(a) * 0.1; k.ball(q, q * 0.88, q, X2, y, Z2, m([0xb52a1c, 0xbd3a1c, 0xc07a22, 0x7f9a35][(j + i) % 4], K.PLASTIC, 0.18), { w: 10, h: 8 }); for (let g = 0; g < 4; g++) k.tube([[X2, y + q * 0.86, Z2], [X2 + Math.sin(g * 1.6) * q * 0.7, y + q * 0.92, Z2 + Math.cos(g * 1.6) * q * 0.7]], 0.004, MAT.leaf, { seg: 4 }) } }
    k.at((n / 2) * 0.5 - 0.02, 0, 0.18, [0, -0.3, 0], () => { k.box(0.012, 0.34, 0.012, 0, 0.17, 0, wood(0xb49a62), { b: 0.003 }); k.box(0.13, 0.1, 0.01, 0, 0.32, 0.01, cloth(0xb5a98e), { b: 0.002 }); k.print('tomato', 0.12, 0.09, 0, 0.32, 0.0165) })
    k.at(-(n / 2) * 0.5 - 0.1, 0, 0.1, [0, 0.7, 0], () => { const g = paint(0x4f8060, 0.6); k.lathe([[0, 0], [0.1, 0], [0.105, 0.02], [0.095, 0.2], [0.06, 0.225]], g, { b: 0.008 }); k.tube([[0.09, 0.05, 0], [0.19, 0.16, 0], [0.24, 0.27, 0]], 0.016, g, { seg: 8, smooth: 3 }); k.lathe([[0.016, 0], [0.045, 0.045], [0, 0.05]], MAT.brass, { x: 0.235, y: 0.262, r: [0, 0, -0.6], b: 0.003 }); k.tube([[-0.09, 0.05, 0], [-0.18, 0.13, 0], [-0.13, 0.27, 0], [0, 0.27, 0], [0.05, 0.22, 0]], 0.011, g, { seg: 7, smooth: 4 }) })
  })
}
/** Pigeon loft: a tiny block of flats with better maintenance than this one. */
export function loft(k, x, z, ry) {
  k.at(x, 0, z, [0, ry, 0], () => {
    const w = wood(0x7f9a98, 0.75), w2 = wood(0xb3a37e, 0.6), dk = m(0x141216, K.PLASTIC, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.07, 0.62, 0.07, a * 0.5, 0.31, b * 0.22, w2, { b: 0.01 }); k.box(1.2, 0.05, 0.72, 0, 0.63, 0.05, w2, { b: 0.01 })
    k.box(1.08, 0.9, 0.5, 0, 1.1, 0, dk, { flat: 1 }); for (let i = 0; i < 8; i++) { for (const s of [-1, 1]) k.box(0.022, 0.115, 0.54, s * 0.55, 0.71 + i * 0.118, 0, w, { b: 0.005 }); k.box(1.12, 0.115, 0.022, 0, 0.71 + i * 0.118, -0.26, w, { b: 0.005 }) }
    for (let j = 0; j <= 2; j++) k.box(1.12, 0.13, 0.024, 0, 0.72 + j * 0.42, 0.262, w, { b: 0.006 }); for (let i = 0; i <= 3; i++) k.box(0.12, 0.95, 0.026, -0.5 + i * 0.333, 1.12, 0.266, w, { b: 0.006 }); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const X = -0.333 + i * 0.333, Y = 0.83 + j * 0.42; k.ring(0.115, 0.014, X, Y + 0.1, 0.272, w2, { n: 14, seg: 6, arc: PI }); k.cyl(0.01, 0.01, 0.13, X, Y - 0.03, 0.33, w2, { r: [PI / 2, 0, 0], seg: 7 }); k.box(0.05, 0.04, 0.008, X + 0.167, Y + 0.17, 0.283, MAT.brass, { b: 0.002 }) }
    for (const s of [-1, 1]) { k.box(0.74, 0.03, 0.78, s * 0.33, 1.83, 0.02, paint(0xa3452f, 0.7), { b: 0.008, r: [0, 0, s * -0.5] }); for (let i = 0; i < 4; i++) k.box(0.02, 0.026, 0.78, s * (0.1 + i * 0.165), 1.973 - i * 0.09, 0.02, paint(0x8d3a28, 0.7), { b: 0.006, r: [0, 0, s * -0.5] }) } k.plate([[-0.55, 0], [0.55, 0], [0, 0.3]], 0.024, 0, 1.6, 0.262, w); k.plate([[-0.55, 0], [0.55, 0], [0, 0.3]], 0.024, 0, 1.6, -0.262, w); k.lathe([[0.06, 0], [0.075, 0], [0.075, 0.014], [0.06, 0.016]], w2, { y: 1.72, z: 0.274, r: [PI / 2, 0, 0], b: 0.003 }); k.lathe([[0.06, 0.006], [0, 0.006]], dk, { y: 1.72, z: 0.274, r: [PI / 2, 0, 0] })
    k.at(0.02, 2.02, 0.02, null, () => { k.cyl(0.012, 0.012, 0.4, 0, 0.2, 0, MAT.steel, { seg: 7 }); k.at(0, 0.4, 0, [0, 0.6, 0], () => { k.box(0.42, 0.014, 0.014, 0, 0, 0, MAT.steel, { b: 0.003 }); k.plate([[0.14, -0.05], [0.26, 0], [0.14, 0.05]], 0.01, 0, 0, 0, MAT.brass); k.plate([[-0.22, 0.08], [-0.1, 0.02], [0.02, 0.05], [0.07, 0.15], [0.14, 0.14], [0.08, 0.2], [0.02, 0.2], [-0.04, 0.12], [-0.14, 0.13]], 0.01, 0, 0, 0, MAT.brass) }) })
    k.print('exit', 0.2, 0.077, 0.4, 1.62, 0.286)
  })
}
export function telescope(k, x, z, ry) { k.at(x, 0, z, [0, ry, 0], () => { const b = paint(0x2f5b76, 0.6, 0.35); k.lathe([[0.2, 0], [0.19, 0.03], [0.06, 0.07], [0.045, 0.12], [0.04, 1.0], [0.06, 1.03], [0.06, 1.08], [0, 1.08]], b, { b: 0.008 }); k.at(0, 1.24, 0, [0.12, 0, 0], () => { k.box(0.17, 0.15, 0.3, 0, 0, 0, b, { b: 0.04, rich: 1 }); for (const s of [-1, 1]) { k.cyl(0.066, 0.058, 0.34, s * 0.075, 0.01, 0.24, b, { r: [PI / 2, 0, 0] }); k.lathe([[0.066, 0], [0.076, 0.01], [0.076, 0.05], [0.06, 0.06]], MAT.chrome, { x: s * 0.075, y: 0.01, z: 0.38, r: [PI / 2, 0, 0], b: 0.005 }); k.lathe([[0.06, 0.02], [0, 0.02]], m(0x1f2a44, K.GLASS, 0.03), { x: s * 0.075, y: 0.01, z: 0.38, r: [PI / 2, 0, 0] }); k.cyl(0.034, 0.03, 0.12, s * 0.055, 0.01, -0.19, MAT.dark, { r: [PI / 2, 0, 0] }) } k.box(0.05, 0.09, 0.02, 0.0, -0.02, -0.155, MAT.brass, { b: 0.006 }) }); k.tube([[-0.06, 1.05, 0], [-0.2, 1.05, -0.05], [-0.2, 1.05, -0.14]], 0.012, MAT.chrome, { seg: 7, smooth: 3 }) }) }

/** Bulbs on a sagging wire through the given points. */
export function lights(k, pts, lit, gap = 0.62) {
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sag = d * 0.055, f = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(PI * t) * sag, a[2] + (b[2] - a[2]) * t], P = []; for (let j = 0; j <= 14; j++) P.push(f(j / 14)); k.tube(P, 0.0085, MAT.rubber, { seg: 5 })
    const n = Math.floor(d / gap); for (let j = 1; j < n; j++) { const [x, y, z] = f(j / n), c = [0xffb050, 0xffa040, 0xffbe68][j % 3]; k.cyl(0.021, 0.024, 0.05, x, y - 0.03, z, MAT.dark, { seg: 8 }); k.seed += j; k.ball(0.036, 0.046, 0.036, x, y - 0.093, z, lit ? glow(c, lit, 0.1) : m(0xb0a184, K.GLASS, 0.08, 0, 0.03), { w: 9, h: 7 }) } }
}

/** The big sign: channel letters with tube neon and bulbs on a proper lattice. Returns a soft picture of it for reflections. */
export function hotelSign(k, N) {
  const S = paint(0x434b5c, 0.85), R = m(0x8a2433, K.PAINT, 0.42, 0.05, 0.8), rim = m(0xb98a45, K.PAINT, 0.4, 0.2, 0.7), X0 = N.x, y0 = 3.55, h = 2.35, th = 0.26
  k.at(X0, 0, N.z, null, () => {
    // lattice: front posts, back stays, girders, braces
    for (let i = -3; i <= 3; i++) { const x = i * 1.42; for (const q of [-0.05, 0.05]) k.box(0.022, 6.3, 0.1, x + q, 3.17, -0.16, S, { b: 0.004 }); k.box(0.3, 0.03, 0.34, x, 0.016, -0.16, S, { b: 0.006 }); for (const q of [-0.1, 0.1]) k.bolt(x + q, 0.03, -0.06, 0.02)
      k.tube([[x, 5.1, -0.22], [x, 0.03, -2.35]], 0.04, S, { seg: 8 }); k.tube([[x, 2.6, -0.2], [x, 2.62, -1.26]], 0.024, S, { seg: 6 }); k.box(0.3, 0.05, 0.3, x, 0.025, -2.36, m(0x8b8578, K.STONE, 0.95, 0, 0.6), { b: 0.012 }); k.lathe([[0.07, 0], [0.07, 0.02], [0, 0.02]], S, { x, y: 5.1, z: -0.1, r: [PI / 2, 0, 0], b: 0.003 }) }
    for (const y of [0.62, 1.9, 3.1, 4.75, 6.26]) { k.box(8.72, 0.09, 0.022, 0, y, -0.1, S, { b: 0.004 }); k.box(8.72, 0.022, 0.08, 0, y + 0.034, -0.14, S, { b: 0.004 }) }
    for (let i = -3; i < 3; i++) for (const s of [-1, 1]) k.box(1.9, 0.05, 0.014, (i + 0.5) * 1.42, 2.5, -0.115 - s * 0.012, S, { b: 0.003, r: [0, 0, s * 0.70] }); for (let i = -3; i < 3; i += 2) for (const s of [-1, 1]) k.box(1.86, 0.05, 0.014, (i + 0.5) * 1.42, 1.26, -0.115 - s * 0.012, S, { b: 0.003, r: [0, 0, s * 0.73] })
    for (const s of [-1, 1]) k.tube([[-4.26 * s, 0.1, -2.3], [0, 4.6, -0.42]], 0.012, MAT.steel, { seg: 5 })
    // catwalk with a rail under the letters
    k.box(8.6, 0.04, 0.46, 0, 3.16, 0.12, m(0x59606c, K.RUST, 0.8, 0.2, 0.55), { b: 0.006 }); for (let i = -6; i <= 6; i++) k.box(0.03, 0.05, 0.62, i * 0.71, 3.115, 0.06, S, { flat: 1 })
    // letters as thick strokes
    const w = 1.22, g = 0.46, LT = { H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]], O: [Array.from({ length: 25 }, (_, i) => [0.5 + 0.5 * Math.sin(i / 12 * PI), 0.5 + 0.5 * Math.cos(i / 12 * PI)])], T: [[[-0.04, 1], [1.04, 1]], [[0.5, 1], [0.5, 0]]], E: [[[0.94, 1], [0, 1], [0, 0], [0.94, 0]], [[0, 0.5], [0.8, 0.5]]], L: [[[0, 1], [0, 0], [0.94, 0]]] }
    ;[...N.text].forEach((ch, i) => {
      const lx = (i - (N.text.length - 1) / 2) * (w + g) - w / 2, H2 = h - th * 2, at = ([a, b]) => [lx + a * w, y0 + th + b * H2], id = (i + 1) * 3 + 0.5
      k.seed = 100 + i
      const sg = []; for (const st of LT[ch]) for (let j = 0; j < st.length - 1; j++) sg.push([at(st[j]), at(st[j + 1])])
      // can: overlapping bevelled boxes, a brass rim slightly larger behind
      if (ch === 'O') { // one swept can instead of a fan of boxes
        const rg = (q0, z0, q1, z1, mt) => k.surf((u, v) => { const t = u * PI * 2, q = q0 + (q1 - q0) * v; return [lx + w / 2 + Math.sin(t) * (w / 2 + q), y0 + h / 2 + Math.cos(t) * (H2 / 2 + q), z0 + (z1 - z0) * v] }, 48, 2, mt, { uv: [5, Math.hypot(q1 - q0, z1 - z0)] }), c = 0.02
        for (const [e, z0, z1, mt] of [[th, 0, 0.2, R], [th + 0.04, -0.03, 0.03, rim]]) { rg(e, z0, e, z1 - c, mt); rg(e, z1 - c, e - c, z1, mt); rg(e - c, z1, -e + c, z1, mt); rg(-e + c, z1, -e, z1 - c, mt); rg(-e, z1 - c, -e, z0, mt); rg(-e, z0, e, z0, mt) }
      } else for (const [a, b] of sg) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), an = Math.atan2(dy, dx), cu = ch === 'O', e = cu ? 0.05 : th * 2 - 0.02; k.box(l + e, th * 2, 0.2, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.1, R, { r: [0, 0, an], b: cu ? 0.004 : 0.03, flat: 0 }); k.box(l + e + (cu ? 0 : 0.07), th * 2 + 0.08, 0.06, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0, rim, { r: [0, 0, an], b: 0.012 }) }
      const flick = i === 3 ? 0.2 : 0.1, pink = glow(0xff2f78, 0.50, flick), warm = glow(0xffa640, 0.34, i === 3 ? 0.2 : 0)
      const same = (mt, id2) => { const n0 = k.n; return () => { for (let v = n0; v < k.n; v++) k.F[v * 16 + 14] = id2 } }   // one flicker id per letter
      const done = same(pink, id)
      if (ch === 'O') for (const q of [th * 0.68, -th * 0.68]) k.tube(Array.from({ length: 41 }, (_, j) => { const t = 0.12 + j / 40 * (PI * 2 - 0.24); return [lx + w / 2 + Math.sin(t) * (w / 2 + q), y0 + h / 2 + Math.cos(t) * (H2 / 2 + q), 0.245] }), 0.026, pink, { seg: 8 })
      else { const o = outline(LT[ch].map((s) => s.map(at)), th * 0.68); for (const p of o) k.tube([...p, p[0]].map(([a, b]) => [a, b, 0.245]), 0.026, pink, { seg: 8 }) }
      done(); const d2 = same(warm, id)
      for (const st of LT[ch]) { const P = st.map(at); let acc = 0; for (let j = 0; j < P.length - 1; j++) { const a = P[j], b = P[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (ch === 'O') { if (j % 2 === 0) bulb(k, a[0], a[1], warm) } else { const n = Math.max(1, Math.round(l / 0.25)); for (let q = j ? 1 : 0; q <= n; q++) bulb(k, a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n, warm) } acc += l } } void 0
      d2(); for (const [a] of sg.slice(0, 2)) for (const q of [-0.18, 0.18]) k.cyl(0.014, 0.014, 0.14, a[0] + q, a[1], -0.07, MAT.zinc, { r: [PI / 2, 0, 0], seg: 6 })
    })
    // stars: two and a half of them
    for (let i = 0; i < 3; i++) { const sx = (i - 1) * 0.86, broke = i === 2, st = (R0) => Array.from({ length: 10 }, (_, j) => { const a = j * PI / 5, q = j % 2 ? R0 * 0.45 : R0; return [Math.sin(a) * q, Math.cos(a) * q] }); k.at(sx + (broke ? 0.10 : 0), 6.62 - (broke ? 0.16 : 0), 0.04, [0, 0, broke ? -0.9 : 0], () => { k.plate(st(0.36), 0.1, 0, 0, 0, R, { b: 0.012 }); k.plate(st(0.41), 0.04, 0, 0, -0.05, rim); k.tube([...st(0.27), st(0.27)[0]].map(([a, b]) => [a, b, 0.09]), 0.02, broke ? glow(0xffc04a, 0.3, 0.2) : glow(0xffc04a, 0.42, 0.1), { seg: 7 }) }); if (!broke) k.box(0.04, 0.4, 0.04, sx, 6.4, -0.08, S, { b: 0.005 }) } k.tube([[0.72, 6.3, -0.06], [0.86, 6.55, 0.0], [0.96, 6.6, 0.0]], 0.01, MAT.rubber, { seg: 5, smooth: 3 })
    // chasing marquee border
    const B = []; const bw = 4.42, b0 = 3.36, b1 = 6.12; for (let x = -bw; x < bw - 0.01; x += 0.276) B.push([x, b0]); void b1; B.forEach(([x, y], i) => { const n0 = k.n; bulb(k, x, y, glow(0xffb04a, 0.32, 0.3), 0.8, 0.36); for (let v = n0; v < k.n; v++) if (k.F[v * 16 + 12] === K.GLOW) k.F[v * 16 + 15] = i / 4 }); k.box(8.95, 0.17, 0.07, 0, b0, 0.33, R, { b: 0.014 })
    k.box(0.5, 0.7, 0.24, -4.0, 1.25, 0.02, paint(0x6d7f72, 0.8), { b: 0.02 }); k.print('volt', 0.2, 0.2, -4.0, 1.32, 0.1425); k.tube([[-3.9, 1.6, 0.0], [-3.85, 2.3, 0.0], [-3.9, 3.2, 0.04]], 0.022, MAT.rubber, { seg: 7, smooth: 4 }); k.tube([[-4.1, 1.6, 0.0], [-4.18, 2.6, 0.0], [-4.1, 3.7, 0.0]], 0.016, MAT.rubber, { seg: 7, smooth: 4 })
  })
}
const bulb = (k, x, y, mt, s = 1, z = 0.2) => { k.cyl(0.03 * s, 0.034 * s, 0.02, x, y, z + 0.01, MAT.brass, { r: [PI / 2, 0, 0], seg: 8, lite: 1 }); k.ball(0.032 * s, 0.032 * s, 0.036 * s, x, y, z + 0.045, mt, { w: 8, h: 6 }) }
/** Closed outline around letter strokes (axis-aligned) at distance q, by walking the union on a grid of rectangles. */
function outline(strokes, q) {
  const xs = new Set(), ys = new Set(), R = []; for (const s of strokes) for (let i = 0; i < s.length - 1; i++) { const [a, b] = [s[i], s[i + 1]], r = [Math.min(a[0], b[0]) - q, Math.min(a[1], b[1]) - q, Math.max(a[0], b[0]) + q, Math.max(a[1], b[1]) + q]; R.push(r); xs.add(r[0]).add(r[2]); ys.add(r[1]).add(r[3]) }
  const X = [...xs].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), full = (i, j) => { if (i < 0 || j < 0 || i >= X.length - 1 || j >= Y.length - 1) return false; const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; return R.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3]) }
  const next = new Map(), key = (i, j) => i * 100 + j; for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) if (full(i, j)) { if (!full(i, j - 1)) next.set(key(i, j), [i + 1, j]); if (!full(i + 1, j)) next.set(key(i + 1, j), [i + 1, j + 1]); if (!full(i, j + 1)) next.set(key(i + 1, j + 1), [i, j + 1]); if (!full(i - 1, j)) next.set(key(i, j + 1), [i, j]) }
  const out = []; while (next.size) { let [k0] = next.keys(), k = k0; const P = []; do { const n = next.get(k); next.delete(k); P.push(n); k = key(...n) } while (k !== k0 && next.has(k)); const Q = P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1])) }); out.push(Q.map(([i, j]) => [X[i], Y[j]])) } return out
}

/** Rooftop bar against the left parapet: counter, bottles, bamboo canopy, stools. */
export function bar(k, x, z, len) {
  k.at(x, 0, z, [0, PI / 2, 0], () => {   // local +z looks at the roof, +x runs towards the back
    const L = len, bb = (i) => wood([0xb79a5a, 0xa88a4c, 0xc2a868][i % 3], 0.3), top = wood(0x6b4128, 0.15)
    for (let i = 0; i < Math.round(L / 0.085); i++) k.cyl(0.038, 0.038, 0.96, -L / 2 + 0.05 + i * 0.085, 0.5, 0.18, bb(i), { seg: 8, b: 0.004, r: [0, 0, k.rnd(-0.008, 0.008)] }); for (const y of [0.2, 0.82]) k.box(L, 0.035, 0.02, 0, y, 0.228, rope(0x9c7a48), { b: 0.006 }); k.box(L + 0.14, 0.055, 0.5, 0, 1.01, 0.12, top, { b: 0.018, rich: 1 }); k.box(L, 0.04, 0.3, 0, 0.55, -0.05, top, { b: 0.008 }); k.cyl(0.018, 0.018, L, 0, 0.24, 0.34, MAT.brass, { r: [0, 0, PI / 2], seg: 10 })
    // back shelf on the parapet, bottles catching the sun
    k.box(L, 0.04, 0.24, 0, 1.13, -0.5, top, { b: 0.008 }); k.box(L * 0.8, 0.035, 0.2, 0, 1.55, -0.52, top, { b: 0.008 }); for (const s of [-1, 1]) k.box(0.05, 0.45, 0.18, s * L * 0.4, 1.35, -0.52, top, { b: 0.008 })
    const cs = [0x2f6b3c, 0x8a4a1c, 0x23536b, 0x9a7a2a, 0x6e2433, 0x3f6f62]; for (let j = 0; j < 2; j++) for (let i = 0; i < (j ? 11 : 13); i++) { if ((i * 7 + j * 3) % 9 === 0) continue; const X = (i - (j ? 5 : 6)) * (j ? 0.2 : 0.21) + k.rnd(-0.02, 0.02), h = k.rnd(0.17, 0.26), rr = k.rnd(0.032, 0.045), c = cs[Math.floor(k.rnd(0, 6))]; k.lathe([[0, 0], [rr, 0], [rr, h * 0.62], [0.014, h * 0.8], [0.014, h], [0.018, h], [0.018, h + 0.02], [0, h + 0.02]], m(c, K.GLASS, 0.08, 0, 0.05), { x: X, y: j ? 1.57 : 1.15, z: -0.52 + k.rnd(-0.03, 0.03), seg: 10, b: 0.004 }); k.lathe([[rr + 0.0015, h * 0.2], [rr + 0.0015, h * 0.5]], m(0xb8a888, K.CLOTH, 0.9), { x: X, y: j ? 1.57 : 1.15, z: -0.52, seg: 10 }) }
    // canopy of palm thatch on bamboo posts
    for (const s of [-1, 1]) for (const q of [0.28, -0.5]) { k.cyl(0.036, 0.04, 2.3 + (q > 0 ? 0 : 0.35), s * (L / 2 - 0.02), (2.3 + (q > 0 ? 0 : 0.35)) / 2, q, bb(1), { seg: 9, b: 0.004 }); k.ring(0.042, 0.008, s * (L / 2 - 0.02), 2.2, q, rope(0x9c7a48), { r: [PI / 2, 0, 0], n: 10, seg: 5 }) } for (const [y, q] of [[2.28, 0.28], [2.62, -0.5]]) k.cyl(0.032, 0.032, L + 0.3, 0, y, q, bb(0), { r: [0, 0, PI / 2], seg: 9 })
    for (let j = 0; j < 4; j++) for (let i = 0; i < 26; i++) { const X = (i - 12.5) * (L + 0.5) / 26 + k.rnd(-0.03, 0.03), t = j / 4, y = 2.70 - t * 0.44, q = -0.62 + t * 1.05, l = k.rnd(0.40, 0.55); k.box(0.1, 0.014, l, X, y - 0.07, q + 0.12, m([0xa98f55, 0x94793f, 0xb8a066][Math.floor(k.rnd(0, 3))], K.WOOD, 0.95, 0, 0.35), { r: [0.42 + k.rnd(-0.06, 0.08), k.rnd(-0.12, 0.12), k.rnd(-0.12, 0.12)], flat: 1, grain: 2 }) }
    // on the counter
    k.at(-0.28, 1.04, 0.1, [0, 0.25, 0], () => { k.lathe([[0, 0], [0.05, 0], [0.055, 0.04], [0.07, 0.13], [0.06, 0.14]], m(0xb0b6ba, K.ZINC, 0.2, 0.9), { b: 0.004 }); k.cyl(0.03, 0.068, 0.12, 0, 0.2, 0, MAT.chrome, { seg: 14 }) }); [[0.1, 0xc65a28], [0.32, 0xb52f4a], [0.9, 0x6f9a3a]].forEach(([X, c], i) => k.at(X, 1.04, 0.2 - i * 0.04, null, () => { k.lathe([[0, 0], [0.035, 0], [0.035, 0.006], [0.006, 0.014], [0.006, 0.07], [0.03, 0.1], [0.048, 0.17], [0.045, 0.17]], m(0xa9b4b8, K.GLASS, 0.05, 0, 0.02), { b: 0.002, seg: 14 }); k.lathe([[0.028, 0.1], [0.044, 0.155], [0, 0.155]], m(c, K.GLASS, 0.12, 0, 0.10), { seg: 14, b: 0.002 }); k.tube([[0.0, 0.11, 0], [0.04, 0.24, 0.01]], 0.0035, plastic(0xb8352a), { seg: 5 }); k.surf((u, v) => { const t = u * PI * 2, q = v * 0.05; return [Math.sin(t) * q - 0.03, 0.225 - v * 0.02 + Math.sin(t * 8) * 0.002 * v, Math.cos(t) * q] }, 24, 2, cloth([0xc99a2e, 0x3a8a9a, 0xb84a6a][i]), { both: 1, flip: 1, pole: [0, 1, 0] }) }))
    k.at(L / 2 - 0.3, 1.04, 0.16, [0, -0.5, 0], () => { k.print('menuBar', 0.24, 0.336, 0, 0.18, 0.009, { r: [-0.16, 0, 0] }); k.box(0.27, 0.37, 0.016, 0, 0.18, 0, wood(0x7a5230), { b: 0.004, r: [-0.16, 0, 0] }) }); k.at(0.62, 1.04, 0.12, null, () => { k.ball(0.07, 0.1, 0.07, 0, 0.09, 0, m(0xb8842a, K.FELT, 0.7), { fn: (a, b, c) => 1 + 0.05 * Math.sin(Math.atan2(a, c) * 8 + b * 9) * Math.sin(b * 12) }); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.03 + (i % 3) * 0.018; k.tube([[0, 0.17, 0], [Math.sin(a) * q * 0.7, 0.23 + (i % 3) * 0.012, Math.cos(a) * q * 0.7], [Math.sin(a) * q * 2, 0.27 - (i % 3) * 0.01, Math.cos(a) * q * 2]], 0.011, MAT.leaf, { seg: 4, smooth: 2, fn: (u) => 1.1 - u } ) } })
    for (let i = 0; i < 3; i++) k.at((i - 1) * L * 0.3 + 0.08, 0, 0.66 + (i === 1 ? 0.06 : 0), [0, i * 1.3, 0], () => { for (let q = 0; q < 4; q++) { const a = q * PI / 2 + PI / 4; k.tube([[Math.sin(a) * 0.2, 0.01, Math.cos(a) * 0.2], [Math.sin(a) * 0.12, 0.7, Math.cos(a) * 0.12]], 0.017, wood(0x7a5230, 0.4), { seg: 7 }) } k.ring(0.165, 0.011, 0, 0.27, 0, MAT.brass, { r: [PI / 2, 0, 0], n: 20, seg: 6 }); k.lathe([[0, 0], [0.16, 0], [0.18, 0.02], [0.17, 0.07], [0.1, 0.09], [0, 0.092]], m([0xa3392f, 0x2f7f86, 0xa3392f][i], K.CLOTH, 0.6), { y: 0.7, b: 0.012 }) })
  })
}
export function palm(k, x, z, s = 1) {
  k.at(x, 0, z, null, () => { k.lathe([[0, 0], [0.2, 0], [0.27, 0.3], [0.29, 0.3], [0.29, 0.36], [0.25, 0.36], [0.24, 0.31]], m(0x9a5638, K.STONE, 0.85, 0, 0.5), { b: 0.01 }); k.lathe([[0.25, 0.32], [0, 0.33]], m(0x3a281c, K.FELT, 1)); let i0 = 0; k.tube([[0, 0.3, 0], [0.05, 0.8, 0], [0.02, 1.35, 0.03], [-0.04, 1.7, 0.02]], 0.06, wood(0x7d6443, 0.5), { seg: 10, smooth: 7, fn: (u) => (1.15 - u * 0.4) * (1 + 0.1 * (i0++ % 2)) })
    for (let i = 0; i < 11; i++) { const a = i * 2.4 + 0.3, l = 0.75 + (i % 3) * 0.14, up = 0.45 - (i % 4) * 0.16; k.surf((u, v) => { const w = Math.sin(PI * Math.pow(v, 0.6)) * 0.13 * (0.75 + 0.25 * Math.abs(Math.sin(v * 34))), S = (u - 0.5) * 2 * w, y = 1.72 + up * v * 1.4 - v * v * 0.95 - Math.abs(u - 0.5) * 0.16 * Math.sin(PI * v); return [-0.04 + Math.sin(a) * l * v + Math.cos(a) * S, y, 0.02 + Math.cos(a) * l * v - Math.sin(a) * S] }, 4, 22, m([0x3f7a36, 0x548f3c, 0x35682f][i % 3], K.LEAF, 0.6), { both: 1, edge: (u) => Math.abs(u - 0.5) * 0.6 }) } }, s)
}
export function junk(k, x, z, ry) {   // leftover tins, broom, sacks
  k.at(x, 0, z, [0, ry, 0], () => { for (const [a, b, c, h] of [[0, 0, 0xa9a69c, 0.2], [0.24, 0.05, 0xb5623a, 0.16], [0.08, 0.02, 0x3f7f8c, 0.2]]) { const y = c === 0x3f7f8c ? 0.202 : 0; k.lathe([[0, 0], [0.1, 0], [0.105, 0.008], [0.1, 0.02], [0.1, h - 0.02], [0.105, h - 0.008], [0.1, h], [0.085, h], [0.085, h - 0.015], [0, h - 0.015]], m(0xa2a8ad, K.ZINC, 0.4, 0.7, 0.8), { x: a, y, z: b, b: 0.003, seg: 18 }); k.lathe([[0.1015, 0.03], [0.1015, h - 0.03]], m(c, K.PAINT, 0.5, 0, 0.9), { x: a, y, z: b, seg: 18 }) }
    k.at(-0.28, 0, -0.1, [-0.13, 0, 0.12], () => { k.cyl(0.013, 0.013, 1.3, 0, 0.85, 0, wood(0xb08a55, 0.4), { seg: 8 }); k.box(0.3, 0.05, 0.07, 0, 0.2, 0, wood(0x8f5a34, 0.4), { b: 0.012 }); for (let i = 0; i < 14; i++) k.box(0.018, 0.17, 0.06, -0.13 + i * 0.02, 0.09, 0, m(0xb89a4a, K.CLOTH, 1), { r: [0, 0, (i - 6.5) * 0.02], flat: 1 }) }) })
}
