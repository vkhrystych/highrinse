import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Batch, SURF, cbox, geom, profile, cyl, ball, torus, caps, tube, sag, lathe, plane } from './facade-kit.js'
import { glassMaterial, glassGeometry, sashMaterial } from './facade.js'
import { brickMaterial } from './facade-wall.js'
import { SCENES } from './facade-rooms.js'
import { cat3d } from './facade-shops.js'
import { rng } from '../core/util.js'

const M = (geo, m, parent, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o }
const { stone, paint, plastic, metal, rust, cloth, food, glaze, leaf, lamp } = SURF

/** Flat rectangles facing an axis: [x0, x1, y0, y1, z] on the front, or any four corners with a normal. */
export function quads(list) {
  const p = [], n = [], i = []
  for (const [a, b, c, d, N] of list) { const o = p.length / 3; p.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) n.push(...N); i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  return geom(p, n, i)
}
const front = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1]]
export { front }

const STONE = [0xc4b498, 0xb9a88c, 0xcdbea3, 0xbeaf96]
const CLAY = [0x97503c, 0xa85a40, 0x84463a, 0xb06a4c, 0x9c5440, 0x74403c]
const LEDGE = [[-0.03, -0.12], [0.045, -0.12], [0.05, -0.085], [0.085, -0.075], [0.095, -0.045], [0.12, -0.02], [0.15, -0.01], [0.155, 0.055], [0.14, 0.075], [-0.03, 0.12]]
const SILL = [[-0.17, -0.07], [0.15, -0.07], [0.155, -0.045], [0.2, -0.035], [0.235, -0.02], [0.24, 0.03], [0.225, 0.045], [-0.17, 0.07]]

