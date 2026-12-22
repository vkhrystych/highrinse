import * as THREE from 'three'
import { cull, M, mixM, shadeM, smin, smax, ell, caps, rboxd, bump, net, strip, patch, tube, from, ball, rbox, put, mirror, paint, lathe, curve, project, normalAt, WEB, REFLEX, ZIP, KNIT } from './character-geo.js'
import { uvOf } from './character-mat.js'
import { clamp, lerp, smooth, TAU } from '../core/util.js'

const { sin, cos, abs, atan2, hypot, max, min, PI } = Math
export const ARM = 0.62, LEG = 0.71, JOINTS = 7
export const STEEL = M(0xaab0ba, 0.26, 0.85), DARK = M(0x2b2a33, 0.62, 0, 0.35), RUBBER = M(0x2a2930, 0.55), BRASS = M(0xc79a3a, 0.3, 0.8), FOAMY = M(0xc6cdd2, 0.5)
const ring = (y, rx, rz, n = 12, z0 = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [sin(a) * rx, typeof y === 'function' ? y(a) : y, cos(a) * rz + z0] })

/** An oval steel carabiner hanging from the origin. */
export function carabiner(col, s = 1) {
  const pts = [[0, 0.008, 0], [0.024, -0.006, 0], [0.027, -0.05, 0], [0.016, -0.085, 0], [0, -0.092, 0], [-0.016, -0.085, 0], [-0.024, -0.05, 0], [-0.02, -0.006, 0]]
  return [put(tube(pts, 0.0072, col, { n: 26, sides: 7, closed: true }), 0, 0, 0, 0, 0, 0, s), put(tube([[0.0265, -0.02, 0], [0.027, -0.058, 0]], 0.0105, STEEL, { n: 2, sides: 7 }), 0, 0, 0, 0, 0, 0, s)]
}

