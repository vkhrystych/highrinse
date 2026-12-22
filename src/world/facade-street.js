import * as THREE from 'three'
import { SURF, cbox, geom, profile, cyl, ball, torus, caps, tube, lathe, sag } from './facade-kit.js'
import { cat3d } from './facade-shops.js'
import { rng } from '../core/util.js'

const { stone, paint, plastic, metal, rust, cloth, food, glaze, leaf, lamp } = SURF
const steel = [0.32, 0.65, 0, 0.35]

/** Parapet with raised panels and a seamed metal coping. */
export function parapet(P, L, PARAPET) {
  const { H, W, D } = L, r = rng(L.seed + 5), y = H + PARAPET / 2 - 0.02, cy = H + PARAPET, base = new THREE.Color(L.parapet).multiplyScalar(0.62), tint = () => base.clone().multiplyScalar(r.range(0.92, 1.06)), cop = L.coping
  P.add(cbox(W + 0.24, PARAPET, 0.5, 0.03), tint(), stone, [0, y, -0.13]); P.add(cbox(W + 0.24, PARAPET, 0.4, 0.03), tint(), stone, [0, y, -D + 0.2])
  for (const s of [-1, 1]) P.add(cbox(0.4, PARAPET, D - 0.62, 0.02), tint(), stone, [s * (W / 2 - 0.2 + 0.1), y, -D / 2 + 0.01])
  const n = Math.round(W / 1.5), l = W / n
  for (let i = 0; i < n; i++) { const x = -W / 2 + l * (i + 0.5); P.add(cbox(l - 0.24, 0.52, 0.05, 0.02), tint(), stone, [x, y + 0.02, 0.118]); P.add(cbox(l - 0.40, 0.36, 0.03, 0.012), tint(), stone, [x, y + 0.02, 0.140]) }
  P.add(cbox(W + 0.28, 0.12, 0.04, 0.012), tint(), stone, [0, H + 0.07, 0.13])
  for (const s of [-1, 1]) { const m = Math.round(D / 1.6), q = D / m; for (let i = 0; i < m; i++) P.add(cbox(0.05, 0.52, q - 0.24, 0.02), tint(), stone, [s * (W / 2 + 0.10), y + 0.02, -q * (i + 0.5)]) }
  const strip = (len, dep, x, z, rot) => { const k = Math.round(len / 2.2), q = len / k, C = Math.cos(rot), S = Math.sin(rot); for (let i = 0; i < k; i++) { const u = -len / 2 + q * (i + 0.5); P.add(profile([[-dep / 2, -0.05], [-dep / 2 + 0.012, -0.05], [-dep / 2 + 0.014, 0.012], [dep / 2 - 0.014, 0.012], [dep / 2 - 0.012, -0.05], [dep / 2, -0.05], [dep / 2, 0.028], [dep / 2 - 0.02, 0.04], [-dep / 2 + 0.02, 0.04], [-dep / 2, 0.028]], q - 0.006, { closed: true, caps: false }), new THREE.Color(cop).multiplyScalar(r.range(0.9, 1.1)), [0.45, 0.45, 0, 0.8], [x + u * C, cy, z - u * S, 0, rot, 0]); if (i) P.add(cbox(0.03, 0.02, dep + 0.006, 0.006), cop, [0.45, 0.45, 0, 0.8], [x + (u - q / 2) * C, cy + 0.045, z - (u - q / 2) * S, 0, rot, 0]) } }
  strip(W + 0.4, 0.66, 0, -0.13, 0); strip(W + 0.4, 0.56, 0, -D + 0.2, 0); for (const s of [-1, 1]) strip(D - 0.7, 0.56, s * (W / 2 - 0.2 + 0.08), -D / 2 + 0.03, Math.PI / 2)
}

