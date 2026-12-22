import * as THREE from 'three'
import { MAT, ROOF, WIN, Kit, mul } from './skyline-kit.js'
import { props, FUN } from './skyline-roofs.js'
import { wall, body, cornice, gable, turret, shopfront, windows } from './skyline-houses.js'
import { bigUV, smallUV, clockUV } from './skyline-signs.js'

// Everything that is not an ordinary house: squares, parks, the river, bridges and the landmarks that hold the skyline together.
const { plain, plaster, brick, stone, glass, roof, tile, metal, sign, leaf, water, wood, lamp, awning, glazing, flag, steam, fabric } = MAT
const IRON = 0x2f3238, STONE = 0xd8c8a8, TIMBER = 0x9a6a42, HALF = Math.PI / 2, TAU = Math.PI * 2
export const RIVER = { z: 111, half: 23, y: -3.4 }

/** Tree made of kit parts, for places too far away for the detailed street trees. */
export function tree(F, r, leaves, s = 1, lod = 1) {
  const c = r.pick(leaves), h = 2.0 * s, k = r.range(0.85, 1.2); F.put('rod', 0, 0, 0, 0.3 * s, h + 0.8, 0.3 * s, 0x6d4c34)
  if (lod > 1) { F.put('puff', 0, h * 0.75, 0, 3.6 * s, 4.2 * s * k, 3.6 * s, c, leaf); return }
  F.put('blob', 0, h * 0.85, 0, 3.3 * s, 3.3 * s * k, 3.3 * s, c, leaf).put('puff', 0.9 * s, h * 0.75, 0.4 * s, 2.1 * s, 2.0 * s, 2.1 * s, c, leaf).put('puff', -0.7 * s, h * 0.95, -0.7 * s, 2.0 * s, 2.1 * s, 2.0 * s, mul(c, 1.12), leaf)
}
const cypress = (F, r, s, c = 0x44683a) => F.put('blob', 0, 0.2, 0, 1.3 * s, 5.4 * s, 1.3 * s, c, leaf)
const pine = (F, r, s, c = 0x3f6440) => F.put('rod', 0, 0, 0, 0.3 * s, 1.4 * s, 0.3 * s, 0x5c4030).put('fir', 0, 1 * s, 0, 3 * s, 3 * s, 3 * s, c, leaf).put('fir', 0, 2.6 * s, 0, 2.2 * s, 2.8 * s, 2.2 * s, c, leaf)
const bench = (F) => F.box(0, 0.4, 0, 1.8, 0.09, 0.5, TIMBER, wood).box(0, 0.5, -0.24, 1.8, 0.45, 0.08, TIMBER, wood).box(-0.7, 0, 0, 0.1, 0.4, 0.45, IRON).box(0.7, 0, 0, 0.1, 0.4, 0.45, IRON)
const lampPost = (F) => F.cyl(0, 0, 0, 0.07, 3.4, IRON).cyl(0, 0, 0, 0.2, 0.4, IRON).put('puff', 0, 3.3, 0, 0.55, 0.62, 0.55, [0.85, 0.68, 0.4], lamp, { b: [0.9] }).put('cone', 0, 3.8, 0, 0.6, 0.3, 0.6, IRON)