// ==================================================================== torso: jacket + full body harness
export function torso(S, B, o) {
  const st = o.style, W = st.w ?? 1, puffer = st.jacket === 'puffer', vest = st.jacket === 'vest', J = M(o.jacket, 0.78, 0, 1), Y = M(o.yoke, 0.8, 0, 1), WEBB = M(o.webbing, 0.7, 0, 0.5)
  const base = (x, y, z) => {
    let d = ell(x, y, z, 0, 0.165, 0.018, 0.268 * W, 0.2, 0.238 * (st.belly ?? 1))
    d = smin(d, ell(x, y, z, 0, 0.35, -0.012, 0.238 * W, 0.19, 0.198), 0.13)
    d = smin(d, caps(x, y, z, -0.165, 0.432, -0.005, 0.165, 0.432, -0.005, 0.094), 0.08)
    d = smin(d, ell(x, y, z, 0, -0.05, -0.012, 0.272 * W, 0.075, 0.25), 0.05)
    d = smin(d, caps(x, y, z, 0, 0.45, -0.005, 0, 0.545, 0.004, 0.128), 0.05)
    d = smin(d, ell(x, y, z, 0, 0.02, -0.006, 0.246 * W, 0.12, 0.222), 0.05)
    return smax(d, -(y + 0.064), 0.03)
  }
  const back = (z) => smooth(0.05, -0.1, z)
  const f = (x, y, z) => {
    let d = base(x, y, z); if (d > 0.09) return d
    const a = atan2(x, z), ax = abs(x)
    d += 0.014 * bump(y - 0.03, 0.036)                                                                               // cinched by the belt
    if (puffer) { const q = y * 11.5 + 0.12 * cos(a * 2); d -= 0.017 * Math.sqrt(abs(sin(q * PI))) * smooth(0.02, 0.09, y) * smooth(0.6, 0.5, y) * (1 - 0.8 * bump(y - 0.148, 0.045)) } else {
      d += 0.006 * sin(a * 12 + sin(a * 3 + 1) * 2.4 + y * 22) * bump(y - 0.082, 0.036)                                // bunched above the belt
      d += 0.0065 * sin(a * 9 + cos(a * 4) * 2) * bump(y + 0.045, 0.045)                                              // skirt pleats below it
      d += 0.0045 * sin(y * 74 + sin(x * 11 + 0.6) * 1.5 + ax * 9) * smooth(0.1, 0.2, y) * smooth(0.43, 0.32, y) * smooth(0.08, 0.2, ax + 0.05) * (1 - bump(y - 0.148, 0.04))  // slouch folds on the flanks
      const px = ax - 0.235 * W, py = y - 0.335, r = hypot(px, py), t = atan2(py, -px); d += 0.007 * sin(t * 7 + z * 9) * bump(r - 0.075, 0.055)                       // pulled at the armpits
    }
    const s = smooth(0.05, 0.12, y); d += s * (0.0095 * bump(ax - 0.128, 0.03) - 0.006 * bump(ax - 0.19, 0.03) - 0.004 * bump(ax - 0.066, 0.03))                        // the straps bite into it
    d += back(z) * 0.007 * bump(y - 0.405, 0.028) * smooth(0.15, 0.11, ax) + (1 - back(z)) * 0.006 * bump(y - 0.315, 0.024) * smooth(0.15, 0.11, ax)
    return d
  }
  // webbing is under tension: it bridges the small folds instead of following them
  const g = (x, y, z) => { const a = atan2(x, z); return base(x, y, z) + 0.01 * bump(y - 0.03, 0.04) + 0.003 * smooth(0.05, 0.12, y) - (puffer ? 0.011 : 0.002) + 0 * a }
  const yokeY = (x, z) => 0.375 + 0.03 * smooth(0.02, 0.2, abs(x)) * (z < 0 ? 1 : -0.3) + (z > 0 ? 0.015 : 0)
  S.add(net(f, [-0.36, -0.12, -0.32], [0.36, 0.7, 0.34], 0.0205, (x, y, z, nx, ny) => { let m = y > yokeY(x, z) ? Y : J; if (y < -0.05) m = shadeM(m, 0.7); return ny < -0.7 && y < -0.03 ? shadeM(DARK, 0.6) : m }), B.torso)
  // seams: yoke, side panels, centre back
  const seam = (pts, m, n = 24, w = 0.012) => S.add(strip(f, pts, w, 0.0032, shadeM(m, 0.86), { n }), B.torso)
  for (const q of [-1, 1]) seam(Array.from({ length: 13 }, (_, i) => { const a = lerp(-1.12, 1.12, i / 12), x = sin(a) * 0.235 * W, z = cos(a) * 0.2 * q; return [x, yokeY(x, z), z] }), Y, 34)
  for (const s of [-1, 1]) seam([[s * 0.27, -0.03, -0.03], [s * 0.29, 0.1, -0.02], [s * 0.29, 0.22, -0.02], [s * 0.26, 0.32, -0.01]], J, 16)
  // hem: ribbed waistband
  if (!vest) S.add(tube(ring(-0.044, 0.26 * W, 0.24, 18, -0.008).map((q) => { const v = project(g, q); return [v[0], -0.053, v[2]] }), 0.021, shadeM(Y, 0.95), { n: 36, sides: 6, closed: true, mode: KNIT, flat: 1 }), B.torso)
  // reflective tape, sewn right round
  const RF = M(o.band, 0.3, 0.3)
  S.add(strip(g, ring(0.148, 0.3 * W, 0.28), 0.056, 0.003, RF, { n: 48, closed: true, mode: REFLEX, cols: 3, lift: 0.0075 }), B.torso)
  // front: zip, pockets, label, pen
  S.add(strip(f, [[0, 0.52, 0.16], [0, 0.4, 0.22], [0, 0.2, 0.27], [0, 0.0, 0.25], [0, -0.07, 0.24]], 0.03, 0.0045, shadeM(DARK, 1), { n: 30, mode: ZIP }), B.torso)
  S.add(((q) => put(rbox(0.014, 0.036, 0.006, BRASS, 0, 0, 0, 0.003), 0.004, q[1], q[2] + 0.009, -0.35, 0, 0.12))(project(f, [0, 0.43, 0.2])), B.torso)
  for (const s of [-1, 1]) { S.add(patch(g, [s * 0.225, 0.235, 0.17], [s * 0.6, 0, -0.8], [0, 1, 0], 0.095, 0.1, shadeM(J, 0.93), { th: 0.012, bulge: 0.009 }), B.torso); S.add(patch(g, [s * 0.223, 0.282, 0.165], [s * 0.6, 0, -0.8], [0, 1, 0], 0.103, 0.036, shadeM(Y, 1.05), { th: 0.019, r: 0.01 }), B.torso); S.add(put(ball(0.0085, BRASS, 0, 0, 0, 1, 1, 0.5, 8), ...((q) => [q[0], q[1], q[2]])(project((x, y, z) => g(x, y, z) - 0.016, [s * 0.223, 0.272, 0.165])), 0, s * 0.7), B.torso) }
  S.add(patch(g, [0.052, 0.355, 0.2], [1, 0, 0], [0, 1, 0], 0.062, 0.034, J, { th: 0.005, lift: puffer ? 0.013 : 0.005, sink: 1.6 + 2 * puffer, r: 0.004, uv: uvOf('label'), rot: -0.04 }), B.torso)
  // ---- the back print, on its own sewn panel between the straps
  S.add(patch(f, [0, 0.268, -0.26], [-1, 0, 0], [0, 1, 0], 0.196, 0.172, shadeM(Y, 0.92), { th: 0.0045, r: 0.016, n: 14, uv: uvOf(st.print) }), B.torso)
  // ---- harness
  const sh = (s) => [[s * 0.112, 0.035, 0.27], [s * 0.126, 0.15, 0.27], [s * 0.13, 0.3, 0.24], [s * 0.132, 0.43, 0.17], [s * 0.136, 0.55, 0.02], [s * 0.134, 0.5, -0.13], [s * 0.128, 0.4, -0.22], [s * 0.126, 0.25, -0.26], [s * 0.118, 0.035, -0.25]]
  const pad = (s) => [[s * 0.131, 0.36, 0.21], [s * 0.134, 0.46, 0.14], [s * 0.138, 0.55, 0.02], [s * 0.134, 0.5, -0.13], [s * 0.13, 0.42, -0.2]]
  for (const s of [-1, 1]) {
    S.add(strip(g, pad(s), 0.082, 0.014, DARK, { n: 26, cols: 2 }), B.torso); S.add(strip(g, sh(s), 0.05, 0.0065, WEBB, { n: 38, lift: 0.0085 }), B.torso)
    S.add(strip(g, pad(s), 0.05, 0.0065, WEBB, { n: 26, lift: 0.0165 }), B.torso)
    // adjusters with a loose tail
    for (const [y, z, w] of [[0.335, 0.225, 0.064], [0.185, -0.27, 0.06]]) { const q = project(g, [s * 0.128, y, z]), n = normalAt(g, q, 0.02), pz = Math.sign(z); S.add(patch(g, q, [1, 0, 0], [0, 1, 0], w, 0.034, STEEL, { th: 0.012, r: 0.006, lift: 0.0085, sink: 1 }), B.torso); S.add(patch(g, q, [1, 0, 0], [0, 1, 0], 0.046, 0.012, DARK, { th: 0.014, r: 0.003, lift: 0.0085 }), B.torso); S.add(patch(g, [s * 0.128, y - 0.05, z], [1, 0, 0], [0, 1, 0], 0.04, 0.075, shadeM(WEBB, 0.85), { th: 0.012, r: 0.004, lift: 0.0075, rot: s * 0.12 * pz }), B.torso) }
  }
  S.add(strip(g, [[-0.13, 0.405, -0.22], [0, 0.4, -0.24], [0.13, 0.405, -0.22]], 0.046, 0.007, WEBB, { n: 16, lift: 0.002 }), B.torso)
  S.add(strip(g, [[-0.13, 0.315, 0.24], [0, 0.31, 0.25], [0.13, 0.315, 0.24]], 0.032, 0.006, WEBB, { n: 14, lift: 0.003 }), B.torso)
  S.add(patch(g, [0, 0.312, 0.25], [1, 0, 0], [0, 1, 0], 0.062, 0.044, M(0x34323c, 0.4), { th: 0.018, r: 0.012 }), B.torso); S.add(patch(g, [0, 0.312, 0.26], [1, 0, 0], [0, 1, 0], 0.022, 0.026, M(0xc23a2c, 0.35), { th: 0.023, r: 0.008 }), B.torso)
  // dorsal plate and D-ring
  const D = project(g, [0, 0.41, -0.24]), dn = normalAt(g, D, 0.03), tilt = atan2(dn[1], -dn[2])
  S.add(patch(g, D, [-1, 0, 0], [0, 1, 0], 0.1, 0.092, M(0x34323c, 0.42), { th: 0.013, r: 0.03, bulge: 0.004 }), B.torso)
  S.add(put([].concat(tube([[-0.034, 0.012, 0], [0.034, 0.012, 0], [0.038, -0.002, 0], [0.03, -0.04, 0], [0, -0.056, 0], [-0.03, -0.04, 0], [-0.038, -0.002, 0]], 0.0078, STEEL, { n: 34, sides: 8, closed: true }))[0], D[0], D[1] + 0.004, D[2] - 0.024, -0.22 + tilt * 0.3), B.torso)
  S.add(patch(g, [0, 0.425, -0.24], [-1, 0, 0], [0, 1, 0], 0.044, 0.026, WEBB, { th: 0.029, r: 0.006 }), B.torso)
  // belt: padded, webbing on top, buckle, gear loops
  const BY = (a) => 0.03 - 0.006 * cos(a)
  S.add(strip(g, ring(BY, 0.27 * W, 0.25), 0.088, 0.017, DARK, { n: 44, closed: true, cols: 3 }), B.torso); S.add(strip(g, ring(BY, 0.27 * W, 0.25), 0.046, 0.0065, WEBB, { n: 44, closed: true, lift: 0.0175 }), B.torso)
  { const q = project(g, [0, 0.026, 0.25]), K = (p) => put(p, 0, q[1], q[2] + 0.026, -0.05), P = M(0x34323c, 0.4); S.add([K(rbox(0.052, 0.066, 0.024, P, -0.031, 0, 0, 0.009)), K(rbox(0.052, 0.066, 0.024, P, 0.031, 0, 0, 0.009)), K(rbox(0.05, 0.03, 0.02, STEEL, 0, 0, 0.007, 0.007)), K(rbox(0.02, 0.016, 0.008, M(0xc23a2c, 0.35), 0, 0, 0.018, 0.004))], B.torso) }
  for (const s of [-1, 1]) for (const [a0, a1] of [[1.0, 1.55], [1.75, 2.35]]) { const P = [0, 0.25, 0.5, 0.75, 1].map((t) => { const a = lerp(a0, a1, t) * s, q = project(g, [sin(a) * 0.29 * W, 0.03, cos(a) * 0.26]), n = normalAt(g, q, 0.04), k = sin(t * PI); return [q[0] + n[0] * (0.016 + 0.034 * k), 0.006 - 0.05 * k, q[2] + n[2] * (0.016 + 0.034 * k)] }); S.add(tube(P, 0.008, shadeM(DARK, 1.3), { n: 14, sides: 7 }), B.torso) }
  // ---- neck
  if (st.collar === 'scarf') {
    const K = M(o.scarf, 0.85, 0, 1), wrap = (y, r, tl, ph) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return [sin(a) * r, y + sin(a + ph) * tl, cos(a) * r * 0.94 + 0.002] })
    S.add(tube(wrap(0.545, 0.135, 0.012, 0.6), (t) => 0.046 + 0.005 * sin(t * TAU * 5), K, { n: 36, sides: 10, closed: true, mode: KNIT }), B.torso); S.add(tube(wrap(0.598, 0.118, 0.014, 3.4), (t) => 0.04 + 0.004 * sin(t * TAU * 4 + 1), shadeM(K, 0.92), { n: 34, sides: 10, closed: true, mode: KNIT }), B.torso)
    S.add(net((x, y, z) => ell(x, y, z, -0.115, 0.548, -0.135, 0.046, 0.04, 0.038) + 0.004 * sin(x * 160 + y * 70), [-0.18, 0.49, -0.2], [-0.05, 0.61, -0.07], 0.011, shadeM(K, 1.06)), B.torso)
  } else if (st.collar === 'hood') {
    const hf = (x, y, z) => { const e = ell(x, y, z, 0, 0.49, -0.14, 0.19, 0.115, 0.125), i = ell(x, y, z, 0, 0.56, -0.115, 0.14, 0.12, 0.09); let d = smax(e, -i, 0.03); d = smin(d, smax(hypot(hypot(x * 0.92, z - 0.0) - 0.135, (y - 0.545 - z * 0.12) * 0.8) - 0.036, -(0.2 - hypot(x, z - 0.13)), 0.03), 0.03); return smax(d, -caps(x, y, z, 0, 0.4, 0.0, 0, 0.8, 0, 0.1), 0.02) + 0.004 * sin(x * 34 + y * 30) * smooth(0, -0.14, z) }
    S.add(net(hf, [-0.24, 0.34, -0.3], [0.24, 0.66, 0.2], 0.0155, (x, y, z, nx, ny) => (hypot(x / 0.15, (z + 0.115) / 0.1) < 1.0 && ny > 0.1 && z < -0.03 ? M(o.lining, 0.85, 0, 1) : shadeM(J, 0.96))), B.torso)
    for (const s of [-1, 1]) { S.add(tube([[s * 0.05, 0.52, 0.15], [s * 0.056, 0.46, 0.205], [s * 0.05, 0.38, 0.226 + (s > 0 ? 0.004 : 0)]], 0.007, M(0xd8cfb8, 0.7, 0, 0.6), { n: 12, sides: 6 }), B.torso); S.add(put(rbox(0.016, 0.03, 0.014, M(o.accent, 0.4), 0, 0, 0, 0.005), s * 0.05, 0.37, 0.23), B.torso) }
  } else if (st.collar === 'fleece') {
    const ff = (x, y, z) => hypot(hypot(x, z * 1.05) - 0.135, (y - 0.55 + z * 0.1) * 0.72) - 0.055 - 0.007 * sin(x * 70 + y * 40) * sin(y * 75 + z * 30) * sin(z * 72 + x * 20)
    S.add(net(ff, [-0.24, 0.42, -0.24], [0.24, 0.68, 0.24], 0.0165, (x, y, z) => shadeM(M(o.lining, 0.9, 0, 1), 0.86 + 0.24 * abs(sin(x * 60) * sin(y * 66) * sin(z * 63)))), B.torso)
  } else {
    S.add(tube(ring((a) => 0.555 + 0.012 * cos(a), 0.12, 0.116, 12, 0.005), 0.04, M(o.lining, 0.85, 0, 1), { n: 40, sides: 12, closed: true, mode: KNIT }), B.torso)
    const K = M(o.scarf, 0.8, 0, 1), bf = (x, y, z) => min(f(x, y, z) - 0.017, hypot(hypot(x, z) - 0.135, (y - 0.53) * 0.8) - 0.03)
    S.add(net((x, y, z) => { const w = 0.15 * smooth(0.34, 0.53, y), back = ell(x, y, z, 0, 0.52, -0.02, 0.2, 0.05, 0.2); return smax(abs(bf(x, y, z)) - 0.008, min(max(abs(x) - w, 0.02 - z), back + 0.012), 0.012) + 0.0035 * sin(x * 60 + y * 34) }, [-0.24, 0.32, -0.24], [0.24, 0.6, 0.3], 0.0115, (x, y, z) => (sin(x * 95) * sin(y * 95) > 0.42 ? M(0xe0d6bf, 0.8, 0, 1) : K)), B.torso)
  }
  return f
}

