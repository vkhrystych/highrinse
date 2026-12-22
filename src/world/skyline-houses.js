import { MAT, ROOF, WIN, pier, mul, mix3 } from './skyline-kit.js'
import { props, furnish, FUN } from './skyline-roofs.js'
import { smallUV, bigUV, artUV, CELL, ARTS } from './skyline-signs.js'

// Building archetypes. A house is drawn in a frame whose origin is the middle of its footprint, street side = +z.
// S: { w, d, h, r, lod, L, R, B (sides open to view), P (palette), shop, theme }. Each returns the height of its solid mass.
const { plain, plaster, brick, stone, glass, roof, tile, metal, sign, leaf, wood, lamp, awning, glazing } = MAT
const IRON = 0x2f3238, LEAF = [0x5f8a3c, 0x7da348, 0x4c7a45, 0x93a84a], FLOWER = [0xd8503c, 0xe6b03e, 0xd98aa0, 0xece2d0]
const HALF = Math.PI / 2

/** Pack everything the facade shader needs. The JS side uses the same grid to hang real things on windows. */
function wall(S, o) {
  const g = o.g ?? 0.6, fh = o.fh ?? 3.2, top = o.top ?? 0.9, cw = o.cw ?? 2.5, n = (l) => Math.max(1, Math.min(60, Math.round((l - pier(l) * 2) / cw)))
  const nf = o.nf ?? Math.max(1, Math.round((o.h - g - top) / fh)), h = g + nf * fh + top
  const nx = o.nx ?? n(o.w), nz = o.nz ?? n(o.d), blank = (S.L ? 0 : 2) + (S.R ? 0 : 4) + (S.B ? 0 : 8)
  return { ...o, g, fh, top, nf, h, nx, nz, p: { sty: (o.win ?? 0) + 8 * ((o.open ? 0 : blank) + (o.arcade ? 1 : 0)), trim: o.trim, seed: o.seed ?? S.r(), b: [nx + 64 * nz, nf + 64 * (o.roof ?? 0), g, fh] } }
}
const body = (F, x, y, z, W, col, m) => F.box(x, y, z, W.w, W.h, W.d, col, m, W.p)

/** Calls f(frame at the window centre facing out, column, floor, cell width) for every window of the open faces. */
function windows(F, S, W, f, faces = 'FLRB') {
  const face = (G, len, n, half) => { const cw = (len - pier(len) * 2) / n; for (let i = 0; i < n; i++) for (let k = 0; k < W.nf; k++) f(G, -len / 2 + pier(len) + (i + 0.5) * cw, W.g + (k + 0.5) * W.fh, half, i, k, cw) }
  if (faces.includes('F')) face(F, W.w, W.nx, W.d / 2)
  if (S.R && faces.includes('R')) face(F.sub(0, 0, 0, HALF), W.d, W.nz, W.w / 2)
  if (S.L && faces.includes('L')) face(F.sub(0, 0, 0, -HALF), W.d, W.nz, W.w / 2)
  if (S.B && faces.includes('B')) face(F.sub(0, 0, 0, Math.PI), W.w, W.nx, W.d / 2)
}
/** Stacked mouldings around the top; brackets when somebody can see them. */
function cornice(F, S, w, d, y, c, o = {}) {
  const k = o.k ?? 1, e = 0.012 * (S.r() * 6)
  if (S.lod > 1) { F.box(0, y - 0.8 * k, 0, w + 0.7 * k, 0.72 * k + e * 0.5, d + 0.7 * k, c, plain); return } y -= 0.16 * k
  F.box(0, y - 0.95 * k, 0, w + 0.22, 0.22 * k, d + 0.22, c).box(0, y - 0.42 * k, 0, w + 0.66 * k, 0.2 * k, d + 0.66 * k, c).box(0, y - 0.23 * k, 0, w + 0.96 * k, 0.24 * k + e, d + 0.96 * k, c)
  if (S.lod < 1) { const side = (G, len, half) => { const n = Math.round(len / 1.0); for (let i = 0; i < n; i++) G.box((i + 0.5) * len / n - len / 2, y - 0.8 * k, half + 0.16 * k, 0.24, 0.42 * k, 0.34 * k, mul(c, 0.93)) }; side(F, w, d / 2); if (S.R) side(F.sub(0, 0, 0, HALF), d, w / 2); if (S.L) side(F.sub(0, 0, 0, -HALF), d, w / 2); if (S.B) side(F.sub(0, 0, 0, Math.PI), w, d / 2) }
}
/** Parapet with a cap; returns the inner size. */
function parapet(F, S, w, d, y, c, cap, h = 0.9, m = plain) {
  const t = 0.3; if (S.lod > 1) return
  const p = { sty: 0, b: [0, 0, 0, 3], trim: c }
  for (const s of [-1, 1]) F.box(0, y - 0.02, s * (d / 2 - t / 2), w, h, t, c, m, p).box(s * (w / 2 - t / 2), y - 0.02, 0, t, h - 0.03, d - t * 2, c, m, p).box(0, y + h - 0.04, s * (d / 2 - t / 2), w + 0.16, 0.13, t + 0.18, cap).box(s * (w / 2 - t / 2), y + h - 0.045, 0, t + 0.18, 0.125, d - t, cap)
}
const roofKind = (S, theme) => theme === 'garden' || theme === 'picnic' ? ROOF.green : theme === 'pool' || theme === 'joke' ? ROOF.pavers : theme === 'terrace' ? S.r.pick([ROOF.pavers, ROOF.gravel]) : S.r.pick([ROOF.gravel, ROOF.gravel, ROOF.tar, ROOF.green, ROOF.pavers])