/** Brick tenement: walls, stone trims, joinery, glass and everything bolted on by the tenants. */
export function tenement(B, { ww, wh, cells, extras, P }) {
  const { L, group } = B, { W, H, D, floors, floorH, base, strips } = L, r = rng(L.seed + 400), G = 0.11, hw = ww / 2 + G, hh = wh / 2 + G

  // ---- brickwork with real openings and reveals
  const q = [], xs = [-W / 2, ...strips.flatMap((x) => [x - hw, x + hw]), W / 2], cy = (f) => base + f * floorH + 1.75, back = -0.3
  for (let i = 0; i < xs.length; i += 2) q.push(front(xs[i], xs[i + 1], base - 0.4, H, 0))
  for (const x of strips) for (let f = 0; f <= floors; f++) q.push(front(x - hw, x + hw, f ? cy(f - 1) + hh : base - 0.4, f === floors ? H : cy(f) - hh, 0))
  for (const x of strips) for (let f = 0; f < floors; f++) {
    const y0 = cy(f) - hh, y1 = cy(f) + hh, a = x - hw, b = x + hw
    q.push([[a, y0, 0], [a, y0, back], [a, y1, back], [a, y1, 0], [1, 0, 0]], [[b, y0, back], [b, y0, 0], [b, y1, 0], [b, y1, back], [-1, 0, 0]], [[a, y1, back], [b, y1, back], [b, y1, 0], [a, y1, 0], [0, -1, 0]], [[a, y0, 0], [b, y0, 0], [b, y0, back], [a, y0, back], [0, 1, 0]])
  }
  const X = W / 2
  q.push([[X, 0, 0], [X, 0, -D], [X, H, -D], [X, H, 0], [1, 0, 0]], [[-X, 0, -D], [-X, 0, 0], [-X, H, 0], [-X, H, -D], [-1, 0, 0]], [[X, 0, -D], [-X, 0, -D], [-X, H, -D], [X, H, -D], [0, 0, -1]])
  const brick = brickMaterial(L); brick.shadowSide = THREE.DoubleSide
  M(quads(q), brick, group)

  // ---- stone: ledges in blocks, quoins around the corners, crown
  const run = (pts, x0, x1, y, z, bl, s = 1) => { const n = Math.max(1, Math.round((x1 - x0) / bl)), l = (x1 - x0) / n; for (let i = 0; i < n; i++) P.add(profile(pts, l - 0.012), r.pick(STONE), stone, [x0 + l * (i + 0.5), y + r.range(-0.003, 0.003), z, 0, 0, 0, s]) }
  const side = (pts, y, bl) => { for (const s of [-1, 1]) { const n = Math.round(D / bl), l = D / n; for (let i = 0; i < n; i++) P.add(profile(pts, l - 0.012), r.pick(STONE), stone, [s * X, y, -l * (i + 0.5), 0, s * Math.PI / 2, 0]) } }
  for (let f = 1; f <= floors; f++) { const y = base + f * floorH + (f === floors ? 0 : 0.12); run(LEDGE, -X - 0.155, X + 0.155, y, 0, 2.05); side(LEDGE, y - 0.004, 2.1) }
  for (const sx of [-1, 1]) for (const back_ of [0, 1]) for (let y = base + 0.36, k = 0; y < H - 0.35; y += 0.55, k++) { const a = k % 2 ? 0.8 : 0.5, b = k % 2 ? 0.5 : 0.8, o = 0.075; if (back_ && k % 2) continue; P.add(cbox(a + o, 0.525, b + o, 0.035), r.pick(STONE), stone, [sx * (X - (a - o) / 2), y, back_ ? -D + (b - o) / 2 : -(b - o) / 2, 0, r.range(-0.004, 0.004), 0]) }
  // crown under the parapet: dentils and corbels
  const top = base + floors * floorH
  for (let i = 0; i < 74; i++) P.add(cbox(0.13, 0.15, 0.08, 0.012), r.pick(STONE), stone, [-X + 0.85 + i * (W - 1.7) / 73, top - 0.205, 0.012])
  for (const x of [-2.7, 2.7, -7.72, 7.72]) for (const d of [-0.42, 0.42]) { if (Math.abs(x) > 5 && d * Math.sign(x) > 0) continue; P.add(profile([[-0.02, -0.42], [0.03, -0.40], [0.05, -0.28], [0.10, -0.2], [0.13, -0.08], [0.135, 0], [-0.02, 0]], 0.2), r.pick(STONE), stone, [x + d, top - 0.125, 0]) }

  // ---- windows: sills, flat brick arches with keystones
  for (const [i, c] of cells.entries()) {
    const f = i % floors, sy = c.y - wh / 2 - 0.07
    P.add(profile(SILL, ww + 0.5), STONE[i % 4], stone, [c.x, sy, 0])
    for (const s of [-1, 1]) P.add(profile([[-0.02, -0.2], [0.02, -0.19], [0.05, -0.1], [0.12, -0.03], [0.125, 0], [-0.02, 0]], 0.16), STONE[(i + 1) % 4], stone, [c.x + s * 1.72, sy - 0.07, 0])
    const n = 21, w = (ww + 0.62) / n, y0 = c.y + hh
    P.add(cbox(ww + 0.62, 0.36, 0.03, 0.005), 0x8f765a, stone, [c.x, y0 + 0.17, 0])
    for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) / ((n - 1) / 2), key = k === (n - 1) / 2; if (key) continue; const h = 0.36 + 0.05 * (1 - u * u), g = cbox(w - 0.012, h, 0.06, 0.014), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (1 + 0.10 * p.getY(j) / h) + (p.getY(j) + h / 2) * u * 0.17); P.add(g, r.pick(CLAY), stone, [c.x + u * (ww + 0.62 - w) / 2 * 0.97, y0 + h / 2 - 0.005, 0.005 + r.range(-0.004, 0.006)]) }
    { const g = cbox(0.3, 0.5, 0.1, 0.03), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (0.86 + 0.5 * (p.getY(j) + 0.25))); P.add(g, STONE[f % 4], stone, [c.x, y0 + 0.235, 0.008]) }
  }
  // glazed tiles on the piers, the owner's one extravagance
  const TILE = [0x2f7f7c, 0xc9963a, 0x33658c, 0xa8493a]
  for (const px of [-2.7, 2.7]) for (let f = px > 0 ? 1 : 0; f < floors; f += 2) { const y = cy(f) + 0.05, c = TILE[(f >> 1) % 4]; P.add(cbox(0.70, 0.70, 0.07, 0.02), STONE[f % 4], stone, [px, y, 0, 0, 0, Math.PI / 4]); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(cbox(0.262, 0.262, 0.05, 0.02), c, glaze, [px + (a - b) * 0.136 * Math.SQRT1_2, y + (a + b) * 0.136 * Math.SQRT1_2, 0.022, r.range(-0.03, 0.03), r.range(-0.03, 0.03), Math.PI / 4]); P.add(ball(0.075, 12, 8), 0xe9d9b0, glaze, [px, y, 0.045, 0, 0, 0, [1, 1, 0.35]]) }

  // ---- joinery: takes grime and soap together with the glass
  const J = new Batch(), COL = [0x2c6a62, 0x2c6a62, 0x2c6a62, 0x2c6a62, 0xd9d2c2, 0x2c6a62, 0x2c6a62, 0x9a3f35, 0x2c6a62, 0x2c6a62, 0xd9d2c2, 0x2c6a62, 0x3a5f8f]
  const panes = []
  cells.forEach((c, i) => {
    const f = i % floors, col = COL[(i * 5 + 3) % COL.length], sf = [0.5, c.x, c.y, 1], a = (w, h, d, x, y, z, k = 0.014) => J.add(cbox(w, h, d, k), col, sf, [c.x + x, c.y + y, z])
    const kind = (f + c.strip) % 3, mx = kind === 1 ? 0.93 : 0.62, ty = kind === 2 ? 99 : 0.48
    for (const s of [-1, 1]) { a(0.14, wh + 0.26, 0.2, s * (ww / 2 + 0.05), 0, -0.15, 0.025); a(ww + 0.26, 0.14, 0.2, 0, s * (wh / 2 + 0.05), -0.15, 0.025); a(0.10, wh, 0.11, s * mx, 0, -0.145, 0.02); a(0.03, wh, 0.03, s * mx, 0, -0.088, 0.01) }
    if (ty < 9) a(ww, 0.09, 0.10, 0, ty, -0.146, 0.02)
    // sashes inside every bay
    const bx = [-ww / 2, -mx, mx, ww / 2], by = ty < 9 ? [-wh / 2, ty, wh / 2] : [-wh / 2, wh / 2], t = 0.055
    for (let u = 0; u < 3; u++) for (let v = 0; v < by.length - 1; v++) { const x0 = bx[u] + 0.02, x1 = bx[u + 1] - 0.02, y0 = by[v] + 0.02, y1 = by[v + 1] - 0.02, z = -0.158; for (const x of [x0 + t / 2 + 0.02, x1 - t / 2 - 0.02]) a(t, y1 - y0, 0.05, x, (y0 + y1) / 2, z, 0.012); for (const y of [y0 + t / 2 + 0.015, y1 - t / 2 - 0.015]) a(x1 - x0, t, 0.046, (x0 + x1) / 2, y, z, 0.012)
      if (u !== 1 && !v) { const hx = u ? mx + 0.1 : -mx - 0.1; J.add(cbox(0.035, 0.05, 0.04, 0.01), 0xc79a4a, sf, [c.x + hx, c.y - 0.12, -0.125]); J.add(cbox(0.022, 0.15, 0.022, 0.008), 0xc79a4a, sf, [c.x + hx, c.y - 0.17, -0.105]) } }
    const S = SCENES[(i * 7 + 2) % SCENES.length], m = r.chance(0.5) ? 1 : -1, fl = (s) => (s && s[0] ? [s[0], s[1] * m + r.range(-0.12, 0.12)] : s), open = S[6] === 3 ? r.range(0.12, 0.42) : r.range(0.34, 0.62)
    panes.push({ x: c.x, y: c.y, z: -0.17, w: ww, h: wh, seed: (i * 1.37 + L.seed) % 40, grime: (i * 4 + c.strip * 2) % 15, sc: [fl(S[2]), fl(S[3]), fl(S[4]), fl(S[5])], curtain: [S[6], open], mull: [mx, ty], col: S[0], pat: S[1] })
  })
  M(glassGeometry(panes), glassMaterial(B.mask, B.maskTex, L.env), group, false)
  J.build(sashMaterial(B.mask, B.maskTex), group)

  for (const e of extras) (e.kind === 'ac' ? acUnit : flowerBox)(P, e.x, e.y, e.seed)
}