// ==================================================================== seat of the trousers
export function hips(S, B, o) {
  const T = M(o.trousers, 0.86, 0, 1), WEBB = M(o.webbing, 0.7, 0, 0.5), W = o.style.w ?? 1
  const f = (x, y, z) => {
    const ax = abs(x); let d = ell(x, y, z, 0, -0.06, 0.0, 0.226 * W, 0.12, 0.186)
    d = smin(d, ell(ax, y, z, 0.1, -0.122, -0.082, 0.13, 0.128, 0.134), 0.035)
    d = smin(d, ell(x, y, z, 0, -0.13, 0.03, 0.12, 0.09, 0.12), 0.06)
    if (d > 0.05) return d
    d += 0.0045 * sin(y * 70 + ax * 26 + z * 10) * smooth(0.0, 0.16, ax) * smooth(-0.02, -0.12, y)
    return d + 0.007 * bump(ax, 0.012) * smooth(0, -0.08, z)
  }
  S.add(net(f, [-0.32, -0.3, -0.28], [0.32, 0.12, 0.24], 0.0195, (x, y) => (y < -0.2 ? shadeM(T, 0.85) : T)), B.hips)
  S.add(strip(f, [[0, 0.0, -0.2], [0, -0.1, -0.24], [0, -0.19, -0.2]], 0.013, 0.003, shadeM(T, 0.8), { n: 14 }), B.hips)
  // back pockets, one of them repaired more than once
  const pk = (s) => [s * 0.118, -0.108, -0.22]
  for (const s of [-1, 1]) { S.add(patch(f, pk(s), [-1, 0, 0], [0, 1, 0], 0.125, 0.125, shadeM(T, 0.9), { th: 0.006, r: 0.022, bulge: 0.006, rot: s * 0.1 }), B.hips); S.add(patch(f, [s * 0.112, -0.052, -0.2], [-1, 0, 0], [0, 1, 0], 0.13, 0.026, shadeM(T, 0.78), { th: 0.0105, r: 0.006, rot: s * 0.1 }), B.hips) }
  S.add(patch(f, [-0.122, -0.138, -0.22], [-1, 0, 0], [0, 1, 0], 0.094, 0.088, M(0xb8322f, 0.8, 0, 1), { th: 0.0165, r: 0.008, rot: 0.3, uv: uvOf(o.style.seat ?? 'dots') }), B.hips)
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, c = cos(0.3), s = sin(0.3), m = max(abs(cos(a)), abs(sin(a))), u = cos(a) / m * 0.046, v = sin(a) / m * 0.043; S.add(patch(f, [-0.122 - u * c + v * s, -0.138 + u * s + v * c, -0.22], [-1, 0, 0], [0, 1, 0], 0.019, 0.0055, M(0xe2d6b4, 0.7), { th: 0.021, r: 0.002, n: 2, rot: a * -1 }), B.hips) }
  // risers from the belt to the leg loops frame the lot
  for (const s of [-1, 1]) S.add(strip(f, [[s * 0.056, 0.0, -0.19], [s * 0.048, -0.06, -0.22], [s * 0.044, -0.15, -0.23], [s * 0.07, -0.23, -0.17]], 0.032, 0.007, WEBB, { n: 18, lift: 0.004 }), B.hips)
  return f
}

