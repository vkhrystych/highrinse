import { MAT, ROOF, mul } from './skyline-kit.js'
import { bigUV, CHESS } from './skyline-signs.js'

// Things people keep on roofs. Every function gets a frame at roof level and builds around its origin, front = +z.
const { plain, brick, plaster, roof, metal, sign, leaf, water, wood, lamp, awning, solar, glazing, fabric, tile, steam, flag } = MAT
const STEEL = 0x8d9296, DARK = 0x3a3d44, CREAM = 0xe2d6bd, ZINC = 0x9fa7ab, TIMBER = 0x9a6a42, LEAF = [0x5f8a3c, 0x7da348, 0x4c7a45, 0x93a84a]
const CLOTH = [0xe6dccb, 0xc9533f, 0x4f8f95, 0xe0b04c, 0xd89a90, 0x6b7fa0, 0xf0e7d6]
export const FUN = [0xd8623e, 0xe2ae45, 0x3f8f8a, 0xc9463c, 0x567fa8, 0xeadfca]

export const props = {
  hut(F, r, o = {}) {
    const w = o.w ?? 3, d = 2.6, c = o.c ?? CREAM
    F.box(0, 0, 0, w, 2.5, d, c, plaster, { b: [0, 0, 0, 3], sty: 0, trim: c }).box(0, 0, d / 2 + 0.03, 1, 2.05, 0.1, r.pick([0x7a3b2c, 0x3f6f74, 0x54606c]), wood).box(0, 2.12, d / 2 + 0.3, 1.5, 0.1, 0.7, ZINC, metal)
    F.put('wedge', 0, 2.5, 0, w + 0.4, 0.7, d + 0.4, ZINC, metal).cyl(w / 2 - 0.4, 2.7, -0.5, 0.16, 1.1, STEEL)
    F.box(0.8, 2.0, d / 2 + 0.08, 0.16, 0.2, 0.14, [0.85, 0.6, 0.3], lamp, { b: [0.9] })
  },
  ac(F, r) {
    const c = r.pick([0xd9d5ca, 0xc4c8c8, 0xcfc6b4])
    F.box(0, 0.12, 0, 1.15, 0.95, 0.95, c, plain).cyl(0, 1.07, 0, 0.36, 0.05, DARK).box(0, 1.1, 0, 0.7, 0.03, 0.06, STEEL).box(0, 1.1, 0, 0.06, 0.03, 0.7, STEEL).box(0, 0, 0, 1.0, 0.14, 0.3, DARK).box(0, 0.3, 0.49, 0.85, 0.55, 0.03, mul(c, 0.55), metal)
  },
  acBig(F, r) {
    const n = 2 + (r() < 0.5 ? 1 : 0), w = n * 1.5, c = r.pick([0xc9cbc6, 0xd6cdb9, 0x9fb0b2])
    F.box(0, 0.25, 0, w, 1.5, 1.9, c, metal).box(0, 0, 0, w - 0.4, 0.26, 1.4, DARK)
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.5; F.cyl(x, 1.75, 0, 0.6, 0.22, mul(c, 0.8), metal).cyl(x, 1.975, 0, 0.5, 0.02, DARK).box(x, 1.98, 0, 0.98, 0.04, 0.1, STEEL).box(x, 1.98, 0, 0.1, 0.04, 0.98, STEEL) }
    F.beam(w / 2 - 0.2, 1.0, 0.4, w / 2 + 1.4, 1.0, 0.4, 0.5, ZINC, metal).box(w / 2 + 1.4, 0, 0.4, 0.6, 1.26, 0.6, ZINC, metal)
  },
  tank(F, r) {
    const R = 1.45 + r() * 0.4, leg = 2.2 + r() * 1.6, h = 2.9, c = r.pick([0x8a5a38, 0x9c6b44, 0x74543f])
    for (const x of [-1, 1]) for (const z of [-1, 1]) F.box(x * R * 0.66, 0, z * R * 0.66, 0.2, leg, 0.2, DARK)
    for (const s of [-1, 1]) F.beam(-R * 0.66, 0.3, s * R * 0.66, R * 0.66, leg - 0.2, s * R * 0.66, 0.09, DARK).beam(s * R * 0.66, 0.3, R * 0.66, s * R * 0.66, leg - 0.2, -R * 0.66, 0.09, DARK)
    F.box(0, leg, 0, R * 1.9, 0.18, R * 1.9, DARK).cyl(0, leg + 0.18, 0, R, h, c, wood)
    for (const y of [0.35, 1.3, 2.3]) F.cyl(0, leg + 0.18 + y, 0, R + 0.04, 0.1, 0x4c4541)
    F.put('cone', 0, leg + h + 0.18, 0, R * 2.25, 1.15, R * 2.25, r.pick([0x6d7a80, 0x8a4a35, 0x56706c]), metal).cyl(0, leg + h + 1.25, 0, 0.12, 0.35, DARK)
    F.box(R + 0.12, 0, -0.22, 0.05, leg + h, 0.05, STEEL).box(R + 0.12, 0, 0.22, 0.05, leg + h, 0.05, STEEL)
    for (let y = 0.4; y < leg + h; y += 0.55) F.box(R + 0.12, y, 0, 0.05, 0.05, 0.44, STEEL)
  },
  chimney(F, r, o = {}) {
    const n = o.n ?? 2 + Math.floor(r() * 3), h = o.h ?? 1.7, w = n * 0.52 + 0.3
    F.box(0, -1.2, 0, w, h + 1.2, 0.85, o.c ?? 0xa9563b, brick, { sty: 0, b: [0, 0, 0, 3] }).box(0, h, 0, w + 0.24, 0.18, 1.08, CREAM)
    for (let i = 0; i < n; i++) F.put('taper', (i - (n - 1) / 2) * 0.52, h + 0.18, 0, 0.44, 0.55 + r() * 0.35, 0.44, r.pick([0xc2714a, 0xb8643f, 0xd08a5c]))
    if (o.smoke) for (let i = 0; i < 11; i++) F.put('puff', 0, h + 0.9, 0, 0.9, 0.9, 0.9, 0xcfcac4, steam, { seed: i / 11, b: [0.10, 5, 3.4, 1.6], ry: -F.ry })
  },
  skylight(F, r) { const w = 2 + r() * 1.6; F.box(0, 0, 0, w + 0.3, 0.45, 2.1, CREAM).put('prism', 0, 0.45, 0, w + 0.1, 0.8, 1.9, 0x9fc0c8, glazing, { b: [0.62, 0.6], trim: 0xd8d2c4 }) },
  solar(F, r, o = {}) { const n = o.n ?? 2, w = o.w ?? 5; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 1.75; F.box(0, 0.42, z, w, 0.07, 1.5, 0x233a63, solar, { rx: 0.42 }).box(-w / 2 + 0.3, 0, z - 0.45, 0.08, 0.75, 0.08, STEEL).box(w / 2 - 0.3, 0, z - 0.45, 0.08, 0.75, 0.08, STEEL) } },
  antenna(F, r) { const h = 3 + r() * 2.4; F.cyl(0, 0, 0, 0.05, h, STEEL).box(0, h - 0.3, 0, 0.05, 0.05, 1.7, STEEL); for (let i = 0; i < 5; i++) F.box(0, h - 0.3, -0.7 + i * 0.35, 1.3 - i * 0.18, 0.04, 0.04, STEEL); F.box(0, h - 1.1, 0, 0.9, 0.04, 0.04, STEEL) },
  dish(F, r) { F.cyl(0, 0, 0, 0.07, 0.9, STEEL).put('dome', 0, 0.75, 0.25, 1.35, 0.34, 1.35, 0xdcd8ce, plain, { rx: -1.0 }) },
  vents(F, r) { for (let i = 0; i < 3; i++) { const x = i * 0.8 - 0.8, h = 0.5 + r() * 0.6; F.cyl(x, 0, r() * 0.6, 0.15, h, ZINC, metal).put('cone', x, h, 0.3, 0.62, 0.3, 0.62, ZINC, metal) } },
  duct(F, r) { const l = 3 + r() * 2; F.box(0, 0.3, 0, l, 0.65, 0.65, ZINC, metal).box(l / 2, 0, 0, 0.75, 0.95, 0.75, ZINC, metal).box(-l / 2, 0.3, 0.8, 0.65, 0.65, 2.2, ZINC, metal); for (let i = -1; i <= 1; i++) F.box(i * l * 0.3, 0, 0, 0.14, 0.3, 0.5, DARK) },
  beds(F, r) {
    for (let i = 0; i < 3; i++) { const z = (i - 1) * 1.35; F.box(0, 0, z, 3.4, 0.5, 0.85, TIMBER, wood).box(0, 0.42, z, 3.2, 0.12, 0.68, 0x4a3226); const c = r.pick(LEAF); for (let k = 0; k < 6; k++) F.put('bit', -1.35 + k * 0.54, 0.42, z, 0.5, 0.35 + r() * 0.5, 0.5, r() < 0.2 ? r.pick([0xd8503c, 0xe8b040, 0xd98aa0]) : c, leaf) }
  },
  greenhouse(F, r) { F.box(0, 0, 0, 3.4, 0.4, 2.6, 0xb0664a, brick, { b: [0, 0, 0, 3] }).box(0, 0.4, 0, 3.3, 1.6, 2.5, 0xa9cfc0, glazing, { b: [0.8, 0.9], trim: 0xe8e2d2 }).put('prism', 0, 2.0, 0, 3.5, 1.0, 2.7, 0xa9cfc0, glazing, { b: [0.8, 0.9], trim: 0xe8e2d2 }) },
  pergola(F, r) {
    for (const x of [-1.6, 1.6]) for (const z of [-1.3, 1.3]) F.box(x, 0, z, 0.18, 2.5, 0.18, TIMBER, wood)
    for (const z of [-1.3, 1.3]) F.box(0, 2.45, z, 3.9, 0.2, 0.16, TIMBER, wood); for (let i = 0; i < 6; i++) F.box(-1.6 + i * 0.64, 2.62, 0, 0.12, 0.16, 3.2, TIMBER, wood)
    const c = r.pick([0x6f9a42, 0xb583a8, 0x86a84c]); for (let i = 0; i < 7; i++) F.put('puff', r.range(-1.7, 1.7), 2.35, r.range(-1.4, 1.4), 1.2, 0.6, 1.1, c, leaf)
    F.box(0, 0.4, 0, 1.7, 0.09, 0.9, TIMBER, wood).box(0, 0, 0, 0.9, 0.4, 0.3, TIMBER, wood)
  },
  parasol(F, r, o = {}) {
    const c = o.c ?? r.pick(FUN); F.cyl(0, 0, 0, 0.05, 2.4, 0xd8cfba).put('pyr', 0, 2.05, 0, 2.7, 0.75, 2.7, c, awning, { trim: 0xefe4cc, ry: r() }).cyl(0, 0.68, 0, 0.52, 0.07, 0xd9cdb4, wood)
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(), x = Math.sin(a) * 0.95, z = Math.cos(a) * 0.95; F.box(x, 0.4, z, 0.45, 0.08, 0.45, c, plain, { ry: a }).box(x * 1.2, 0.42, z * 1.2, 0.45, 0.5, 0.07, c, plain, { ry: a }).box(x, 0, z, 0.32, 0.4, 0.32, DARK, plain, { ry: a }) }
  },
  lounger(F, r, c = r.pick(FUN)) { F.box(0, 0.22, 0.25, 0.68, 0.12, 1.3, c, fabric, { sty: 1, trim: 0xf0e7d6 }).box(0, 0.32, -0.62, 0.68, 0.1, 0.8, c, fabric, { rx: 0.7, sty: 1, trim: 0xf0e7d6 }).box(0, 0, 0.1, 0.5, 0.22, 1.1, 0xe5dcc8) },
  terrace(F, r, o = {}) {
    const w = o.w ?? 6, d = o.d ?? 5; F.box(0, 0, 0, w, 0.16, d, 0x9a6a42, roof, { sty: ROOF.deck })
    const G = F.sub(0, 0.16, 0), n = Math.max(1, Math.round(w / 3)); for (let i = 0; i < n; i++) props.parasol(G.sub((i - (n - 1) / 2) * (w / n), 0, r.range(-0.5, 0.5) * (d - 3), r()), r)
    for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) { G.box(x * (w / 2 - 0.4), 0, z * (d / 2 - 0.4), 0.62, 0.6, 0.62, r.pick([0xb8643f, 0x4c5a60, 0xd8cfba])); G.put('puff', x * (w / 2 - 0.4), 0.45, z * (d / 2 - 0.4), 0.95, 1.1 + r() * 0.5, 0.95, r.pick(LEAF), leaf) }
    // festoon lights
    for (const z of [-d / 2 + 0.2, d / 2 - 0.2]) { for (const x of [-1, 1]) G.cyl(x * (w / 2 - 0.12), 0, z, 0.05, 3, DARK); const m = Math.round(w / 0.7); for (let i = 1; i < m; i++) { const t = i / m; G.put('bit', (t - 0.5) * (w - 0.24), 2.82 - Math.sin(t * Math.PI) * 0.45, z, 0.15, 0.17, 0.15, [0.85, 0.56, 0.22], lamp, { b: [1.5] }) } }
  },
  pool(F, r, o = {}) {
    const w = o.w ?? 7, d = o.d ?? 3.8; F.box(0, 0, 0, w + 1.6, 0.42, d + 1.6, 0xd9ccb2, roof, { sty: ROOF.pavers }).box(0, 0.2, 0, w + 0.3, 0.36, d + 0.3, 0xe6dfd0).box(0, 0.22, 0, w, 0.37, d, 0x2f9fae, water)
    const G = F.sub(0, 0.42, 0); for (let i = 0; i < 3; i++) props.lounger(G.sub(-w / 2 + 1 + i * 1.3, 0, -d / 2 - 0.35 - 0.4, Math.PI), r)
    if (o.duck || r() < 0.4) props.duck(F.sub(w * 0.2, 0.5, 0.2, r() * 6), r, 0.7); else for (let i = 0; i < 2; i++) F.put('cyl', r.range(-0.3, 0.3) * w, 0.55, r.range(-0.3, 0.3) * d, 1.05, 0.2, 1.05, r.pick(FUN), fabric, { sty: 1, trim: 0xf0e7d6 })
    F.box(w / 2 + 0.3, 0.42, 0.5, 0.08, 0.9, 0.08, STEEL).box(w / 2 + 0.3, 0.42, 1.1, 0.08, 0.9, 0.08, STEEL).box(w / 2, 1.28, 0.8, 0.7, 0.08, 0.7, STEEL)
  },
  heli(F) { F.put('cyl', 0, 0, 0, 10.6, 0.5, 10.6, 0x4d5054, roof, { sty: ROOF.heli }).put('cyl', 0, 0.0, 0, 11.2, 0.28, 11.2, 0xc9a23e); for (let i = 0; i < 8; i++) F.box(Math.sin(i * 0.785) * 5.2, 0.4, Math.cos(i * 0.785) * 5.2, 0.24, 0.22, 0.24, [0.8, 0.3, 0.14], lamp, { b: [1.6] }) },
  laundry(F, r, o = {}) {
    const w = o.w ?? 5; for (let k = 0; k < 2; k++) { const z = k * 1.5 - 0.7; for (const x of [-1, 1]) F.box(x * w / 2, 0, z, 0.09, 2.1, 0.09, STEEL).box(x * w / 2, 2, z, 0.08, 0.08, 0.7, STEEL); F.box(0, 1.98, z, w, 0.035, 0.035, 0xd8d2c4); let x = -w / 2 + 0.6; while (x < w / 2 - 0.5) { const s = r.range(0.5, 1.25), h = r.range(0.7, 1.35); F.box(x + s / 2, 1.99 - h, z, s, h, 0.05, r.pick(CLOTH), fabric, { sty: r() < 0.3 ? 1 : 0, trim: 0xf0e7d6, rx: r.range(-0.12, 0.12) }); x += s + 0.14 } }
  },
  billboard(F, r, i = AD[ad++ % AD.length], w = 9, up = 2.2) {
    const h = w / 2; for (const x of [-0.36, 0, 0.36]) F.box(x * w, 0, -0.35, 0.22, up + h - 0.2, 0.22, DARK).beam(x * w, 0, -2.6, x * w, up + h * 0.7, -0.4, 0.14, DARK)
    F.box(0, up - 0.2, -0.05, w + 0.5, h + 0.4, 0.26, 0x4c4541, wood).put('box', 0, up, 0.1, w, h, 0.1, 0xffffff, sign, { b: bigUV(i), trim: [0.10, 0, 0] }).box(0, up - 0.5, 0.5, w, 0.08, 0.8, DARK)
    for (const x of [-0.33, 0, 0.33]) F.beam(x * w, up + h + 0.15, 0, x * w, up + h + 0.4, 1.1, 0.07, DARK).box(x * w, up + h + 0.25, 1.1, 0.5, 0.18, 0.26, [0.85, 0.66, 0.4], lamp, { b: [0.9] })
  },
  // ---- jokes
  duck(F, r, s = 1) { const c = 0xe5ac2a; F.put('blob', 0, -0.25 * s, 0, 2.2 * s, 1.6 * s, 2.8 * s, c).put('blob', 0, 1.0 * s, 0.85 * s, 1.35 * s, 1.35 * s, 1.35 * s, c).put('box', 0, 1.5 * s, 1.55 * s, 0.7 * s, 0.2 * s, 0.6 * s, 0xd9662e).put('puff', 0.36 * s, 1.8 * s, 1.3 * s, 0.2 * s, 0.22 * s, 0.2 * s, 0x241c22).put('puff', -0.36 * s, 1.8 * s, 1.3 * s, 0.2 * s, 0.22 * s, 0.2 * s, 0x241c22).put('puff', 0, 0.6 * s, -1.4 * s, 0.8 * s, 0.9 * s, 0.9 * s, c) },
  sofa(F, r) { const c = 0x3f7f7c; F.box(0, 0.02, 0, 4, 0.05, 3.4, 0xb8503c, fabric, { sty: 1, trim: 0xe6c88a }).box(0, 0.15, -0.9, 2.3, 0.45, 0.9, c, fabric).box(0, 0.5, -1.3, 2.3, 0.75, 0.3, c, fabric).box(-1.2, 0.15, -0.9, 0.3, 0.75, 1.0, c, fabric).box(1.2, 0.15, -0.9, 0.3, 0.75, 1.0, c, fabric).box(0, 0.05, 1.3, 1.5, 0.5, 0.4, TIMBER, wood).box(0, 0.55, 1.3, 1.3, 0.85, 0.28, 0x2c2a2e).box(0, 0.62, 1.15, 1.1, 0.7, 0.03, [0.3, 0.6, 0.75], lamp, { b: [0.9] }).cyl(1.7, 0, -1, 0.04, 1.7, DARK).put('cone', 1.7, 1.55, -1, 0.7, 0.5, 0.7, [0.85, 0.62, 0.34], lamp, { b: [0.8] }) },
  shark(F) {
    const c = 0x64798a, u = 0xcfd6d6, a = 0.42, at = (l) => [Math.cos(a) * l, Math.sin(a) * l]
    F.put('taper', 0, -1, -0.45, 2.3, 5.4, 1.9, c, plain, { rx: a }).put('taper', 0, -1, -0.1, 1.9, 4.6, 1.75, u, plain, { rx: a }); const [y, z] = at(5.1)
    for (const s of [-1, 1]) F.box(0, y - 1.1, z - 0.45, 0.62, 2.3, 0.24, c, plain, { rx: a, rz: s * 0.72 }).box(s * 0.75, 0.9, 0.35, 0.5, 1.7, 0.2, c, plain, { rx: a, rz: s * -1.9 })
    F.put('wedge', 0, 1.2, 0.0, 0.2, 1.3, 1.2, c, plain); for (let i = 0; i < 7; i++) F.box(Math.sin(i * 0.9) * 1.3, 0.1 + 0.2 * (i % 2), Math.cos(i * 0.9) * 1.1, 0.5, 0.12, 0.4, 0xb5563a, plain, { ry: i, rz: 0.4 })
  },
  gnomes(F, r) { for (let i = 0; i < 14; i++) { const x = (i % 5) * 0.8 - 1.6 + r.range(-0.15, 0.15), z = Math.floor(i / 5) * 0.9 - 1 + r.range(-0.15, 0.15), a = r.range(-0.4, 0.4), G = F.sub(x, 0, z, a); G.put('taper', 0, 0, 0, 0.45, 0.5, 0.42, r.pick([0x3f6f9a, 0x4c7a52, 0x8a5a9a])).put('puff', 0, 0.42, 0.02, 0.32, 0.3, 0.3, 0xe2ad86).put('puff', 0, 0.36, 0.1, 0.3, 0.26, 0.22, 0xe6e0d4).put('cone', 0, 0.62, 0, 0.36, 0.55, 0.36, 0xc23c30) } },
  chess(F, r) { F.put('box', 0, 0.02, 0, 5, 0.12, 5, 0xcaa97c).put('box', 0, 0.1, 0, 5, 5, 0.06, 0xffffff, sign, { rx: -Math.PI / 2, b: CHESS, trim: [0, 0, 0] }); for (let i = 0; i < 11; i++) { const c = i % 2 ? 0x3a302c : 0xe8dcc0, x = (Math.floor(r() * 8) - 3.5) * 0.625, z = 2.5 - (Math.floor(r() * 8) + 0.5) * 0.625, h = 0.5 + r() * 0.5; F.put('taper', x, 0.15, z - 0.02, 0.42, h, 0.42, c).put('puff', x, 0.05 + h, z - 0.02, 0.3, 0.3, 0.3, c) } },
  tent(F, r) { F.put('prism', 0, 0, 0, 2.4, 1.7, 3, 0xd8823e, awning, { trim: 0xc9682c }).put('prism', 0, 0, 1.42, 1.3, 1.1, 0.2, 0x3a2a26).box(1.9, 0, 1.6, 0.7, 0.18, 0.18, 0x5a3a28, wood, { ry: 0.6 }).box(1.9, 0, 1.6, 0.7, 0.18, 0.18, 0x5a3a28, wood, { ry: -0.6 }).put('cone', 1.9, 0.12, 1.6, 0.5, 0.75, 0.5, [0.85, 0.36, 0.08], lamp, { b: [2.2] }).cyl(2.9, 0, 1.3, 0.22, 0.4, TIMBER, wood) },
  boat(F, r) { F.put('hip', 0, 1.35, 0, 1.9, 1.0, 5, 0xb9473a, wood, { rz: Math.PI }).box(0, 1.25, 0, 2.0, 0.14, 5.1, 0xeadfca, wood).box(0, 1.35, -0.6, 1.3, 1.1, 1.7, 0xeadfca, plaster, { b: [0, 0, 0, 3] }).box(0, 2.45, -0.6, 1.6, 0.14, 2.0, 0x3f7f7c).cyl(0, 1.3, 1.2, 0.07, 4.2, TIMBER, wood).put('flag', 0, 4.9, 1.2, 1.1, 0.6, 1, 0xe2ae45, flag); for (const z of [-1.5, 1.5]) F.box(0, 0, z, 2.2, 0.4, 0.3, TIMBER, wood) },
  cat(F, r, s = 1) {
    const c = 0xd08038, k = 0xead6b4, d = 0xa9581f; F.put('blob', 0, -0.5 * s, 0, 5.2 * s, 3.1 * s, 3.5 * s, c)
    for (let i = 0; i < 4; i++) F.put('blob', (-1.5 + i * 0.75) * s, 0.35 * s, -0.05 * s, 0.34 * s, (2.32 - Math.abs(i - 1.6) * 0.2) * s, (3.0 - Math.abs(i - 1.6) * 0.3) * s, d)
    const H = F.sub(2.3 * s, 0, 1.0 * s, 0.5); H.put('blob', 0, -0.1 * s, 0, 2.5 * s, 2.0 * s, 2.0 * s, c).put('blob', 0, 0.12 * s, 0.72 * s, 1.2 * s, 0.8 * s, 0.8 * s, k).put('puff', 0, 0.62 * s, 1.06 * s, 0.3 * s, 0.22 * s, 0.22 * s, 0xc9605a)
    for (const q of [-1, 1]) H.put('pyr', q * 0.72 * s, 1.45 * s, 0, 0.85 * s, 1.0 * s, 0.5 * s, c).put('pyr', q * 0.72 * s, 1.45 * s, 0.1 * s, 0.5 * s, 0.7 * s, 0.4 * s, 0xc98a80).box(q * 0.55 * s, 0.98 * s, 0.93 * s, 0.42 * s, 0.07 * s, 0.1 * s, 0x3a2420, plain, { rz: q * 0.25 })
    for (let i = 0; i < 9; i++) { const a = 2.7 + i * 0.32; F.put('puff', Math.cos(a) * 2.9 * s, -0.1 * s, Math.sin(a) * -2.2 * s, 1.0 * s, 0.95 * s, 1.0 * s, i > 7 ? k : i % 3 === 1 ? d : c) }
  },
  hoop(F, r) { F.box(0, 0, 0, 7.4, 0.1, 9.4, 0x3f7f78, roof, { sty: ROOF.court }).box(0, 0.09, 0, 7, 0.03, 0.12, CREAM).put('cyl', 0, 0.075, 0, 2.6, 0.03, 2.6, 0xc9704a).box(0, 0.09, 4.5, 7, 0.03, 0.12, CREAM).box(0, 0.09, -4.5, 7, 0.03, 0.12, CREAM); for (const s of [-1, 1]) F.box(s * 3.5, 0.09, 0, 0.12, 0.03, 9, CREAM).box(0, 0, s * 4.6, 0.16, 3.2, 0.16, DARK).box(0, 2.6, s * 4.4, 1.5, 1.0, 0.1, CREAM).put('cyl', 0, 2.75, s * 4.05, 0.55, 0.06, 0.55, 0xd8623e); F.put('puff', 1.1, 0.06, 1.7, 0.42, 0.42, 0.42, 0xd8762e) },
  picnic(F, r) { F.box(0, 0.03, 0, 2.6, 0.05, 2, 0xc9463c, fabric, { sty: 1, trim: 0xf0e7d6 }).box(0.5, 0.08, 0.2, 0.6, 0.35, 0.4, TIMBER, wood).put('puff', -0.6, 0.06, 0.3, 0.34, 0.3, 0.34, 0x6f9a42).put('puff', -0.4, 0.06, -0.4, 0.24, 0.24, 0.24, 0xd8503c) },
}
const JOKES = ['duck', 'sofa', 'gnomes', 'chess', 'tent', 'boat', 'cat', 'picnic']
let joke = 0, ad = 0
const AD = [0, 13, 3, 7, 1, 9, 5, 12, 2, 6, 8, 4, 10, 11, 15]
export const resetJokes = (seed) => { joke = 0; ad = seed % 7 }