// ------------------------------------------------------------------ squares and parks
function fountain(F) {
  F.cyl(0, 0, 0, 5.2, 0.35, 0xcbb894).cyl(0, 0.3, 0, 4.6, 0.55, STONE, stone).cyl(0, 0.5, 0, 4.2, 0.37, 0x3f98a4, water).cyl(0, 0.4, 0, 0.7, 2.0, STONE).put('cone', 0, 1.7, 0, 4.2, 0.9, 4.2, STONE, stone, { rx: Math.PI })
    .cyl(0, 1.7, 0, 2.1, 0.22, STONE).cyl(0, 1.74, 0, 1.9, 0.2, 0x3f98a4, water).cyl(0, 1.9, 0, 0.4, 1.5, STONE).cyl(0, 3.3, 0, 1.05, 0.18, STONE).cyl(0, 3.4, 0, 0.2, 0.7, STONE).put('puff', 0, 4.0, 0, 0.7, 0.8, 0.7, 0xd8ad4c)
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; for (let k = 0; k < 3; k++) F.put('bit', Math.sin(a) * 2.4, 2.4, Math.cos(a) * 2.4, 0.42, 0.42, 0.42, 0xd6e6e6, steam, { seed: i * 0.37 + k / 3, b: [0.9, -1.5, Math.sin(a) * 1.0, Math.cos(a) * 1.0], ry: -F.ry }) }
}
function stall(F, r) {
  const c = r.pick(FUN), w = 3; F.box(0, 0, 0, w, 0.95, 1.3, TIMBER, wood).put('prism', 0, 2.35, 0, 3.0, 0.8, w + 0.5, c, awning, { trim: 0xefe6d0, ry: HALF })
  for (const x of [-1, 1]) for (const z of [-1, 1]) F.box(x * w * 0.48, 0, z * 1.1, 0.1, 2.4, 0.1, TIMBER, wood)
  const g = r.pick([0xd8503c, 0xe2ae45, 0x7da348, 0xd98a45, 0x9a5a8a]); for (let i = 0; i < 4; i++) { F.box(-1.1 + i * 0.73, 0.95, 0.1, 0.62, 0.16, 0.9, 0xb98a5a, wood); for (let k = 0; k < 3; k++) F.put('bit', -1.1 + i * 0.73 + r.range(-0.15, 0.15), 1.02, 0.1 + (k - 1) * 0.26, 0.3, 0.28, 0.3, i % 2 ? g : r.pick(FUN)) }
}
/** Town hall with a clock tower. Returns collider boxes. */
function townHall(F, S) {
  const P = S.P, c = P.stone[0], t = P.tile[0], V = { ...S, L: 1, R: 1, B: 1, lod: 0, trim: 0xe9dcc0 }, W = wall(V, { w: 26, d: 13, h: 15, g: 4.6, fh: 4.1, top: 1.2, win: WIN.arch, cw: 2.6, trim: V.trim, arcade: 1 })
  body(F, 0, 0, 0, W, c, stone); cornice(F, V, 26, 13, W.h, V.trim, { k: 1.2 })
  gable(F.sub(0, 0, 0, HALF), V, 13, 6.4, 26, W.h, c, t, { ov: 0.6 })
  for (let i = 0; i < 9; i++) F.box(-12 + i * 3, 0, 7.0, 0.55, 4.2, 0.55, V.trim); F.box(0, 4.2, 7.0, 26, 0.6, 1.4, V.trim)
  for (let i = -4; i <= 4; i++) if (i) { F.box(i * 2.6, W.h + 0.5, 4.7, 1.5, 1.8, 1.9, c, plaster, { sty: 8 * 14, trim: V.trim, b: [1 + 64, 1, 0.1, 1.6] }).put('prism', i * 2.6, W.h + 2.3, 4.8, 1.9, 0.8, 2.1, t, tile, { trim: c }) }
  // the tower
  const T = F.sub(0, 0, 4.4), w = 6.4, TW = wall(V, { w, d: w, h: 31, g: 5, fh: 4.3, top: 5.6, win: WIN.arch, cw: 2.4, trim: V.trim, open: 1, arcade: 1 }); body(T, 0, 0, 0, TW, c, stone); const h = TW.h
  for (const a of [0, 1, 2, 3]) { const G = T.sub(0, 0, 0, a * HALF); G.put('cyl', 0, h - 2.6, w / 2 - 0.05, 4.5, 0.3, 4.5, V.trim, plain, { rx: HALF }).box(0, h - 4.5, w / 2 + 0.28, 3.7, 3.7, 0.06, 0xffffff, sign, { sty: 2, b: clockUV, trim: [0.25, 0, 0] }).box(0, h - 6, w / 2 + 0.1, w + 0.2, 0.3, 0.4, V.trim); for (const s of [-1, 1]) G.box(s * (w / 2 - 0.4), 0, w / 2 + 0.05, 0.8, h, 0.3, V.trim) }
  T.box(0, h - 0.2, 0, w + 1.4, 0.4, w + 1.4, V.trim).box(0, h + 0.2, 0, w + 0.8, 0.4, w + 0.8, V.trim)
  for (const x of [-1, 1]) for (const z of [-1, 1]) T.box(x * 2.3, h + 0.6, z * 2.3, 1.0, 4.4, 1.0, c, stone).put('cone', x * 3.4, h + 0.5, z * 3.4, 1.0, 2.4, 1.0, 0x4f7f78, metal)
  T.put('dome', 0, h + 1.7, 0, 2.1, 1.7, 2.1, 0xc9963e, metal).box(0, h + 5, 0, w + 0.9, 0.5, w + 0.9, V.trim).put('hip', 0, h + 5.5, 0, w + 0.4, 3.2, w + 0.4, 0x4f7f78, tile, { sty: 1 }).put('pyr', 0, h + 8.6, 0, 4.8, 7.5, 4.8, 0x4f7f78, tile, { sty: 1 }).cyl(0, h + 15.6, 0, 0.08, 3, 0xd8ad4c).put('puff', 0, h + 16, 0, 0.6, 0.6, 0.6, 0xd8ad4c).put('flag', 0, h + 17.4, 0, 2.2, 1.1, 1, 0xc9463c, flag, { sty: 1, trim: 0xefe6d0 })
}
export function square(city, F, S) {
  const r = S.r, H = F.sub(14, 0, 11, Math.PI); townHall(H, S); city.solid(H, 26, 13, 21); city.solid(H.sub(0, 0, 4.4), 6.8, 6.8, 40)
  fountain(F.sub(-9, 0, -4)); city.solid(F.sub(-9, 0, -4), 8, 8, 1)
  for (let i = 0; i < 7; i++) stall(F.sub(-26 + (i % 4) * 5.2, 0, i < 4 ? 14.5 : 19.6, r.range(-0.12, 0.12) + Math.PI), r)
  for (let i = 0; i < 6; i++) props.parasol(F.sub(8 + (i % 3) * 5, 0, i < 3 ? -13 : -17.5, r()), r)
  for (const x of [-27, -18, 0, 26]) { F.box(x, 0, -19, 2.2, 0.6, 2.2, STONE, stone); city.trees.push([F.x + x, F.z - 19, 1.05]) }
  for (const [x, z] of [[-20, -10], [2, -11], [-20, 4], [0, 4], [24, -8]]) lampPost(F.sub(x, 0, z)); for (const [x, z, a] of [[-9, -11.5, 0], [-9, 3.5, Math.PI], [-16.6, -4, HALF], [-1.4, -4, -HALF]]) bench(F.sub(x, 0, z, a))
  // bunting between poles
  const pole = [[-27, -13], [-27, 9], [3, -8], [2, 0]]; for (const [x, z] of pole) F.cyl(x, 0, z, 0.08, 6.4, 0xefe6d0); for (const [a, b] of [[0, 2], [1, 3]]) { const [x0, z0] = pole[a], [x1, z1] = pole[b]; for (let i = 1; i < 26; i++) { const t = i / 26; F.box(x0 + (x1 - x0) * t, 5.75 - Math.sin(t * Math.PI) * 1.3, z0 + (z1 - z0) * t, 0.5, 0.5, 0.04, FUN[i % FUN.length], fabric, { rz: 0.785 }) } }
}
export function park(city, F, S, near) {
  const r = S.r, lv = S.leaves
  if (near) {
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; F.put('puff', -8 + Math.sin(a) * 11.4, -0.25, 3 + Math.cos(a) * 7.4, r.range(0.8, 1.5), r.range(0.5, 0.8), r.range(0.8, 1.4), r.pick([0xa79c8c, 0x8f877c, 0xb9ac98])) }
    const G = F.sub(18, 0, -8); G.cyl(0, 0, 0, 4.2, 0.6, STONE, stone); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; G.cyl(Math.sin(a) * 3.6, 0.6, Math.cos(a) * 3.6, 0.14, 3.2, 0xefe6d0) } G.cyl(0, 3.7, 0, 4.1, 0.3, 0xefe6d0).put('cone', 0, 4, 0, 9.2, 2.3, 9.2, 0x4f8a80, tile, { sty: 1 }).put('puff', 0, 6.1, 0, 0.6, 0.8, 0.6, 0xd8ad4c)
    const B = F.sub(-3, 0.05, 6, 0.6); B.put('hip', 0, 0.55, 0, 1.4, 0.5, 3.4, 0xc9563c, wood, { rz: Math.PI }).box(0, 0.45, 0.5, 1.2, 0.1, 0.4, TIMBER, wood); props.duck(F.sub(-14, 0.15, 2, 1), r, 0.8)
    for (const [x, z, a] of [[-8, -7, 0], [6, 6, -HALF], [14, 10, 2.6], [-24, 4, HALF]]) bench(F.sub(x, 0, z, a)); for (const [x, z] of [[5, -4], [-22, -10], [22, 6], [2, 16]]) lampPost(F.sub(x, 0, z))
    for (let i = 0; i < 46; i++) { const k = i % 2, a = r() * TAU, d = 1.9 * Math.sqrt(r()); F.put('bit', (k ? 9 : -22) + Math.sin(a) * d * 1.5, -0.1, (k ? 15 : 16) + Math.cos(a) * d, 0.7, 0.75, 0.7, r.pick([0xd8503c, 0xe6b03e, 0xd98aa0, 0xece2d0, 0x6f9a42]), leaf) }
    props.picnic(F.sub(11, 0, 4, 0.4), r)
  }
  for (let k = 0, n = 0; k < 90 && n < (near ? 24 : 18); k++) { const x = r.range(-28, 28), z = r.range(-21, 21), pond = Math.hypot((x + 8) / 13.5, (z - 3) / 9.5) < 1, path = Math.abs(Math.hypot(x / 24, z / 16.5) - 1) < 0.14, bs = near && Math.hypot(x - 18, z + 8) < 6; if (pond || path || bs) continue; n++; if (near && n < 13) city.trees.push([F.x + x, F.z + z, r.range(1.0, 1.7)]); else if (r() < 0.2) cypress(F.sub(x, 0, z), r, r.range(1, 1.5)); else tree(F.sub(x, 0, z), r, lv, r.range(1.1, 1.8), near ? 1 : 2) }
}
/** The green hearts of old blocks. */
export function courtyard(city, F, r, leaves, lod, w = 56, d = 15) {
  const n = lod > 1 ? 3 : 7; for (let i = 0; i < n; i++) tree(F.sub(r.range(-w / 2 + 2, w / 2 - 2), 0, r.range(-d / 2 + 2, d / 2 - 2)), r, leaves, r.range(0.9, 1.5), lod)
  if (lod > 0) return
  props.laundry(F.sub(r.range(-20, 20), 0, r.range(-3, 3)), r); props[r.pick(['pergola', 'picnic', 'beds', 'sofa', 'tent'])](F.sub(r.range(-14, 14), 0, r.range(-3, 3), r()), r)
  for (let i = 0; i < 3; i++) F.box(-w / 2 + 6 + i * w / 3, 0, (r() < 0.5 ? -1 : 1) * (d / 2 - 1.3), 3.2, 2.3, 2.2, r.pick([0x8a5a38, 0xb0664a, 0x7f9a86]), wood)
}