// ==================================================================== limbs, modelled straight along +z; +y is the outside of the bend
/** Skin weights along the joint chain that starts at bone b0. */
const chain = (b0, L) => (x, y, z) => { const t = clamp(z / L, 0, 1) * (JOINTS - 1), i = min(JOINTS - 2, Math.floor(t)), w = t - i; return [b0 + i, 1 - w, b0 + i + 1, w] }
function limbMesh(rf, z0, z1, nu, nv, shade) {
  const p = [], I = [], c = [], n = [], u = [], P = (i, j) => { const t = i / nu, z = lerp(z0, z1, t), a = j / nv * TAU, r = rf(z, a); return [sin(a) * r, cos(a) * r, z] }, e = 0.02
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const q = P(i, j), a1 = P(i, j + e * 8), a0 = P(i, j - e * 8), b1 = P(min(nu, i + e * 8), j), b0 = P(max(0, i - e * 8), j), ux = a1[0] - a0[0], uy = a1[1] - a0[1], uz = a1[2] - a0[2], vx = b1[0] - b0[0], vy = b1[1] - b0[1], vz = b1[2] - b0[2]
    let x = -(uy * vz - uz * vy), y = -(uz * vx - ux * vz), z = -(ux * vy - uy * vx); if (x * q[0] + y * q[1] < 0) { x = -x; y = -y; z = -z } const l = hypot(x, y, z) || 1
    p.push(...q); if (l < 1e-7) n.push(0, 0, -1); else n.push(x / l, y / l, z / l); c.push(...shade(q[0], q[1], q[2], j / nv * TAU)); u.push(0, 0)
  }
  const S = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * S + j, b = a + S; I.push(a, a + 1, b, b, a + 1, b + 1) }
  return { p, n, i: I, c, u }
}
const around = (z, r, n = 10) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [sin(a) * r, cos(a) * r, z] })
const radial = (rf) => (x, y, z) => hypot(x, y) - rf(z, atan2(x, y))

export function arm(S, B, o, side) {
  const s = side ? 1 : -1, st = o.style, puffer = st.jacket === 'puffer', vest = st.jacket === 'vest', J = M(o.jacket, 0.78, 0, 1), Y = M(o.yoke, 0.8, 0, 1), W = chain(side ? B.arm1 : B.arm0, ARM), K = M(o.lining, 0.85, 0, 1), K2 = M(o.scarf, 0.85, 0, 1)
  const rf = (z, a) => {
    const c = cos(a), cap = z < 0.0 ? Math.sqrt(max(0, 1 - (z / -0.085) ** 2)) : 1; let r = lerp(0.1, 0.08, smooth(0, 0.35, z)) - 0.004 * smooth(0.35, 0.5, z) + 0.012 * smooth(0.44, 0.545, z) - 0.02 * smooth(0.548, 0.585, z)
    if (vest) r -= 0.008
    if (puffer) r += 0.013 * Math.sqrt(abs(sin((z + 0.02) * 12.5 * PI))) * (1 - 0.75 * bump(z - 0.165, 0.04)) - 0.004; else {
      r += 0.0065 * sin(z * 95 + sin(a) * 1.4 + 0.5) * bump(z - 0.31, 0.075) * (0.55 - 0.45 * c)              // inside of the elbow
      r += 0.005 * sin(z * 62 + sin(a + 1) * 2.2) * smooth(0.38, 0.5, z) * smooth(0.56, 0.52, z)                 // sleeve piled up over the cuff
      r += 0.0035 * sin(z * 40 + a * 2) * smooth(0.02, 0.1, z) * smooth(0.3, 0.2, z)
    }
    return max(0.001, r * cap)
  }
  const f = radial(rf), stripes = (z) => (Math.floor(z / 0.042) % 2 ? K : K2)
  S.add(limbMesh(rf, -0.085, 0.585, 54, 20, (x, y, z) => (vest ? stripes(z + 0.2) : (z > 0.4 && !puffer) || z < 0.012 ? Y : J)), W)
  if (!vest) {
    S.add(strip(f, around(0.402, 0.09), 0.014, 0.003, shadeM(Y, 0.9), { n: 24, closed: true }), W)
    S.add(strip(f, around(0.165, 0.1), 0.046, 0.003, M(o.band, 0.3, 0.3), { n: 30, closed: true, mode: REFLEX }), W)
    S.add(patch(f, [0, 0.09, 0.31], [1, 0, 0], [0, 0, 1], 0.1, 0.135, shadeM(Y, 0.9), { r: 0.035, th: 0.006, bulge: 0.004 }), W)
    S.add(patch(f, [s * 0.09, 0.02, 0.09], [0, s, 0], [0, 0, -1], 0.056, 0.056, J, { r: 0.028, th: 0.003, uv: uvOf(side ? st.badge ?? 'smile' : 'star') }), W)
  }
  S.add(strip(f, around(0.014, 0.1), 0.014, 0.004, shadeM(vest ? K : Y, 0.9), { n: 26, closed: true }), W)
  S.add(tube(around(0.578, 0.062), 0.017, shadeM(vest ? K2 : Y, 0.9), { n: 26, sides: 8, closed: true, mode: KNIT }), W)
}