/** Shop front dressing: awnings, a lit fascia, hanging signs. */
function shopfront(F, S, w, half, g) {
  const r = S.r, n = Math.max(1, Math.floor(w / 4)), cw = (w - 0.8) / n
  F.box(0, g - 0.3, half + 0.08, w + 0.06, 0.24, 0.3, S.trim)
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.4 + (i + 0.5) * cw
    if (r() < 0.62) { const c = r.pick(FUN); F.put('wedge', x, g - 1.35, half + 0.72, cw - 0.3, 0.75, 1.4, c, awning, { trim: 0xefe6d0 }); if (S.lod < 1) for (let k = 0; k < 6; k++) F.box(x + (k - 2.5) * (cw - 0.3) / 6, g - 1.56, half + 1.4, (cw - 0.3) / 6 - 0.03, 0.24, 0.05, k % 2 ? 0xefe6d0 : c) }
    else F.box(x, g - 1.05, half + 0.08, cw - 0.4, 0.68, 0.12, 0xffffff, sign, { b: smallUV(Math.floor(r() * CELL.small)), trim: [0.12, 0, 0] })
    if (S.lod < 1 && r() < 0.3) F.box(x + cw / 2 - 0.1, g + 0.3, half + 0.55, 0.12, 0.8, 0.8, r.pick(FUN)).box(x + cw / 2 - 0.1, g + 1.05, half + 0.4, 0.05, 0.05, 0.9, IRON)
  }
}
const doorway = (F, S, x, half, c = S.r.pick([0x7a3b2c, 0x2f5f60, 0x3d4d68, 0x5c6b3c])) => F.box(x, 0, half + 0.02, 1.7, 2.9, 0.22, S.trim).box(x, 0, half + 0.1, 1.15, 2.3, 0.16, c, wood).box(x, 2.32, half + 0.1, 1.15, 0.4, 0.15, 0x9fc0c8, glazing, { b: [0.6, 1] }).box(x, 2.85, half + 0.35, 2.0, 0.16, 0.9, S.trim).box(x, 0, half + 0.5, 2, 0.18, 1, 0xb5aa98)