// ------------------------------------------------------------------ river
export function river(city, kit, p, metro) {
  const r = city.r, { z, half, y } = RIVER, wallC = metro ? 0xb39f86 : 0xcbb48f, i0 = -5, i1 = 5
  for (let i = i0; i <= i1; i++) {
    const near = Math.abs(i) <= 1, cx = i * 80; kit.use(near ? 'mf' : cx < 0 ? 'ml' : 'mr')
    for (const s of [-1, 1]) {
      const F = kit.at(cx, 0, z + s * half, s > 0 ? Math.PI : 0); F.box(0, y - 1, 0.3, 60, -y + 1.05, 0.9, wallC, stone, { b: [0, 0, 0, 3] }).box(0, 0.02, 0.3, 60, 0.18, 1.3, mul(wallC, 1.12))
      if (Math.abs(i) <= 2) {
        for (let k = 0; k < 20; k++) F.box(-28.5 + k * 3, 0.2, 0.3, 0.3, 0.85, 0.3, mul(wallC, 1.1)); F.box(0, 0.62, 0.3, 58, 0.07, 0.07, IRON).box(0, 0.9, 0.3, 58, 0.1, 0.12, IRON)
        for (let k = 0; k < 4; k++) lampPost(F.sub(-22 + k * 14.7, 0, -1.2)); for (let k = 0; k < 3; k++) bench(F.sub(-15 + k * 14.7, 0, -1.6))
        const G = F.sub(r.range(-14, 14), y, 0.8); for (let k = 0; k < 7; k++) G.box(-2 + k * 0.55, 0, 0.5, 0.56, 3.3 - k * 0.45, 1.4, wallC, stone, { b: [0, 0, 0, 3] })   // steps down to the water
        F.box(r.range(-20, 20), y + 0.25, 4.6, 12, 0.22, 2.6, TIMBER, wood)
      }
    }
  }
  for (let k = -5; k <= 6; k++) { const x = -40 + k * 80 - 40 * 0; if (Math.abs(x) > 440) continue; kit.use(Math.abs(x) < 60 ? 'mf' : x < 0 ? 'ml' : 'mr'); const main = Math.abs(x) < 60; (metro && main ? suspension : arches)(kit.at(x, 0, z), r, wallC, main, metro) }
}
/** The city's only monument to its rulers. */
function pigeon(F) {
  const c = 0x5f9486, d = mul(c, 0.72)
  F.put('dome', 0, 0.85, -0.05, 1.05, 0.75, 1.5, c).put('dome', 0, 0.9, -0.05, 1.05, 0.75, 1.5, c, MAT.plain, { rx: Math.PI }).put('taper', 0, 1.0, 0.5, 0.62, 0.85, 0.62, c).put('dome', 0, 1.75, 0.52, 0.56, 0.36, 0.6, c).put('dome', 0, 1.78, 0.52, 0.56, 0.24, 0.6, c, MAT.plain, { rx: Math.PI })
    .put('cone', 0, 1.78, 0.78, 0.17, 0.34, 0.17, 0xc9963e, MAT.metal, { rx: Math.PI / 2 }).box(0, 0.72, -1.05, 0.5, 0.14, 0.95, d)
  for (const s of [-1, 1]) F.box(s * 0.5, 0.75, -0.2, 0.1, 0.42, 1.15, d).box(s * 0.2, 0, 0.05, 0.1, 0.4, 0.1, 0xc9963e).box(s * 0.2, 0, 0.15, 0.24, 0.06, 0.4, 0xc9963e)
}
function arches(F, r, c, main, metro) {
  const L = RIVER.half * 2 + 1, n = 3, seg = main ? 42 : 15, dz = L / seg
  for (const s of [-1, 1]) {
    for (let i = 0; i < seg; i++) { const t = ((i + 0.5) / seg * n) % 1, a = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2 * 1.12)), bot = RIVER.y - 0.6 + a * (-RIVER.y - 0.2), z = (i + 0.5) * dz - L / 2; F.box(s * 9.7, bot, z, 0.8, -bot + 0.05, dz + 0.01, mul(c, 0.94)) }
    F.box(s * 9.75, 0, 0, 0.95, 0.18, L, mul(c, 1.15)).box(s * 9.75, 0.18, 0, 0.5, 0.75, L, c, stone, { b: [0, 0, 0, 3] }).box(s * 9.75, 0.92, 0, 0.75, 0.16, L, mul(c, 1.15))
    for (let k = 0; k <= n; k++) { const z = (k / n - 0.5) * L * 0.985; F.box(s * 9.9, RIVER.y - 1, z, 1.7, -RIVER.y + 2.2, 2.2, c, stone, { b: [0, 0, 0, 3] }).box(s * 9.9, 1.15, z, 1.95, 0.2, 2.45, mul(c, 1.15)); if (main) { F.box(s * 9.9, 1.35, z, 1.1, 0.7, 1.1, mul(c, 1.1)); if (k % 3 && !metro) pigeon(F.sub(s * 9.9, 2.05, z, s * Math.PI / 2)); else lampPost(F.sub(s * 9.9, 2, z)) } }
    F.box(s * 5, RIVER.y + 2.0, 0, 9.6, 0.4, L, mul(c, 0.4))
  }
}
function suspension(F, r) {
  const c = 0x3b7d7c, L = RIVER.half * 2 + 1, zt = 15, h = 25, W = 9.7, sag = 3.2
  F.box(0, -1.3, 0, 20.4, 1.1, L, mul(c, 0.8), metal)
  for (const s of [-1, 1]) { F.box(s * W, -1.2, 0, 0.7, 1.9, L, c); for (let k = 0; k < 20; k++) F.box(s * W, 0.7, -L / 2 + (k + 0.5) * L / 20, 0.14, 0.7, 0.14, c); F.box(s * W, 1.35, 0, 0.24, 0.14, L, mul(c, 1.3)) }
  for (const z of [-zt, zt]) {
    for (const s of [-1, 1]) { F.box(s * W, RIVER.y - 1, z, 3.2, 3.6, 4.4, 0xb39f86, stone, { b: [0, 0, 0, 3] }).box(s * W, 0, z, 1.7, h, 2.1, c).box(s * W, h, z, 2.1, 0.5, 2.6, mul(c, 1.25)).put('pyr', s * W, h + 0.5, z, 1.5, 2.6, 1.8, 0xc9963e, metal).put('puff', s * W, h + 2.9, z, 0.6, 0.6, 0.6, [0.85, 0.3, 0.14], lamp, { b: [2] }) }
    for (const y of [8.5, 15, 21.5]) F.box(0, y, z, W * 2, 1.5, 1.1, c).box(0, y + 1.5, z, W * 2, 0.2, 1.4, mul(c, 1.25)); for (const s of [-1, 1]) F.beam(-W * s, 16.4, z, W * s, 21.6, z, 0.5, c)
  }
  for (const s of [-1, 1]) {
    const y = (z) => Math.abs(z) < zt ? sag + (h - sag) * (z / zt) ** 2 : h - (h - 0.6) * (Math.abs(z) - zt) / (L / 2 - zt + 5), end = L / 2 + 5, N = 26; let pz = -end, py = y(pz)
    for (let i = 1; i <= N; i++) { const z = -end + (i / N) * end * 2, yy = y(z); F.beam(s * W, py, pz, s * W, yy, z, 0.34, 0xc9a24e); if (Math.abs(z) < L / 2 - 1) F.box(s * W, 1.2, z, 0.09, Math.max(0.1, yy - 1.2), 0.09, 0xd8c8a0); pz = z; py = yy }
    F.box(s * W, 0, -end, 2.4, 1.4, 2.4, 0xb39f86, stone, { b: [0, 0, 0, 3] }).box(s * W, 0, end, 2.4, 1.4, 2.4, 0xb39f86, stone, { b: [0, 0, 0, 3] })
  }
}