export function leg(S, B, o, side) {
  const s = side ? 1 : -1, T = M(o.trousers, 0.86, 0, 1), W = chain(side ? B.leg1 : B.leg0, LEG), WEBB = M(o.webbing, 0.7, 0, 0.5), end = 0.694, KN = 0.35
  const rf = (z, a) => {
    const c = cos(a), cap = z < 0 ? Math.sqrt(max(0, 1 - (z / -0.12) ** 2)) : 1
    let r = lerp(0.134, 0.11, smooth(0, 0.34, z)) - 0.006 * smooth(0.4, 0.5, z) + 0.014 * smooth(0.5, 0.66, z)
    r += 0.0075 * sin(z * 82 + sin(a) * 1.3) * bump(z - KN, 0.07) * (0.5 - 0.5 * c)                         // back of the knee
    r += 0.0075 * sin(z * 74 + sin(a * 2 + s) * 1.3) * smooth(0.5, 0.6, z) * smooth(0.73, 0.7, z)                // stacked over the boot
    r += 0.004 * sin(z * 36 + a * 2 + s) * smooth(0.05, 0.14, z) * smooth(0.32, 0.24, z) - 0.008 * bump(z - 0.09, 0.03)
    return max(0.001, r * cap)
  }
  const f = radial(rf)
  S.add(limbMesh(rf, -0.12, end, 56, 22, (x, y, z) => (z > 0.45 ? shadeM(T, 1 - 0.16 * smooth(0.5, 0.7, z)) : T)), W)
  // outside seam, cargo pocket, hammer loop
  S.add(strip(f, [[s * 0.13, 0, 0.0], [s * 0.12, 0, 0.25], [s * 0.11, 0, 0.5], [s * 0.115, 0, 0.7]], 0.012, 0.003, shadeM(T, 0.8), { n: 26 }), W)
  S.add(patch(f, [s * 0.12, 0.01, 0.235], [0, s, 0], [0, 0, -1], 0.12, 0.125, shadeM(T, 0.92), { r: 0.016, th: 0.013, bulge: 0.009 }), W); S.add(patch(f, [s * 0.12, 0.01, 0.176], [0, s, 0], [0, 0, -1], 0.128, 0.044, shadeM(T, 0.82), { r: 0.01, th: 0.022, bulge: 0.003 }), W); S.add(ball(0.0085, BRASS, s * 0.146, 0.01, 0.188, 0.5, 1, 1, 8), W)
  // knee pad: rubber cup on a fabric base
  S.add(patch(f, [0, 0.11, KN], [1, 0, 0], [0, 0, -1], 0.155, 0.2, shadeM(DARK, 1.1), { r: 0.05, th: 0.01, n: 12 }), W); S.add(patch(f, [0, 0.11, KN - 0.004], [1, 0, 0], [0, 0, -1], 0.118, 0.15, M(o.pad ?? 0x3d3b47, 0.5), { r: 0.048, th: 0.016, bulge: 0.02, n: 12, round: 3 }), W)
  for (const k of [-1, 0, 1]) S.add(patch(f, [0, 0.11, KN - 0.004 + k * 0.034], [1, 0, 0], [0, 0, -1], 0.07 - abs(k) * 0.014, 0.011, shadeM(DARK, 0.8), { r: 0.005, th: 0.037 - abs(k) * 0.006, n: 4 }), W)
  S.add(strip(f, around(KN + 0.035, 0.11), 0.026, 0.005, DARK, { n: 26, closed: true }), W)
  // rolled hem
  S.add(tube(around(end - 0.01, 0.114), 0.021, mixM(T, M(0xb9b6a8, 0.86, 0, 1), 0.42), { n: 30, sides: 9, closed: true }), W)
  // harness leg loop
  S.add(strip(f, around(0.09, 0.13), 0.07, 0.014, DARK, { n: 34, closed: true, cols: 2 }), W); S.add(strip(f, around(0.09, 0.13), 0.04, 0.006, WEBB, { n: 34, closed: true, lift: 0.0145 }), W)
  S.add(patch(f, [s * 0.05, 0.12, 0.09], [1, 0, 0], [0, 0, -1], 0.05, 0.056, STEEL, { th: 0.025, r: 0.008 }), W)
}