export function acUnit(P, x, y, seed) {
  const r = rng(seed + 60), c = 0xbdb8aa, y0 = y
  P.add(cbox(1.02, 0.60, 0.40, 0.05), c, plastic, [x, y0, 0.31]); P.add(cbox(0.98, 0.05, 0.42, 0.02), 0xa8a396, plastic, [x, y0 + 0.285, 0.315]); P.add(cbox(1.0, 0.05, 0.38, 0.015), 0x8d897e, plastic, [x, y0 - 0.285, 0.31])
  // fan: dark well, blades, guard rings
  const fx = x - 0.18, z = 0.512
  P.add(cyl(0.245, 0.245, 0.02, 28), 0x23262e, plastic, [fx, y0, z, Math.PI / 2]); for (let i = 0; i < 5; i++) P.add(cbox(0.2, 0.085, 0.012, 0.004), 0x6a7078, plastic, [fx + Math.cos(i * 1.2566 + seed) * 0.11, y0 + Math.sin(i * 1.2566 + seed) * 0.11, z + 0.012, 0.35, 0, i * 1.2566 + seed])
  for (const q of [0.25, 0.195, 0.14, 0.085]) P.add(torus(q, q > 0.24 ? 0.018 : 0.006, 6, 28), 0xcac5b7, plastic, [fx, y0, z + 0.022]); for (let i = 0; i < 6; i++) P.add(cbox(0.49, 0.009, 0.009, 0.003), 0xcac5b7, plastic, [fx, y0, z + 0.024, 0, 0, i * Math.PI / 6]); P.add(cyl(0.045, 0.05, 0.02, 14), 0xc94f3a, plastic, [fx, y0, z + 0.03, Math.PI / 2])
  for (let i = 0; i < 9; i++) P.add(cbox(0.25, 0.02, 0.02, 0.006), 0x9b978b, plastic, [x + 0.31, y0 + 0.02 + i * 0.03, z, 0.5]); P.add(cbox(0.2, 0.07, 0.008, 0.003), 0x2f6f9f, plastic, [x + 0.31, y0 - 0.1, z]); P.add(cbox(0.09, 0.06, 0.006, 0.002), 0xe8c23a, plastic, [x + 0.37, y0 - 0.2, z, 0, 0, 0.12])
  for (const s of [-0.36, 0.36]) { P.add(cbox(0.05, 0.06, 0.5, 0.01), 0x5d5f66, rust, [x + s, y0 - 0.33, 0.27]); P.add(cbox(0.05, 0.3, 0.03, 0.01), 0x5d5f66, rust, [x + s, y0 - 0.44, 0.02]); P.add(cyl(0.012, 0.012, 0.46, 6), 0x5d5f66, rust, [x + s, y0 - 0.45, 0.2, -0.95]) }
  const s = r.chance(0.5) ? 1 : -1; P.add(tube([[x + s * 0.5, y0 - 0.12, 0.2], [x + s * 0.62, y0 - 0.12, 0.17], [x + s * 0.68, y0 - 0.02, 0.06], [x + s * 0.68, y0 + 0.2, 0.04]], 0.032, 16, 8), 0xd8d4c8, cloth); P.add(tube([[x - s * 0.4, y0 - 0.3, 0.36], [x - s * 0.42, y0 - 0.44, 0.34], [x - s * 0.41, y0 - 0.62, 0.3]], 0.014, 10, 6), 0x6f8f9a, plastic)
}

