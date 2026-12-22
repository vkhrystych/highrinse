import * as THREE from 'three'
import { Geo, kitMaterial, batch, dataTex, setPal, eye, GLASS, LAMP, lin } from './street-kit.js'
import { clamp, damp, lerp, smooth } from '../core/util.js'

// Vehicles: lofted bodies with real wheel arches and a glasshouse, one draw call for all of them, and the traffic that drives them.
// Palette slots: 1 paint, 2 second colour. +z is forward.
const PAINT = -1, TWO = -2, B = { BODY: 0, FRONT: 1, REAR: 2, STILL: 3 }
const DARK = 0x2a2630, CHROME = { metal: 1, rough: 0.28 }, chrome = 0xd9dde4, GLASS_C = 0x1f3a4a
const RIG = `void rig(inout vec3 p, inout vec3 n, int id){
  vec4 a = D(0), c = D(1); float b = aK.y;
  if (b > .5 && b < 2.5) { p -= aP.xyz; float r = -a.x / aP.w; RX(p, r); RX(n, r); if (b < 1.5) { RY(p, a.y); RY(n, a.y); } p += aP.xyz; }
  else if (b < .5) { p.y -= .35; RX(p, a.w); RX(n, a.w); RZ(p, c.x); RZ(n, c.x); p.y += .35 + a.z; }
  if (aK.w > .5 && aK.w < 3.5) vPp.w = aK.w < 2.5 ? c.y : c.z;
}`

const curve = (pts) => (z) => { if (z <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const k = (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), e = k * k * (3 - 2 * k); return lerp(pts[i - 1][1], pts[i][1], lerp(k, e, 0.55)) } return pts.at(-1)[1] }
const SIDE = [[0.95, 0], [0.985, 0.08], [1, 0.28], [1, 0.52], [0.985, 0.68], [0.955, 0.82], [0.9, 0.92], [0.8, 0.985], [0.5, 1.02], [0, 1.035]]

function wheel(g, x, z, r, w, front, o = {}) {
  const s = Math.sign(x), p = { bone: front ? B.FRONT : B.REAR, piv: [x, r, z, r] }, rot = [0, 0, -s * Math.PI / 2]
  g.rev([[r * 0.6, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.93, w / 2], [r * 0.7, w / 2], [r * 0.66, w * 0.36], [r * 0.6, w * 0.3], [0, w * 0.3]], 18, 0x26232b, { ...p, at: [x, r, z], rot, cols: [, , , , , , o.rim ?? chrome, o.rim ?? chrome], rough: 0.7 })
  g.rev([[r * 0.5, 0], [r * 0.42, w * 0.13], [r * 0.18, w * 0.2], [0, w * 0.21]], 14, o.hub ?? chrome, { ...p, at: [x + s * w * 0.31, r, z], rot, ...(o.hub ? { rough: 0.4 } : CHROME) })
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.ball(r * 0.075, [x + s * w * 0.36, r + Math.cos(a) * r * 0.55, z + Math.sin(a) * r * 0.55], DARK, { ...p, seg: 5, fine: 1 }) }
}