// ==================================================================== gloves. wrist at the origin, fingers +z, palm -y, thumb +x (right hand)
export const FINGERS = [[-0.035, 0.0, 0.1, 0.82], [0.0, 0.004, 0.106, 1], [0.035, 0.0, 0.1, 0.92]]
export const F1 = 0.043, F2 = 0.04, THUMB = [0.04, -0.008, 0.036], TDIR = [0.74, -0.16, 0.65]
export function hand(S, B, o, side) {
  const b = side ? B.hand1 : B.hand0, flip = side === 1, G = M(o.gloves, 0.75, 0, 0.8), P = M(o.palm, 0.6, 0, 0.3), K = M(o.accent, 0.6), N = 0.074
  const fing = (x, y, z, i) => { const [fx, fy, fz, l] = FINGERS[i]; return min(caps(x, y, z, fx, fy, fz - 0.02, fx * 1.12, fy, fz + F1 * l, 0.023, 0.022), caps(x, y, z, fx * 1.12, fy, fz + F1 * l, fx * 1.12, fy, fz + (F1 + F2) * l, 0.022, 0.0205)) }
  const th = (x, y, z) => caps(x, y, z, ...THUMB, THUMB[0] + TDIR[0] * N, THUMB[1] + TDIR[1] * N, THUMB[2] + TDIR[2] * N, 0.026, 0.021)
  const f = (x, y, z) => {
    let d = rboxd(x, y, z, 0, 0.0, 0.055, 0.056, 0.031, 0.052, 0.029); d = smin(d, caps(x, y, z, 0, 0, -0.02, 0, 0, 0.03, 0.046), 0.02)
    d = smin(d, min(fing(x, y, z, 0), fing(x, y, z, 1), fing(x, y, z, 2)), 0.007); d = smin(d, th(x, y, z), 0.016)
    return d + 0.0016 * sin(z * 210) * bump(z - 0.026, 0.02) - 0.003 * bump(z - 0.018, 0.006)
  }
  const wrist = (x, y, z) => {
    const t = (x - THUMB[0]) * TDIR[0] + (y - THUMB[1]) * TDIR[1] + (z - THUMB[2]) * TDIR[2], dt = th(x, y, z), df = min(fing(x, y, z, 0), fing(x, y, z, 1), fing(x, y, z, 2))
    if (dt < df && t > -0.02 && x > 0.03) { const k = smooth(-0.005, 0.022, t), k2 = smooth(0.036, 0.052, t); return [b, 1 - k, b + 7, k * (1 - k2), b + 8, k * k2] }
    if (z > 0.08) { let i = 0, m = 9; for (let q = 0; q < 3; q++) { const e = abs(x - FINGERS[q][0] * 1.08); if (e < m) { m = e; i = q } } const [, , fz, l] = FINGERS[i], k = smooth(-0.016, 0.014, z - fz), k2 = smooth(-0.012, 0.012, z - fz - F1 * l); return [b, 1 - k, b + 1 + i * 2, k * (1 - k2), b + 2 + i * 2, k * k2] }
    return z < 0.02 ? cw(x, y, z) : [b, 1]
  }
  const parts = [net(f, [-0.09, -0.06, -0.05], [0.13, 0.06, 0.23], 0.0094, (x, y, z, nx, ny) => { const tip = FINGERS.some(([fx, , fz, l]) => abs(x - fx * 1.1) < 0.024 && z > fz + (F1 + F2 * 0.35) * l) || (x - THUMB[0]) * TDIR[0] + (z - THUMB[2]) * TDIR[2] > 0.045; return tip || ny < -0.35 ? P : G })]
  const cuff = [rbox(0.086, 0.012, 0.024, K, 0, 0.034, 0.088, 0.006), patch(f, [0, 0.04, 0.05], [1, 0, 0], [0, 0, 1], 0.05, 0.03, K, { r: 0.008, th: 0.004 })]
  // knit cuff with a pull tab
  cuff.push(from(new THREE.CylinderGeometry(0.056, 0.07, 0.05, 20, 3, true).rotateX(PI / 2).translate(0, 0, -0.026), M(o.accent, 0.8, 0, 1), (u) => [0, 0]), tube(around(-0.05, 0.068), 0.008, shadeM(M(o.accent, 0.8, 0, 1), 0.82), { n: 22, sides: 6, closed: true }), tube(around(-0.003, 0.055), 0.007, shadeM(M(o.accent, 0.8, 0, 1), 0.82), { n: 22, sides: 6, closed: true }))
  cuff.push(ball(0.056, shadeM(DARK, 0.7), 0, 0, -0.012, 1.05, 1, 0.7, 12))
  const cw = (x, y, z) => { const k = smooth(-0.05, 0.004, z); return [side ? B.cuff1 : B.cuff0, 1 - k, b, k] }
  const mir = (g) => (flip ? mirror(g) : g), w = flip ? (x, y, z) => wrist(-x, y, z) : wrist
  S.add(mir(parts[0]), w); cuff.forEach((g, i) => S.add(mir(g), i < 2 ? b : cw))
}