function sill(G, x, y, half, w, hh, c) { G.box(x, y - hh - 0.17, half + 0.12, w, 0.15, 0.36, c) }
function flowers(G, S, x, y, half, w) { G.box(x, y, half + 0.32, w, 0.24, 0.28, 0x9a5236); const r = S.r; for (let k = 0; k < 4; k++) G.put('bit', x + (k - 1.5) * w / 4.2, y + 0.16, half + 0.32 + r.range(-0.05, 0.05), 0.34, 0.3 + r() * 0.12, 0.36, r() < 0.45 ? r.pick(FLOWER) : r.pick(LEAF), leaf) }
function balcony(G, S, x, y, half, w, c, o = {}) {
  const t = o.deep ?? 1.05; G.box(x, y - 0.2, half + t / 2, w, 0.2, t, o.slab ?? S.trim)
  if (S.lod < 1 && !o.solid) { const n = Math.max(1, Math.round(w / 1.1)); for (let i = 0; i < n; i++) G.put('rail', x + (i - (n - 1) / 2) * w / n, y, half + t - 0.06, w / n, 1, 0.055, c); for (const s of [-1, 1]) G.put('rail', x + s * (w / 2 - 0.04), y, half + t / 2, t, 1, 0.055, c, plain, { ry: HALF }) }
  else { G.box(x, y, half + t - 0.05, w, 0.95, 0.09, c).box(x - w / 2 + 0.05, y, half + t / 2, 0.09, 0.95, t - 0.1, c).box(x + w / 2 - 0.05, y, half + t / 2, 0.09, 0.95, t - 0.1, c) }
  if (S.lod < 1 && S.r() < 0.45) { G.box(x + w * 0.3, y, half + t * 0.55, 0.42, 0.4, 0.42, 0xb8643f).put('puff', x + w * 0.3, y + 0.3, half + t * 0.55, 0.75, 1.0, 0.75, S.r.pick(LEAF), leaf) }
}
function dressWindows(F, S, W, o = {}) {
  if (S.lod > 0) return
  const r = S.r
  windows(F, S, W, (G, x, y, half, i, k, cw) => {
    const hw = W.win === WIN.wide || W.win === WIN.factory ? cw * 0.42 : W.win === WIN.shutter ? 0.75 : Math.min(cw * 0.3, 0.8), hh = Math.min(W.win === WIN.arch ? 1.02 : W.win === WIN.tall ? 1.18 : W.win === WIN.factory ? 1.05 : 0.86, W.fh * 0.42)
    sill(G, x, y, half, hw * 2 + 0.4, hh, S.trim)
    if (o.hood && W.win !== WIN.arch) { G.box(x, y + hh + 0.16, half + 0.14, hw * 2 + 0.44, 0.16, 0.34, S.trim); if (o.hood > 1 && k % 2 === 0) G.put('prism', x, y + hh + 0.32, half + 0.12, hw * 2 + 0.5, 0.36, 0.3, S.trim) }
    if (o.hood && W.win === WIN.arch) G.box(x, y + hh + 0.08, half + 0.12, 0.3, 0.38, 0.3, S.trim)
    const q = r(); if (q < 0.10) flowers(G, S, x, y - hh - 0.02, half, hw * 1.8); else if (q < 0.15 && W.win !== WIN.shutter) G.box(x, y - hh - 0.02, half + 0.3, 0.85, 0.52, 0.5, 0xd2cdc0).cyl(x, y - hh + 0.0, half + 0.56, 0.02, 0.01, IRON).box(x - 0.12, y - hh + 0.08, half + 0.56, 0.4, 0.34, 0.02, IRON)
  }, o.faces)
}
function dormer(G, S, x, y, z, w, col, tileC, kind = 0) {
  const h = 1.75; G.box(x, y, z, w, h, 1.9, col, plaster, { sty: WIN.sash + 8 * 14, trim: S.trim, b: [1 + 64, 1, 0.12, h - 0.2] })
  if (S.lod < 2) { if (kind) G.put('prism', x, y + h, z + 0.05, w + 0.36, 0.72, 2.2, tileC, tile, { trim: col }); else G.box(x, y + h, z + 0.08, w + 0.34, 0.18, 2.2, S.trim) }
}
/** Two real slabs with thickness, a gable wall between them and a ridge: ridge runs along local z. */
function gable(F, S, w, h, d, y, wallC, tileC, o = {}) {
  const ov = o.ov ?? 0.45
  if (S.lod > 1) { F.put('prism', 0, y - 0.05, 0, w + 0.5, h + 0.1, d + 0.4, tileC, tile, { trim: wallC, sty: o.slate ? 1 : 0 }); return }
  F.put('prism', 0, y, 0, w, h, d, tileC, tile, { trim: wallC })
  const L = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), t = 0.2, len = L + ov, cx = w / 4 + Math.cos(a) * ov / 2, cy = y + h / 2 - Math.sin(a) * ov / 2
  for (const s of [-1, 1]) F.box(s * (cx - Math.sin(a) * 0), cy + 0.02, 0, len, t, d + ov * 1.4, tileC, tile, { rz: -s * a, sty: o.slate ? 1 : 0, seed: 0.4 })
  F.cyl(0, 0, 0, 0.01, 0.01, tileC).put('cyl', 0, y + h + 0.12, -(d + ov * 1.4) / 2, 0.4, d + ov * 1.4, 0.4, mul(tileC, 0.85), plain, { rx: HALF })
}
/** Stepped gable wall in front of a pitched roof, the merchant-house look. */
function steps(F, S, w, h, y, z, c, m = plaster) {
  const n = 5; for (let i = 0; i < n; i++) { const ww = w * (1 - i / n) + 0.2; F.box(0, y + i * h / n - 0.02, z, ww, h / n + 0.02, 0.55, c, m, { sty: 0, b: [0, 0, 0, 3] }); F.box(0, y + (i + 1) * h / n - 0.02, z, ww + 0.22, 0.16, 0.75, S.trim) }
  F.put('puff', 0, y + h + 0.12, z, 0.6, 0.7, 0.6, S.trim); F.put('cyl', 0, y + h * 0.36, z + 0.24, 1.3, 0.12, 1.3, S.trim, plain, { rx: HALF }).put('cyl', 0, y + h * 0.36, z + 0.27, 0.95, 0.12, 0.95, 0x46606c, glazing, { rx: HALF, b: [0.5, 1] })
}
/** Round corner tower with a pointed or domed hat. */
function turret(F, S, x, z, h, R, col, m, W, hat, tileC) {
  const n = Math.max(6, Math.round(R * 2 * Math.PI / 2.4)); F.put('cyl', x, 0, z, R * 2, h, R * 2, col, m, { sty: W.win, trim: S.trim, b: [n, W.nf + 1, W.g, W.fh] })
  F.cyl(x, h - 0.5, z, R + 0.16, 0.3, S.trim).cyl(x, h - 0.2, z, R + 0.38, 0.26, S.trim)
  if (S.lod < 2 && W.g > 3) F.cyl(x, W.g - 0.3, z, R + 0.16, 0.24, S.trim)
  if (hat) { F.put('dome', x, h, z, R * 2 + 0.2, R * 1.35, R * 2 + 0.2, tileC, tile, { sty: 1 }).cyl(x, h + R * 1.3, z, 0.34, 0.8, S.trim).put('cone', x, h + R * 1.3 + 0.8, z, 0.9, 1.1, 0.9, tileC, metal) } else F.put('cone', x, h, z, R * 2 + 0.9, R * 2.5, R * 2 + 0.9, tileC, tile, { sty: 1 })
  const ty = h + R * (hat ? 1.3 : 2.45) + (hat ? 1.8 : 0); F.cyl(x, ty - 0.1, z, 0.05, 1.7, IRON).put('puff', x, ty + 0.1, z, 0.36, 0.36, 0.36, 0xd8ad4c); if (S.r() < 0.5) F.put('flag', x, ty + 0.95, z, 1.5, 0.75, 1, S.r.pick(FUN), MAT.flag)
}
function ghost(F, S, h, low) { // painted ad on a blank party wall that rises above the neighbour
  if (S.lod > 1 || h - low < 7 || S.r() > 0.55) return; const s = !S.L ? -1 : !S.R ? 1 : 0; if (!s) return
  const H = Math.min(h - low - 1.4, 10), G = F.sub(0, 0, 0, s * HALF); G.box(0, low + (h - low - H) * 0.6, S.w / 2 + 0.0, H / 2, H, 0.06, 0xffffff, sign, { b: artUV(Math.floor(S.r() * ARTS)), trim: [0, 0, 0] })
}