/** Car-shaped vehicle from a short description. Everything else is trimmings. */
function auto(q, c) {
  const g = new Geo(q), { L, W, base = 0.27, wr = 0.32, wz, top, belt, roof, cab, tw = 0.8 } = c, H = L / 2, ra = wr + 0.075, rc = c.rc ?? 0.26, hi = q > 0.7, paint = c.paint ?? PAINT, low = c.low ?? paint
  g.base = { bone: B.BODY, rough: 0.34 }
  // ---- lower body
  const zs = new Set(hi ? [0, 0.012, 0.045, 0.1, 0.17, 0.26].flatMap((d) => [-H + d, H - d]) : [0, 0.05, 0.2].flatMap((d) => [-H + d, H - d]))
  for (const z of wz) for (let i = 0, n = hi ? 10 : 5; i <= n; i++) zs.add(z - ra * Math.cos(i / n * Math.PI))
  for (const [z] of top) if (Math.abs(z) < H - 0.27) zs.add(z)
  let Z = [...zs].sort((a, b) => a - b); Z = Z.filter((z, i) => !i || z - Z[i - 1] > 0.006); for (let i = 1; i < Z.length; i++) if (Z[i] - Z[i - 1] > (hi ? 0.34 : 0.8)) Z.splice(i, 0, (Z[i] + Z[i - 1]) / 2), i--
  const ty = curve(top), rnd = (z, r) => { const d = Math.max(0, r - (H - Math.abs(z))); return r - Math.sqrt(Math.max(0, r * r - d * d)) }
  const by = (z) => { let y = base + rnd(z, 0.14); for (const w of wz) { const d = Math.abs(z - w); if (d < ra + 0.001) y = Math.max(y, wr + Math.sqrt(Math.max(0, ra * ra - d * d))) } return y }
  const prof = hi ? SIDE : [SIDE[0], SIDE[2], SIDE[4], SIDE[6], SIDE[7], SIDE[9]], n = prof.length - 1
  const pt = (z, j) => { const k = j <= n ? j : 2 * n - j, s = j <= n ? -1 : 1, [x, v] = prof[k], b = by(z), t = Math.max(ty(z) - rnd(z, 0.2), b + 0.05); return [s * x * (W - rnd(z, rc) - (c.tuck?.(z) ?? 0)), lerp(b, t, Math.min(v, 1)) + (v > 1 ? (v - 1) * 0.9 : 0), z] }
  g.grid(Z.length + 1, 2 * n, (i, j) => { if (i === 0) return [0, pt(-H, 0)[1], -H - 0.004]; if (i === Z.length + 1) return [0, pt(H, 0)[1], H + 0.004]; return pt(Z[i - 1], j) }, paint, { keep: () => true, dark: 0.1 })
  if (low !== paint) g.grid(Z.length - 1, 4, (i, j) => { const z = Z[i], y = clamp(pt(z, 0)[1], base, base + 0.16); return [[-1.012, -1.02, 0, 1.02, 1.012][j] * (W - rnd(z, rc)), y + (j === 0 || j === 4 ? -0.02 : 0.14), z] }, low, { keep: (i, j) => (j === 0 || j === 3) && Math.max(by(Z[i]), by(Z[i + 1])) < base + 0.15 && Math.abs(Z[i] + Z[i + 1]) / 2 < H - 0.3 })
  g.box(W * 2 - 0.36, 0.3, L - 0.3, [0, base + 0.16, 0], 0x1c1a22, { r: 0.02, rough: 0.9 }); for (const z of wz) g.box(W * 2 - 0.3, 0.42, ra * 2.05, [0, wr + 0.24, z], 0x1c1a22, { r: 0, rough: 0.95 })
  const sx = (y, z = 0) => { const b = by(z), t = ty(z), v = (y - b) / (t - b); let x = 1; for (let i = 1; i < SIDE.length; i++) if (v <= SIDE[i][1]) { x = lerp(SIDE[i - 1][0], SIDE[i][0], (v - SIDE[i - 1][1]) / (SIDE[i][1] - SIDE[i - 1][1])); break } return x * (W - rnd(z, rc)) }
  for (const z of wz) for (const s of [-1, 1]) { g.torus(ra + 0.008, 0.032, [s * (W - 0.012), wr, z], c.flare ?? paint, { seg: 16, tube: 5, arc: [0.16, Math.PI - 0.16], rot: [0, Math.PI / 2, 0] }); wheel(g, s * (W - 0.125), z, wr, 0.22, z > 0, c.wheel) }
  // ---- glasshouse: z0 tail base, z1 roof start, z2 roof end, z3 windscreen base
  if (cab) {
    const [z0, z1, z2, z3] = cab, h = roof - belt, F = hi ? [0, 0.09, 0.76, 0.87, 0.95, 0.992, 1, 1, 1] : [0, 0.09, 0.76, 0.93, 1, 1], I = hi ? [0, 0, 0, 0.004, 0.03, 0.085, 0.2, 0.45, 1] : [0, 0, 0, 0.02, 0.12, 1], m = F.length - 1, wb = c.wb ?? W * 0.955, dome = c.dome ?? 0.035
    const bars = c.bars ?? [], zz = [z0, z1, z2, z3]; for (const b of bars) zz.push(b - 0.045, b + 0.045); for (const [a, b] of c.panels ?? []) zz.push(a, b); for (const k of hi ? [0.2, 0.45, 0.72, 0.92] : [0.5]) zz.push(lerp(z0, z1, k), lerp(z3, z2, k)); const ZZ = [...new Set(zz)].sort((a, b) => a - b)
    const prof2 = (z) => (z < z1 ? h * Math.sin(clamp((z - z0) / (z1 - z0)) * Math.PI / 2) ** (c.er ?? 0.9) : z > z2 ? h * Math.sin(clamp((z3 - z) / (z3 - z2)) * Math.PI / 2) ** (c.ef ?? 0.9) : h)
    const P = (off) => (i, j) => { const z = ZZ[i], k = j <= m ? j : 2 * m - j, s = j <= m ? -1 : 1, t = prof2(z), y = Math.min(F[k] * h, t), w = lerp(wb, W * tw, y / h) - (z < z1 ? rnd2(z - z0, 0.2) : rnd2(z3 - z, 0.2)); const bulge = k === m ? 1 : k === m - 1 ? 0.75 : k === m - 2 && hi ? 0.4 : 0; return [s * (w * (1 - I[k]) + (I[k] < 0.3 ? off : 0)), belt + y - (k ? 0 : 0.11 * clamp(Math.min(z3 - z, z - z0) / 0.3)) + dome * bulge * (t / h) + (k > 3 || t < h ? off : 0) * (t > 0.02 ? 1 : 0), z + (z > z2 ? off : z < z1 ? -off : 0)] }
    const rnd2 = (d, r) => { const e = Math.max(0, r - d); return (r - Math.sqrt(Math.max(0, r * r - e * e))) * 0.7 }
    g.grid(ZZ.length - 1, 2 * m, P(0), GLASS_C, { lamp: GLASS })
    const inP = (z) => (c.panels ?? []).some(([a, b]) => z > a && z < b), roofC = c.roofC ?? paint
    g.grid(ZZ.length - 1, 2 * m, P(0.014), roofC, { keep: (i, j) => { const z = (ZZ[i] + ZZ[i + 1]) / 2, k = Math.min(j, 2 * m - 1 - j); return z > z1 && z < z2 && k >= (hi ? 4 : 2) } })
    g.grid(ZZ.length - 1, 2 * m, P(0.014), paint, { keep: (i, j) => { const z = (ZZ[i] + ZZ[i + 1]) / 2, k = Math.min(j, 2 * m - 1 - j); return (k === 0) || (k < (hi ? 4 : 2) && (inP(z) || bars.some((b) => Math.abs(z - b) < 0.046))) || (c.solidTail && z < z1 && k < 99 && (k < 2 || hi ? true : true)) } })
    for (const s of [-1, 1]) {   // pillars
      const e = (z, off = 0) => { const y = Math.min(prof2(z), h * 0.985), w = lerp(wb, W * tw, y / h) - (z < z1 ? rnd2(z - z0, 0.2) : rnd2(z3 - z, 0.2)); return [s * (w - 0.012), belt + y + 0.004, z + off] }
      const a = [0.01, 0.25, 0.5, 0.75, 0.92], arc = c.solidTail ? [e(z1 + 0.05)] : [...a.map((k) => e(lerp(z0, z1, k))), e(z1)]; g.tube([...arc, e((z1 + z2) / 2), e(z2), ...a.map((k) => e(lerp(z3, z2, k))).reverse()], c.pillar ?? 0.038, paint, { len: hi ? 26 : 9, seg: 7 })
      // mirror
      const mz = z3 - (c.mz ?? 0.32), mx = s * (wb + 0.05); g.tube([[mx - s * 0.06, belt + 0.03, mz], [mx + s * 0.05, belt + 0.08, mz]], 0.014, DARK, { seg: 5, fine: 1 }); g.ball(0.085, [mx + s * 0.08, belt + 0.11, mz], c.mirror ?? paint, { seg: 9, sc: [0.85, 0.72, 0.55] }); g.ball(0.066, [mx + s * 0.08, belt + 0.11, mz - 0.022], GLASS_C, { seg: 8, sc: [0.95, 0.78, 0.5], lamp: GLASS, fine: 1 })
      // wiper, seams, handles
      if (s > 0 && !c.noWiper) for (const x of [-0.42, 0.12]) { const y1 = prof2(lerp(z3, z2, 0.42)); g.tube([[x, belt + 0.035, z3 + 0.004], [x + 0.36, belt + y1 * 0.75, lerp(z3, z2, 0.3) + 0.035]], 0.009, DARK, { seg: 4, fine: 1 }) }
    }
  }
  for (const z of c.seams ?? []) for (const s of [-1, 1]) { const y0 = Math.max(by(z), base) + 0.06, y1 = belt - 0.03; g.grid(10, 1, (i, j) => { const y = lerp(y0, y1, i / 10); return [s * (sx(y, z) + 0.008), y, z + (j ? 0.008 : -0.008) * s] }, paint, { k: 0.42, fine: 1 }) }
  for (const z of c.handles ?? []) for (const s of [-1, 1]) g.box(0.03, 0.03, 0.15, [s * (sx(belt - 0.12, z) + 0.012), belt - 0.12, z], chrome, { r: 0.01, ...CHROME, fine: 1 })
  // ---- face: lights, grille, bumpers, plates
  const f = c.face ?? {}, ly = f.y ?? 0.62, lx = f.x ?? W * 0.7, lr = f.r ?? 0.12, zf = (x, y) => { for (let d = 0; d < 0.5; d += 0.012) { const z = H - d; if (sx(Math.min(y, ty(z) - 0.02), z) > x && ty(z) - rnd(z, 0.2) > y) return z } return H - 0.5 }
  for (const s of [-1, 1]) {
    const z = zf(lx, ly)
    if (f.square) { g.box(lr * 2.1, lr * 1.35, 0.1, [s * lx, ly, z - 0.01], chrome, { r: 0.03, ...CHROME }); g.box(lr * 1.8, lr * 1.05, 0.05, [s * lx, ly, z + 0.032], 0xfff3cf, { r: 0.022, lamp: LAMP.HEAD, rough: 0.2 }) }
    else { g.ball(lr * 1.16, [s * lx, ly, z - 0.03], c.ring ?? chrome, { seg: 14, sc: [1, 1, 0.62], ...(c.ring ? {} : CHROME) }); g.ball(lr * 0.98, [s * lx, ly, z + 0.006], 0xfff3cf, { seg: 14, sc: [1, 1, 0.6], lamp: LAMP.HEAD, rough: 0.2 }) }
    g.ball(0.045, [s * (f.bx ?? lx), f.by ?? ly - lr - 0.07, zf(f.bx ?? lx, f.by ?? ly - lr - 0.07) + 0.002], 0xff9a2e, { seg: 8, sc: [1.4, 0.8, 0.6], lamp: LAMP.BLINK, rough: 0.25 })
    const ty0 = f.ty ?? ly + 0.02; const tx = f.tx ?? W * 0.8, tw2 = (f.tw ?? 0.12) / 2, th2 = (f.th ?? 0.22) / 2, zr = -zf(tx, ty0) - 0.03, rr = [0, s * -0.45, 0]; if (!f.noTail) { g.ball(1, [s * tx, ty0, zr - 0.022], c.ring ?? chrome, { seg: 14, sc: [tw2 + 0.018, th2 + 0.018, 0.045], rot: rr, ...(c.ring ? {} : CHROME) }); g.ball(1, [s * tx, ty0, zr - 0.045], 0xe0342c, { seg: 14, sc: [tw2, th2, 0.05], rot: rr, lamp: LAMP.TAIL, rough: 0.25 }); g.ball(0.04, [s * tx, ty0 - th2 - 0.055, -zf(tx, ty0 - th2 - 0.055) - 0.022], 0xff9a2e, { seg: 9, sc: [1.1, 0.8, 0.6], lamp: LAMP.BLINK, fine: 1 }) }
  }
  if (f.grille) { const [w, h, y] = f.grille; g.box(w, h, 0.05, [0, y, H + 0.002], f.gc ?? DARK, { r: 0.03, rough: 0.5 }); const k = Math.round(h / 0.05); for (let i = 1; i < k; i++) g.box(w * 0.92, 0.014, 0.02, [0, y - h / 2 + i * h / k, H + 0.03], chrome, { r: 0.005, ...CHROME, fine: 1 }) }
  if (f.badge) g.ball(0.05, [0, f.badge, H + 0.03], chrome, { seg: 9, sc: [1, 1, 0.4], ...CHROME })
  const bc = c.bumper ?? chrome, bo = c.bumper ? { rough: 0.6 } : CHROME, by0 = c.bumpY ?? base + 0.12
  for (const e of [1, -1]) g.tube([[-W * 0.985, by0, e * (H - 0.36)], [-W * 0.96, by0, e * (H - 0.1)], [-W * 0.78, by0, e * (H + 0.05)], [0, by0, e * (H + 0.075)], [W * 0.78, by0, e * (H + 0.05)], [W * 0.96, by0, e * (H - 0.1)], [W * 0.985, by0, e * (H - 0.36)]], c.bumpR ?? 0.062, bc, { len: 18, seg: 8, ...bo })
  g.decal(c.plate ?? 'plate', 0.42, 0.105, [0, by0 + 0.005, H + 0.142], {}); g.decal(c.plate ?? 'plate', 0.42, 0.105, [0, (f.py ?? by0 + 0.005), -H - (f.py ? 0.03 : 0.142)], { rot: [0, Math.PI, 0] })
  if (!c.noPipe) g.cyl(0.035, 0.035, 0.12, [W * 0.55, base - 0.0, -H + 0.0], 0x8a8f98, { seg: 8, rot: [Math.PI / 2, 0, 0], ...CHROME, fine: 1 })
  if (c.stripe) for (const s of [-1, 1]) g.grid(Z.length - 1, 1, (i, j) => { const z = clamp(Z[i], -H + 0.1, H - 0.1), y = c.stripe[0] + (j ? c.stripe[1] : 0); return [s * (sx(Math.min(y, ty(z) - 0.04), z) + 0.005), Math.max(y, by(z) + 0.02), z] }, c.stripe[2] ?? TWO, { keep: () => true, ...(s < 0 ? {} : { flip: 1 }) })
  c.more?.(g, { sx, zf, H, ty, belt, roof, W })
  return g
}