// ==================================================================== boots. ankle at the origin, sole at y = -0.1075
export function boot(S, B, o, side) {
  const b = side ? B.foot1 : B.foot0, s = side ? 1 : -1, L = M(o.boots, 0.62, 0, 0.15), L2 = shadeM(L, 0.62), SO = M(0x35323a, 0.8), WE = M(o.welt ?? 0xb99a5c, 0.7)
  const f = (x, y, z) => {
    let d = caps(x, y, z, 0, 0.15, -0.024, 0, -0.03, -0.018, 0.088, 0.086)
    d = smin(d, ell(x, y, z, s * 0.006, -0.026, 0.122, 0.104, 0.074, 0.112), 0.06); d = smin(d, ell(x, y, z, 0, -0.04, 0.03, 0.09, 0.075, 0.14), 0.04)
    d = smax(d, -(y + 0.076), 0.018); d = smax(d, y - 0.128, 0.012)
    return d + 0.004 * sin(y * 120 + x * 14) * bump(y - 0.028, 0.03) * smooth(-0.1, 0.05, z) + 0.004 * bump(z - 0.138 + 0.25 * abs(x), 0.007) * smooth(-0.05, -0.02, y)
  }
  const cap = (x, z) => z > 0.146 - 0.25 * abs(x)
  S.add(net(f, [-0.14, -0.1, -0.14], [0.14, 0.15, 0.26], 0.0155, (x, y, z, nx, ny) => (y > 0.1 && ny > 0.6 ? M(0xc9bda0, 0.85, 0, 1) : cap(x, z) ? shadeM(L, 1.5) : z < -0.055 && y < 0.03 ? L2 : L)), b)
  S.add(tube(ring(0.122, 0.082, 0.084, 14, -0.024), 0.0165, L2, { n: 26, sides: 8, closed: true }), b)
  // laces: criss-cross over a padded tongue, a bow on top
  const LA = M(o.laces, 0.75, 0, 0.6), F = (y, x, up = 0.006) => { const q = project(f, [x, y, y > 0.03 ? 0.08 : 0.1]), n = normalAt(f, q, 0.012); return [q[0] + n[0] * up, q[1] + n[1] * up, q[2] + n[2] * up] }
  const Y = [0.002, 0.022, 0.042]
  for (let i = 0; i < 3; i++) { const w = 0.034, y = Y[i], y2 = Y[i + 1]; S.add(tube([F(y, -w), F(y, 0, 0.012), F(y, w)], 0.0052, LA, { n: 7, sides: 5 }), b); if (y2) for (const q of [-1, 1]) S.add(tube([F(y, -w * q), F((y + y2) / 2, 0, 0.009 + q * 0.002), F(y2, w * q)], 0.0046, LA, { n: 7, sides: 5 }), b); for (const q of [-1, 1]) S.add(ball(0.0085, BRASS, ...F(y, w * 1.1 * q, 0.003), 1, 1, 0.7, 7), b) }
  const K = F(0.05, 0, 0.014); S.add(ball(0.0095, LA, ...K, 1, 0.9, 0.9, 8), b)
  for (const q of [-1, 1]) { S.add(tube([K, [q * 0.026, K[1] + 0.014, K[2] + 0.012], [q * 0.047, K[1] - 0.002, K[2] + 0.008], [q * 0.03, K[1] - 0.013, K[2] + 0.01], K], 0.0044, LA, { n: 14, sides: 5 }), b); S.add(tube([K, [q * 0.02, K[1] - 0.025, K[2] + 0.02], [q * 0.032, K[1] - 0.055, K[2] + 0.022]], 0.004, LA, { n: 7, sides: 5 }), b) }
  S.add(strip(f, Array.from({ length: 9 }, (_, i) => { const x = lerp(-0.095, 0.095, i / 8); return [x, 0.03 - 5 * x * x, 0.15 - 0.25 * abs(x)] }), 0.014, 0.003, L2, { n: 20 }), b); for (const q of [-1, 1]) S.add(strip(f, [[q * 0.045, 0.06, 0.06], [q * 0.075, 0.01, 0.045], [q * 0.1, -0.04, 0.03], [q * 0.1, -0.068, 0.0]], 0.013, 0.003, L2, { n: 12 }), b)
  // pull loop and a reflective heel tab
  S.add(strip(f, [[0, 0.02, -0.13], [0, 0.07, -0.13], [0, 0.108, -0.12]], 0.024, 0.005, M(o.accent, 0.7, 0, 0.5), { n: 8 }), b); S.add(tube([[0, 0.112, -0.112], [0, 0.146, -0.128], [0, 0.128, -0.142], [0, 0.092, -0.12]], 0.0062, M(o.accent, 0.7, 0, 0.5), { n: 14, sides: 6, flat: 1.9 }), b)
  // sole: welt, midsole, lugs
  const out = (w) => { const p = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, z = cos(a), x = sin(a); p.push([x * (0.094 + 0.012 * smooth(-0.2, 0.7, z) - 0.01 * bump(z + 0.05, 0.35)) + w * x + s * 0.005 * smooth(0, 1, z), 0, 0.055 + z * (0.168 + w)]) } return p }
  const slab = (y0, y1, w, m) => { const o1 = out(w), n = o1.length, p = [], I = [], h = (y1 - y0) / 2, lay = [[0.75, y0], [1, y0 + h * 0.5], [1, y1 - h * 0.5], [0.75, y1]]; for (const [k, y] of [[0, y0], ...lay.map(([k, y]) => [k === 1 ? 1 : 0.95, y]), [0, y1]]) for (const q of o1) p.push(q[0] * k, y, 0.055 + (q[2] - 0.055) * k); for (let l = 0; l < 5; l++) for (let i = 0; i < n; i++) { const a = l * n + i, bb = l * n + (i + 1) % n; I.push(a, bb, a + n, bb, bb + n, a + n) } const g = { p, i: I, c: [], u: new Array(p.length / 3 * 2).fill(0) }; const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); t.setIndex(I); t.computeVertexNormals(); return from(t, m) }
  S.add(slab(-0.083, -0.071, 0.012, WE), b); S.add(slab(-0.101, -0.08, 0.007, SO), b)
  const T = M(o.tread ?? 0x54505a, 0.85); for (let i = 0; i < 9; i++) { const z = -0.095 + i * 0.037; if (i === 3) continue; const w = 0.082 * Math.sqrt(max(0.12, 1 - ((z - 0.055) / 0.172) ** 2)); for (const q of [-1, 1]) S.add(put(rbox(w * 0.92, 0.016, 0.02, T, 0, 0, 0, 0.004, 1), q * w * 0.52, -0.1, z, 0, q * 0.35), b) }
}

