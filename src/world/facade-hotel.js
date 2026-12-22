import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SURF, cbox, geom, profile, cyl, ball, torus, caps, tube, lathe } from './facade-kit.js'
import { concreteMaterial } from './facade-wall.js'
import { glassGeometry, glassMaterial, MURAL } from './facade.js'
import { acUnit, blooms, ivy, onWall, dish, M } from './facade-tenement.js'
import { paneGlass, pottedPlant, cat3d, vendor } from './facade-shops.js'
import { rng } from '../core/util.js'

const { stone, paint, plastic, metal, rust, cloth, food, glaze, leaf, lamp } = SURF
const bronze = [0.42, 0.45, 0, 0.3], IN = (g = 0.3, r = 0.6) => [r, 0, g, 0.1]
const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)

/** Everything on the second building that is not the painted wall itself. */
export function hotel(B, P, T, lights) {
  const { L, group } = B, { W, H, D } = L, mw = MURAL.w, m2 = mw / 2, y0 = L.base, X = W / 2, r = rng(L.seed + 40), top = y0 + MURAL.h, LB = 9.5
  const conc = concreteMaterial('#a9a7a6')
  M(mergeGeometries([box(-m2, m2, top, H, -1, 0), box(-X + 0.05, X - 0.05, LB, H, -D, -1), box(-X + 0.05, X - 0.05, 0, LB, -D, -4.4),
    ...[-1, 1].flatMap((s) => [box(Math.min(s * X, s * (X - 0.7)), Math.max(s * X, s * (X - 0.7)), 0, H, -1, -0.1), box(Math.min(s * (X - 0.05), s * (X - 0.55)), Math.max(s * (X - 0.05), s * (X - 0.55)), 0, LB, -4.4, -1), box(Math.min(s * (m2 - 0.3), s * m2), Math.max(s * (m2 - 0.3), s * m2), 0, LB, -4.4, -0.35)])]), conc, group)

  // ---- belts: small ledges to hop over, a glazed frieze above the painting
  const BELT = [[-0.05, -0.15], [0.12, -0.15], [0.14, -0.08], [0.22, -0.02], [0.25, 0.0], [0.25, 0.09], [0.22, 0.13], [-0.05, 0.16]]
  for (const y of [y0 - 0.05, top + 0.12]) { const n = 7, l = (mw + 0.3) / n; for (let i = 0; i < n; i++) P.add(profile(BELT, l - 0.012), r.pick([0xa89c90, 0x9f9388, 0xb0a598]), stone, [-(mw + 0.3) / 2 + l * (i + 0.5), y, 0]) }
  for (let i = 0; i < 13; i++) { const x = -m2 + 0.6 + i * 1.2, y = top + 1.95; P.add(cbox(1.02, 1.02, 0.05, 0.02), 0x9a8f86, stone, [x, y, 0.012, 0, 0, Math.PI / 4, 0.72]); P.add(cbox(0.42, 0.42, 0.05, 0.02), [0x1f7a78, 0xb8402f, 0xc9963a, 0x2f5f9f][i % 4], glaze, [x, y, 0.03, 0, 0, Math.PI / 4]) }
  P.add(cbox(mw, 0.12, 0.08, 0.02), 0xa89c90, stone, [0, top + 1.05, 0.01]); P.add(cbox(mw, 0.12, 0.08, 0.02), 0xa89c90, stone, [0, top + 2.85, 0.01])

  // ---- a steep stack of hotel rooms with pocket balconies on both sides
  const panes = [], SC = [['#d98a6a', 1, 'telly'], ['#7fb0a8', 3, 'bath'], ['#e0b060', 0, 'books'], ['#b87f9a', 4, 'monstera'], ['#8fa0c8', 1, 'fish'], ['#d9a0a0', 2, 'fridge']], fh = 3.3, nf = Math.floor((H - LB) / fh)
  for (const s of [-1, 1]) for (let f = 0; f < nf; f++) {
    const x = s * 8.56, y = LB + 0.15 + f * fh, k = Math.floor(r() * 6), c = SC[(f * 5 + (s > 0 ? 2 : 0)) % 6]
    panes.push({ x, y: y + 1.55, z: -0.66, w: 1.42, h: 2.7, seed: f * 3.1 + s * 20 + 70, sc: [f % 3 ? ['gallery', 0] : ['view', 0], [c[2], 0], [null, 0], f % 4 === 1 ? ['catsleep', 0] : [null, 0]], curtain: [f % 4, 0.22 + 0.2 * r()], mull: [0.001, 0.55], col: c[0], pat: c[1] })
    P.add(cbox(1.5, 0.2, 0.96, 0.03), r.pick([0x9a8f86, 0xa39890, 0x928880]), stone, [x, y + 0.02, -0.55]); P.add(cbox(1.5, 0.07, 0.06, 0.015), 0x6a625c, stone, [x, y - 0.07, -0.05])
    for (const e of [-0.72, 0.72]) P.add(cbox(0.08, 2.86, 0.12, 0.02), 0x4a3a34, bronze, [x + e, y + 1.55, -0.62]); P.add(cbox(0.07, 2.8, 0.09, 0.015), 0x4a3a34, bronze, [x, y + 1.55, -0.62]); P.add(cbox(1.42, 0.07, 0.09, 0.015), 0x4a3a34, bronze, [x, y + 2.1, -0.62]); P.add(cbox(1.5, 0.12, 0.14, 0.02), 0x4a3a34, bronze, [x, y + 2.92, -0.62])
    P.add(cyl(0.022, 0.022, 1.48, 7), 0x3a3034, bronze, [x, y + 1.08, -0.12, 0, 0, Math.PI / 2]); P.add(cyl(0.014, 0.014, 1.48, 6), 0x3a3034, bronze, [x, y + 0.26, -0.12, 0, 0, Math.PI / 2])
    if (f % 5 === 3) P.add(cbox(1.4, 0.72, 0.02, 0.006), r.pick([0xb8402f, 0x2f6f74, 0xc9963a]), cloth, [x, y + 0.66, -0.12]); else for (let q = 0; q < 9; q++) P.add(cyl(0.009, 0.009, 0.82, 5), 0x3a3034, bronze, [x - 0.64 + q * 0.16, y + 0.67, -0.12])
    // whoever lives there
    if (k === 0) { P.add(profile([[0.02, -0.1], [0.2, -0.1], [0.23, 0.08], [0.02, 0.08]], 1.1), 0xa04e30, stone, [x, y + 0.95, -0.12]); blooms(P, r, x, y + 1.08, 0.0, 0.5, 0.07, 18, 8); ivy(P, r, x, y + 1.02, 0.1, 0.45, 9, 0.8) }
    else if (k === 1) { pottedPlant(P, r, x - 0.45, y + 0.12, -0.36, 1.3, 0xb5623f, 2); pottedPlant(P, r, x + 0.42, y + 0.12, -0.34, 1.0, 0x3f8f8a, 0) }
    else if (k === 2) { cat3d(P, x + 0.3 * s, y + 1.1, -0.12, s * -0.4, r.pick([0x3a3646, 0xc97a34, 0xb8b0a4]), 0.95, false) }
    else if (k === 3) { P.add(cbox(0.7, 0.95, 0.025, 0.01), r.pick([0xe0a93a, 0xb8402f, 0x3f7f9a, 0xd8cfbc]), cloth, [x - 0.25, y + 0.66, -0.088]); P.add(cbox(0.42, 0.6, 0.025, 0.01), 0xd8a0a8, cloth, [x + 0.42, y + 0.82, -0.088]) }
    else if (k === 4) { pottedPlant(P, r, x + 0.4, y + 0.12, -0.36, 1.35, 0xe0d4bc, 1); P.add(cbox(0.4, 0.04, 0.38, 0.015), 0xc9963a, cloth, [x - 0.35, y + 0.5, -0.36]); P.add(cbox(0.4, 0.5, 0.035, 0.015), 0xc9963a, cloth, [x - 0.35, y + 0.75, -0.54, -0.12]); for (const a of [-0.17, 0.17]) for (const b of [-0.15, 0.15]) P.add(cyl(0.012, 0.012, 0.4, 5), 0x3a3034, metal, [x - 0.35 + a, y + 0.31, -0.36 + b]) }
    else dish(P, x + 0.2, y + 1.15, -0.16, 0.6, -0.3 * s)
  }

  // ---- floodlights on brackets, the only things in the way
  for (const [x, y] of lights) {
    P.add(cbox(0.3, 0.36, 0.05, 0.02), 0x3a4048, rust, [x, y, 0.02]); for (const [a, b] of [[-0.1, -0.12], [0.1, -0.12], [-0.1, 0.12], [0.1, 0.12]]) P.add(cyl(0.022, 0.022, 0.03, 6), 0x8a8f96, metal, [x + a, y + b, 0.05, Math.PI / 2])
    P.add(tube([[x, y + 0.02, 0.03], [x, y + 0.1, 0.2], [x, y + 0.08, 0.36]], 0.04, 10, 8), 0x3a4048, rust); P.add(torus(0.3, 0.022, 6, 18, Math.PI), 0x3a4048, rust, [x, y - 0.03, 0.42, 0.25, 0, 0]); for (const s of [-1, 1]) P.add(cyl(0.05, 0.05, 0.05, 10), 0x9aa0a6, metal, [x + s * 0.3, y - 0.03, 0.42, 0, 0, Math.PI / 2])
    const tilt = 1.05; P.add(lathe([[0, 0.24], [0.10, 0.24], [0.13, 0.2], [0.2, 0.08], [0.26, -0.12], [0.285, -0.14], [0.285, -0.18], [0.25, -0.18]], 22), 0xc98a2f, paint, [x, y - 0.02, 0.44, -tilt + Math.PI, 0, 0]); P.add(cyl(0.245, 0.245, 0.02, 22), 0xffe2a0, [0.2, 0, 0.55, 0], [x, y - 0.02 + 0.165 * Math.cos(tilt), 0.44 + 0.165 * Math.sin(tilt), -tilt + Math.PI, 0, 0]); P.add(torus(0.262, 0.024, 7, 24), 0x9a6a24, paint, [x, y - 0.02 + 0.175 * Math.cos(tilt), 0.44 + 0.175 * Math.sin(tilt), -tilt + Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) P.add(cyl(0.155 - i * 0.008, 0.155 - i * 0.008, 0.012, 16), 0x9a6a24, paint, [x, y - 0.02 - (0.10 + i * 0.03) * Math.cos(tilt), 0.44 - (0.10 + i * 0.03) * Math.sin(tilt), -tilt + Math.PI, 0, 0])
    P.add(tube([[x, y + 0.12, 0.3], [x + 0.12, y - 0.3, 0.14], [x + 0.06, y - 0.5, 0.04], [x + 0.06, y - 0.8, 0.026], [x + 0.06, y - 2.2, 0.024]], 0.011, 24, 5), 0x26282f, plastic)
  }

  lobby(B, P, T, r, LB)

  // ---- gable ends: window stacks, a ladder nobody has certified, pipes
  const side = (sd, z, y, i) => {
    const c = SC[i % 6]; panes.push({ x: sd * (X - 0.035), y, z, rot: sd * Math.PI / 2, w: 1.7, h: 1.35, seed: i * 1.7 + 5, sc: [i % 2 ? ['gallery', 0] : ['view', 0.1], [c[2], 0.1], [null, 0], i % 5 === 2 ? ['cacti', 0.1] : i % 5 === 4 ? ['catsleep', 0] : [null, 0]], curtain: [i % 4, 0.24], mull: [0.001, 99], col: c[0], pat: c[1] })
    onWall(P, sd * (X - 0.05), y, z, sd * Math.PI / 2, () => { for (const s of [-1, 1]) { P.add(cbox(0.1, 1.52, 0.12, 0.02), 0x4a3a34, bronze, [s * 0.88, 0, 0.05]); P.add(cbox(1.86, 0.1, 0.12, 0.02), 0x4a3a34, bronze, [0, s * 0.71, 0.05]) } P.add(cbox(0.07, 1.36, 0.08, 0.015), 0x4a3a34, bronze, [0, 0, 0.05]); P.add(cbox(2.0, 0.08, 0.24, 0.02), 0x9a8f86, stone, [0, -0.82, 0.1]); if (i % 7 === 3) { P.add(profile([[0.02, -0.1], [0.2, -0.1], [0.23, 0.08], [0.02, 0.08]], 1.2), 0xa04e30, stone, [0, -0.62, 0.03]); blooms(P, r, 0, -0.52, 0.16, 0.52, 0.07, 14, 7) } })
  }
  let i = 0; for (const sd of [-1, 1]) for (let f = 0; f < nf; f++) for (const z of [-4.6, -10.6]) if ((f * 3 + (z < -5 ? 1 : 0)) % 7 !== 0) side(sd, z, LB + 1.9 + f * fh, i++)
  M(glassGeometry(panes), glassMaterial(null, null, L.env), group, false)
  for (const sd of [-1, 1]) onWall(P, sd * (X - 0.05), 0, 0, sd * Math.PI / 2, () => {
    const u = (z) => -sd * z; const px = u(-7.6); for (const e of [-0.26, 0.26]) P.add(cyl(0.022, 0.022, H - 14, 6), 0x8a4a34, rust, [px + e, (H + 12) / 2, 0.2]); for (let y = 12.2; y < H - 1; y += 0.42) P.add(cyl(0.013, 0.013, 0.52, 5), 0x8a4a34, rust, [px, y, 0.2, 0, 0, Math.PI / 2]); for (let y = 13; y < H; y += 5) for (const e of [-0.26, 0.26]) P.add(cbox(0.04, 0.04, 0.2, 0.008), 0x6a3a2c, rust, [px + e, y, 0.1])
    P.add(cyl(0.07, 0.07, H - 1.2, 12), 0x6f6a66, rust, [u(-13.6), H / 2 - 0.2, 0.11]); for (let y = 2; y < H - 1; y += 3.3) P.add(cyl(0.085, 0.085, 0.1, 12), 0x6f6a66, rust, [u(-13.6), y, 0.11]); for (const f of [2, 7, 11, 16]) acUnit(P, u(-6.2), LB + 1.4 + f * fh, f)
  })
}

// ------------------------------------------------------------------ lobby: 9 m tall, because of one regular guest
function lobby(B, P, T, r, LB) {
  const { L, group } = B, m2 = MURAL.w / 2, x0 = -m2 + 0.35, x1 = m2 - 0.35, zb = -4.34, dx = L.door
  const q = (a, b, c, d, n, col, sf = IN(0.24, 0.8)) => P.add(geom([...a, ...b, ...c, ...d], [...n, ...n, ...n, ...n], [0, 1, 2, 0, 2, 3]), col, sf)
  q([x0, 0, zb], [x1, 0, zb], [x1, LB, zb], [x0, LB, zb], [0, 0, 1], 0x1f5550); q([x0, 0, 0], [x0, 0, zb], [x0, LB, zb], [x0, LB, 0], [1, 0, 0], 0x7a3d3a); q([x1, 0, zb], [x1, 0, 0], [x1, LB, 0], [x1, LB, zb], [-1, 0, 0], 0x7a3d3a); q([x0, LB - 0.06, zb], [x1, LB - 0.06, zb], [x1, LB - 0.06, 0], [x0, LB - 0.06, 0], [0, -1, 0], 0xb89a78)
  for (let i = 0; i < 15; i++) for (let k = 0; k < 4; k++) { const a = x0 + i * (x1 - x0) / 15, w = (x1 - x0) / 15; q([a, 0.04, -0.25 - k * 1.03], [a + w, 0.04, -0.25 - k * 1.03], [a + w, 0.04, -1.28 - k * 1.03], [a, 0.04, -1.28 - k * 1.03], [0, 1, 0], (i + k) % 2 ? 0x2f2a30 : 0xcfc0a8, [0.16, 0, 0.16, 0.1]) }
  // panelled back wall with a sunburst, mezzanine rail, keys, clocks
  for (let i = 0; i < 12; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / 12; P.add(cbox(0.08, LB, 0.1, 0.02), 0xa8803f, IN(0.2, 0.4), [x + (x1 - x0) / 24, LB / 2, zb + 0.04]); P.add(cbox(0.9, 2.5, 0.05, 0.02), 0x2a6a62, IN(0.24, 0.6), [x, 1.6, zb + 0.03]) }
  for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; P.add(cbox(0.09, 2.1 + (i % 2) * 0.6, 0.04, 0.012), 0xd0a045, IN(0.35, 0.35), [-3.2 + Math.cos(a) * 1.75, 5.1 + Math.sin(a) * 1.75, zb + 0.14, 0, 0, a - Math.PI / 2]) } P.add(cyl(0.66, 0.66, 0.08, 36), 0xd0a045, IN(0.35, 0.35), [-3.2, 5.1, zb + 0.16, Math.PI / 2])
  T.add('keys', 2.1, 1.5, -3.2, 2.35, zb + 0.1, { glow: 1.2 });
  for (let i = 0; i < 4; i++) { const x = 4.35 + i * 0.86, a = i * 1.7; P.add(cyl(0.33, 0.33, 0.07, 26), 0xa8803f, IN(0.25, 0.4), [x, 3.9, zb + 0.08, Math.PI / 2]); P.add(cyl(0.28, 0.28, 0.02, 26), 0xe6dcc4, IN(0.4), [x, 3.9, zb + 0.125, Math.PI / 2]); P.add(cbox(0.02, 0.2, 0.01, 0.003), 0x2b2320, plastic, [x + Math.sin(a) * 0.09, 3.9 + Math.cos(a) * 0.09, zb + 0.14, 0, 0, -a]); P.add(cbox(0.025, 0.13, 0.01, 0.003), 0x2b2320, plastic, [x + Math.sin(a * 2.3) * 0.06, 3.9 + Math.cos(a * 2.3) * 0.06, zb + 0.142, 0, 0, -a * 2.3]) }
  // reception
  P.add(cbox(3.3, 1.02, 0.7, 0.05), 0x6a3a26, IN(0.18, 0.4), [-3.2, 0.55, -2.7]); P.add(cbox(3.5, 0.08, 0.86, 0.03), 0xd8cbb4, IN(0.25, 0.2), [-3.2, 1.1, -2.7]); for (let i = 0; i < 9; i++) P.add(cbox(0.06, 0.86, 0.04, 0.012), 0xc79a4a, metal, [-4.72 + i * 0.38, 0.55, -2.34]); P.add(lathe([[0.075, 0], [0.075, 0.015], [0.06, 0.05], [0.02, 0.075], [0.012, 0.1]], 14), 0xd9a83f, metal, [-2.6, 1.14, -2.5]); P.add(cbox(0.4, 0.04, 0.3, 0.01), 0x8a2f3a, IN(0.2), [-3.6, 1.17, -2.6, 0, 0.2, 0]); pottedPlant(P, r, -4.55, 1.14, -2.7, 0.85, 0x3f8f8a, 0, IN(0.25))
  vendor(P, -3.1, 1.35, -3.25, { skin: 0xc98f62, body: 0x7a2f3a, hair: 0x2a1c18, apron: 0xd0a045 })
  // lift shaft behind the portal
  P.add(cbox(2.1, LB, 1.6, 0.04), 0x2f5f5a, IN(0.14, 0.3), [dx, LB / 2, -1.05]); for (let k = 0; k < 6; k++) P.add(cbox(2.14, 0.05, 1.64, 0.015), 0xc79a4a, metal, [dx, 3.3 + k * 1.15, -1.05])
  // chandeliers: brass rings with globes
  for (const [x, y, R, z] of [[-5.6, 7.3, 0.95, -2.2], [-0.4, 7.9, 0.75, -2.6], [6.0, 7.2, 0.8, -2.2]]) { P.add(cyl(0.02, 0.02, LB - y, 6), 0xa8803f, metal, [x, (LB + y) / 2, z]); P.add(torus(R, 0.035, 7, 34), 0xc79a4a, metal, [x, y, z, Math.PI / 2]); P.add(torus(R * 0.55, 0.03, 7, 26), 0xc79a4a, metal, [x, y - 0.5, z, Math.PI / 2]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; P.add(ball(0.13, 12, 9), 0xffdc98, [0.4, 0, 1.1, 0], [x + Math.cos(a) * R, y + 0.12, z + Math.sin(a) * R]); if (i % 3 === 0) P.add(cyl(0.01, 0.01, R * 1.1, 4), 0xa8803f, metal, [x + Math.cos(a) * R / 2, y + 0.24, z + Math.sin(a) * R / 2, Math.sin(a) * 1.1, 0, -Math.cos(a) * -1.1]) } for (let i = 0; i < 5; i++) P.add(ball(0.11, 12, 9), 0xffdc98, [0.4, 0, 1.1, 0], [x + Math.cos(i * 1.257) * R * 0.55, y - 0.4, z + Math.sin(i * 1.257) * R * 0.55]) }
  // palms, armchairs, a rug, luggage
  const palm = (x, z, s) => { P.add(lathe([[0, 0], [0.24, 0], [0.33, 0.5], [0.36, 0.5], [0.36, 0.58], [0.3, 0.58], [0.28, 0.5], [0, 0.5]], 20), 0xc79a4a, [0.35, 0.5, 0.05, 0.1], [x, 0.04, z, 0, 0, 0, s]); P.add(tube([[x, 0.5 * s, z], [x + 0.08 * s, 1.4 * s, z], [x - 0.02 * s, 2.2 * s, z]], 0.065 * s, 14, 8), 0x7a5a3c, IN(0.12), [0, 0, 0]); for (let i = 0; i < 11; i++) { const a = i * 2.4, l = (1.0 + 0.3 * (i % 3)) * s, up = 0.75 - (i % 3) * 0.32, n = 7, pos = [], nor = [], id = []; for (let k = 0; k <= n; k++) { const t = k / n, d = t * l, h = up * d - 0.72 * d * d / s, w = 0.17 * s * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * (k % 2 ? 1 : 0.72); for (const e of [-1, 0, 1]) { pos.push(Math.cos(a) * d - Math.sin(a) * w * e, h - Math.abs(e) * w * 0.55, Math.sin(a) * d + Math.cos(a) * w * e); nor.push(0, 1, 0) } if (k) { const o = k * 3; for (const e of [0, 1]) id.push(o - 3 + e, o - 2 + e, o + e, o - 2 + e, o + 1 + e, o + e, o - 3 + e, o + e, o - 2 + e, o - 2 + e, o + e, o + 1 + e) } } P.add(geom(pos, nor, id), i % 2 ? 0x3f8f4a : 0x5fae58, [0.55, 0, 0.12, 0.1], [x - 0.02 * s, 2.2 * s, z]) } }
  palm(-6.2, -1.45, 1.2); palm(-0.9, -1.35, 1.1); palm(6.25, -1.45, 1.2); palm(0.9, -3.7, 1.5)
  const chair = (x, z, ry, c) => onWall(P, x, 0.04, z, ry, () => { P.add(cbox(0.86, 0.3, 0.8, 0.09), c, IN(0.18, 0.8), [0, 0.34, 0]); P.add(cbox(0.86, 0.72, 0.2, 0.09), c, IN(0.18, 0.8), [0, 0.72, -0.34, -0.1]); for (const s of [-1, 1]) { P.add(cbox(0.18, 0.4, 0.8, 0.08), c, IN(0.18, 0.8), [s * 0.44, 0.55, 0]); for (const e of [-0.3, 0.3]) P.add(cyl(0.02, 0.03, 0.2, 7), 0xc79a4a, metal, [s * 0.36, 0.1, e]) } })
  chair(-6.3, -2.6, 0.5, 0xb8402f); chair(-0.2, -1.9, -0.35, 0xc9863a); chair(6.7, -3.0, -0.6, 0xb8402f); P.add(cyl(0.3, 0.3, 0.04, 20), 0xd8cbb4, IN(0.2, 0.2), [-5.0, 0.56, -1.5]); P.add(cyl(0.03, 0.12, 0.5, 10), 0xc79a4a, metal, [-5.0, 0.3, -1.5]); P.add(cbox(0.22, 0.02, 0.3, 0.005), 0xd9604a, IN(0.2), [-5.02, 0.59, -1.5, 0, 0.4, 0])
  cat3d(P, 6.65, 0.52, -2.92, -0.5, 0xb8b0a4, 1.1, false)
  // the regular guest
  onWall(P, 5.0, 0.04, -2.35, -0.45, () => {
    const Y = 0xe0a63c, S = 0xa8502c, F = [0.8, 0, 0.16, 0.2]
    P.add(ball(0.72, 20, 14), Y, F, [0, 2.35, -0.25, 0, 0, 0, [0.78, 0.8, 1.15]]); for (const x of [-0.34, 0.34]) for (const z of [-0.8, 0.3]) { P.add(tube([[x, 2.1, z], [x * 1.05, 1.1, z + 0.03], [x, 0.16, z]], 0.115, 10, 9), Y, F); P.add(cyl(0.12, 0.15, 0.16, 10), 0x5a3424, F, [x, 0.08, z]); P.add(ball(0.13, 8, 6), Y, F, [x, 1.1, z + 0.02]) }
    P.add(tube([[0, 2.5, 0.35], [0, 3.4, 0.72], [0, 4.6, 0.95], [0.02, 5.7, 1.05], [0, 6.35, 1.12]], 0.235, 26, 14), Y, F); P.add(tube([[0, 2.9, 0.38], [0, 3.6, 0.58], [0, 4.6, 0.74], [0.02, 5.7, 0.84], [0, 6.5, 0.9]], 0.06, 22, 6), 0x7a3424, F)
    for (let i = 0; i < 26; i++) { const t = i / 26, a = i * 2.4, y = 2.9 + t * 3.3, zc = 0.5 + 0.62 * Math.min(1, t * 1.6); P.add(ball(0.12, 7, 5), S, F, [Math.cos(a) * 0.205, y, zc + Math.sin(a) * 0.2 + 0.03, 0, -a, 0, [0.35, 1.2, 1]]) } for (let i = 0; i < 18; i++) { const a = i * 2.4, v = (i % 5) / 5 - 0.4; P.add(ball(0.16, 7, 5), S, F, [Math.cos(a) * 0.52, 2.35 + v * 0.75, -0.25 + Math.sin(a) * 0.76, 0, -a, 0, [0.3, 1, 1]]) }
    P.add(ball(0.33, 18, 12), Y, F, [0, 6.6, 1.2, 0.35, 0, 0, [0.85, 0.9, 1.15]]); P.add(ball(0.23, 16, 12), 0xe8c79a, F, [0, 6.44, 1.62, 0.35, 0, 0, [0.95, 0.8, 1.2]]); for (const s of [-1, 1]) { P.add(ball(0.055, 10, 8), 0x1c1722, glaze, [s * 0.25, 6.72, 1.4]); P.add(ball(0.14, 10, 7), Y, F, [s * 0.4, 6.72, 1.05, 0, 0, s * 0.35, [1.3, 0.5, 0.35]]); P.add(cyl(0.035, 0.045, 0.3, 7), Y, F, [s * 0.13, 6.98, 1.1]); P.add(ball(0.065, 8, 6), 0x7a3424, F, [s * 0.13, 7.15, 1.1]); P.add(ball(0.02, 6, 5), 0x3a2418, F, [s * 0.09, 6.5, 1.88]) } P.add(torus(0.13, 0.014, 5, 14, Math.PI), 0x3a2418, F, [0, 6.42, 1.83, 0.3, 0, Math.PI])
    P.add(cyl(0.19, 0.19, 0.2, 18), 0xb8402f, cloth, [0, 7.0, 1.24, 0.1]); P.add(cyl(0.205, 0.205, 0.05, 18), 0xd0a045, metal, [0, 6.94, 1.24, 0.1])      // a bellboy's cap: guest or staff, nobody asked
    P.add(torus(0.25, 0.05, 7, 18), 0x2f5f9f, cloth, [0, 5.95, 1.07, Math.PI / 2 + 0.15]); P.add(cbox(0.2, 0.2, 0.06, 0.03), 0x2f5f9f, cloth, [0, 5.88, 1.34, 0.2, 0, 0.78])
  })
  onWall(P, 3.95, 0.04, -3.3, 0.3, () => { P.add(cbox(1.1, 0.06, 0.6, 0.02), 0x8a2f3a, IN(0.2), [0, 0.22, 0]); for (const s of [-1, 1]) { P.add(tube([[s * 0.5, 0.25, -0.25], [s * 0.5, 1.6, -0.25], [0, 1.9, 0], [0, 1.9, 0]], 0.022, 16, 6), 0xd0a045, metal); P.add(cyl(0.08, 0.08, 0.05, 12), 0x23242c, plastic, [s * 0.45, 0.1, 0.24, Math.PI / 2]) } for (const [x, y, w, h, c] of [[-0.05, 0.5, 0.95, 0.5, 0x7a5a3c], [-0.12, 0.93, 0.7, 0.34, 0x2f6f74], [0.05, 1.22, 0.5, 0.24, 0xc9963a]]) { P.add(cbox(w, h, 0.42, 0.05), c, IN(0.22, 0.6), [x, y, 0]); for (const k of [-0.3, 0.3]) P.add(cbox(0.05, h + 0.01, 0.43, 0.01), 0x3a2418, IN(0.15), [x + k * w, y, 0]) } })
  // ---- glass front: bronze frame, slim concrete columns, letters over the door
  const cols = [-7.5, -5, -2.5, 0, 5.05, 7.5], glass = []
  for (const x of cols) { P.add(cbox(0.42, LB - 0.55, 0.42, 0.05), 0x9a8f86, stone, [x, (LB - 0.55) / 2 + 0.05, 0.02]); P.add(cbox(0.56, 0.3, 0.52, 0.04), 0x7f766e, stone, [x, 0.15, 0.02]); P.add(cbox(0.54, 0.16, 0.5, 0.04), 0x8a8078, stone, [x, LB - 0.55, 0.02]) }
  P.add(cbox(MURAL.w, 0.62, 0.3, 0.03), 0x2f2a30, bronze, [0, LB - 0.12, -0.02]); P.add(cbox(MURAL.w - 0.1, 0.05, 0.05, 0.012), 0xc79a4a, metal, [0, LB - 0.36, 0.14]); T.add('HOTEL', 3.4, 3.4 * 300 / 1100, dx, 4.12, 0.2, { depth: 0.09, side: '#6a3a1c', glow: 1.5 }); P.add(cbox(3.9, 0.9, 0.16, 0.03), 0x7a2f3a, paint, [dx, 4.12, 0.1])
  for (let i = 0; i < 26; i++) { const t = i / 26 * 4, s = Math.floor(t), f = t - s, e = [[f, 0], [1, f], [1 - f, 1], [0, 1 - f]][s]; P.add(ball(0.035, 8, 6), 0xffdc98, lamp, [dx - 1.86 + e[0] * 3.72, 3.74 + e[1] * 0.78, 0.2]) }
  for (let i = 0; i < cols.length - 1; i++) { const a = cols[i] + 0.2, b = cols[i + 1] - 0.2, door = a < dx && b > dx; for (const y of [3.35, 6.3]) P.add(cbox(b - a, 0.12, 0.14, 0.02), 0x4a3a34, bronze, [(a + b) / 2, y, -0.12]); P.add(cbox(b - a, 0.16, 0.16, 0.02), 0x4a3a34, bronze, [(a + b) / 2, 0.1, -0.12]); const n = door ? 4 : 2; for (let k = 1; k < n; k++) P.add(cbox(0.08, LB - (door ? 3.4 : 0.4), 0.12, 0.02), 0x4a3a34, bronze, [a + (b - a) * k / n, (LB + (door ? 3.4 : 0)) / 2 - 0.2, -0.12]); if (door) { glass.push([a, b, 3.4, LB - 0.4, -0.12], [a, dx - 1.15, 0.18, 3.3, -0.12], [dx + 1.15, b, 0.18, 3.3, -0.12]) } else glass.push([a, b, 0.18, LB - 0.4, -0.12]) }
  glass.push([x0, cols[0] - 0.2, 0.18, LB - 0.4, -0.12]); paneGlass(glass, group)
  for (const x of [-6.25, -3.75]) for (const s of [-1, 1]) { P.add(lathe([[0, 0], [0.2, 0], [0.26, 0.42], [0.29, 0.42], [0.29, 0.48], [0.24, 0.48], [0.22, 0.4], [0, 0.4]], 18), 0x3a3034, bronze, [x + s * 0.5, 0, 0.1]); P.add(ball(0.27, 14, 10), s > 0 ? 0x3f7f46 : 0x4a8f4c, leaf, [x + s * 0.5, 0.72, 0.1]); P.add(ball(0.18, 12, 9), 0x4f9450, leaf, [x + s * 0.5, 1.1, 0.1]) }
}