const cone = (g, at, s) => { g.rev([[0, -0.62], [0.05, -0.6], [0.29, 0.1], [0.26, 0.12], [0, 0.12]], 14, 0xe0a052, { at, sc: s }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.tube([[at[0] + Math.sin(a) * 0.055 * s, at[1] - 0.55 * s, at[2] + Math.cos(a) * 0.055 * s], [at[0] + Math.sin(a + 0.9) * 0.29 * s, at[1] + 0.09 * s, at[2] + Math.cos(a + 0.9) * 0.29 * s]], 0.014 * s, 0xc07f38, { seg: 4, fine: 1 }) }
  g.ball(0.33 * s, [at[0], at[1] + 0.28 * s, at[2]], 0xf7a0c0, { seg: 16, wob: (a, y) => 1 + 0.04 * Math.sin(a * 6 + y * 5) }); g.ball(0.26 * s, [at[0] + 0.02, at[1] + 0.62 * s, at[2]], 0xfff0d8, { seg: 14 }); g.ball(0.08 * s, [at[0] + 0.02, at[1] + 0.92 * s, at[2]], 0xe23b32, { seg: 9, rough: 0.2 }); g.tube([[at[0] + 0.02, at[1] + 0.98 * s, at[2]], [at[0] + 0.09 * s, at[1] + 1.12 * s, at[2]]], 0.012, 0x5a8a3a, { seg: 4 }) }