// ==================================================================== things that dangle. Each one is modelled hanging from its own bone.
export function danglers(S, B, o) {
  const H = 0.17, R = 0.088, BU = M(o.bucket, 0.36), top = -0.11, st = o.style
  // the bucket
  const prof = [[0, top - H], [R * 0.74, top - H], [R * 0.78, top - H + 0.008], [R * 0.985, top - 0.022], [R * 1.07, top - 0.018], [R * 1.08, top], [R * 1.0, top + 0.002], [R * 0.95, top - 0.02], [R * 0.9, top - 0.03]]
  const g = lathe(prof, BU, 26), bz = lathe([[R * 0.905, top - H * 0.52], [R * 0.93, top - H * 0.5], [R * 0.94, top - H * 0.44], [R * 0.92, top - H * 0.42]], shadeM(BU, 0.8), 26)
  S.add([g, bz], B.bucket); const bf = (x, y, z) => hypot(x, z) - lerp(R * 0.78, R * 0.985, clamp((y - top + H) / (H - 0.02)))
  S.add(patch(bf, [-0.08, top - 0.115, 0.0], [0, 0, 1], [0, 1, 0], 0.062, 0.062, BU, { th: 0.002, r: 0.03, uv: uvOf('smile'), rot: 0.2 }), B.bucket); S.add(patch(bf, [0.0, top - 0.11, -0.08], [-1, 0, 0], [0, 1, 0], 0.1, 0.036, BU, { th: 0.002, r: 0.002, uv: uvOf('tape'), rot: -0.25 }), B.bucket)
  S.add(tube([[0, top - 0.012, R * 1.05], [0, top + 0.045, R * 0.95], [0, top + 0.098, R * 0.4], [0, top + 0.106, 0], [0, top + 0.098, -R * 0.4], [0, top + 0.045, -R * 0.95], [0, top - 0.012, -R * 1.05]], 0.0048, STEEL, { n: 26, sides: 6 }), B.bucket); S.add(tube([[0, top + 0.103, 0.032], [0, top + 0.106, -0.032]], 0.011, M(0x34323c, 0.5), { n: 2, sides: 8 }), B.bucket)
  S.add(carabiner(M(o.accent, 0.35)).map((q) => put(q, 0, 0.066, 0, 0, 0, 0, 0.75)), B.bucket)
  // suds, sponge, brush
  const suds = (x, y, z) => { let d = ell(x, y, z, 0, top - 0.012, 0, R * 0.93, 0.026, R * 0.93); for (const [a, r, q, h] of [[0.3, 0.05, 0.03, 0.012], [1.5, 0.06, 0.027, 0.006], [2.7, 0.045, 0.034, 0.018], [3.9, 0.062, 0.026, 0.008], [5.1, 0.05, 0.031, 0.014], [0, 0, 0.036, 0.022]]) d = smin(d, hypot(x - cos(a) * r, y - top - h, z - sin(a) * r) - q, 0.008); return d }
  S.add(net(suds, [-0.11, top - 0.05, -0.11], [0.11, top + 0.07, 0.11], 0.0115, FOAMY), B.bucket)
  S.add(put(tube([[0, 0, 0], [0, 0.13, 0]], (t) => 0.0125 + 0.004 * t, M(0xb98144, 0.6), { n: 5, sides: 9 }), -0.03, top + 0.01, 0.03, 0.22, 0, 0.3), B.bucket); S.add(put(rbox(0.07, 0.05, 0.034, M(0xd6a11c, 0.9, 0, 0.8), 0, 0, 0, 0.012), 0.028, top + 0.04, -0.028, 0.5, 0.5, -0.3), B.bucket)
  // carabiners and a coiled sling on the other hip
  S.add(carabiner(M(o.accent, 0.35)), B.cara1); S.add(carabiner(STEEL).map((q) => put(q, 0.0, -0.004, -0.02, 0, 0.5)), B.cara1)
  S.add(carabiner(M(o.scarf, 0.35)), B.cara2)
  for (let i = 0; i < 4; i++) S.add(put(tube([[0, 0, 0], [0.034, -0.05, 0], [0.036, -0.13, 0], [0, -0.178, 0], [-0.036, -0.13, 0], [-0.034, -0.05, 0]], 0.0085, M(i % 2 ? o.scarf : 0xc9b98e, 0.75, 0, 0.6), { n: 26, sides: 6, closed: true, flat: 0.8 }), (i - 1.5) * 0.006, -0.075, (i - 1.5) * 0.014, 0.06 * (i - 1.5), 0.1 * i, 0.09 * (i - 1.5)), B.cara2)
  S.add(tube([[-0.038, -0.13, 0.018], [0, -0.127, 0.032], [0.038, -0.13, 0.018], [0.038, -0.13, -0.018], [0, -0.127, -0.032], [-0.038, -0.13, -0.018]], 0.009, M(o.scarf, 0.75, 0, 0.6), { n: 22, sides: 6, closed: true }), B.cara2)
  // rag in the back pocket
  const RL = 0.21, rag = { p: [], n: [], i: [], c: [], u: [] }, uv = uvOf('check'), nu = 12, nv = 8, m = M(0xd8cdb2, 0.9, 0, 1)
  const geo = (sg) => { const p = [], I = [], u = []; for (let j = 0; j <= nu; j++) for (let i = 0; i <= nv; i++) { const t = j / nu, x = i / nv - 0.5, w = 0.055 + 0.075 * smooth(0, 0.7, t); p.push(x * w, 0.004 - t * RL - 0.03 * abs(x) * t * 2 + 0.012 * sin(x * 9), 0.012 * sin(x * 17 + t * 3) * (0.5 + t) + sg * 0.0035); u.push(lerp(uv[0], uv[2], i / nv), lerp(uv[3], uv[1], t)) } for (let j = 0; j < nu; j++) for (let i = 0; i < nv; i++) { const a = j * (nv + 1) + i, b = a + nv + 1; sg > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1) } const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); t.setIndex(I); t.computeVertexNormals(); return from(t, m, (a, b) => [a, b]) }
  const wr = (x, y) => { const k = smooth(-0.05, -0.12, y); return [B.rag, 1 - k, B.rag + 1, k] }
  S.add(geo(1), wr); S.add(geo(-1), wr)
  // scarf ends / pony tail / locks: two chains of three
  const TL = 0.1, wt = (b0) => (x, y) => { const t = clamp(-y / TL, 0, 2.999), i = Math.floor(t), k = smooth(0.35, 1, t - i); return i < 2 ? [b0 + i, 1 - k, b0 + i + 1, k] : [b0 + 2, 1] }
  if (st.collar === 'scarf') for (const [k, b0] of [B.tailA, B.tailB].entries()) {
    const K = M(o.scarf, 0.85, 0, 1), L = 0.27 - k * 0.05, hw = 0.036, sl = (x, y, z) => rboxd(x, y, z, 0, -L / 2, 0, hw * (0.75 + 0.35 * smooth(0, -L, y)), L / 2 + 0.01, 0.0135, 0.0125) + 0.0025 * sin(y * 60 + x * 30)
    const gg = net(sl, [-0.06, -L - 0.03, -0.03], [0.06, 0.03, 0.03], 0.0105, (x, y) => (y < -L + 0.075 && y > -L + 0.05 ? M(0xd9cdb0, 0.85, 0, 1) : y < -L + 0.034 && y > -L + 0.012 ? M(0xd9cdb0, 0.85, 0, 1) : K)); for (let v = 0; v < gg.p.length / 3; v++) { gg.u[v * 2] = KNIT + 1 + gg.p[v * 3 + 1]; gg.u[v * 2 + 1] = gg.p[v * 3] / hw }
    S.add(gg, wt(b0)); for (let i = 0; i < 6; i++) S.add(tube([[(i - 2.5) * 0.0125, -L, 0], [(i - 2.5) * 0.014, -L - 0.022, 0.003 * (i % 2)], [(i - 2.5) * 0.0145, -L - 0.043, 0]], 0.0052, i % 2 ? K : shadeM(K, 0.85), { n: 4, sides: 5 }), b0 + 2)
  } else if (st.hair === 'tail') {
    const h = M(o.hair, 0.55, 0, 0.5), pf = (x, y, z) => { const r = 0.02 + 0.043 * smooth(0, -0.1, y) * smooth(-0.34, -0.16, y); return (hypot(x, z) - r) * 0.8 + 0.0035 * sin(atan2(x, z) * 9 + y * 26) }
    S.add(net(pf, [-0.08, -0.34, -0.08], [0.08, 0.01, 0.08], 0.0125, (x, y, z) => shadeM(h, 0.86 + 0.26 * abs(sin(atan2(x, z) * 4.5 + y * 13)))), wt(B.tailA)); S.add(tube(ring(-0.012, 0.024, 0.024, 8), 0.011, M(o.accent, 0.6), { n: 16, sides: 7, closed: true }), B.tailA)
  } else if (st.hair === 'locks') for (const [k, b0] of [B.tailA, B.tailB].entries()) {
    const h = M(o.hair, 0.7, 0, 0.6); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + k, x = cos(a) * 0.03, z = sin(a) * 0.022, L = 0.2 + 0.04 * ((i * 7 + k * 3) % 4) / 3; S.add(tube(Array.from({ length: 12 }, (_, q) => { const t = q / 11; return [x * (1 + t * 0.7) + 0.005 * sin(t * 19 + i), 0.02 - t * L, z * (1 + t * 0.6)] }), (t) => 0.0165 * (1 - 0.35 * t * t) + 0.0016 * sin(t * 60), shadeM(h, 0.9 + 0.12 * (i % 3)), { sides: 7 }), wt(b0)); S.add(tube([[x * 1.55, -L * 0.72, z * 1.45], [x * 1.62, -L * 0.8, z * 1.5]], 0.0165, i % 2 ? BRASS : M(o.accent, 0.5), { n: 2, sides: 8 }), b0 + 1) }
  }
}