/** Lift portal, hot-dog cart, skip. */
export function street(B, P, T) {
  const { L } = B, dx = L.door, win = L.kind === 'windows', r = rng(L.seed + 70)
  // ---- lift: stone portal, brushed doors, floor dial
  const w = win ? 2.12 : 2.3, ST = win ? 0xb5a488 : 0xa89c8c
  if (win) { P.add(cbox(w, 1.0, 0.3, 0.03), ST, stone, [dx, 3.98, -0.1]); P.add(cbox(w, 0.5, 0.2, 0.03), 0x7f7566, stone, [dx, 3.28, -0.12]) }
  for (const s of [-1, 1]) P.add(cbox(0.26, 2.9, 0.34, 0.03), win ? ST : 0x3a4356, win ? stone : steel, [dx + s * (w / 2 - 0.13), 1.45, 0.0]); P.add(cbox(w, 0.42, 0.34, 0.03), win ? ST : 0x3a4356, win ? stone : steel, [dx, 2.74, 0.0]); P.add(cbox(w - 0.4, 2.7, 0.1, 0.01), 0x262b36, metal, [dx, 1.3, -0.08])
  const dw = (w - 0.6) / 2
  for (const s of [-1, 1]) { const x = dx + s * (dw / 2 + 0.006); P.add(cbox(dw, 2.46, 0.06, 0.012), 0x8f979f, steel, [x, 1.27, 0.03]); P.add(cbox(dw - 0.16, 0.9, 0.02, 0.01), 0x7d858e, steel, [x, 0.62, 0.062]); P.add(cbox(dw - 0.16, 1.1, 0.02, 0.01), 0x9aa2aa, steel, [x, 1.76, 0.062]); P.add(cbox(0.2, 0.55, 0.014, 0.006), 0x2f4a5a, glaze, [x, 1.82, 0.075]); P.add(cyl(0.013, 0.013, 0.42, 6), 0xc79a4a, metal, [x - s * (dw / 2 - 0.07), 1.12, 0.10]) }
  P.add(cbox(dw * 2 + 0.1, 0.05, 0.3, 0.01), 0x9aa2aa, steel, [dx, 0.025, 0.05])
  P.add(cyl(0.24, 0.24, 0.05, 28), 0xc79a4a, metal, [dx, 2.72, 0.17, Math.PI / 2]); P.add(cyl(0.205, 0.205, 0.02, 28), 0xe6dcc4, [0.5, 0, 0.15, 0.1], [dx, 2.72, 0.198, Math.PI / 2]); for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI; P.add(cbox(0.012, 0.04, 0.006, 0.002), 0x2b303a, plastic, [dx + Math.cos(a) * 0.17, 2.69 + Math.sin(a) * 0.17, 0.21, 0, 0, a - Math.PI / 2]) } P.add(cbox(0.016, 0.17, 0.008, 0.003), 0xd8452f, plastic, [dx - 0.05, 2.75, 0.214, 0, 0, 0.7]); P.add(ball(0.022, 8, 6), 0xc79a4a, metal, [dx, 2.69, 0.214])
  P.add(cbox(0.13, 0.3, 0.03, 0.01), 0xb8995a, metal, [dx + w / 2 - 0.13, 1.3, 0.18]); P.add(cyl(0.03, 0.03, 0.02, 14), 0xff9a3a, lamp, [dx + w / 2 - 0.13, 1.37, 0.2, Math.PI / 2]); P.add(cyl(0.03, 0.03, 0.02, 14), 0xe9e0cc, plastic, [dx + w / 2 - 0.13, 1.25, 0.2, Math.PI / 2])
  if (win) T.add('WINDA', 1.3, 0.325, dx, 3.98, 0.058); T.add('arrow', 0.2, 0.2, dx - w / 2 + 0.13, 1.72, 0.178, { rz: 0.04 }); if (!win) T.add('rules', 0.42, 0.30, dx + w / 2 + 0.42, 1.65, 0.0)
  // canopy: canvas over a steel frame, soft landing if you are lucky
  const n = 6, lw = 0.37, A = [0xb8402f, 0xe6d8bc]
  for (let i = 0; i < n; i++) { const x = dx - 0.925 + i * lw, col = A[i % 2]
    for (const f of [1, -1]) { const p = [], nn = [], id = [], M = 6; for (let k = 0; k <= M; k++) { const u = k / M, z = 0.05 + u * 1.58, y = 3.23 - 0.30 * u - 0.05 * Math.sin(u * Math.PI) + (f < 0 ? -0.004 : 0); p.push(-lw / 2, y, z, 0, y - 0.018, z, lw / 2, y, z); for (let q = 0; q < 3; q++) nn.push((q - 1) * 0.12 * f, 0.98 * f, 0.2 * f); if (k) for (let q = 0; q < 2; q++) { const o = (k - 1) * 3 + q; f > 0 ? id.push(o, o + 3, o + 1, o + 1, o + 3, o + 4) : id.push(o, o + 1, o + 3, o + 1, o + 4, o + 3) } } P.add(geom(p, nn, id), col, cloth, [x, 0, 0]) 
      const v = [], vn = [], vi = []; for (let k = 0; k <= 8; k++) { const u = k / 8, xx = (u - 0.5) * lw; v.push(xx, 0, 0, xx, -0.17 - 0.09 * Math.sin(u * Math.PI), 0.01); vn.push(0, 0, f, 0, 0, f); if (k) { const o = k * 2; f > 0 ? vi.push(o - 2, o - 1, o + 1, o - 2, o + 1, o) : vi.push(o - 2, o + 1, o - 1, o - 2, o, o + 1) } } P.add(geom(v, vn, vi), col, cloth, [x, 2.93, 1.63 + f * 0.003]) } }
  P.add(cyl(0.018, 0.018, 2.24, 7), 0x6a7078, metal, [dx, 2.925, 1.625, 0, 0, Math.PI / 2]); for (const s of [-1, 1]) { P.add(tube([[dx + s * 1.1, 3.2, 0.05], [dx + s * 1.1, 2.925, 1.625]], 0.016, 2, 6), 0x6a7078, metal); P.add(tube([[dx + s * 1.1, 2.55, 0.05], [dx + s * 1.1, 2.98, 1.3]], 0.013, 2, 6), 0x6a7078, metal) }

  // ---- hot-dog cart
  const hx = -L.W / 2 + 0.6, hz = 4.4, Y = 0xd9a02f, R = 0xb8402f, C = 0xe6d8bc, a = (g, c, s, t) => P.add(g, c, s, [hx + t[0], t[1], hz + t[2], ...t.slice(3)])
  a(cbox(2.0, 0.74, 0.96, 0.07), Y, paint, [0, 0.98, 0]); for (const z of [-0.49, 0.49]) { a(cbox(1.84, 0.56, 0.03, 0.02), 0xc48c22, paint, [0, 0.98, z]); a(cbox(1.76, 0.03, 0.02, 0.008), C, paint, [0, 1.24, z * 1.04]); a(cbox(1.76, 0.03, 0.02, 0.008), C, paint, [0, 0.72, z * 1.04]) } a(cbox(2.06, 0.08, 1.02, 0.025), R, paint, [0, 0.62, 0]); a(cbox(2.2, 0.06, 1.14, 0.02), 0xa9b0b6, steel, [0, 1.39, 0]); a(cbox(1.7, 0.1, 0.8, 0.02), 0x3a3f4a, metal, [0, 0.54, 0])
  T.add('hotdog', 1.18, 0.516, hx - 0.18, 0.98, hz + 0.522); T.add('cena', 0.42, 0.32, hx + 0.72, 1.02, hz + 0.53, { rz: -0.12 })
  for (const x of [-0.62, 0.62]) for (const z of [-0.56, 0.56]) { a(torus(0.31, 0.035, 8, 28), 0x23242c, plastic, [x, 0.345, z]); a(torus(0.275, 0.016, 6, 28), 0xc9a24a, metal, [x, 0.345, z]); for (let i = 0; i < 5; i++) a(cyl(0.010, 0.010, 0.55, 5), 0xc9a24a, metal, [x, 0.345, z, 0, 0, i * Math.PI / 5]); a(cyl(0.05, 0.05, 0.08, 12), R, paint, [x, 0.345, z, Math.PI / 2]) }
  P.add(tube([[hx + 1.0, 1.2, hz - 0.36], [hx + 1.26, 1.22, hz - 0.36], [hx + 1.28, 1.22, hz + 0.36], [hx + 1.0, 1.2, hz + 0.36]], 0.022, 20, 7), 0xa9b0b6, metal)
  // steaming grill, a queue of sausages, sauces
  a(cbox(1.0, 0.1, 0.62, 0.02), 0x4a4f58, metal, [-0.42, 1.46, 0]); for (let i = 0; i < 9; i++) a(cyl(0.02, 0.02, 0.96, 8), 0xa9b0b6, steel, [-0.42, 1.52, -0.26 + i * 0.065, 0, 0, Math.PI / 2]); for (let i = 0; i < 6; i++) { a(caps(0.032, 0.26, 5, 10), i % 2 ? 0x9a3a28 : 0xae4a30, [0.3, 0, 0, 0.1], [-0.72 + (i % 3) * 0.31, 1.565, -0.13 + Math.floor(i / 3) * 0.22, 0, r.range(-0.12, 0.12), Math.PI / 2]) }
  // the finished article on display, far bigger than the ones you get
  a(caps(0.11, 0.62, 8, 16), 0xc98d4a, food, [0.42, 1.52, 0.02, 0, 0.1, Math.PI / 2, [1, 1, 1.25]]); a(caps(0.075, 0.82, 6, 14), 0xa83a26, [0.3, 0, 0, 0.1], [0.42, 1.60, 0.02, 0, 0.1, Math.PI / 2]); P.add(tube(Array.from({ length: 19 }, (_, i) => [hx + 0.03 + i * 0.043, 1.672 + 0.004 * Math.sin(i), hz + 0.02 - i * 0.004 + Math.sin(i * 1.25) * 0.05]), 0.013, 70, 6), 0xe8b42f, glaze)
  for (const [x, c, h] of [[0.78, 0xb8301f, 0.2], [0.92, 0xe0a92a, 0.2], [0.85, 0xe9e0cc, 0.16]]) { const z = c === 0xe9e0cc ? -0.22 : -0.34; a(lathe([[0, 0], [0.045, 0], [0.047, h * 0.8], [0.02, h], [0.008, h + 0.07], [0, h + 0.07]], 12), c, plastic, [x, 1.42, z]) } a(cbox(0.2, 0.13, 0.15, 0.015), 0xa9b0b6, steel, [0.84, 1.485, 0.3]); a(cbox(0.13, 0.05, 0.1, 0.008), 0xe9e4d8, cloth, [0.84, 1.555, 0.3])
  // umbrella
  a(cyl(0.028, 0.028, 1.62, 10), 0xb9bfc4, steel, [0, 2.2, -0.1]); a(ball(0.055, 10, 8), 0xc9a24a, metal, [0, 3.16, -0.1]); const N = 10
  for (let i = 0; i < N; i++) { const q0 = i / N * Math.PI * 2, q1 = (i + 1) / N * Math.PI * 2, col = i % 2 ? C : R, K = 5, U = 4; for (const f of [1, -1]) { const p = [], nn = [], id = []; for (let k = 0; k <= K; k++) for (let u = 0; u <= U; u++) { const t = k / K, q = q0 + (q1 - q0) * u / U, cat = Math.sin(u / U * Math.PI), rr = 1.5 * t * (1 - 0.055 * cat), y = 3.13 - 0.56 * Math.pow(t, 1.35) - 0.03 * cat * t + (f < 0 ? -0.006 : 0); p.push(Math.sin(q) * rr, y, Math.cos(q) * rr); nn.push(Math.sin(q) * 0.42 * f, 0.9 * f, Math.cos(q) * 0.42 * f); if (k && u) { const o = k * (U + 1) + u, w0 = U + 1; f > 0 ? id.push(o - w0 - 1, o - 1, o, o - w0 - 1, o, o - w0) : id.push(o - w0 - 1, o, o - 1, o - w0 - 1, o - w0, o) } } a(geom(p, nn, id), col, cloth, [0, 0, -0.1])
      const v = [], vn = [], vi = []; for (let u = 0; u <= 8; u++) { const q = q0 + (q1 - q0) * u / 8, cat = Math.sin(u / 8 * Math.PI), rr = 1.5 * (1 - 0.055 * cat); v.push(Math.sin(q) * rr, 2.57 - 0.03 * cat, Math.cos(q) * rr, Math.sin(q) * rr, 2.45 - 0.07 * cat, Math.cos(q) * rr); vn.push(Math.sin(q) * f, 0, Math.cos(q) * f, Math.sin(q) * f, 0, Math.cos(q) * f); if (u) { const o = u * 2; f > 0 ? vi.push(o - 2, o - 1, o + 1, o - 2, o + 1, o) : vi.push(o - 2, o + 1, o - 1, o - 2, o, o + 1) } } a(geom(v, vn, vi), col, cloth, [0, 0, -0.1]) }
    P.add(tube([[hx, 3.08, hz - 0.1], [hx + Math.sin(q0) * 0.8, 2.86, hz - 0.1 + Math.cos(q0) * 0.8], [hx + Math.sin(q0) * 1.47, 2.555, hz - 0.1 + Math.cos(q0) * 1.47]], 0.008, 8, 4), 0xb9bfc4, metal) }
  // a stool, a crate of rolls, a dog hoping
  P.add(cyl(0.16, 0.16, 0.05, 18), R, cloth, [hx - 1.45, 0.52, hz - 0.35]); for (let i = 0; i < 3; i++) P.add(cyl(0.014, 0.014, 0.54, 5), 0x8a8f96, metal, [hx - 1.45 + Math.cos(i * 2.09) * 0.11, 0.26, hz - 0.35 + Math.sin(i * 2.09) * 0.11, Math.sin(i * 2.09) * 0.16, 0, -Math.cos(i * 2.09) * -0.16])
  dog3d(P, hx + 0.35, 0, hz + 1.35, Math.PI + 0.15)

  // ---- skip, bags, boxes, a cat with an office
  const bx = L.W / 2 + 0.6, G = 0x2a6a50, g = (q, c, s, t) => P.add(q, c, s, [bx + t[0], t[1], 2.6 + t[2], ...t.slice(3)])
  { const b = cbox(2.1, 0.98, 1.1, 0.05), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.90 + 0.10 * (p.getY(i) + 0.49) / 0.98; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } g(b, G, rust, [0, 0.74, 0]) }
  g(cbox(2.24, 0.1, 1.22, 0.03), 0x235a44, rust, [0, 1.22, 0]); for (const x of [-0.72, -0.24, 0.24, 0.72]) for (const z of [-0.55, 0.55]) g(cbox(0.09, 0.84, 0.06, 0.02), 0x235a44, rust, [x, 0.74, z * 0.985, z > 0 ? 0.05 : -0.05]); for (const s of [-1, 1]) { g(cbox(0.12, 0.16, 0.6, 0.03), 0x1f4f3c, rust, [s * 1.09, 0.95, 0]); for (const z of [-0.4, 0.4]) { g(cyl(0.09, 0.09, 0.06, 14), 0x23242c, plastic, [s * 0.8, 0.09, z, Math.PI / 2]); g(cbox(0.1, 0.1, 0.1, 0.02), 0x5d5f66, rust, [s * 0.8, 0.19, z]) } }
  g(cbox(1.09, 0.06, 1.24, 0.025), 0x2f7a5b, plastic, [-0.56, 1.30, 0]); g(cbox(1.09, 0.06, 1.24, 0.025), 0x2f7a5b, plastic, [0.56, 1.52, -0.16, -0.38]); for (const x of [-0.56]) for (const k of [-0.3, 0, 0.3]) g(cbox(0.9, 0.025, 0.06, 0.01), 0x35886a, plastic, [x, 1.335, k])
  T.add('gig', 0.32, 0.45, bx - 0.48, 0.82, 2.6 + 0.558, { rz: 0.09, rx: -0.05 }); T.add('sticker', 0.2, 0.2, bx + 0.48, 0.95, 2.6 + 0.566, { rz: -0.2, rx: -0.05 })
  for (const [x, c, s] of [[0.32, 0x2b2c36, 0.3], [0.78, 0x3a3f5a, 0.26]]) bag(P, bx + x, 1.18, 2.62, s, c, r)
  bag(P, bx - 1.68, 0, 2.42, 0.42, 0x2b2c36, r); bag(P, bx - 1.48, 0, 3.12, 0.33, 0x34405a, r); bag(P, bx - 2.05, 0, 2.95, 0.24, 0x2b2c36, r)
  P.add(cbox(0.52, 0.36, 0.42, 0.012), 0xa9804f, [0.9, 0, 0, 0.6], [bx - 2.35, 0.18, 2.3, 0, 0.35, 0]); P.add(cbox(0.53, 0.004, 0.07, 0.001), 0xc9b08a, plastic, [bx - 2.35, 0.363, 2.3, 0, 0.35, 0]); for (const [s, q] of [[1, 0.5], [-1, 0.9]]) P.add(cbox(0.5, 0.008, 0.2, 0.003), 0xb08a5a, [0.9, 0, 0, 0.6], [bx - 2.35 + Math.sin(0.35) * s * 0.28, 0.42, 2.3 + Math.cos(0.35) * s * 0.28, -s * q, 0.35, 0])
  cat3d(P, bx - 0.55, 1.335, 2.62, 0.35, 0xc97a34, 1.25, false); { for (let k = 0; k < 4; k++) P.add(caps(0.02, 0.1, 4, 7), 0xd9b02f, plastic, [bx - 1.0 + Math.cos(k * 1.57) * 0.05, 0.03, 3.5 + Math.sin(k * 1.57) * 0.05, Math.sin(k * 1.57) * 1.3, 0, -Math.cos(k * 1.57) * 1.3]) }
}
function bag(P, x, y, z, s, c, r) { const g = new THREE.SphereGeometry(s, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), k = 1 + 0.045 * Math.sin(a * 9 + s * 40) * (0.4 + Math.max(0, Y / s)) + 0.03 * Math.sin(a * 4 + Y * 12 + x); p.setXYZ(i, X * k, Math.max(-s * 0.72, Y * 0.92) , Z * k) } g.computeVertexNormals(); P.add(g, c, [0.28, 0, 0, 0.3], [x, y + s * 0.72, z, 0, r() * 6, r.range(-0.08, 0.08)]); P.add(lathe([[0.045, 0], [0.03, 0.05], [0.07, 0.13], [0.09, 0.19]], 9).scale(s * 2.6, s * 2.6, s * 2.6), c, [0.28, 0, 0, 0.3], [x, y + s * 1.55, z, 0, 0, 0.12]); P.add(torus(0.035, 0.012, 5, 10).scale(s * 2.6, s * 2.6, s * 2.6), 0xc9543c, plastic, [x + 0.01, y + s * 1.68, z, Math.PI / 2, 0, 0]) }
function dog3d(P, x, y, z, ry) {
  const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1.1, 1.1, 1.1)), a = (g, c, t, s = cloth) => { P.base = M; P.add(g, c, s, t); P.base = null }, c = 0xb9824a, w = 0xe6d8bc
  a(ball(0.15, 14, 10), c, [0, 0.17, -0.05, 0, 0, 0, [0.95, 1.15, 1.05]]); a(caps(0.1, 0.14, 5, 12), c, [0, 0.3, 0.04, 0.45]); a(ball(0.09, 10, 8), w, [0, 0.25, 0.11, 0, 0, 0, [0.8, 1.2, 0.6]]); for (const s of [-1, 1]) { a(caps(0.032, 0.18, 4, 8), c, [s * 0.07, 0.12, 0.13]); a(ball(0.045, 8, 6), w, [s * 0.07, 0.03, 0.155, 0, 0, 0, [1, 0.6, 1.3]]); a(ball(0.07, 10, 8), 0x7a4a28, [s * 0.125, 0.5, 0.06, 0, 0, s * 0.35, [0.45, 1.25, 0.8]]); a(ball(0.016, 8, 6), 0x1c1722, [s * 0.05, 0.545, 0.185], glaze) }
  a(ball(0.12, 14, 10), c, [0, 0.52, 0.09]); a(ball(0.07, 12, 8), w, [0, 0.49, 0.19, 0, 0, 0, [1, 0.8, 1.15]]); a(ball(0.024, 8, 6), 0x1c1722, [0, 0.52, 0.265], glaze); a(ball(0.03, 8, 6), 0xc8505a, [0, 0.445, 0.235, 0.6, 0, 0, [0.8, 0.35, 1.3]]); a(torus(0.095, 0.016, 6, 16), 0x2f6f9f, [0, 0.4, 0.07, Math.PI / 2 + 0.35]); a(tube([[0, 0.1, -0.18], [0.03, 0.2, -0.3], [0.08, 0.32, -0.3]], 0.024, 10, 7), c)
}
export { sag }