// ------------------------------------------------------------------ skyline landmarks
export const landmarks = {
  /** White-stone domed cathedral with two bell towers. */
  cathedral(city, F, S) {
    const c = S.P.stone[1] ?? 0xe3d6bd, t = 0x4f8a80, V = { ...S, L: 1, R: 1, B: 1, lod: 1, trim: 0xe9dcc0 }, W = wall(V, { w: 22, d: 36, h: 17, g: 2, fh: 6.6, top: 1.6, win: WIN.arch, cw: 3.6, trim: V.trim, open: 1 })
    body(F, 0, 0, 0, W, c, stone); cornice(F, V, 22, 36, W.h, V.trim, { k: 1.3 }); F.put('prism', 0, W.h, 0, 22.4, 6, 36.4, t, tile, { trim: c, sty: 1 }); city.solid(F, 22, 36, W.h)
    const X = wall(V, { w: 34, d: 13, h: 17, g: 2, fh: 6.6, top: 1.6, win: WIN.arch, cw: 3.6, trim: V.trim, open: 1 }), G = F.sub(0, 0, -5); body(G, 0, 0, 0, X, c, stone); G.put('prism', 0, X.h, 0, 13.4, 5.5, 34.4, t, tile, { ry: HALF, trim: c, sty: 1 })
    G.cyl(0, 18, 0, 8.2, 5, c, stone).cyl(0, 22.6, 0, 8.8, 0.6, V.trim).cyl(0, 23, 0, 7.2, 8, c, stone, { sty: WIN.arch, trim: V.trim, b: [12, 1, 0.8, 6] }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; G.cyl(Math.sin(a) * 7.7, 23, Math.cos(a) * 7.7, 0.42, 7.6, V.trim) }
    G.cyl(0, 30.6, 0, 8.5, 0.9, V.trim).put('dome', 0, 31.4, 0, 15.6, 9.8, 15.6, t, tile, { sty: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; for (let k = 0; k < 6; k++) { const e = k / 6 * 1.4, f = (k + 1) / 6 * 1.4; G.beam(Math.sin(a) * 7.85 * Math.cos(e), 31.4 + 9.85 * Math.sin(e), Math.cos(a) * 7.85 * Math.cos(e), Math.sin(a) * 7.85 * Math.cos(f), 31.4 + 9.85 * Math.sin(f), Math.cos(a) * 7.85 * Math.cos(f), 0.34, 0x8fb5a5) } }
    G.cyl(0, 40.8, 0, 1.9, 3.8, c, plaster, { sty: WIN.arch, trim: V.trim, b: [6, 1, 0.4, 3] }).cyl(0, 44.5, 0, 2.3, 0.4, V.trim).put('dome', 0, 44.9, 0, 3.8, 2.6, 3.8, 0xd0a040, metal).cyl(0, 47.3, 0, 0.12, 3.2, 0xd8ad4c).box(0, 49.1, 0, 1.3, 0.22, 0.22, 0xd8ad4c)
    for (const s of [-1, 1]) { const B = F.sub(s * 9.4, 0, 16.6), Y = wall(V, { w: 6, d: 6, h: 32, g: 3, fh: 6.6, top: 2.4, win: WIN.arch, cw: 3.6, trim: V.trim, open: 1 }); body(B, 0, 0, 0, Y, c, stone); B.box(0, Y.h - 0.3, 0, 7, 0.6, 7, V.trim).box(0, 17.4, 0, 6.6, 0.5, 6.6, V.trim).put('hip', 0, Y.h + 0.3, 0, 5.8, 2.6, 5.8, t, tile, { sty: 1 }).put('dome', 0, Y.h + 2.8, 0, 4.3, 3.6, 4.3, t, tile, { sty: 1 }).cyl(0, Y.h + 6.2, 0, 0.6, 1.4, V.trim).put('cone', 0, Y.h + 7.6, 0, 1.4, 2.6, 1.4, 0xd0a040, metal) }
    F.put('cyl', 0, 13.6, 18, 5, 0.5, 5, V.trim, plain, { rx: HALF }).put('cyl', 0, 13.6, 18.1, 4, 0.5, 4, 0x3f6f86, glazing, { rx: HALF, b: [0.8, 1.5] }); for (let i = -1; i <= 1; i++) F.box(i * 3.4, 0, 18.2, 2, 5.4, 0.5, 0x6d4430, wood); for (let k = 0; k < 4; k++) F.box(0, 0, 20.5 - k * 0.6, 18 - k, 0.25 * (k + 1), 3, 0xcbb894)
  },
  /** Observation tower with a pod. */
  tvtower(city, F, S, h = 128) {
    const c = 0xe2d8c4; F.put('taper', 0, 0, 0, 13, h * 0.62, 13, c); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; F.beam(Math.sin(a) * 9, 0, Math.cos(a) * 9, Math.sin(a) * 2.4, h * 0.3, Math.cos(a) * 2.4, 1.4, c) }
    const y = h * 0.6; F.put('cone', 0, y + 5, 0, 19, 5.5, 19, 0xc9563c, plain, { rx: Math.PI }).cyl(0, y + 5, 0, 9.6, 1.2, c).cyl(0, y + 6.2, 0, 9, 3.4, 0x7fa9b8, glazing, { b: [1.5, 1.6], trim: 0xd8d2c4 }).cyl(0, y + 9.6, 0, 9.8, 0.8, 0xc9563c).cyl(0, y + 10.4, 0, 6.4, 2.6, 0x7fa9b8, glazing, { b: [1.5, 1.6], trim: 0xd8d2c4 }).put('dome', 0, y + 13, 0, 13.4, 4, 13.4, c)
    F.cyl(0, y + 16, 0, 1.3, h * 0.12, c).cyl(0, y + 16 + h * 0.12, 0, 0.8, h * 0.1, 0xc9563c).cyl(0, y + 16 + h * 0.22, 0, 0.45, h * 0.1, c).put('puff', 0, y + 16 + h * 0.32, 0, 1.6, 1.6, 1.6, [0.85, 0.2, 0.1], lamp, { b: [2.4] })
  },
  /** The tallest thing in town: a tapering deco skyscraper. */
  spire(city, F, S) {
    const c = 0xd8bf94, V = { ...S, L: 1, R: 1, B: 1, lod: 1, trim: 0xeadcbc }; let y = 0, w = 30, d = 26
    for (const [h, k] of [[34, 0.78], [40, 0.8], [30, 0.76], [16, 0.7], [9, 0.62]]) {
      const W = wall(V, { w, d, h, g: y ? 0.6 : 6, fh: 3.8, top: 1.2, win: WIN.tall, cw: 2.4, trim: V.trim, roof: ROOF.pavers, open: 1, arcade: !y }), G = F.sub(0, y, 0); body(G, 0, 0, 0, W, c, stone); if (!y) city.solid(F, w, d, W.h)
      const rib = (Q, len, half) => { const n = Math.max(2, Math.round(len / 4.6)); for (let i = 0; i <= n; i++) Q.box((i / n - 0.5) * (len - 0.8), 0, half + 0.16, 0.85, W.h + 1.6 + (i % 2), 0.7, V.trim) }; for (let a = 0; a < 4; a++) rib(G.sub(0, 0, 0, a * HALF), a % 2 ? d : w, (a % 2 ? w : d) / 2)
      G.box(0, W.h - 0.5, 0, w + 0.5, 0.7, d + 0.5, V.trim, roof, { sty: ROOF.pavers }); y += W.h; w *= k; d *= k
    }
    F.box(0, y, 0, w * 1.05, 4, d * 1.05, [0.85, 0.55, 0.24], lamp, { b: [0.7] }); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) F.box(a * w * 0.5, y, b * d * 0.5, 0.7, 4.6, 0.7, V.trim)
    F.put('hip', 0, y + 4.4, 0, w * 1.15, 4, d * 1.15, 0x4f8a80, tile, { sty: 1 }).put('pyr', 0, y + 8.3, 0, w * 0.8, 12, d * 0.8, 0x4f8a80, tile, { sty: 1 }).cyl(0, y + 19, 0, 0.3, 14, 0xd0a040).put('puff', 0, y + 33, 0, 1.3, 1.3, 1.3, [0.85, 0.2, 0.1], lamp, { b: [2.4] })
  },
  /** Opera with a copper dome and a colonnade. */
  opera(city, F, S) {
    const c = S.P.stone[0], V = { ...S, L: 1, R: 1, B: 1, lod: 1, trim: 0xeadcbc }, W = wall(V, { w: 40, d: 28, h: 18, g: 5, fh: 5.6, top: 1.6, win: WIN.arch, cw: 3.4, trim: V.trim, roof: ROOF.pavers, open: 1, arcade: 1 }); body(F, 0, 0, 0, W, c, stone); city.solid(F, 40, 28, W.h); cornice(F, V, 40, 28, W.h, V.trim, { k: 1.4 })
    for (let i = 0; i < 10; i++) F.cyl(-13.5 + i * 3, 2, 17, 0.62, 11.5, V.trim); F.box(0, 0, 17, 31, 2, 6, 0xcbb894).box(0, 13.5, 16.6, 31, 1.4, 5.4, V.trim).put('prism', 0, 14.9, 16.6, 31, 4.6, 5.2, 0x4f8a80, tile, { trim: c, sty: 1 })
    F.cyl(0, W.h, -2, 10, 5, c, stone, { sty: WIN.round, trim: V.trim, b: [18, 1, 0.8, 3.4] }).cyl(0, W.h + 5, -2, 10.7, 0.8, V.trim).put('dome', 0, W.h + 5.8, -2, 20, 9.5, 20, 0x4f8a80, tile, { sty: 1 }).cyl(0, W.h + 15, -2, 1.5, 2.6, V.trim).put('dome', 0, W.h + 17.6, -2, 3.6, 2.2, 3.6, 0xd0a040, metal).cyl(0, W.h + 19.4, -2, 0.12, 3, 0xd0a040)
    for (const x of [-1, 1]) for (const z of [-1, 1]) F.cyl(x * 17, W.h, z * 11, 2.2, 3.4, c, stone).put('dome', x * 17, W.h + 3.4, z * 11, 5, 3.2, 5, 0x4f8a80, tile, { sty: 1 })
  },
  /** Twin glass towers with a sky bridge. */
  twins(city, F, S) {
    for (const s of [-1, 1]) { const h = s > 0 ? 104 : 92, V = { ...S, L: 1, R: 1, B: 1, lod: 1 }, W = wall(V, { w: 15, d: 17, h, g: 6, fh: 3.6, top: 0.4, trim: 0xd8c39a, roof: ROOF.tar }), G = F.sub(s * 13, 0, 0); body(G, 0, 0, 0, W, 0x4f8583, glass); city.solid(G, 15, 17, W.h)
      for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) G.box(x * 7.4, 0, z * 8.4, 1.2, W.h + 3, 1.2, 0xd8c39a); for (let k = 1; k < 6; k++) G.box(0, k * h / 6, 0, 15.8, 0.8, 17.8, 0xd8c39a); G.put('wedge', 0, W.h, 0, 14, 8, 16, 0x4f8583, glazing, { b: [1.6, 0.7], trim: 0xd8c39a, ry: s > 0 ? HALF : -HALF }) }
    F.box(0, 58, 0, 13, 4.4, 5, 0x8fb0b0, glazing, { b: [1.4, 1.8], trim: 0xd8c39a }).box(0, 57.4, 0, 13, 0.7, 5.8, 0xd8c39a).box(0, 62.3, 0, 13, 0.6, 5.8, 0xd8c39a)
  },
  /** A tower that is still being argued about. */
  site(city, F, S, h = 58) {
    const n = Math.round(h / 4); for (let k = 0; k <= n; k++) { F.box(0, k * 4, 0, 20, 0.5, 18, 0xbfb4a2); if (k < n) for (const x of [-9, -3, 3, 9]) for (const z of [-8, 0, 8]) F.box(x, k * 4 + 0.5, z, 0.7, 3.5, 0.7, 0xa89d8c); if (k < n - 4) F.box(0, k * 4 + 0.5, 8.6, 19, 3.5, 0.2, k % 3 ? 0x7fa9b8 : 0xc9a24e, k % 3 ? glazing : fabric, { b: [1.6, 0.4], trim: 0xbfb4a2 }) }
    for (let i = 0; i < 9; i++) F.cyl(-9 + i * 2.2, h, (i % 3) * 5 - 5, 0.09, 2.2, 0x9a5236); city.solid(F, 20, 18, h)
  },
}
/** Tower crane: mast is static, the jib swings. */
export function crane(city, F, h, c = 0xd89a34) {
  const w = 1.9; for (const x of [-1, 1]) for (const z of [-1, 1]) F.box(x * w / 2, 0, z * w / 2, 0.24, h, 0.24, c); const n = Math.round(h / 3.4)
  for (let k = 0; k < n; k++) for (let a = 0; a < 4; a++) { const G = F.sub(0, 0, 0, a * HALF), s = k % 2 ? 1 : -1; G.beam(-w / 2 * s, k * h / n, w / 2, w / 2 * s, (k + 1) * h / n, w / 2, 0.14, c) }
  const k = new Kit(city.r), J = k.at(0, 0, 0), L = 36
  J.box(0, 0, 0, 2.6, 0.7, 2.6, 0x4c5358).box(1.6, 0.6, 1.4, 1.5, 2.1, 1.6, c).box(1.6, 1.2, 2.22, 1.2, 1.1, 0.06, 0x7fa9b8, glazing, { b: [1, 1] })
  for (const z of [-0.7, 0.7]) J.box(L / 2 - 6, 1.0, z, L + 12, 0.22, 0.22, c); J.box(L / 2, 2.6, 0, L, 0.22, 0.22, c); for (let i = 0; i < 20; i++) { const x = i * L / 20; J.beam(x, 1.1, 0.7, x + L / 40, 2.7, 0, 0.12, c).beam(x + L / 40, 2.7, 0, x + L / 20, 1.1, -0.7, 0.12, c) }
  J.box(-10.5, -1.4, 0, 3, 2.8, 1.7, 0xa89d8c).box(0, 0.6, 0, 0.5, 7.2, 0.5, c).beam(0, 7.6, 0, L * 0.7, 2.8, 0, 0.09, IRON).beam(0, 7.6, 0, -10.5, 1.3, 0, 0.09, IRON).box(L * 0.62, -13, 0, 0.07, 14, 0.07, IRON).box(L * 0.62, 0.5, 0, 1.3, 0.5, 1.5, IRON)
  // the load: somebody ordered a piano
  J.box(L * 0.62, -15.4, 0, 2.4, 1.2, 1.4, 0x2b262a).box(L * 0.62 - 0.1, -14.7, 0.95, 2.1, 0.12, 0.6, 0xe6dcc8).box(L * 0.62, -14.25, -0.3, 2.4, 1.1, 0.5, 0x2b262a).beam(L * 0.62 - 1.1, -14, 0, L * 0.62, -12.9, 0, 0.07, IRON).beam(L * 0.62 + 1.1, -14, 0, L * 0.62, -12.9, 0, 0.07, IRON)
  const g = new THREE.Group(); g.position.set(F.x, h, F.z); city.group.add(g); k.build(g, city.kitMat, () => false); return g
}
export function ferris(city, F, R = 25) {
  const c = 0xe6dcc6, hub = R + 6; for (const s of [-1, 1]) for (const x of [-1, 1]) F.beam(x * 11, 0, s * 3.4, 0, hub, s * 1.9, 0.9, c); F.box(0, 0, 0, 30, 1.4, 12, 0xb9a88c, roof, { sty: ROOF.deck }).put('cyl', 0, hub, -2.6, 2.6, 5.2, 2.6, 0xc9463c, plain, { rx: HALF })
  F.box(-9, 1.4, 5, 4, 3, 2.6, 0x3f8f8a, plaster, { b: [0, 0, 0, 3] }).put('pyr', -9, 4.4, 5, 5, 1.8, 3.6, 0xd8623e, awning, { trim: 0xefe6d0 }); for (let i = 0; i < 5; i++) { props.parasol(F.sub(2 + i * 3.1, 1.4, 4.4, i), city.r) }
  const k = new Kit(city.r), J = k.at(0, 0, 0), n = 16, N = 48
  for (const z of [-1.5, 1.5]) { for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU; J.beam(Math.sin(a) * R, Math.cos(a) * R, z, Math.sin(b) * R, Math.cos(b) * R, z, 0.42, i % 3 ? c : 0xc9463c).beam(Math.sin(a) * R * 0.86, Math.cos(a) * R * 0.86, z, Math.sin(b) * R * 0.86, Math.cos(b) * R * 0.86, z, 0.22, c) } for (let i = 0; i < n; i++) { const a = i / n * TAU; J.beam(0, 0, z, Math.sin(a) * R, Math.cos(a) * R, z, 0.24, c) } }
  for (let i = 0; i < n; i++) { const a = i / n * TAU; J.beam(Math.sin(a) * R, Math.cos(a) * R, -1.6, Math.sin(a) * R, Math.cos(a) * R + 0.001, 1.6, 0.3, 0xc9463c) }
  for (let i = 0; i < N * 1; i++) { const a = (i + 0.5) / N * TAU; J.box(Math.sin(a) * R, Math.cos(a) * R - 0.2, 1.8, 0.4, 0.4, 0.3, i % 2 ? [0.85, 0.56, 0.22] : [0.85, 0.3, 0.16], lamp, { b: [1.5] }) }
  const g = new THREE.Group(); g.position.set(F.x, hub, F.z); g.rotation.y = F.ry; const spin = new THREE.Group(); g.add(spin); city.group.add(g); k.build(spin, city.kitMat, () => false); return { g, spin, R, n }
}
export function funfair(city, F, r) {
  const G = F.sub(-19, 0, 4); G.cyl(0, 0, 0, 5, 0.6, 0xd8623e).cyl(0, 0.6, 0, 1, 4, 0xeadfca); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; G.cyl(Math.sin(a) * 4, 0.6, Math.cos(a) * 4, 0.06, 3.8, 0xd0a040).put('blob', Math.sin(a) * 4, 1.4, Math.cos(a) * 4, 0.6, 1, 1.3, r.pick(FUN), plain, { ry: a + HALF }) } G.cyl(0, 4.3, 0, 5.2, 0.5, 0x3f8f8a).put('cone', 0, 4.8, 0, 11, 3, 11, 0xd8623e, awning, { trim: 0xefe6d0 }).put('flag', 0, 7.7, 0, 1.6, 0.8, 1, 0xe2ae45, flag)
  const T = F.sub(20, 0, 3); T.cyl(0, 0, 0, 6.5, 4, 0xeadfca, fabric, { sty: 1, trim: 0xc9463c }).put('cone', 0, 4, 0, 14.5, 5.5, 14.5, 0xc9463c, fabric).put('flag', 0, 9.3, 0, 2, 1, 1, 0x3f8f8a, flag); for (let i = 0; i < 6; i++) stall(F.sub(-10 + i * 5, 0, 16, r.range(-0.2, 0.2)), r)
}
export function car(F, r) {
  const c = r.pick([0xc9503a, 0xd8a23c, 0x3f7f9a, 0xe0d8c6, 0x3f8a7a, 0x5a5560]); F.box(0, 0.32, 0, 1.8, 0.62, 4.1, c).box(0, 0.9, -0.2, 1.55, 0.6, 2.1, 0x2c3a44).box(0, 1.42, -0.2, 1.5, 0.12, 1.9, c); for (const x of [-0.85, 0.85]) for (const z of [-1.25, 1.25]) F.box(x, 0, z, 0.24, 0.62, 0.66, 0x26262b)
}
export { cypress, pine, lampPost, bench, stall, turret, shopfront, windows, smallUV, bigUV }