const rack = (g, x, y, z0, z1) => { for (const s of [-1, 1]) g.tube([[s * x, y, z0], [s * x, y + 0.05, z0 + 0.08], [s * x, y + 0.05, z1 - 0.08], [s * x, y, z1]], 0.016, 0x3a3640, { len: 9, seg: 5, rough: 0.4 }); for (let i = 0; i < 3; i++) g.tube([[-x, y + 0.055, lerp(z0 + 0.15, z1 - 0.15, i / 2)], [x, y + 0.055, lerp(z0 + 0.15, z1 - 0.15, i / 2)]], 0.016, chrome, { seg: 5, ...CHROME }) }

const TYPES = {
  // a bubble of a city car
  mini: { len: 3.3, make: (q) => auto(q, { L: 3.25, W: 0.8, wr: 0.29, wz: [-1.02, 1.04], base: 0.25, top: [[-1.62, 0.78], [-1.35, 0.86], [-0.6, 0.9], [0.55, 0.9], [1.05, 0.84], [1.62, 0.66]], belt: 0.86, roof: 1.42, cab: [-1.42, -0.72, 0.28, 0.86], tw: 0.74, rc: 0.42, dome: 0.05, bars: [-0.42], seams: [0.7, -0.38], handles: [-0.22], er: 0.8, wheel: { rim: 0xf6efe0, hub: null }, face: { y: 0.6, x: 0.52, r: 0.125, badge: 0.62, ty: 0.62, tx: 0.58, tw: 0.11, th: 0.17 }, more: (g, { H }) => { g.box(0.34, 0.022, 0.02, [0, 0.6, H + 0.02], chrome, { r: 0.008, ...CHROME, fine: 1 }) } }) },
  // family saloon
  sedan: { len: 4.1, make: (q) => auto(q, SEDAN) },
  taxi: { len: 4.1, make: (q) => auto(q, { ...SEDAN, paint: 0xffc02e, plate: 'plate2', more: (g, k) => {
    SEDAN.more(g, k); const y = k.roof + 0.05
    g.box(0.62, 0.05, 0.24, [0, y, -0.15], DARK, { r: 0.02 }); g.box(0.56, 0.17, 0.2, [0, y + 0.1, -0.15], 0xffe27a, { r: 0.05, lamp: LAMP.SIGN }); for (const s of [-1, 1]) g.decal('taxi', 0.46, 0.15, [0, y + 0.1, -0.15 + s * 0.108], { rot: [0, s < 0 ? Math.PI : 0, 0], glow: 0.9 })
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.decal('chk', 0.44, 0.11, [s * (k.sx(0.6, 0) + 0.008), 0.6, -0.84 + i * 0.42], { rot: [0, s * Math.PI / 2, 0] })
  } }) },
  // estate off on holiday, sofa on the roof
  wagon: { len: 4.1, make: (q) => auto(q, { L: 4.05, W: 0.88, wr: 0.34, wz: [-1.2, 1.24], base: 0.33, top: [[-2.02, 0.94], [-0.8, 1.0], [0.9, 0.98], [1.5, 0.93], [2.02, 0.78]], belt: 0.97, roof: 1.6, cab: [-1.98, -1.7, 0.42, 0.98], tw: 0.83, bars: [-1.02, -0.3], seams: [0.82, -0.26, -0.98], handles: [-0.1, -0.84], flare: 0x3a3640, low: 0x3a3640, bumper: 0x3a3640, bumpY: 0.46, face: { y: 0.74, x: 0.62, r: 0.115, square: 1, grille: [0.72, 0.16, 0.74], ty: 0.86, tx: 0.76, th: 0.34 }, more: (g, k) => { rack(g, 0.6, k.roof + 0.03, -1.55, 0.3) } }) },
  moving: { len: 4.1, make: (q) => { const g = TYPES.wagon.make(q), y = 1.72; g.base = { bone: B.BODY, rough: 0.85 }; g.box(0.95, 0.2, 1.5, [0, y + 0.1, -0.62], 0xc8553d, { r: 0.07, bev: 2 }); g.box(0.95, 0.2, 0.66, [0, y + 0.27, -0.96], 0xd8694a, { r: 0.07, bev: 2 }); g.box(0.95, 0.2, 0.66, [0, y + 0.27, -0.28], 0xd8694a, { r: 0.07, bev: 2 }); for (const z of [-1.42, 0.16]) g.box(0.98, 0.42, 0.18, [0, y + 0.24, z], 0xb84a36, { r: 0.08, bev: 2 }); g.box(0.22, 0.52, 1.5, [-0.42, y + 0.34, -0.62], 0xb84a36, { r: 0.08, bev: 2 })
    // the cactus insisted on coming
    g.can(0.11, 0.14, 0.2, [0.12, y + 0.46, -0.3], 0xd9774a, { seg: 12 }); g.tube([[0.12, y + 0.55, -0.3], [0.12, y + 0.98, -0.3]], 0.075, 0x4f9a55, { seg: 9 }); for (const s of [-1, 1]) g.tube([[0.12, y + (s > 0 ? 0.72 : 0.66), -0.3], [0.12 + s * 0.15, y + (s > 0 ? 0.73 : 0.67), -0.3], [0.12 + s * 0.165, y + (s > 0 ? 0.94 : 0.84), -0.3]], 0.042, 0x4f9a55, { len: 7, seg: 7 }); g.ball(0.04, [0.12, y + 1.06, -0.3], 0xf27aa0, { seg: 7 })
    for (const z of [-1.1, -0.05]) g.tube([[-0.62, 1.66, z], [-0.56, y + 0.58, z], [0, y + 0.42, z], [0.5, y + 0.38, z], [0.62, 1.66, z]], 0.012, 0xffd23d, { len: 14, seg: 4 }); return g } },
  // snail express
  van: { len: 4.4, make: (q) => auto(q, { ...VAN, more: (g, k) => { for (const s of [-1, 1]) g.decal('snail', 1.86, 0.93, [s * 0.927, 1.22, -0.98], { rot: [0, s * Math.PI / 2, 0], bend: 0 }); g.decal('snail', 1.1, 0.55, [0, 1.32, -2.228], { rot: [0, Math.PI, 0] }); g.box(0.012, 1.15, 0.01, [0, 1.25, -2.225], DARK, { r: 0 }) } }) },
  ice: { len: 4.4, make: (q) => auto(q, { ...VAN, paint: 0xfff0dc, low: 0xf7a0b8, flare: 0xf7a0b8, mirror: 0xf7a0b8, ring: null, stripe: null, more: (g, k) => {
    cone(g, [0, 2.75, -0.7], 0.95); const s = -1, x = 0.925                                      // hatch on the kerb side
    g.box(0.05, 0.78, 1.5, [s * x, 1.5, -0.95], 0x3a2a38, { r: 0.02 }); g.box(0.3, 0.05, 1.6, [s * (x + 0.12), 1.1, -0.95], 0xf4f0e8, { r: 0.02 }); for (let i = 0; i < 8; i++) g.box(0.6, 0.03, 0.2, [s * (x + 0.28), 1.93, -0.95 - 0.7 + i * 0.2], i % 2 ? 0xfff4e4 : 0xf0607a, { r: 0.01, rot: [0, 0, -s * 0.3] }); for (let i = 0; i < 8; i++) g.box(0.03, 0.12, 0.2, [s * (x + 0.565), 1.79, -0.95 - 0.7 + i * 0.2], i % 2 ? 0xfff4e4 : 0xf0607a, { r: 0.01 })
    for (let i = 0; i < 6; i++) { g.rev([[0, 0], [0.05, 0.12], [0, 0.12]], 8, 0xe0a052, { at: [s * (x + 0.06), 1.13, -1.5 + i * 0.2] }); g.ball(0.06, [s * (x + 0.06), 1.29, -1.5 + i * 0.2], [0xf7a8c4, 0x9adcc0, 0x8a5a3c, 0xfff0d8, 0xf0c04a, 0xc8609a][i], { seg: 8 }) }
    g.decal('lody', 1.0, 0.5, [-0.94, 0.8, -0.2], { rot: [0, -Math.PI / 2, 0] }); g.decal('lody', 1.9, 0.95, [0.934, 1.38, -0.98], { rot: [0, Math.PI / 2, 0] }); g.decal('lody', 1.1, 0.55, [0, 1.35, -2.228], { rot: [0, Math.PI, 0] }); for (const t of [-1, 1]) for (let i = 0; i < 9; i++) g.ball(0.05, [t * 0.78, 2.17, -1.95 + i * 0.36], [0xffd23d, 0xf0607a, 0x5fc4b8][i % 3], { seg: 7, lamp: LAMP.SIGN })
  } }) },
  // box truck: careful removals
  truck: { len: 6.2, make: (q) => {
    const g = auto(q, { L: 1.95, W: 0.94, wr: 0.4, wz: [0.05], base: 0.42, top: [[-0.97, 1.12], [0.5, 1.12], [0.97, 1.02]], belt: 1.1, roof: 1.98, cab: [-0.93, -0.86, 0.3, 0.8], tw: 0.86, seams: [0.62, -0.5], handles: [-0.36], solidTail: 1, bumper: 0x3a3640, bumpY: 0.52, bumpR: 0.085, flare: 0x3a3640, noPipe: 1, mz: 0.2, face: { y: 0.82, x: 0.66, r: 0.13, grille: [0.86, 0.26, 0.86], by: 0.66, noTail: 1 }, wheel: { hub: 0xf4efe0 } })
    const G2 = new Geo(q); G2.base = { bone: B.BODY, rough: 0.5 }; g.at = null
    const out = new Geo(q); out.put(g, [0, 0, 2.05]); for (let i = 0; i < out.K.length / 4; i++) if (out.K[i * 4 + 1] === B.FRONT || out.K[i * 4 + 1] === B.REAR) out.V[i * 4 + 2] += 2.05
    out.base = { bone: B.BODY, rough: 0.5 }; out.box(0.86, 0.2, 4.6, [0, 0.62, -0.7], 0x2f2b35, { r: 0.02 }); out.box(2.0, 1.98, 4.0, [0, 1.79, -1.1], 0xfff3df, { r: 0.05, bev: 1 }); for (const s of [-1, 1]) { out.box(0.04, 0.16, 4.02, [s * 1.0, 0.92, -1.1], PAINT, { r: 0.01 }); out.decal('movers', 3.1, 1.55, [s * 1.008, 1.82, -1.1], { rot: [0, s * Math.PI / 2, 0] }); out.box(0.03, 0.03, 4.0, [s * 1.0, 2.76, -1.1], chrome, { r: 0.01, ...CHROME }); wheelsTruck(out, s) ; out.box(0.16, 0.12, 0.06, [s * 0.82, 0.66, -3.08], 0xe0342c, { r: 0.02, lamp: LAMP.TAIL }); out.box(0.1, 0.12, 0.06, [s * 0.66, 0.66, -3.08], 0xff9a2e, { r: 0.02, lamp: LAMP.BLINK }) }
    out.box(1.88, 1.8, 0.03, [0, 1.79, -3.1], 0xe9dcc4, { r: 0.01 }); for (let i = 0; i < 6; i++) out.box(1.86, 0.02, 0.02, [0, 1.05 + i * 0.29, -3.12], 0xc8b898, { r: 0, fine: 1 }); out.box(1.9, 0.07, 0.1, [0, 0.5, -3.06], 0x3a3640, { r: 0.02 }); out.decal('plate2', 0.42, 0.105, [0, 0.66, -3.12], { rot: [0, Math.PI, 0] }); out.box(1.7, 0.36, 0.5, [0, 2.2, 1.2], PAINT, { r: 0.16, bev: 2 })
    return out
  } },
  // line 13, up and down
  bus: { len: 8.4, make: (q) => auto(q, { L: 8.3, W: 1.08, wr: 0.44, wz: [-2.45, 2.55], base: 0.34, top: [[-4.15, 1.24], [4.15, 1.24]], belt: 1.22, roof: 2.72, cab: [-4.12, -3.96, 3.94, 4.12], tw: 0.94, wb: 1.075, rc: 0.24, dome: 0.05, er: 0.5, ef: 0.5, roofC: 0xfff0dc, bars: [-2.9, -1.75, -0.6, 0.55, 1.7, 2.95], flare: DARK, bumper: 0x3a3640, bumpY: 0.5, bumpR: 0.09, mz: 0.1, stripe: [0.98, 0.14, 0xfff0dc], noPipe: 1, wheel: { hub: 0xfff0dc }, face: { y: 0.78, x: 0.78, r: 0.135, badge: 0.92, ty: 0.9, tx: 0.88, th: 0.42, py: 0.72 }, more: (g, k) => {
    g.box(1.5, 0.34, 0.1, [0, 2.58, 4.08], 0x1d1a26, { r: 0.03 }); g.decal('dest', 1.36, 0.3, [0, 2.58, 4.136], { glow: 1 }); g.box(1.3, 0.26, 2.0, [0, 2.86, -1.4], 0xf0e2cc, { r: 0.1, bev: 2 }); g.box(1.1, 0.16, 1.0, [0, 2.82, 1.6], 0xf0e2cc, { r: 0.07 })
    const s = -1; for (const z of [3.42, -0.02]) { g.box(0.03, 1.95, 0.98, [s * 1.082, 1.42, z], 0x3a3640, { r: 0.01 }); for (const t of [-1, 1]) g.box(0.03, 1.72, 0.4, [s * 1.094, 1.46, z + t * 0.225], GLASS_C, { r: 0.01, lamp: GLASS }) }       // doors, kerb side
    for (const t of [-1, 1]) g.decal('ad', 2.4, 0.42, [t * 1.093, 0.73, t > 0 ? -1.25 : -0.1], { rot: [0, t * Math.PI / 2, 0] }); g.box(1.5, 0.5, 0.05, [0, 1.0, -4.16], DARK, { r: 0.04 }); for (let i = 0; i < 5; i++) g.box(1.4, 0.025, 0.03, [0, 0.84 + i * 0.08, -4.19], 0x57525e, { r: 0, fine: 1 })
    // passengers looking out
    const r = (i) => (Math.sin(i * 91.7) * 43758.5) % 1; for (const t of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -3.4 + i * 1.12 + r(i + t) * 0.12; if (Math.abs(r(i * 3 + t)) < 0.25) continue; g.ball(0.15, [t * 0.965, 1.63, z], [0xf0c4a0, 0xc88a60, 0x9a6440][i % 3], { seg: 10, sc: [0.75, 1, 0.9] }); g.ball(0.158, [t * 0.955, 1.665, z - 0.03], [0x4a2a1e, 0xd99a45, 0x2b1d20, 0xb8502c][(i + 1) % 4], { seg: 10, th: [0, 1.4], sc: [0.8, 1, 1] }) ; g.box(0.2, 0.3, 0.34, [t * 0.93, 1.36, z], [0xe8604a, 0x3f9fc4, 0xf0b840, 0x5fae7a][i % 4], { r: 0.08 }) }
  } }) },
}
function wheelsTruck(g, s) { for (const z of [-2.05, -2.85 + 0.0]) wheel(g, s * 0.82, z + 0.35, 0.4, 0.26, false, { hub: 0xf4efe0 }); g.box(0.3, 0.05, 1.9, [s * 0.84, 0.88, -2.08], 0x3a3640, { r: 0.02 }) }
const SEDAN = { L: 4.05, W: 0.87, wr: 0.32, wz: [-1.22, 1.26], top: [[-2.02, 0.84], [-1.4, 0.92], [-0.9, 0.93], [0.8, 0.92], [1.5, 0.86], [2.02, 0.7]], belt: 0.91, roof: 1.45, cab: [-1.42, -0.82, 0.22, 0.9], tw: 0.76, bars: [-0.32], seams: [0.72, -0.28, -1.0], handles: [-0.12, -0.84], stripe: null, face: { y: 0.66, x: 0.62, r: 0.115, grille: [0.66, 0.15, 0.64], badge: 0.78, ty: 0.72, tx: 0.7, tw: 0.22, th: 0.13 }, more: (g, { sx }) => { for (const s of [-1, 1]) g.box(0.02, 0.028, 1.7, [s * (sx(0.56, 0) + 0.004), 0.56, 0.02], chrome, { r: 0.008, ...CHROME, fine: 1 }) } }
const VAN = { L: 4.4, W: 0.92, wr: 0.34, wz: [-1.38, 1.42], base: 0.32, top: [[-2.2, 1.08], [1.0, 1.08], [1.6, 1.0], [2.2, 0.8]], belt: 1.07, roof: 2.12, cab: [-2.18, -2.1, 0.75, 1.62], tw: 0.87, wb: 0.905, rc: 0.24, dome: 0.05, ef: 0.95, panels: [[-2.1, 0.0]], bars: [0.02], solidTail: 1, seams: [1.2, 0.06], handles: [0.24, -0.2], low: TWO, flare: TWO, bumper: 0x3a3640, bumpY: 0.46, face: { y: 0.74, x: 0.66, r: 0.13, badge: 0.86, ty: 0.8, tx: 0.72, tw: 0.13, th: 0.2 } }

