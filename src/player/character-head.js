import * as THREE from 'three'
import { cull, smoothNormals, M, mixM, shadeM, smin, smax, ell, caps, rboxd, bump, net, strip, patch, tube, from, ball, rbox, put, project, normalAt, lathe, solid } from './character-geo.js'
import { uvOf } from './character-mat.js'
import { STEEL, DARK, BRASS, RUBBER } from './character-body.js'
import { clamp, lerp, smooth, TAU } from '../core/util.js'

const { sin, cos, abs, atan2, hypot, max, min, PI } = Math
export const EYE = [0.0735, 0.29, 0.146], ER = 0.067, HAT = [0, 0.412, -0.034], MO = [0, 0.176, 0.215]

/** Everything above the collar. Head space: origin at the base of the neck, +z = nose. Returns faceZ(x, y) for the mouth. */
export function head(S, B, o) {
  const st = o.style, SK = M(o.skin, 0.5, 0, -1), HA = M(o.hair, 0.62, 0, 0.55), jw = st.jaw ?? 1, ns = st.nose ?? 1, stub = st.stubble ?? 0
  const face = (x, y, z) => {
    const ax = abs(x); let d = ell(x, y, z, 0, 0.28, -0.012, 0.198, 0.198, 0.198)
    d = smin(d, ell(x, y, z, 0, 0.15, 0.022, 0.178 * jw, 0.138, 0.168), 0.11)
    d = smin(d, ell(ax, y, z, 0.1, 0.196, 0.098, 0.08, 0.066, 0.075), 0.045)
    d = smin(d, ell(x, y, z, 0, 0.045, 0.122, 0.062, 0.042, 0.045), 0.045)
    d = smin(d, caps(x, y, z, 0, -0.08, -0.02, 0, 0.1, -0.005, 0.098), 0.05)
    d = smin(d, caps(ax, y, z, 0.035, 0.374, 0.166, 0.13, 0.36, 0.125, 0.026), 0.035)
    return smax(d, -ell(ax, y, z, EYE[0], EYE[1], 0.215, 0.074, 0.07, 0.05), 0.03)
  }
  const f = (x, y, z) => {
    const ax = abs(x); let d = face(x, y, z); if (d > 0.13) return d
    d = smin(d, caps(x, y, z, 0, 0.28, 0.165, 0, 0.225, 0.225, 0.02, 0.036 * ns), 0.022)
    d = smin(d, ell(x, y, z, 0, 0.217, 0.236, 0.062 * ns, 0.053 * ns, 0.054 * ns), 0.018); d = smin(d, ell(ax, y, z, 0.047 * ns, 0.203, 0.212, 0.027 * ns, 0.023 * ns, 0.03 * ns), 0.012)
    let e = ell(ax, y, z, 0.212, 0.238, -0.012, 0.03, 0.064, 0.046); e = smax(e, -ell(ax, y, z, 0.24, 0.243, 0.004, 0.018, 0.04, 0.027), 0.012)
    return smin(d, e, 0.014)
  }
  const jawW = (x, y, z) => { const k = smooth(0.13, 0.05, y) * smooth(-0.06, 0.07, z); return k > 0 ? [B.head, 1 - k, B.jaw, k] : [B.head, 1] }
  const RED = M(o.blush ?? 0xd9694a, 0.45, 0, -1), hash = (x, y, z) => { const v = sin(x * 917 + y * 541 + z * 733) * 43758.5; return v - Math.floor(v) }
  const bd = (x, y, z) => { let d = smax(ell(x, y, z, 0, 0.11, 0.045, 0.202, 0.165, 0.178), y - 0.2 - 0.32 * max(0, abs(x) - 0.1), 0.02); d = smin(d, caps(x, y, z, 0, 0.06, 0.12, 0, -0.085, 0.13, 0.1, 0.03), 0.06); d = smax(d, -ell(x, y, z, 0, 0.118, 0.225, 0.075, 0.034, 0.08), 0.015); d = smax(d, -(z + 0.05), 0.03); return d + 0.006 * sin(x * 70 + sin(y * 30) * 1.4) * sin(y * 24 + 1) + 0.003 * sin(atan2(x, z) * 52 + y * 18) }
  S.add(cull(net(f, [-0.27, -0.09, -0.24], [0.27, 0.5, 0.32], 0.0166, (x, y, z) => {
    const ax = abs(x); let m = mixM(SK, RED, 0.62 * bump(hypot(x, y - 0.212, z - 0.27) , 0.062) + 0.42 * bump(hypot(ax - 0.125, y - 0.205, z - 0.15), 0.05) + (ax > 0.2 ? 0.3 : 0))
    if (st.freckles && ax < 0.16 && y > 0.17 && y < 0.26 && z > 0.1 && hash(x, y, z) > 0.8) m = shadeM(m, 0.74)
    if (stub) m = mixM(m, M(0x6d5648, 0.7, 0, -0.5), stub * smooth(0.175, 0.13, y) * smooth(-0.04, 0.03, y) * smooth(-0.05, 0.05, z) * (0.35 + 0.65 * hash(x, y, z)))
    return y < 0.02 ? shadeM(m, 0.9) : m
  }), (x, y, z) => y > 0.452 || y < -0.06 || (st.face === 'beard' && bd(x, y, z) < -0.014)), jawW)   // nothing where the helmet, collar or beard hides it

  // ---- hair at the nape and the sides, always escaping from under the helmet
  const tufts = []; for (let i = 0; i < 13; i++) { const a = PI + (i - 6) * 0.29, r = Math.sin(i * 7.3), l = 0.075 + 0.03 * r + (st.shaggy ?? 0) * 0.05, out = 0.008 + 0.022 * abs(sin(i * 3.1)); tufts.push([sin(a) * 0.196, 0.2, cos(a) * 0.194 - 0.008, sin(a + 0.07 * r) * (0.2 + out), 0.2 - l, cos(a + 0.07 * r) * (0.198 + out) - 0.008]) }
  const hair = (x, y, z) => {
    let d = smax(ell(x, y, z, 0, 0.285, -0.026, 0.214, 0.206, 0.206), max(0.168 - y, z - 0.05 + (y - 0.3) * 0.5), 0.02); const a = atan2(x, z)
    if (d > 0.12) return d
    for (const t of tufts) d = smin(d, caps(x, y, z, ...t, 0.037, 0.008), 0.014)
    for (const s of [-1, 1]) d = smin(d, caps(x, y, z, s * 0.196, 0.34, 0.045, s * 0.19, 0.225, 0.062, 0.022, 0.011), 0.012)
    return d + 0.0042 * sin(a * 44 + sin(y * 38) * 1.2)
  }
  const strand = (x, y, z, k = 1) => 0.8 + 0.4 * abs(sin(atan2(x, z) * 22 + sin(y * 38) * 0.6)) * k
  if (st.hair !== 'none') S.add(cull(net(hair, [-0.27, 0.04, -0.27], [0.27, 0.5, 0.12], 0.0158, (x, y, z) => shadeM(HA, strand(x, y, z))), (x, y, z) => y > 0.452 || ell(x, y, z, 0, 0.28, -0.012, 0.19, 0.19, 0.19) < 0), B.head)

  // ---- beard and moustache
  if (st.face === 'beard') {
    S.add(net(bd, [-0.25, -0.14, -0.08], [0.25, 0.28, 0.27], 0.0142, (x, y, z) => shadeM(HA, 0.76 + 0.42 * abs(sin(atan2(x, z) * 26 + y * 9)))), jawW)
  } else if (st.face === 'goatee') S.add(net((x, y, z) => smin(ell(x, y, z, 0, 0.028, 0.156, 0.045, 0.045, 0.032), caps(x, y, z, 0, 0.02, 0.16, 0, -0.03, 0.17, 0.028, 0.01), 0.02) + 0.003 * sin(x * 190 + y * 40), [-0.07, -0.06, 0.09], [0.07, 0.09, 0.22], 0.0095, (x, y) => shadeM(HA, 0.85 + 0.3 * abs(sin(x * 95 + y * 20)))), jawW)
  const lobes = { walrus: [[0.008, 0.172, 0.238, 0.03], [0.062, 0.156, 0.238, 0.041], [0.122, 0.14, 0.208, 0.036], [0.176, 0.14, 0.165, 0.025], [0.216, 0.162, 0.132, 0.016], [0.232, 0.202, 0.118, 0.008]], beard: [[0.008, 0.17, 0.235, 0.026], [0.06, 0.158, 0.234, 0.033], [0.12, 0.13, 0.2, 0.026], [0.155, 0.095, 0.17, 0.01]], goatee: [[0.01, 0.166, 0.218, 0.013], [0.05, 0.158, 0.213, 0.015], [0.085, 0.138, 0.196, 0.008]] }[st.face]
  if (lobes) for (const s of [-1, 1]) {
    // a dark core with fat combed locks wrapped round it
    const at = (t) => { const q = clamp(t) * (lobes.length - 1), i = min(lobes.length - 2, q | 0), w = smooth(0, 1, q - i) * 0.4 + (q - i) * 0.6; return [0, 1, 2, 3].map((n) => lerp(lobes[i][n], lobes[i + 1][n], w)) }
    const bone = s > 0 ? B.moL : B.moR, N = st.face === 'goatee' ? 5 : 11
    S.add(tube(Array.from({ length: 16 }, (_, i) => { const q = at(i / 15); return [q[0] * s, q[1], q[2] - 0.004] }), (t) => at(t)[3] * 0.74, shadeM(HA, 0.62), { sides: 10 }), bone)
    for (let n = 0; n < N; n++) {
      const a0 = (n + 0.5) / N * TAU * 0.78 - 1.35, r = sin(n * 5.1 + s), tw = 0.75 + 0.2 * r, t0 = 0.0 + 0.05 * abs(r), t1 = 1 + 0.03 * r
      S.add(tube(Array.from({ length: 14 }, (_, i) => { const t = lerp(t0, t1, i / 13), q = at(t), a = a0 + tw * t, k = q[3] * 0.7; return [q[0] * s, q[1] + sin(a) * k, q[2] + cos(a) * k] }), (t) => { const q = at(lerp(t0, t1, t)); return q[3] * 0.43 * Math.pow(sin(PI * clamp(0.1 + t * 0.84)), 0.4) + 0.0012 }, shadeM(HA, 0.88 + 0.2 * r + 0.1 * (n % 2)), { sides: 6 }), bone)
    }
  }

  // ---- eyes
  const WH = M(0xd4d0c8, 0.16), LI = shadeM(mixM(SK, RED, 0.22), 0.93), LASH = M(0x2c1d1c, 0.7), IR = new THREE.Color(o.iris ?? 0x5a3a1e)
  for (const [k, s] of [-1, 1].entries()) {
    S.add(ball(ER, WH, 0, 0, 0, 0.98, 1.06, 1, 20), k ? B.eyeL : B.eyeR)
    const A = 0.5, g = { p: [], n: [], i: [], c: [], u: [] }, NR = 9, NA = 28, col = (t) => (t < 0.5 ? [0.012, 0.009, 0.016] : t < 0.57 ? [IR.r * 0.35, IR.g * 0.35, IR.b * 0.35] : t < 0.88 ? [IR.r * lerp(0.75, 1.55, (t - 0.57) / 0.31), IR.g * lerp(0.75, 1.55, (t - 0.57) / 0.31), IR.b * lerp(0.75, 1.55, (t - 0.57) / 0.31)] : [IR.r * 0.22, IR.g * 0.22, IR.b * 0.22])
    for (const [ri, t] of [0, 0.25, 0.49, 0.51, 0.58, 0.72, 0.87, 0.9, 1, 1.02].entries()) for (let j = 0; j <= NA; j++) { const a = j / NA * TAU, r = sin(A * t), z = cos(A * t), R = (ri > NR - 1 ? 0.99 : 1.012) * ER; g.p.push(cos(a) * r * R * 0.98, sin(a) * r * R * 1.06, z * R); g.n.push(cos(a) * r, sin(a) * r, z); g.c.push(...col(t), 0.12, 0, 0); g.u.push(0, 0) }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; g.i.push(a, b, a + 1, b, b + 1, a + 1) }
    S.add(g, k ? B.irisL : B.irisR)
    for (const [x, y, r] of [[-0.27, 0.33, 0.0128], [0.26, -0.2, 0.0068]]) { const z = Math.sqrt(1 - x * x - y * y); S.add(put(ball(r, M(0xf0eee8, 0.3), 0, 0, 0, 1, 1, 0.24, 10), EYE[0] * s + x * ER * 0.98, EYE[1] + y * ER * 1.05, EYE[2] + z * ER * 1.01, -y, x, 0), B.head) }
    const lid = (up) => { const R = ER * 1.075, q = [from(new THREE.SphereGeometry(R, 20, 6, 0, TAU, up ? 0 : PI / 2, PI / 2).scale(0.99, 1.06, 1.02), LI)]; q.push(tube(Array.from({ length: 15 }, (_, i) => { const a = lerp(-1.45, 1.45, i / 14); return [sin(a) * R * 1.0, 0, cos(a) * R * 1.03] }), (t) => (up ? 0.0052 : 0.0034) * Math.sqrt(sin(t * PI) + 0.05), up ? LASH : shadeM(LI, 0.8), { sides: 6 })); if (up && st.lashes) for (const a of [0.55, 0.85, 1.15]) q.push(tube([[s * sin(a) * R, 0, cos(a) * R], [s * sin(a) * R * 1.17, 0.006, cos(a) * R * 1.17], [s * sin(a + 0.08) * R * 1.3, 0.022, cos(a + 0.08) * R * 1.3]], (t) => 0.0056 * (1 - t * 0.7), LASH, { n: 6, sides: 5 })); return q }
    S.add(lid(true), k ? B.lidUL : B.lidUR); S.add(lid(false), k ? B.lidLL : B.lidLR)
    // brow
    const bw = st.brow ?? 1, bone = k ? B.browL : B.browR, bp = (t) => [lerp(0.02, 0.152, t), 0.366 + 0.02 * sin(PI * Math.pow(t, 0.8)) - 0.01 * t, 0.224 - 0.062 * t * t], bt = (t) => 0.0185 * bw * Math.pow(sin(PI * clamp(0.13 + 0.85 * t)), 0.6)
    S.add(tube(Array.from({ length: 10 }, (_, i) => { const q = bp(i / 9); return [q[0] * s, q[1], q[2] - 0.004] }), (t) => bt(t) * 0.8, shadeM(HA, 0.6), { sides: 8 }), bone)
    for (let n = 0; n < 9; n++) { const t0 = n / 9 * 0.8, a = [-0.5, 0.45, 1.3][n % 3], rr = sin(n * 4.7 + s); S.add(tube(Array.from({ length: 8 }, (_, i) => { const t = lerp(t0 - 0.05, t0 + 0.34, i / 7), q = bp(clamp(t, 0, 1.06)), w = bt(clamp(t)) * 0.62, aa = a + (i / 7) * 0.5; return [q[0] * s, q[1] + sin(aa) * w + 0.004 * (i / 7) ** 2 * (n % 3), q[2] + cos(aa) * w] }), (t) => 0.0088 * bw * Math.pow(sin(PI * clamp(0.12 + t * 0.85)), 0.6) + 0.0008, shadeM(HA, 0.88 + 0.2 * rr), { sides: 6 }), bone) }
  }
  // ---- chin strap with its little cup
  const cs = [[-0.2, 0.36, 0.03], [-0.205, 0.26, 0.052], [-0.19, 0.15, 0.066], [-0.12, 0.055, 0.1], [0, 0.004, 0.125], [0.12, 0.055, 0.1], [0.19, 0.15, 0.066], [0.205, 0.26, 0.052], [0.2, 0.36, 0.03]]
  if (st.face !== 'beard') S.add(patch(f, [0, 0.012, 0.13], [1, 0, 0], [0, 0.4, 1], 0.085, 0.034, RUBBER, { th: 0.012, r: 0.014, bulge: 0.003 }), jawW)
  S.add(strip(f, cs, 0.019, 0.005, DARK, { n: 46 }), jawW); S.add(patch(f, [0.188, 0.15, 0.066], [0, 0, 1], [0, 1, 0], 0.03, 0.036, RUBBER, { th: 0.011, r: 0.006 }), jawW)
  helmet(S, B, o)
  // table of the face surface for the mouth
  const NX = 21, NY = 21, tab = new Float32Array(NX * NY)
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = lerp(-0.12, 0.12, i / (NX - 1)), y = lerp(-0.02, 0.18, j / (NY - 1)); let z = 0.32; for (let k = 0; k < 60; k++) { const d = face(x, y, z); if (d < 0.0006 || z < 0) break; z -= d * 0.7 } tab[j * NX + i] = max(0.02, z) }
  return (x, y) => { const u = clamp((x + 0.12) / 0.24) * (NX - 1), v = clamp((y + 0.02) / 0.2) * (NY - 1), i = min(NX - 2, u | 0), j = min(NY - 2, v | 0), a = u - i, b = v - j, q = j * NX + i; return (tab[q] * (1 - a) + tab[q + 1] * a) * (1 - b) + (tab[q + NX] * (1 - a) + tab[q + NX + 1] * a) * b }
}