// ------------------------------------------------------------------ archetypes
export const houses = {
  /** Narrow merchant house, gable to the street. */
  merchant(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.plaster), t = r.pick(P.tile), g = S.shop ? 4 : 0.7, m = r() < 0.25 ? brick : plaster, col = m === brick ? r.pick(P.brick) : c, win = r.pick([WIN.sash, WIN.shutter, WIN.arch, WIN.tall])
    const W = wall(S, { w: S.w, d: S.d, h: S.h, g, fh: 3.15, top: 0.5, win, cw: win === WIN.shutter ? 2.6 : 2.2, trim: win === WIN.shutter ? r.pick(P.accent) : S.trim })
    body(F, 0, 0, 0, W, col, m); const rh = S.w * r.range(0.5, 0.68); gable(F, S, S.w, rh, S.d, W.h, col, t, { ov: 0.35 })
    if (S.lod < 2) { if (r() < 0.6) steps(F, S, S.w, rh + 0.5, W.h, S.d / 2 + 0.1, col, m); F.box(0, W.h - 0.32, S.d / 2 + 0.06, S.w + 0.1, 0.24, 0.36, S.trim); props.chimney(F.sub(S.w * 0.27, W.h + rh * 0.55, -S.d * 0.2), r, { smoke: r() < 0.12 }); if (S.shop) shopfront(F, S, S.w, S.d / 2, g); else doorway(F, S, (r() < 0.5 ? -1 : 1) * (S.w / 2 - 1.7), S.d / 2) }
    dressWindows(F, S, W, { hood: r() < 0.5 ? 1 : 0 }); return W.h
  },
  /** Long roof along the street with dormers. */
  longroof(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.plaster), t = r.pick(P.tile), g = S.shop ? 4 : 0.7, win = r.pick([WIN.sash, WIN.shutter, WIN.shutter, WIN.tall])
    const W = wall(S, { w: S.w, d: S.d, h: S.h, g, fh: 3.1, top: 0.45, win, cw: win === WIN.shutter ? 2.7 : 2.3, trim: win === WIN.shutter ? r.pick(P.accent) : S.trim })
    body(F, 0, 0, 0, W, c, plaster); const rh = S.d * r.range(0.32, 0.4), G = F.sub(0, 0, 0, HALF); gable(G, S, S.d, rh, S.w, W.h, c, t, { ov: 0.5 })
    const a = Math.atan2(rh, S.d / 2)
    if (S.lod < 2) {
      const n = Math.max(1, Math.round(S.w / 4.2)); for (let i = 0; i < n; i++) dormer(F, S, (i - (n - 1) / 2) * S.w / n, W.h + 0.45, S.d / 2 - 1.75, 1.55, c, t, 1)
      if (S.B) for (let i = 0; i < n; i++) dormer(F.sub(0, 0, 0, Math.PI), S, (i - (n - 1) / 2) * S.w / n, W.h + 0.45, S.d / 2 - 1.75, 1.55, c, t, 1)
      F.box(0, W.h - 0.3, S.d / 2 + 0.08, S.w + 0.12, 0.26, 0.4, S.trim).cyl(-S.w / 2 + 0.25, 0, S.d / 2 + 0.14, 0.08, W.h, 0x8c8478); props.chimney(F.sub(S.w * r.range(-0.36, 0.36), W.h + rh - 0.4, 0.9), r, { smoke: r() < 0.2 }); if (r() < 0.4) props.chimney(F.sub(-S.w * 0.4, W.h + rh * 0.4, -S.d * 0.22), r)
      for (let i = 0; i < 2; i++) if (r() < 0.5) F.box(r.range(-0.4, 0.4) * S.w, W.h + rh * 0.62 + 0.12, S.d * 0.19, 1.0, 0.1, 1.3, 0x9fc0c8, glazing, { rx: a, b: [1.2, 1] })
      if (S.shop) shopfront(F, S, S.w, S.d / 2, g); else doorway(F, S, r.range(-0.2, 0.2) * S.w, S.d / 2)
    }
    if (S.shark) props.shark(F.sub(S.w * 0.22, W.h + rh * 0.55, S.d * 0.2, 0.7))
    dressWindows(F, S, W, { hood: r() < 0.3 ? 1 : 0 }); return W.h
  },
  /** Boulevard apartment house: stone base, balconies, slate mansard, chimney stacks. */
  mansard(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.stone), slate = r.pick(P.slate), g = 4.1, W = wall(S, { w: S.w, d: S.d, h: S.h - 3.6, g, fh: 3.3, top: 0.7, win: WIN.tall, cw: 2.35, trim: S.trim }), rh = 3.7
    body(F, 0, 0, 0, W, c, stone); cornice(F, S, S.w, S.d, W.h + 0.12, S.trim, { k: 0.8 })
    if (S.corner && S.lod < 2) turret(F, S, S.corner * (S.w / 2 - 1.1), S.d / 2 - 1.1, W.h + 2.2, 2.5, c, stone, { ...W, g }, true, slate)
    F.put('hip', 0, W.h + 0.1, 0, S.w, rh, S.d, slate, tile, { sty: 1 }).box(0, W.h + rh + 0.05, 0, S.w * 0.72 + 0.4, 0.2, S.d * 0.72 + 0.4, S.trim, roof, { sty: ROOF.tar })
    if (S.lod < 2) {
      const row = (G, len, half, n) => { for (let i = 0; i < n; i++) dormer(G, S, -len / 2 + pier(len) + (i + 0.5) * (len - pier(len) * 2) / n, W.h + 0.42, half - 1.15, 1.4, S.trim, slate, (i + 1) % 2) }
      row(F, S.w * 0.92, S.d / 2, Math.max(2, W.nx - 1)); if (S.B) row(F.sub(0, 0, 0, Math.PI), S.w * 0.92, S.d / 2, Math.max(2, W.nx - 1)); if (S.R) row(F.sub(0, 0, 0, HALF), S.d * 0.9, S.w / 2, Math.max(2, W.nz - 2)); if (S.L) row(F.sub(0, 0, 0, -HALF), S.d * 0.9, S.w / 2, Math.max(2, W.nz - 2))
      for (const s of [-1, 1]) if (r() < 0.8) props.chimney(F.sub(s * (S.w / 2 - 0.7), W.h + rh - 0.6, r.range(-0.2, 0.2) * S.d, HALF), r, { n: 4, h: 1.5, c: mix3(c, 0xa9563b, 0.45), smoke: r() < 0.12 })
      const R = F.sub(0, W.h + rh + 0.25, 0); props[r.pick(['vents', 'skylight', 'antenna', 'beds', 'laundry', 'tent'])](R, r); props[r.pick(['ac', 'dish', 'vents'])](R.sub(S.w * 0.2, 0, -S.d * 0.2), r)
      for (const k of [1, W.nf - 1]) if (k > 0 && k < W.nf) { const y = g + k * W.fh + 0.22; const run = (G, len, half) => { G.box(0, y - 0.2, half + 0.4, len - 0.5, 0.18, 0.86, S.trim); if (S.lod < 1) { const n = Math.round((len - 0.5) / 1.1); for (let i = 0; i < n; i++) G.put('rail', (i - (n - 1) / 2) * (len - 0.5) / n, y - 0.02, half + 0.78, (len - 0.5) / n, 0.9, 0.06, IRON) } else G.box(0, y - 0.02, half + 0.78, len - 0.5, 0.8, 0.06, IRON) }; run(F, S.w, S.d / 2); if (S.R) run(F.sub(0, 0, 0, HALF), S.d, S.w / 2); if (S.L) run(F.sub(0, 0, 0, -HALF), S.d, S.w / 2) }
      shopfront(F, S, S.w, S.d / 2, g)
    }
    dressWindows(F, S, W, { hood: 2 }); return W.h + rh
  },
  /** Brick loft with a heavy cornice, fire escape and a furnished roof. */
  loft(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.brick), g = S.shop ? 4.2 : 0.7, win = r.pick([WIN.arch, WIN.tall, WIN.sash, WIN.wide]), th = S.theme, W = wall(S, { w: S.w, d: S.d, h: S.h, g, fh: win === WIN.arch || win === WIN.tall ? 3.5 : 3.2, top: 1.3, win, cw: win === WIN.wide ? 3.2 : 2.4, trim: S.trim, roof: roofKind(S, th) })
    body(F, 0, 0, 0, W, c, brick); cornice(F, S, S.w, S.d, W.h + 0.06, S.trim, { k: 1.15 }); parapet(F, S, S.w, S.d, W.h, c, S.trim, 0.95, brick)
    if (S.lod < 2) {
      for (const s of [-1, 1]) F.box(s * (S.w / 2 - 0.38), 0, S.d / 2 + 0.05, 0.75, W.h - 0.9, 0.22, mul(c, 0.94), brick, { b: [0, 0, 0, 3] })
      for (let k = 1; k < W.nf; k += 2) F.box(0, W.g + k * W.fh - 0.12, S.d / 2 + 0.03, S.w + 0.02, 0.2, 0.2, S.trim)
      if (S.shop) shopfront(F, S, S.w, S.d / 2, g); else doorway(F, S, 0, S.d / 2)
      if (W.nx > 3 && r() < 0.75) fireEscape(F, S, W)
      ghost(F, S, W.h, S.low ?? 0)
    }
    if (S.lod < 2 && S.r() < 0.16) F.box(0, W.h + 0.9, S.d / 2 - 0.2, S.w * 0.7, S.w * 0.175, 0.2, 0xffffff, sign, { b: smallUV(12 + Math.floor(r() * 4)), trim: [0.35, 0, 0] })
    furnish(F.sub(0, W.h, 0), r, S.w, S.d, S.lod, th); dressWindows(F, S, W, { hood: 1 }); return W.h
  },
  /** Painted townhouse with projecting bays and planted balconies. */
  bays(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.plaster), c2 = mix3(c, r.pick(P.accent), 0.0), g = S.shop ? 4 : 0.7, th = S.theme, W = wall(S, { w: S.w, d: S.d, h: S.h, g, fh: 3.2, top: 1.2, win: WIN.sash, cw: 2.5, trim: S.trim, roof: roofKind(S, th) })
    body(F, 0, 0, 0, W, c, plaster); cornice(F, S, S.w, S.d, W.h + 0.06, S.trim); parapet(F, S, S.w, S.d, W.h, c, S.trim, 0.85, plaster)
    const n = S.w > 11 ? 2 : 1, bw = 3.1, bh = W.nf * W.fh + 0.3, B = wall({ ...S, L: 1, R: 1, B: 0 }, { w: bw, d: 1.5, h: bh, g: 0.3, fh: W.fh, top: 0, nf: W.nf, nx: 1, nz: 1, win: WIN.wide, trim: S.trim, open: 1 })
    for (let i = 0; i < n; i++) {
      const x = n > 1 ? (i - 0.5) * S.w * 0.52 : 0
      F.box(x, g - 0.3, S.d / 2 + 0.55, bw, bh, 1.3, c2, plaster, B.p); if (S.lod < 2) { F.box(x, g + bh - 0.42, S.d / 2 + 0.55, bw + 0.4, 0.3, 1.6, S.trim).put('hip', x, g + bh - 0.12, S.d / 2 + 0.45, bw + 0.2, 0.7, 1.5, r.pick(P.slate), tile, { sty: 1 }); for (let k = 0; k < W.nf; k++) F.box(x, g + k * W.fh + 0.0, S.d / 2 + 0.56, bw + 0.14, 0.18, 1.42, S.trim) }
    }
    if (S.corner && S.lod < 2) turret(F, S, S.corner * (S.w / 2 - 1), S.d / 2 - 1, W.h + 1.6, 2.3, c, plaster, { ...W, win: WIN.sash }, r() < 0.4, r.pick(P.slate))
    if (S.lod < 2) { if (S.shop) shopfront(F, S, S.w, S.d / 2, g); else doorway(F, S, n > 1 ? 0 : S.w / 2 - 1.5, S.d / 2); ghost(F, S, W.h, S.low ?? 0) }
    furnish(F.sub(0, W.h, 0), r, S.w, S.d, S.lod, th); dressWindows(F, S, W, { hood: 1, faces: 'LRB' }); return W.h
  },
  /** Friendly mid-century block: ribbon windows, stacked balconies, planted roof. */
  slab(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.modern), a = r.pick(P.accent), g = 4.1, th = S.theme, W = wall(S, { w: S.w, d: S.d, h: S.h, g, fh: 3.1, top: 0.9, win: r.pick([WIN.wide, WIN.ribbon]), cw: 3.3, trim: 0x4b5358, roof: roofKind(S, th) })
    body(F, 0, 0, 0, W, c, r() < 0.5 ? plaster : stone); parapet(F, S, S.w, S.d, W.h, c, 0x6a7276, 0.8, plaster); if (S.lod > 1) F.box(0, W.h - 0.3, 0, S.w + 0.4, 0.5, S.d + 0.4, mul(c, 0.8), plain)
    const cols = Math.max(1, Math.floor(S.w / 5)), solid = r() < 0.5
    if (S.lod < 2) {
      for (let i = 0; i < cols; i++) for (let k = 0; k < W.nf; k++) { const x = (i - (cols - 1) / 2) * S.w / cols, y = W.g + k * W.fh + 0.2; balcony(F, S, x, y, S.d / 2, Math.min(3.6, S.w / cols - 0.7), (k + i) % 3 === 0 ? a : solid ? mul(c, 0.96) : a, { solid, slab: 0xd9d0c0, deep: 1.3 }) }
      F.box(S.w / 2 - 0.5, 0, S.d / 2 + 0.12, 0.5, W.h + 0.8, 0.5, a).box(-S.w / 2 + 0.5, 0, S.d / 2 + 0.12, 0.5, W.h + 0.8, 0.5, a); shopfront(F, S, S.w, S.d / 2, g)
      if (S.R || S.L) { const s = S.R ? 1 : -1, G = F.sub(0, 0, 0, s * HALF); for (let k = 0; k < W.nf; k++) G.box(0, W.g + k * W.fh - 0.1, S.w / 2 + 0.05, S.d + 0.1, 0.18, 0.24, 0xd9d0c0) }
    } else for (let k = 0; k < W.nf; k++) F.box(0, W.g + k * W.fh, S.d / 2 + 0.4, S.w * 0.8, 1, 0.9, mul(c, 0.95))
    furnish(F.sub(0, W.h, 0), r, S.w, S.d, S.lod, th); return W.h
  },
  /** Curtain wall office with fins and a set-back crown. */
  office(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.glass), fin = r.pick(P.fin), g = 4.6, setb = S.h > 34, W = wall(S, { w: S.w, d: S.d, h: setb ? S.h * r.range(0.62, 0.8) : S.h, g, fh: 3.5, top: 0.3, trim: fin, roof: roofKind(S, S.theme) })
    body(F, 0, 0, 0, W, c, glass)
    const fins = (G, w, h, half, y, step) => { const n = Math.round(w / step); for (let i = 0; i <= n; i++) G.box((i / n - 0.5) * (w - 0.1), y, half + 0.12, 0.2, h, 0.55, fin) }
    const st = S.lod < 1 ? 1.55 : S.lod < 2 ? 3.1 : 4.6, all = (G, w, d, h, y) => { fins(G, w, h, d / 2, y, st); fins(G.sub(0, 0, 0, Math.PI), w, h, d / 2, y, st); fins(G.sub(0, 0, 0, HALF), d, h, w / 2, y, st); fins(G.sub(0, 0, 0, -HALF), d, h, w / 2, y, st) }
    all(F, S.w, S.d, W.h - g + 0.7, g - 0.2)
    F.box(0, g - 0.6, 0, S.w + 0.5, 0.5, S.d + 0.5, fin).box(0, W.h - 0.3, 0, S.w + 0.5, 0.4, S.d + 0.5, fin)
    for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) F.box(x * (S.w / 2 + 0.05), 0, z * (S.d / 2 + 0.05), 0.7, g, 0.7, fin)
    parapet(F, S, S.w, S.d, W.h, fin, fin, 0.8); let H = W.h
    if (setb) { const w2 = S.w * 0.7, d2 = S.d * 0.68, W2 = wall(S, { w: w2, d: d2, h: S.h - W.h, g: 0.4, fh: 3.5, top: 0.3, trim: fin, roof: ROOF.tar }), G = F.sub(0, W.h, 0); body(G, 0, 0, 0, W2, c, glass); all(G, w2, d2, W2.h, 0); G.box(0, W2.h - 0.2, 0, w2 + 0.5, 0.9, d2 + 0.5, fin); H += W2.h; if (S.lod < 2) { props.acBig(F.sub(0, H + 0.7, 0), r); props.antenna(F.sub(w2 * 0.3, H + 0.7, d2 * 0.2), r); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * S.w * 0.22; F.box(x, W.h, S.d * 0.42, 1.2, 0.6, 0.8, 0xd9d0c0).put('blob', x, W.h + 0.4, S.d * 0.42, 1.5, 1.7, 1.3, r.pick(LEAF), leaf) } } } else furnish(F.sub(0, W.h, 0), r, S.w, S.d, S.lod, S.theme)
    return H
  },
  /** Stepped deco tower with vertical ribs and a glowing crown. */
  deco(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.stone), cap = r.pick(P.slate), g = 5, tall = S.h > 48, tiers = tall ? 4 : 3; let y = 0, w = S.w, d = S.d, H = 0; const cut = tall ? [0.52, 0.24, 0.14, 0.10] : [0.62, 0.24, 0.14]
    for (let i = 0; i < tiers; i++) {
      const W = wall({ ...S, L: 1, R: 1, B: 1 }, { w, d, h: S.h * cut[i], g: i ? 0.5 : g, fh: 3.5, top: 1.1, win: WIN.tall, cw: 2.2, trim: i ? S.trim : S.trim, roof: ROOF.pavers, open: 1 }), G = F.sub(0, y, 0); body(G, 0, 0, 0, W, i % 2 ? mul(c, 1.05) : c, stone)
      const rib = (Q, len, n, half) => { const cw = (len - pier(len) * 2) / n, sk = S.lod < 1 ? 1 : S.lod < 2 ? 2 : 3; for (let k = 0; k <= n; k += sk) Q.box(-len / 2 + pier(len) + k * cw, i ? 0 : g - 0.4, half + 0.1, 0.44, W.h - (i ? 0 : g - 0.4) + (k % 2 ? 0.2 : 0.5), 0.42, S.trim) }
      rib(G, w, W.nx, d / 2); rib(G.sub(0, 0, 0, Math.PI), w, W.nx, d / 2); rib(G.sub(0, 0, 0, HALF), d, W.nz, w / 2); rib(G.sub(0, 0, 0, -HALF), d, W.nz, w / 2)
      G.box(0, W.h - 0.45, 0, w + 0.36, 0.6, d + 0.36, S.trim, roof, { sty: ROOF.pavers }); if (!i) G.box(0, g - 0.6, 0, w + 0.5, 0.4, d + 0.5, S.trim)
      if (S.lod < 2 && i < tiers - 1) for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) G.put('pyr', a * (w / 2 - 0.7), W.h + 0.15, b * (d / 2 - 0.7), 1.1, 1.9, 1.1, cap, metal)
      y += W.h; H = y; w *= i ? 0.7 : 0.74; d *= i ? 0.7 : 0.74
    }
    F.box(0, y + 0.1, 0, w * 0.95, 2.2, d * 0.95, [0.85, 0.58, 0.28], lamp, { b: [0.55] }).box(0, y + 2.2, 0, w * 1.1, 0.35, d * 1.1, S.trim).put('pyr', 0, y + 2.5, 0, w * 1.05, w * 1.25, d * 1.05, cap, tile, { sty: 1 }).cyl(0, y + 2.4 + w * 1.15, 0, 0.12, 5.5, 0xc9a24e)
    for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) F.box(a * w * 0.46, y, b * d * 0.46, 0.7, 3.4, 0.7, S.trim)
    if (S.lod < 2) shopfront(F, S, S.w, S.d / 2, g); return H
  },
  /** Brick works with a sawtooth glass roof and a chimney stack. */
  works(F, S) {
    const r = S.r, P = S.P, c = r.pick(P.brick), W = wall(S, { w: S.w, d: S.d, h: Math.min(S.h, 11), g: 0.9, fh: 4.0, top: 1.0, win: WIN.factory, cw: 3.8, trim: 0x46544f, roof: ROOF.tar }), n = Math.max(2, Math.round(S.d / 4.4)), t = S.d / n
    body(F, 0, 0, 0, W, c, brick); if (S.lod < 2) F.box(0, W.h - 0.35, 0, S.w + 0.3, 0.45, S.d + 0.3, 0xcdbf9f, roof, { sty: ROOF.tar })
    for (let i = 0; i < n; i++) { const z = -S.d / 2 + (i + 0.5) * t; F.put('wedge', 0, W.h + 0.08, z, S.w - 0.5, 2.3, t - 0.12, r.pick([0x7d8f8c, 0x86766a]), metal, { ry: Math.PI }).box(0, W.h + 0.35, z + t / 2 - 0.02, S.w - 1.3, 1.65, 0.1, 0x9fc0c8, glazing, { b: [0.8, 1.2], trim: 0x3c4744 }) }
    if (S.lod < 2) { const nx = Math.round(S.w / 3.8); for (let i = 0; i <= nx; i++) F.box((i / nx - 0.5) * (S.w - 0.5), 0, S.d / 2 + 0.12, 0.55, W.h - 0.1, 0.3, mul(c, 0.92), brick, { b: [0, 0, 0, 3] }); F.box(S.w * 0.2, 0, S.d / 2 + 0.1, 3, 3.3, 0.24, 0x3f6f74, metal).box(S.w * 0.2, 3.5, S.d / 2 + 0.9, 4, 0.16, 1.8, 0x8d9296, metal) }
    const x = -S.w / 2 + 1.6, z = -S.d / 2 + 1.6; F.put('taper', x, 0, z, 3.2, 27, 3.2, c, brick, { sty: 0, b: [0, 0, 0, 3] }).cyl(x, 25.2, z, 1.25, 0.5, 0xe0d2b4).cyl(x, 26.7, z, 1.3, 0.5, 0xe0d2b4)
    if (r() < 0.6) for (let i = 0; i < 15; i++) F.put('puff', x, 27.2, z, 2.5, 2.3, 2.5, 0xcfcac4, MAT.steam, { seed: i / 15, b: [0.045, 13, 9, 4], ry: -F.ry })
    return W.h
  },
  /** Slim residential tower, used further out. */
  tower(F, S) {
    const r = S.r, P = S.P, k = r(), g = 4.5, c = k < 0.5 ? r.pick(P.modern) : r.pick(P.stone), m = k < 0.35 ? glass : k < 0.7 ? plaster : stone, a = r.pick(P.accent), W = wall({ ...S, L: 1, R: 1, B: 1 }, { w: S.w, d: S.d, h: S.h, g, fh: 3.3, top: 1, win: r.pick([WIN.wide, WIN.ribbon, WIN.tall]), cw: 3.1, trim: m === glass ? r.pick(P.fin) : 0x545d62, roof: ROOF.tar, open: 1 })
    body(F, 0, 0, 0, W, m === glass ? r.pick(P.glass) : c, m)
    if (m !== glass) { const step = S.lod < 1 ? 1 : 2; for (let i = 0; i < W.nf; i += step) for (const s of [-1, 1]) F.box(s * S.w * 0.22, W.g + i * W.fh + 0.1, 0, S.w * 0.26, 1.0, S.d + 2.2, i % 6 ? mul(c, 1.06) : a) } else { const f = W.trim; for (const s of [-1, 1]) { for (const q of [-1, 1]) F.box(s * (S.w / 2 - 0.1), 0, q * (S.d / 2 - 0.1), 1.1, W.h + 1.4, 1.1, f); F.box(0, 0, s * S.d * 0.5, S.w * 0.16, W.h + 1.4, 0.7, f).box(s * S.w * 0.5, 0, 0, 0.7, W.h + 1.4, S.d * 0.14, f) } for (let i = 5; i < W.nf; i += 6) F.box(0, W.g + i * W.fh, 0, S.w + 0.5, 0.7, S.d + 0.5, f) }
    F.box(0, W.h - 0.2, 0, S.w + 0.4, 0.9, S.d + 0.4, mul(c, 0.85), roof, { sty: ROOF.tar }).box(0, W.h + 0.7, 0, S.w * 0.6, 3.2, S.d * 0.55, mul(c, 0.9), metal).box(0, W.h + 3.9, 0, S.w * 0.66, 0.3, S.d * 0.6, 0x5a6268)
    if (r() < 0.5) F.cyl(S.w * 0.1, W.h + 4, 0, 0.12, 9, 0xc8c2b6); else F.cyl(-S.w * 0.3, W.h + 0.7, S.d * 0.3, 1.2, 2.4, 0x8a5a38, wood).put('cone', -S.w * 0.3, W.h + 3.1, S.d * 0.3, 2.7, 0.9, 2.7, 0x6d7a80)
    return W.h + 3
  },
}
function fireEscape(F, S, W) {
  const cw = (W.w - pier(W.w) * 2) / W.nx, w = Math.min(cw * 2 - 0.3, 5), x = (S.r() < 0.5 ? -1 : 1) * (W.w / 2 - pier(W.w) - cw), z = W.d / 2
  for (let k = 1; k < W.nf; k++) {
    const y = W.g + k * W.fh + 0.45; F.box(x, y, z + 0.62, w, 0.08, 1.15, IRON)
    if (S.lod < 1) { const n = Math.round(w / 1.1); for (let i = 0; i < n; i++) F.put('rail', x + (i - (n - 1) / 2) * w / n, y + 0.06, z + 1.16, w / n, 0.9, 0.05, IRON); for (const s of [-1, 1]) F.put('rail', x + s * w / 2, y + 0.06, z + 0.62, 1.1, 0.9, 0.05, IRON, plain, { ry: HALF }) } else F.box(x, y + 0.75, z + 1.16, w, 0.1, 0.08, IRON)
    if (k > 1) { const s = k % 2 ? 1 : -1; for (const o of [0.35, 0.85]) F.beam(x - s * w * 0.36, y - W.fh + 0.1, z + o, x + s * w * 0.36, y, z + o, 0.08, IRON); if (S.lod < 1) for (let i = 1; i < 9; i++) F.box(x - s * w * 0.36 + s * w * 0.72 * i / 9, y - W.fh + 0.1 + (W.fh - 0.1) * i / 9, z + 0.6, 0.24, 0.05, 0.5, IRON) }
  }
  F.box(x + w * 0.3, W.g + W.fh - 2.2, z + 0.9, 0.06, 2.7, 0.06, IRON).box(x + w * 0.3 - 0.45, W.g + W.fh - 2.2, z + 0.9, 0.06, 2.7, 0.06, IRON); for (let i = 0; i < 5; i++) F.box(x + w * 0.3 - 0.22, W.g + W.fh - 2.0 + i * 0.5, z + 0.9, 0.45, 0.05, 0.05, IRON)
}
export { wall, body, cornice, parapet, turret, shopfront, windows, dormer, gable, balcony }
export const bigSign = (F, i, w, y, z) => F.box(0, y, z, w, w / 2, 0.14, 0xffffff, sign, { b: bigUV(i), trim: [0.12, 0, 0] })