/** Furnish a flat roof of w x d. Themes keep neighbouring roofs from looking alike. */
export function furnish(F, r, w, d, lod, theme) {
  if (lod > 1) { // far roofs: a few big shapes only
    F.box(r.range(-0.2, 0.2) * w, 0, -d * 0.2, 3.2, 2.7, 2.8, CREAM); if (r() < 0.5) F.box(r.range(-0.25, 0.25) * w, 0, d * 0.2, 3, 1.5, 2, STEEL, metal); if (theme === 'tank' && r() < 0.6) F.cyl(-w * 0.25, 2, -d * 0.25, 1.5, 3, 0x8a5a38, wood).put('cone', -w * 0.25, 5, -d * 0.25, 3.3, 1.1, 3.3, 0x6d7a80); return
  }
  const cx = w / 2 - 2.1, cz = d / 2 - 1.9, s = r() < 0.5 ? -1 : 1, G = (x, z, a = 0) => F.sub(x, 0, z, a)
  const small = w < 8.5 || d < 8.5, tidy = () => r.range(-0.12, 0.12)
  props.hut(G(-s * Math.max(0, cx - 0.2), -cz + 0.1, r() < 0.5 ? 0 : s * Math.PI / 2), r, { w: small ? 2.3 : 3, c: r.pick([CREAM, 0xc99a74, 0xb9c0b8]) })
  const bits = (n, list) => { for (let i = 0; i < n; i++) props[r.pick(list)](G(r.range(-0.1, 1) * s * cx, r.range(0.2, 1) * -cz, tidy() + Math.PI / 2 * Math.floor(r() * 4)), r) }
  switch (small ? r.pick(['tech', 'laundry', 'beds', 'terrace']) : theme) {
    case 'pool': props.pool(G(0, d * 0.13), r, { w: Math.min(w - 4.4, 8), d: Math.min(d * 0.3, 4) }); props.parasol(G(s * cx, -cz * 0.55), r); bits(1, ['ac']); break
    case 'terrace': props.terrace(G(0, d * 0.15), r, { w: Math.min(w - 2, 10), d: Math.min(d * 0.52, 7) }); bits(small ? 0 : 2, ['ac', 'vents', 'antenna', 'dish']); break
    case 'beds': case 'garden': props.beds(G(-s * w * 0.18, d * 0.18, tidy()), r); if (!small) { (r() < 0.5 ? props.greenhouse : props.pergola)(G(s * w * 0.24, d * 0.15, tidy()), r); for (let i = 0; i < 4; i++) { const x = r.range(-1, 1) * cx, z = d / 2 - 1.2; F.box(x, 0, z, 0.8, 0.6, 0.8, 0xb8643f).put('blob', x, 0.4, z, 1.5, 1.9, 1.5, r.pick(LEAF), leaf) } } bits(1, ['vents', 'dish']); break
    case 'solar': props.solar(G(0, d * 0.12), r, { w: Math.min(w - 3, 9), n: d > 12 ? 4 : 3 }); bits(2, ['ac', 'vents']); break
    case 'laundry': props.laundry(G(0, d * 0.16, tidy()), r, { w: Math.min(w - 2.6, 7) }); bits(small ? 1 : 2, ['antenna', 'vents', 'dish', 'ac']); break
    case 'tank': props.tank(G(s * w * 0.2, -d * 0.08, r()), r); props.skylight(G(-s * w * 0.18, d * 0.2), r); bits(2, ['ac', 'vents', 'duct']); break
    case 'hoop': if (d > 12.5 && w > 9.6) { props.hoop(G(s * 0.6, 1.2), r); break } // falls through on small roofs
    case 'joke': props[JOKES[joke++ % JOKES.length]](G(0, d * 0.14, r.range(-0.7, 0.7)), r); bits(2, ['ac', 'vents', 'antenna']); break
    case 'sign': { const a = Math.round((Math.atan2(-F.x, 12 - F.z) - F.ry) / (Math.PI / 2)) * Math.PI / 2, q = Math.abs(Math.cos(a)) > 0.5; props.billboard(G(Math.sin(a) * (w / 2 - 3), Math.cos(a) * (d / 2 - 3), a), r, undefined, Math.min((q ? w : d) - 1.5, 10.5), 1.8) } bits(2, ['ac', 'acBig', 'vents']); break
    default: props.acBig(G(-s * w * 0.12, d * 0.17, r() < 0.5 ? 0 : Math.PI / 2), r); props.skylight(G(s * w * 0.27, d * 0.2, Math.PI / 2), r); bits(3, ['ac', 'vents', 'dish', 'antenna', 'duct'])
  }
}