const PETAL = [0xd8324f, 0xe8607f, 0xf0b030, 0xe9e0d0, 0xc84a9a]
function flowerBox(P, x, y, seed) {
  const r = rng(seed + 90)
  P.add(profile([[0.08, -0.17], [0.30, -0.17], [0.36, 0.10], [0.375, 0.10], [0.375, 0.15], [0.05, 0.15], [0.05, 0.10]], 1.5, { closed: true }), 0xa04e30, stone, [x, y + 0.12, 0]); P.add(cbox(1.42, 0.03, 0.26, 0.01), 0x3b2a20, stone, [x, y + 0.255, 0.21]); for (let i = 0; i < 5; i++) P.add(torus(0.07, 0.012, 5, 14), 0xbf6b45, stone, [x - 0.56 + i * 0.28, y + 0.09, 0.335, -0.2])
  for (const s of [-0.5, 0.5]) P.add(tube([[x + s, y + 0.29, 0.02], [x + s, y + 0.3, 0.385], [x + s, y - 0.02, 0.34], [x + s, y - 0.1, 0.02]], 0.013, 14, 5), 0x33363d, metal)
  blooms(P, r, x, y + 0.27, 0.21, 0.68, 0.13, 30, 12); ivy(P, r, x, y + 0.24, 0.36, 0.7, 8, 0.45)
}
/** Leafy cushion with flower heads. */
export function blooms(P, r, x, y, z, rx, rz, leaves, flowers, pal = PETAL, s = 1) {
  for (let i = 0; i < leaves; i++) P.add(leafGeo(0.13 * s), r.pick([0x3f7d3a, 0x55983f, 0x2f6b3a, 0x6aa84a]), leaf, [x + r.range(-rx, rx), y + r.range(-0.02, 0.10) * s, z + r.range(-rz, rz), r.range(-1.1, 0.5), r() * 6, r.range(-0.6, 0.6)], 0.25)
  const c0 = r.pick(pal)
  for (let i = 0; i < flowers; i++) { const c = r.chance(0.7) ? c0 : r.pick(pal), X = x + r.range(-rx, rx) * 0.95, Y = y + r.range(0.09, 0.2) * s, Z = z + r.range(-rz, rz * 1.2); for (let k = 0; k < 5; k++) P.add(new THREE.SphereGeometry(0.036 * s, 6, 4), c, cloth, [X + Math.cos(k * 1.2566) * 0.036 * s, Y + Math.sin(k * 1.2566) * 0.036 * s, Z, 0, 0, 0, [1, 1, 0.55]]); P.add(new THREE.SphereGeometry(0.02 * s, 6, 4), 0xf2c94c, cloth, [X, Y, Z + 0.018 * s]) }
}
/** Folded leaf, 4 triangles. */
function leafGeo(l) { const w = l * 0.36, p = [0, 0, 0, -w, l * 0.5, 0, 0, l * 0.5, -w * 0.45, w, l * 0.5, 0, 0, l, l * 0.12], n = [0, 0.3, 1, -0.5, 0.4, 0.75, 0, 0.4, 0.9, 0.5, 0.4, 0.75, 0, 0.6, 0.8]; return geom(p, n, [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4, 0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) }
export function ivy(P, r, x, y, z, rx, n, len) { for (let i = 0; i < n; i++) { let X = x + r.range(-rx, rx), Y = y; const l = len * r.range(0.4, 1); for (let d = 0; d < l; d += 0.055) { Y -= 0.055; X += r.range(-0.02, 0.02); P.add(leafGeo(0.085), r.pick([0x4a8a3f, 0x6aa84a, 0x3f7d3a]), leaf, [X, Y, z + r.range(-0.01, 0.02), r.range(-0.4, 0.2), r.range(-0.7, 0.7), Math.PI + r.range(-0.9, 0.9)]) } } }

/** Work in a wall's own space: x along the wall, y up, z out of it. */
export function onWall(P, x, y, z, ry, f) { const b = P.base; P.base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); f(); P.base = b }
export function dish(P, x, y, z, s, a) {
  P.add(cyl(0.02, 0.02, 0.2, 7), 0x6a7078, metal, [x, y, z + 0.09, Math.PI / 2]); P.add(cyl(0.018, 0.018, 0.16, 7), 0x6a7078, metal, [x, y + 0.06, z + 0.18])
  const c = Math.cos(a), k = Math.sin(a), g = new THREE.SphereGeometry(0.42 * s, 24, 6, 0, 7, 0, 0.72), h = new THREE.SphereGeometry(0.43 * s, 24, 6, 0, 7, 0, 0.72); const im = g.index.array; for (let i = 0; i < im.length; i += 3) { const t = im[i]; im[i] = im[i + 1]; im[i + 1] = t } g.attributes.normal.array.forEach((v, i, q) => (q[i] = -v))
  for (const q of [g, h]) P.add(q.translate(0, -0.42 * s, 0).rotateX(-Math.PI / 2 + 0.25).rotateY(a), 0xb9b4a6, plastic, [x + k * 0.05, y + 0.12, z + 0.2])
  P.add(tube([[x, y - 0.1 * s, z + 0.24], [x + k * 0.3 * s, y + 0.03 * s, z + 0.2 + c * 0.32 * s]], 0.008, 2, 5), 0x6a7078, metal); P.add(caps(0.022, 0.05, 4, 8), 0xd9d4c4, plastic, [x + k * 0.3 * s, y + 0.05 * s, z + 0.2 + c * 0.32 * s, 1.2, a, 0])
}
function pipeRun(P, pts, r, col) { P.add(tube(pts, r, pts.length * 10, 10), col, rust); }
const downpipe = (P, x, z, y0, y1, step = 3.3, off = 0, col = 0x6f6a5c) => { P.add(cyl(0.055, 0.055, y1 - y0, 12), col, rust, [x, (y0 + y1) / 2, z]); for (let y = y0 + off + 0.2; y < y1; y += step) { P.add(cyl(0.068, 0.068, 0.09, 12), col, rust, [x, y, z]); P.add(cbox(0.17, 0.035, 0.03, 0.008), 0x4d4a44, metal, [x, y - 0.3, z - 0.045]); P.add(cbox(0.03, 0.03, Math.max(0.05, z - 0.02), 0.006), 0x4d4a44, metal, [x, y - 0.3, z / 2]) } }
/** One thing on a washing line; wavy little sheets, visible from both sides. */
function washing(P, w, h, col, t, wave = 0.05, cut = null) {
  for (const f of [1, -1]) { const g = new THREE.PlaneGeometry(w, h, 6, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w, v = 0.5 - p.getY(i) / h; let X = p.getX(i); if (cut) X *= cut(v); p.setXYZ(i, X, p.getY(i) - h / 2, Math.sin(u * 7 + t[0] * 5) * wave * v + v * v * 0.12 + f * 0.002) } g.computeVertexNormals(); if (f < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q } g.attributes.normal.array.forEach((v, i, q) => (q[i] = -v)) } P.add(g, col, cloth, t) }
}