/** Helmet space: origin in the middle of the rim, tilted back a little by its bone. */
function helmet(S, B, o) {
  const st = o.style, k = st.hat, H = M(o.helmet, 0.24), Hd = shadeM(H, 0.72), b = B.helmet, brim = k === 'wide' ? 0.075 : k === 'vented' ? 0.012 : 0.034, vis = k === 'wide' ? 0.02 : k === 'vented' ? 0.03 : 0.062
  const dome = (x, y, z) => ell(x, y, z, 0, 0.0, 0, 0.234, 0.232, 0.25)
  // shell: rings from the crown down, out over the brim, round the lip and back up inside. Clean loops, so the gloss stays smooth.
  const out = (a) => { const c = cos(a); return brim + vis * Math.pow(max(0, c), 2.2) + 0.012 * Math.pow(max(0, -c), 3) }
  const raise = (x, y, z, e) => {
    const ax = abs(x), up = smooth(0.16, 0.42, e); let h = 0
    if (k === 'ribbed') h = max(0.0155 * smooth(0.0225, 0.012, ax), 0.0115 * smooth(0.0175, 0.0085, abs(ax - 0.066))) * up
    if (k === 'wide') h = 0.02 * smooth(0.03, 0.014, ax) * up + 0.004 * smooth(0.012, 0.004, abs(ax - 0.11)) * up
    if (k === 'muffs') h = 0.012 * smooth(0.062, 0.044, ax + 0.12 * max(0, -z) - 0.03 * max(0, z)) * up
    if (k === 'vented') { h = 0.01 * smooth(0.03, 0.018, ax) * up; for (const [cx, z0, z1] of [[0.062, -0.1, 0.1], [0.135, -0.1, 0.07]]) h -= 0.02 * smooth(0.02, 0.011, hypot(ax - cx, max(0, z - z1, z0 - z))) * smooth(0.3, 0.5, e) }
    return h
  }
  const shell = { p: [], n: [], i: [], c: [], u: [] }, NAZ = 72, rows = []
  for (let q = 0; q <= 21; q++) rows.push(['d', PI / 2 * (1 - q / 21)])
  for (const [t, y] of [[0.12, -0.004], [0.3, -0.0085], [0.55, -0.01], [0.8, -0.0105], [0.94, -0.0085], [1.0, -0.0125], [1.015, -0.018], [0.99, -0.0235], [0.93, -0.0245], [0.6, -0.021], [0.1, -0.017]]) rows.push(['b', t, y])
  for (const e of [0.05, 0.35, 0.8, 1.2, PI / 2]) rows.push(['i', e])
  for (const [m, q, yb] of rows) for (let j = 0; j < NAZ; j++) {
    const a = j / NAZ * TAU, sx = sin(a), cz = cos(a); let x, y, z, col = H
    if (m === 'b') { const w = out(a) * q, droop = 0.055 * Math.pow(max(0, cz), 3) * q * q * (vis > 0.05 ? 1 : 0.5) + 0.03 * Math.pow(max(0, -cz), 3) * q * q; x = sx * (0.234 + w); z = cz * (0.25 + w); y = yb - droop; if (q < 0.7 && yb < -0.018) col = shadeM(DARK, 0.8) } else {
      const R = m === 'i' ? 0.955 : 1, ce = Math.pow(cos(q), 0.92); x = sx * ce * 0.234 * R; z = cz * ce * 0.25 * R; y = sin(q) * 0.232 * R
      if (m === 'd') { const h = raise(x, y, z, q), l = hypot(x / 0.055, y / 0.054, z / 0.0625), hx = x / 0.055 / l, hy = y / 0.054 / l, hz = z / 0.0625 / l; x += hx * h; y += hy * h; z += hz * h; if (h < -0.006) col = shadeM(DARK, 0.7) } else col = DARK
    }
    shell.p.push(x, y, z); shell.c.push(...col); shell.u.push(0, 0)
  }
  for (let q = 0; q < rows.length - 1; q++) for (let j = 0; j < NAZ; j++) { const a = q * NAZ + j, d = q * NAZ + (j + 1) % NAZ; shell.i.push(a, a + NAZ, d, d, a + NAZ, d + NAZ) }
  shell.n = smoothNormals(shell.p, shell.i); for (let j = 0; j < NAZ; j++) { shell.n[j * 3] = 0; shell.n[j * 3 + 1] = 1; shell.n[j * 3 + 2] = 0; const e = (rows.length - 1) * NAZ + j; shell.n[e * 3] = 0; shell.n[e * 3 + 1] = -1; shell.n[e * 3 + 2] = 0 }
  S.add(shell, b)
  const F = (x, y, z) => { const D = dome(x, y, z); return D > 0.05 ? D : D - Math.max(0, raise(x, y, z, Math.asin(clamp(y / 0.232, 0, 1)))) }
  // headlamp on its elastic band
  const LB = M(o.webbing, 0.7, 0, 0.5), ringP = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return [sin(a) * 0.23, 0.078 + 0.026 * cos(a), cos(a) * 0.25] })
  if (st.lamp !== false) {
    S.add(strip(dome, ringP, 0.034, 0.02, LB, { n: 56, closed: true, sink: 0 }), b)
    const L = [0, 0.118, 0.238], P = (g, x = 0, y = 0, z = 0) => put(put(g, x, y, z), ...L, -0.32)
    S.add([P(rbox(0.092, 0.066, 0.03, M(0x3a3943, 0.45), 0, 0, 0, 0.012), 0, 0, 0.018), P(rbox(0.072, 0.056, 0.036, M(o.accent, 0.4), 0, 0, 0, 0.012), 0, 0, 0.044), P(from(new THREE.CylinderGeometry(0.026, 0.03, 0.022, 22).rotateX(PI / 2), M(0x3a3943, 0.4)), 0, 0, 0.066), P(from(new THREE.TorusGeometry(0.0245, 0.0042, 7, 22), STEEL), 0, 0, 0.077), P(ball(0.0225, M(0xd8d2b4, 0.12), 0, 0, 0, 1, 1, 0.4, 16), 0, 0, 0.073), P(rbox(0.016, 0.01, 0.014, RUBBER, 0, 0, 0, 0.004), 0.018, 0.032, 0.04)], b)
    for (const s of [-1, 1]) S.add(patch(dome, [s * 0.232, 0.085, -0.02], [0, 0, -s], [0, 1, 0], 0.022, 0.05, Hd, { th: 0.026, r: 0.005 }), b)
  }
  if (k === 'ribbed' || k === 'muffs') for (const q of [-1, 1]) for (const [y, w] of [[0.128, 0.05], [0.147, 0.036]]) S.add(patch(dome, [q * 0.2, y, 0.01], [0, 0, -q], [0, 1, 0], w, 0.0095, shadeM(DARK, 0.55), { th: 0.0022, r: 0.0045, n: 3 }), b)
  // stickers, a name on tape, a repair
  const over = (x, y, z) => dome(x, y, z) - (k === 'vented' ? 0.0105 : k === 'wide' ? 0.019 : k === 'muffs' ? 0.012 : 0.0145)
  S.add(patch(over, [0, 0.128, -0.22], [-1, 0, 0], [0, 1, 0], 0.15, 0.05, H, { th: 0.0035, r: 0.003, n: 12, uv: uvOf(st.tag), rot: 0.05 }), b)
  if (k === 'ribbed') {
    S.add(patch(F, [-0.15, 0.13, -0.12], [-1, 0, 0.7], [0, 1, 0], 0.085, 0.085, H, { th: 0.003, r: 0.04, n: 10, uv: uvOf('pigeon'), rot: 0.25 }), b)
    S.add(patch(F, [0.15, 0.145, -0.115], [-1, 0, -0.7], [0, 1, -0.4], 0.12, 0.043, H, { th: 0.0035, r: 0.003, uv: uvOf('tape'), rot: 0.62 }), b); S.add(patch(F, [0.152, 0.142, -0.118], [-1, 0, -0.7], [0, 1, -0.4], 0.112, 0.041, H, { th: 0.0055, r: 0.003, uv: uvOf('tape'), rot: -0.85 }), b)
    S.add(patch(F, [0.175, 0.14, 0.08], [0.4, 0, -1], [0, 1, 0], 0.062, 0.062, H, { th: 0.003, r: 0.03, uv: uvOf('banana'), rot: -0.3 }), b)
  } else { S.add(patch(F, [-0.13, 0.155, -0.125], [-1, 0, 0.8], [0, 1, 0], 0.075, 0.075, H, { th: 0.003, r: 0.036, uv: uvOf(k === 'muffs' ? 'fragile' : k === 'wide' ? 'pigeon' : 'star'), rot: -0.2 }), b); S.add(patch(F, [0.15, 0.13, -0.12], [-1, 0, -0.9], [0, 1, 0], 0.07, 0.07, H, { th: 0.003, r: 0.034, uv: uvOf(k === 'vented' ? 'smile' : 'banana'), rot: 0.35 }), b) }
  if (k === 'muffs') for (const s of [-1, 1]) {
    const c = M(o.accent, 0.38); S.add(put(lathe([[0, 0.042], [0.05, 0.04], [0.066, 0.022], [0.07, 0], [0.07, -0.012], [0, -0.012]], c, 24), s * 0.272, 0.028, -0.005, 0, 0, -s * (PI / 2 - 0.12), [1, 1, 1.18]), b); S.add(put(from(new THREE.TorusGeometry(0.056, 0.019, 9, 24).rotateX(PI / 2), DARK), s * 0.256, 0.026, -0.005, 0, 0, -s * (PI / 2 - 0.12), [1, 1, 1.18]), b)
    S.add(tube([[s * 0.225, 0.13, 0], [s * 0.268, 0.128, 0], [s * 0.292, 0.09, 0], [s * 0.315, 0.034, 0]], 0.0075, STEEL, { n: 12, sides: 7 }), b); S.add(rbox(0.03, 0.045, 0.045, DARK, s * 0.232, 0.125, 0, 0.008), b)
  }
  if (k === 'wide') { // goggles pushed up
    S.add(strip(dome, ringP.map((q) => [q[0], q[1] + 0.01, q[2]]), 0.04, 0.014, LB, { n: 50, closed: true, sink: 0 }), b)
    for (const s of [-1, 1]) { S.add(put(from(new THREE.CylinderGeometry(0.056, 0.05, 0.04, 26).rotateX(PI / 2), RUBBER), s * 0.062, 0.115, 0.236, -0.36, s * 0.22), b); S.add(put(from(new THREE.TorusGeometry(0.052, 0.009, 8, 26), BRASS), s * 0.067, 0.123, 0.257, -0.36, s * 0.22), b); S.add(put(ball(0.05, M(0x2f8f8a, 0.1, 0.3), 0, 0, 0, 1, 1, 0.26, 20), s * 0.066, 0.122, 0.254, -0.36, s * 0.22), b) }
    S.add(rbox(0.04, 0.014, 0.02, BRASS, 0, 0.124, 0.262, 0.005), b)
  }
  // a pigeon feather nobody has told him about
  if (st.feather) {
    const W = (t) => 0.021 * Math.pow(sin(PI * Math.pow(clamp(t), 0.7)), 0.75), g = { p: [], n: [], i: [], c: [], u: [] }, N = 15
    for (const sd of [1, -1]) { const o0 = g.p.length / 3; for (let i = 0; i <= N; i++) for (let j = -3; j <= 3; j++) { const t = i / N, v = j / 3, y = 0.03 + t * 0.175 + abs(v) * 0.012, notch = (i * 5 + j) % 6 === 0 && abs(j) === 3 ? 0.72 : 1, x = v * W(t) * notch - 0.03 * t * t; g.p.push(x, y, 0.012 * sin(t * 2.2) - abs(v) * 0.005 + sd * 0.0014); g.n.push(v * 0.3, 0, sd); const m = t > 0.72 || (t > 0.42 && t < 0.52) ? M(0x4b4d5e, 0.7, 0, 0.5) : M(0xb9bcc6, 0.7, 0, 0.5); g.c.push(...m); g.u.push(0, 0) } for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = o0 + i * 7 + j, c = a + 7; sd > 0 ? g.i.push(a, a + 1, c, c, a + 1, c + 1) : g.i.push(a, c, a + 1, c, c + 1, a + 1) } }
    S.add(g, B.feather); S.add(tube([[0, -0.035, 0], [0, 0.03, 0.003], [-0.01, 0.11, 0.013], [-0.028, 0.195, 0.012]], (t) => 0.0034 * (1 - t * 0.6), M(0xd8d2c0, 0.6), { n: 10, sides: 5 }), B.feather)
  }
}