const paints = [0xe0503c, 0xf0b23a, 0x3f86c0, 0xf0ead8, 0x3aa892, 0x7a64bc, 0xe88aa6, 0x33425c, 0x7fb0a0, 0xc8d4d8, 0xd98a4a], NAMES = Object.keys(TYPES)
let hi, lo, sh

export class Cars {
  constructor(parent, max) {
    hi ??= NAMES.map((k) => TYPES[k].make(1)); lo ??= NAMES.map((k) => TYPES[k].make(0.45)); sh ??= NAMES.map((k) => TYPES[k].make(0.25))
    this.data = dataTex(2, max); this.pal = dataTex(4, max)
    this.mesh = batch(parent, [...hi, ...lo, ...sh], max, kitMaterial({ key: 'cars', data: this.data, palette: this.pal, rig: RIG })); this.list = []
    const n = NAMES.length; this.mesh.shade = (g) => g % n + 2 * n
  }
  add(type, r, o = {}) {
    const ti = NAMES.indexOf(type), id = this.mesh.addInstance(this.mesh.ids[ti]), c = { id, ti, type, len: TYPES[type].len, x: 0, z: 0, yaw: 0, sc: 1, dist: r() * 9, vel: 0, acc: 0, pit: 0, pv: 0, by: 0, steer: 0, brake: 0, blink: 0, ph: r() * 9, lod: 0, scale: r.range(0.97, 1.03), roll: 0, ...o }
    const a = o.paint ?? (type === 'van' ? 0x2f8f86 : type === 'bus' ? 0xe0503c : type === 'truck' ? 0x3f86c0 : r.pick(paints)); setPal(this.pal, id, 0, [0, 0, 0, 0]); setPal(this.pal, id, 1, a); setPal(this.pal, id, 2, type === 'van' ? 0x1f6b66 : 0xfff0dc)
    this.list.push(c); return c
  }
  write(c, dt, t) {
    const far = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 + eye.y ** 2, l = c.lod ? (far < 44 * 44 ? 0 : 1) : far > 50 * 50 ? 1 : 0
    if (l !== c.lod) { c.lod = l; this.mesh.setGeometryIdAt(c.id, this.mesh.ids[c.ti + (l ? NAMES.length : 0)]) }
    // suspension: nose dives when braking, a little life when idling
    c.dist += c.vel * dt; c.pv += ((c.acc * 0.007 - c.pit) * 90 - c.pv * 9) * Math.min(dt, 0.03); c.pit += c.pv * Math.min(dt, 0.03)
    const d = this.data.image.data, o = c.id * 8, v = Math.min(1, c.vel / 5)
    d[o] = c.dist; d[o + 1] = c.steer; d[o + 2] = Math.sin(t * 9 + c.ph) * 0.006 * v + Math.sin(c.dist * 0.9 + c.ph) * 0.012 * v + (c.type && c.run && v < 0.1 ? Math.sin(t * 34) * 0.0015 : 0); d[o + 3] = clamp(c.pit, -0.05, 0.05)
    d[o + 4] = Math.sin(c.dist * 0.35 + c.ph) * 0.008 * v + c.roll; d[o + 5] = c.brake; d[o + 6] = c.blink
    const m = this.mesh._matricesTexture.image.data, k = c.id * 16, s = c.scale * c.sc, cs = Math.cos(c.yaw) * s, sn = Math.sin(c.yaw) * s
    m[k] = cs; m[k + 1] = 0; m[k + 2] = -sn; m[k + 3] = 0; m[k + 4] = 0; m[k + 5] = s; m[k + 6] = 0; m[k + 7] = 0; m[k + 8] = sn; m[k + 9] = 0; m[k + 10] = cs; m[k + 11] = 0; m[k + 12] = c.x; m[k + 13] = 0; m[k + 14] = c.z; m[k + 15] = 1
  }
  flush() { this.data.needsUpdate = true; this.mesh._matricesTexture.needsUpdate = true }
}
export const CAR_TYPES = TYPES