/** Everything people added over the years, kept off the working strips. */
export function life(B, P) {
  const { L, group } = B, { W, H, D, floors, floorH, base } = L, X = W / 2, r = rng(L.seed + 1200), T = B.prints
  // front: downpipe on the left pier, cables and dishes on the right one
  downpipe(P, -7.86, 0.215, base + 0.75, H - 0.72, floorH, 0.6); P.add(lathe([[0.05, -0.16], [0.07, -0.14], [0.15, 0.06], [0.16, 0.14], [0.13, 0.14], [0.12, 0.06]], 4), 0x6f6a5c, rust, [-7.86, H - 0.62, 0.2, 0, Math.PI / 4]); P.add(tube([[-7.86, H - 0.3, -0.1], [-7.86, H - 0.4, 0.14], [-7.86, H - 0.52, 0.2]], 0.05, 12, 9), 0x6f6a5c, rust)
  P.add(tube([[-7.86, base + 0.8, 0.215], [-7.88, base + 0.62, 0.26], [-8.2, base + 0.42, 0.33], [-8.84, base + 0.18, 0.34], [-8.9, base - 0.1, 0.33], [-8.9, base - 0.45, 0.17], [-8.9, base - 0.8, 0.15]], 0.055, 44, 10), 0x6f6a5c, rust); downpipe(P, -8.9, 0.15, 0.25, base - 0.75, 1.6, 0.4); P.add(tube([[-8.9, 0.3, 0.15], [-8.9, 0.16, 0.18], [-8.9, 0.09, 0.34]], 0.055, 10, 10), 0x6f6a5c, rust)
  for (const [k, c, o] of [[0, 0x26282f, 0], [1, 0x3a3c42, 0.045], [2, 0xb9b09a, 0.085]]) { const p = []; for (let f = floors; f >= 1; f--) { const y = base + f * floorH; p.push([7.72 + o, y + 0.3, 0.03], [7.72 + o, y + 0.13, 0.185], [7.72 + o, y - 0.15, 0.03 + k * 0.006], [7.72 + o + r.range(-0.02, 0.03), y - 2.0, 0.02]) } P.add(tube(p, 0.012, p.length * 7, 5), c, plastic) }
  for (const [f, s, a, dx] of [[2, 0.72, 0.5, 0.18], [5, 0.62, 0.35, 0.2], [6, 0.75, 0.6, 0.16], [9, 0.7, 0.45, 0.2], [11, 0.6, 0.5, 0.2]]) { const y = base + f * floorH + 1.2; dish(P, 7.85 + dx * 0.5, y, 0, s, a); P.add(tube(sag([7.9, y - 0.05, 0.1], [7.45, y - 0.55, 0.0], 0.1), 0.009, 12, 5), 0x26282f, plastic) }
  // a cat that owns the ledge, a nest that owns the other one
  cat3d(P, 7.98, base + 8 * floorH + 0.245, 0.09, 0.5, 0x3a3646, 1.15); cat3d(P, -8.05 + 0.62, base + 4 * floorH + 0.24, 0.1, -0.2, 0xb8b0a4, 1.0, false)
  { const x = 2.72, y = base + 11 * floorH + 0.24, z = 0.09; for (let i = 0; i < 26; i++) { const a = r() * 6.283; P.add(cyl(0.006, 0.004, r.range(0.14, 0.26), 4), r.pick([0x7a5a38, 0x5f452c, 0x9a7a4c]), [0.9, 0, 0, 0.3], [x + Math.cos(a) * 0.12, y + 0.03 + r() * 0.07, z + Math.sin(a) * 0.075, Math.PI / 2 + r.range(-0.4, 0.4), 0, a + r.range(-0.5, 0.5)]) } P.add(torus(0.115, 0.035, 6, 16), 0x6f5234, [0.95, 0, 0, 1], [x, y + 0.05, z, Math.PI / 2, 0, 0, [1, 0.72, 1]]); for (const s of [-0.05, 0.02, 0.07]) { P.add(ball(0.038, 10, 8), 0x8a7f74, cloth, [x + s, y + 0.11, z + (s === 0.02 ? 0.03 : 0)]); for (const e of [-1, 1]) P.add(ball(0.008, 6, 5), 0x1c1722, glaze, [x + s + e * 0.017, y + 0.122, z + 0.033 + (s === 0.02 ? 0.03 : 0)]); P.add(new THREE.ConeGeometry(0.018, 0.05, 6), 0xf0a52f, food, [x + s, y + 0.155, z + 0.02 + (s === 0.02 ? 0.03 : 0), 0.3]) } }
  // vents with soot, a forgotten flag holder, tie plates
  for (const [x, f, o] of [[-2.7, 1, 0.1], [2.7, 4, 0.0], [-2.7, 7, 0.1], [2.7, 10, 0.05]]) { const y = base + f * floorH + 1.6 + o; P.add(cbox(0.34, 0.26, 0.05, 0.012), 0x8a8578, metal, [x + 0.3, y, 0.01]); for (let i = 0; i < 5; i++) P.add(cbox(0.27, 0.016, 0.035, 0.005), 0xa39e90, metal, [x + 0.3, y - 0.08 + i * 0.04, 0.034, 0.6]) }
  for (const x of [-8.0, 8.0]) for (const f of [1, 3, 5, 7, 9, 11]) if (x < 0 || f % 4 === 3) { const y = base + f * floorH + 2.35; for (const q of [-0.7, 0.7]) P.add(cbox(0.05, 0.62, 0.035, 0.012), 0x3f3a38, rust, [x + (x < 0 ? 0.36 : -0.3), y, 0.018, 0, 0, q]); P.add(cyl(0.05, 0.05, 0.05, 8), 0x4a4442, rust, [x + (x < 0 ? 0.36 : -0.3), y, 0.03, Math.PI / 2]) }

  // ---- gable ends
  const panes = [], S = [['#9ccdbf', 3, 'bath'], ['#e9b44c', 1, 'books'], ['#c56b5c', 0, 'telly'], ['#7db7c9', 3, 'monstera'], ['#e8a0a8', 4, 'fish'], ['#cfd8a8', 1, 'fridge']]
  const small = (sd, z, y, i, w = 1.0, h = 1.35, col = 0x2c6a62) => {
    const c = S[i % S.length]; panes.push({ x: sd * (X + 0.012), y, z, rot: sd * Math.PI / 2, w, h, seed: i * 2.3 + 3, sc: [i % 2 ? ['gallery', 0] : ['view', 0.1], [c[2], 0.1], [null, 0], i % 3 === 1 ? ['cacti', 0.1] : i % 3 === 2 ? ['catsleep', 0] : [null, 0]], curtain: [i % 4, 0.24], mull: [0.001, h * 0.18], col: c[0], pat: c[1] })
    onWall(P, sd * X, y, z, sd * Math.PI / 2, () => {
      for (const s of [-1, 1]) { P.add(cbox(0.10, h + 0.2, 0.09, 0.02), col, paint, [s * (w / 2 + 0.03), 0, 0.03]); P.add(cbox(w + 0.16, 0.10, 0.09, 0.02), col, paint, [0, s * (h / 2 + 0.03), 0.03]) } P.add(cbox(0.06, h, 0.05, 0.012), col, paint, [0, 0, 0.035]); P.add(cbox(w, 0.05, 0.05, 0.012), col, paint, [0, h * 0.18, 0.035])
      P.add(profile(SILL.map(([a, b]) => [a * 0.8, b]), w + 0.4), r.pick(STONE), stone, [0, -h / 2 - 0.12, 0]); const n = 9; for (let k = 0; k < n; k++) { const u = (k - 4) / 4; P.add(cbox((w + 0.4) / n - 0.01, 0.26, 0.05, 0.012), r.pick(CLAY), stone, [u * (w + 0.4 - 0.15) / 2, h / 2 + 0.23, 0.012, 0, 0, -u * 0.18]) }
      if (i % 3 === 0) { P.add(profile([[0.02, -0.1], [0.2, -0.1], [0.23, 0.08], [0.02, 0.08]], 0.8), 0xa04e30, stone, [0, -h / 2 + 0.03, 0]); blooms(P, r, 0, -h / 2 + 0.12, 0.13, 0.36, 0.07, 12, 7) }
    })
  }
  let i = 0; for (const [z, f] of [[-3, 0], [-7.2, 0], [-10.4, 1], [-3, 2], [-7.2, 2], [-3.0, 4], [-10.9, 3], [-7.2, 4], [-3, 9], [-7.2, 9], [-10.6, 10], [-3, 11], [-7.2, 11]]) small(1, z, base + f * floorH + 1.75, i++)
  for (const [z, f] of [[-3.2, 0], [-6.4, 1], [-9.6, 2], [-3.2, 3], [-6.4, 4], [-9.6, 5], [-3.2, 6], [-6.4, 7], [-9.6, 8], [-3.2, 9], [-6.4, 10], [-9.6, 11]]) small(-1, z, base + f * floorH + 1.75, i++, 1.1, 1.45)
  M(glassGeometry(panes), glassMaterial(null, null, L.env), group, false)
  onWall(P, X, 0, 0, Math.PI / 2, () => {                            // sunny gable: x runs towards the back
    downpipe(P, 1.25 - 0.1, 0.24, 0.3, H - 0.4, floorH, 1.1); for (const [x, y, s, a] of [[5.2, 13.4, 0.9, -0.5], [9.4, 9.0, 0.8, -0.3], [4.9, 39.0, 0.9, -0.6], [9.2, 42.2, 0.75, -0.4]]) dish(P, x, y, 0, s, a)
    // washing line on brackets
    for (const x of [3.9, 10.8]) { P.add(cyl(0.022, 0.022, 0.95, 7), 0x5d5f66, rust, [x, 16.2, 0.47, Math.PI / 2]); P.add(cyl(0.014, 0.014, 0.85, 6), 0x5d5f66, rust, [x, 15.9, 0.36, 0.85]) }
    P.add(tube(sag([3.9, 16.24, 0.86], [10.8, 16.24, 0.86], 0.16, 10), 0.008, 40, 5), 0xd9d0bc, cloth)
    const sock = (x, y, c) => { P.add(caps(0.045, 0.16, 4, 8), c, cloth, [x, y - 0.13, 0.87]); P.add(caps(0.042, 0.08, 4, 8), c, cloth, [x + 0.05, y - 0.25, 0.87, 0, 0, 1.3]) }, Y = (x) => 16.24 - 0.16 * 4 * ((x - 3.9) / 6.9) * (1 - (x - 3.9) / 6.9) - 0.01
    const shirt = (v) => (v < 0.3 ? 1 : 0.62); washing(P, 0.95, 0.85, 0xb8402f, [4.6, Y(4.6), 0.87], 0.05, shirt); washing(P, 1.25, 1.05, 0xd8cfbc, [5.95, Y(5.95), 0.87], 0.09); sock(6.85, Y(6.85), 0xe0a93a); sock(7.1, Y(7.1), 0x2f6f9f); washing(P, 0.62, 0.42, 0xe8a0b8, [7.65, Y(7.65), 0.87], 0.02, (v) => 1 - 0.45 * v); for (let k = 0; k < 5; k++) P.add(ball(0.035, 8, 6), 0xb8304f, cloth, [7.45 + (k % 3) * 0.19, Y(7.65) - 0.1 - Math.floor(k / 3) * 0.13, 0.885, 0, 0, 0, [1, 1, 0.3]]); washing(P, 0.8, 1.0, 0x2f6f74, [8.6, Y(8.6), 0.87], 0.07); washing(P, 0.72, 0.8, 0xe0b03a, [9.6, Y(9.6), 0.87], 0.05, shirt); sock(10.2, Y(10.2), 0xb8402f)
    for (let k = 0; k < 16; k++) P.add(cbox(0.015, 0.06, 0.02, 0.004), 0xc9a24a, plastic, [4.25 + k * 0.41, Y(4.25 + k * 0.41) + 0.0, 0.865])
    for (const [x, y] of [[8.6, 6.0], [8.6, 19.5]]) acUnit(P, x, y, y | 0); P.add(cbox(0.62, 0.9, 0.24, 0.03), 0x8d9288, metal, [1.9, 1.6, 0.1]); P.add(cbox(0.56, 0.84, 0.03, 0.01), 0x9ba196, metal, [1.9, 1.6, 0.225]); P.add(tube([[1.9, 2.05, 0.1], [1.9, 3.2, 0.05], [2.2, 4.4, 0.04]], 0.025, 16, 7), 0x3a3c42, plastic); T.add('piez', 0.5, 0.27, X + 0.246, 1.68, -1.9, { ry: Math.PI / 2 })
  })
  onWall(P, -X, 0, 0, -Math.PI / 2, () => { downpipe(P, -11.4, 0.24, 0.3, H - 0.4, floorH, 0.8); for (const [x, y, s, a] of [[-4.8, 12.2, 0.9, 0.5], [-8.0, 24, 0.8, 0.4], [-4.7, 37.5, 0.85, 0.5]]) dish(P, x, y, 0, s, a); acUnit(P, -7.9, 15.3, 5); acUnit(P, -4.8, 28.5, 9); ivy(P, r, -1.6, 9.5, 0.05, 0.9, 46, 8.6) })
}
export { M, STONE }