// ---------------------------------------------------------------- mouth: a small mesh rewritten every frame
const NA = 30, LS = 6
export class Mouth {
  constructor(faceZ, o, material) {
    this.faceZ = faceZ; const col = [], mrf = [], I = [], add = (m, n) => { for (let i = 0; i < n; i++) { col.push(m[0], m[1], m[2]); mrf.push(m[3], m[4], m[5]) } }
    const LIP = mixM(M(o.skin, 0.4, 0, -1), M(0xb2473c, 0.4, 0, -1), 0.45), IN = M(0x3a0c14, 0.6), DEEP = M(0x150408, 0.8), TE = M(0xd8d2c2, 0.22), TO = M(0xc8505a, 0.32, 0, -1)
    add(LIP, NA * LS); for (let i = 0; i < NA; i++) for (let j = 0; j < LS; j++) { const a = i * LS + j, b = i * LS + (j + 1) % LS, c = ((i + 1) % NA) * LS + j, d = ((i + 1) % NA) * LS + (j + 1) % LS; I.push(a, b, c, c, b, d) }
    let o0 = NA * LS; add(IN, NA); add(DEEP, 1); for (let i = 0; i < NA; i++) I.push(o0 + i, o0 + (i + 1) % NA, o0 + NA)
    this.oT = o0 += NA + 1; add(TE, 9 * 3); for (let i = 0; i < 8; i++) for (let r = 0; r < 2; r++) { const a = o0 + r * 9 + i; I.push(a, a + 9, a + 1, a + 1, a + 9, a + 10) }
    this.oG = o0 += 27; const tg = new THREE.SphereGeometry(1, 12, 9); this.tg = tg.attributes.position.array; add(TO, tg.attributes.position.count); for (const q of tg.index.array) I.push(o0 + q)
    this.n = o0 + tg.attributes.position.count
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('mrf', new THREE.Float32BufferAttribute(mrf, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(this.n * 2), 2)); g.setIndex(I)
    this.mesh = new THREE.Mesh(g, material); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.X = new Float32Array(NA); this.Y = new Float32Array(NA); this.key = ''
  }
  /** w half width, up/lo opening, smile corner lift, skew sideways smirk, tongue 0..1 sticking out, teeth 0..1, y centre */
  set(w, up, lo, smile, skew, tongue, teeth, yc, jaw = 0) {
    const k = `${(w * 2000) | 0},${(up * 2000) | 0},${(lo * 2000) | 0},${(smile * 2000) | 0},${(skew * 99) | 0},${(tongue * 50) | 0},${(teeth * 20) | 0},${(yc * 2000) | 0}`; if (k === this.key) return; this.key = k
    const P = this.g.attributes.position, Q = this.g.attributes.normal, F0 = this.faceZ, F = (x, y) => Math.max(F0(x, y), F0(x, y + jaw * smooth(0.13, 0.05, y))) + Math.min(0.007, (up + lo) * 0.16), X = this.X, Y = this.Y, yy = (x, s) => yc + smile * (x / w) * (x / w) * (1 + skew * x / w) - smile * 0.35 + s
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU, s = Math.sin(a), x = Math.cos(a) * w * (1 - 0.12 * Math.max(0, -s)); X[i] = x; Y[i] = yy(x, (s > 0 ? up : lo) * Math.sign(s) * Math.pow(Math.abs(s), 0.75)) }
    const lr = 0.0062 + 0.003 * clamp((up + lo) * 12)
    for (let i = 0; i < NA; i++) {
      const p = (i + NA - 1) % NA, n = (i + 1) % NA; let tx = X[n] - X[p], ty = Y[n] - Y[p]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const z = F(X[i], Y[i])
      for (let j = 0; j < LS; j++) { const a = j / LS * TAU, c = Math.cos(a), s = Math.sin(a); P.setXYZ(i * LS + j, X[i] + ty * c * lr, Y[i] - tx * c * lr, z + 0.0015 + s * lr); Q.setXYZ(i * LS + j, ty * c, -tx * c, s) }
      P.setXYZ(NA * LS + i, X[i], Y[i], z + 0.003); Q.setXYZ(NA * LS + i, 0, 0, 1)
    }
    const cy = yy(0, (up - lo) / 2), cz = F(0, cy) + 0.003; P.setXYZ(NA * LS + NA, 0, cy, cz + (up + lo) * 0.06); Q.setXYZ(NA * LS + NA, 0, 0, 1)
    const th = Math.min(0.021, (up + lo) * 0.36) * teeth
    for (let i = 0; i < 9; i++) for (let r = 0; r < 3; r++) { const x = (i / 4 - 1) * w * 0.74, e = Math.pow(Math.max(0, 1 - (x / w) ** 2), 0.4), y = yy(x, up * e) - 0.002 - th * r / 2 * e; P.setXYZ(this.oT + r * 9 + i, x, y, F(x, y) + 0.0055 - (th < 0.002 ? 0.01 : 0)); Q.setXYZ(this.oT + r * 9 + i, x * 3, 0.3 - r * 0.3, 1) }
    // tongue: rests on the lower lip, pokes out at the corner when he concentrates
    const T = this.tg, side = 0.35 * w * tongue, ty = yy(side, -lo) + 0.006 - tongue * 0.012, ra = Math.min(w * 0.6, 0.02 + lo * 0.35), rb = Math.max(0.002, Math.min(0.03, lo * 0.42)) + tongue * 0.017, rc = 0.004 + tongue * 0.014, z = F(side, ty) + (lo > 0.006 || tongue > 0.05 ? 0.002 : -0.02)
    for (let i = 0; i < T.length / 3; i++) { P.setXYZ(this.oG + i, side + T[i * 3] * ra, ty + T[i * 3 + 1] * rb, z + T[i * 3 + 2] * rc); Q.setXYZ(this.oG + i, T[i * 3], T[i * 3 + 1], T[i * 3 + 2]) }
    P.needsUpdate = Q.needsUpdate = true
  }
}

/** Dizzy stars. */
export function starGeo() {
  const sg = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.047 : 0.1, a = i / 10 * TAU; i ? sg.lineTo(Math.sin(a) * r, Math.cos(a) * r) : sg.moveTo(0, r) }
  return solid([from(new THREE.ExtrudeGeometry(sg, { depth: 0.022, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3 }).translate(0, 0, -0.011), M(0xe0a010, 0.25))])
}
