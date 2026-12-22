import * as THREE from 'three'
import { clamp } from '../core/util.js'

/*
 * Small sculpting kit for the climber. Organic shapes are signed distance functions meshed once with surface nets;
 * webbing, pockets, labels and seams are then projected onto the very same function, so they always lie on the body.
 * Everything ends up in one skinned mesh (`Sink`), one material, one draw call.
 */
const { min, max, abs, sqrt, hypot, sin, cos, PI } = Math

// ---- distance functions
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
export const smax = (a, b, k) => -smin(-a, -b, k)
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = x / rx, b = y / ry, c = z / rz, k0 = sqrt(a * a + b * b + c * c), d = a / rx, e = b / ry, f = c / rz, k1 = sqrt(d * d + e * e + f * f); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1 }
export const caps = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * h, py - dy * h, pz - dz * h) - (r1 + (r2 - r1) * h) }
export const rboxd = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r }
export const bump = (d, w) => Math.exp(-(d * d) / (w * w))

// ---- materials: colour + roughness + metalness + cloth (0 hard, >0 fabric, -1 skin)
const C = new THREE.Color()
export const M = (hex, rough = 0.7, metal = 0, cloth = 0) => { C.set(hex); return [C.r, C.g, C.b, rough, metal, cloth] }
export const mixM = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const shadeM = (a, k) => [a[0] * k, a[1] * k, a[2] * k, a[3], a[4], a[5]]

// ---- parts
/** A part: { p, n, i, c, u } flat arrays; c = 6 per vertex (see M), u = 2 per vertex. */
const G = [0, 0, 0]
function grad(f, x, y, z, e) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e)
  let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d; const l = hypot(gx, gy, gz) || 1
  G[0] = gx / l; G[1] = gy / l; G[2] = gz / l
  return G
}
/** Move a point onto the surface of f. */
export function project(f, p, it = 4) {
  for (let k = 0; k < it; k++) { const d = f(p[0], p[1], p[2]); if (abs(d) < 1e-5) break; const g = grad(f, p[0], p[1], p[2], 0.004); p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d }
  return p
}
export const normalAt = (f, p, e = 0.006) => { const g = grad(f, p[0], p[1], p[2], e); return [g[0], g[1], g[2]] }

/** Surface nets over the box [lo, hi]. shade: material, or (x,y,z,nx,ny,nz) => material. */
export function net(f, lo, hi, s, shade, { eps = s * 0.6, uv } = {}) {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1, nxy = nx * ny
  const V = new Float32Array(nxy * nz).fill(9), id = new Int32Array(nxy * nz).fill(-1), done = new Uint8Array(nxy * nz), B = 5, blocks = [], skip = B * s * 0.87 * 1.7
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    if (abs(f(lo[0] + (i + B / 2) * s, lo[1] + (j + B / 2) * s, lo[2] + (k + B / 2) * s)) > skip) continue
    blocks.push(i, j, k)
    for (let c = k; c <= min(k + B, nz - 1); c++) for (let b = j; b <= min(j + B, ny - 1); b++) for (let a = i; a <= min(i + B, nx - 1); a++) { const q = c * nxy + b * nx + a; if (!done[q]) { done[q] = 1; V[q] = f(lo[0] + a * s, lo[1] + b * s, lo[2] + c * s) } }
  }
  const p = [], I = [], cells = []
  const E = [0, 1, 0, nx, 0, nxy, 1, 1 + nx, 1, 1 + nxy, nx, nx + 1, nx, nx + nxy, nxy, nxy + 1, nxy, nxy + nx, 1 + nx, 1 + nx + nxy, 1 + nxy, 1 + nx + nxy, nx + nxy, 1 + nx + nxy]
  for (let m = 0; m < blocks.length; m += 3) for (let k = blocks[m + 2]; k < min(blocks[m + 2] + B, nz - 1); k++) for (let j = blocks[m + 1]; j < min(blocks[m + 1] + B, ny - 1); j++) for (let i = blocks[m]; i < min(blocks[m] + B, nx - 1); i++) {
    const q = k * nxy + j * nx + i; let x = 0, y = 0, z = 0, n = 0
    for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1], va = V[q + a], vb = V[q + b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb), az = a >= nxy ? 1 : 0, ar = a - az * nxy, ay = ar >= nx ? 1 : 0, ax = ar - ay * nx, bz = b >= nxy ? 1 : 0, br = b - bz * nxy, by = br >= nx ? 1 : 0, bx = br - by * nx; x += ax + (bx - ax) * t; y += ay + (by - ay) * t; z += az + (bz - az) * t; n++ }
    if (!n) continue
    id[q] = p.length / 3; cells.push(q); p.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s)
  }
  const D = [1, nx, nxy]
  for (const q of cells) for (let a = 0; a < 3; a++) {
    const v0 = V[q], v1 = V[q + D[a]]; if ((v0 < 0) === (v1 < 0)) continue
    const u = D[(a + 1) % 3], w = D[(a + 2) % 3], A = id[q], b = id[q - u], c = id[q - u - w], d = id[q - w]
    if (b < 0 || c < 0 || d < 0 || b === undefined || c === undefined || d === undefined) continue
    if (v0 < 0) I.push(A, b, c, A, c, d); else I.push(A, c, b, A, d, c)
  }
  const N = p.length / 3, n = new Array(N * 3), c = new Array(N * 6), u = new Array(N * 2).fill(0), fn = typeof shade === 'function'
  for (let v = 0; v < N; v++) {
    let x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2]
    for (let it = 0; it < 2; it++) { const d = clamp(f(x, y, z), -s, s), g = grad(f, x, y, z, eps); x -= g[0] * d * 0.8; y -= g[1] * d * 0.8; z -= g[2] * d * 0.8 }
    const g = grad(f, x, y, z, eps); p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = z; n[v * 3] = g[0]; n[v * 3 + 1] = g[1]; n[v * 3 + 2] = g[2]
    const m = fn ? shade(x, y, z, g[0], g[1], g[2]) : shade; for (let k = 0; k < 6; k++) c[v * 6 + k] = m[k]
    if (uv) { const w = uv(x, y, z, G[0], G[1], G[2]); if (w) { u[v * 2] = w[0]; u[v * 2 + 1] = w[1] } }
  }
  return { p, n, i: I, c, u }
}

/** Catmull-Rom through points, n samples. */
export function curve(pts, n, closed = false) { const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed, 'centripetal'); return Array.from({ length: n }, (_, i) => { const v = c.getPointAt(i / (closed ? n : n - 1)); return [v.x, v.y, v.z] }) }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const fill = (m, n) => { const c = new Array(n * 6); for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) c[i * 6 + k] = m[k]; return c }
export function smoothNormals(p, I) {
  const n = new Array(p.length).fill(0)
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z } }
  for (let v = 0; v < n.length; v += 3) { const l = hypot(n[v], n[v + 1], n[v + 2]) || 1; n[v] /= l; n[v + 1] /= l; n[v + 2] /= l }
  return n
}
/** Shader detail along strips, chosen by the offset of uv.x (see character-mat.js). */
export const WEB = 10, REFLEX = 110, ZIP = 210, KNIT = 310

/** Webbing lying on f: pts are rough points, w = full width, th = thickness. */
export function strip(f, pts, w, th, m, { n = 28, closed = false, mode = WEB, lift = 0, cols = 1, twist, sink = 0.5 } = {}) {
  const c = curve(pts, n, closed).map((q) => project(f, q)), sec = [[-1, -sink], [-1, 0.6], [-0.9, 1]]
  for (let k = 1; k < cols; k++) sec.push([-0.9 + 1.8 * k / cols, 1])
  sec.push([0.9, 1], [1, 0.6], [1, -sink])
  const p = [], u = [], I = [], S = sec.length; let len = 0
  for (let i = 0; i < n; i++) {
    const a = c[closed ? (i + n - 1) % n : max(0, i - 1)], b = c[closed ? (i + 1) % n : min(n - 1, i + 1)], t = norm(sub(b, a)), nn = normalAt(f, c[i], 0.02), sd = norm(cross(t, nn))
    if (i) len += hypot(...sub(c[i], c[i - 1]))
    const W = typeof w === 'function' ? w(i / (n - 1)) : w
    for (const [x, h] of sec) { const q = project(f, mad(c[i], sd, x * W / 2), 3), nq = normalAt(f, q, 0.015), o = mad(q, nq, h * th + lift); p.push(...o); u.push(mode + len, x) }
  }
  const R = closed ? n : n - 1
  for (let i = 0; i < R; i++) for (let k = 0; k < S - 1; k++) { const a = i * S + k, b = ((i + 1) % n) * S + k; I.push(a, a + 1, b, b, a + 1, b + 1) }
  if (!closed) for (const [r, d] of [[0, 1], [n - 1, 0]]) for (let k = 1; k < S - 1; k++) d ? I.push(r * S, r * S + k + 1, r * S + k) : I.push(r * S, r * S + k, r * S + k + 1)
  const o = { p, n: smoothNormals(p, I), i: I, c: fill(m, p.length / 3), u }, v = ((n >> 1) * S + (S >> 1)) * 3, g = normalAt(f, project(f, [p[v], p[v + 1], p[v + 2]]), 0.02)
  return g[0] * o.n[v] + g[1] * o.n[v + 1] + g[2] * o.n[v + 2] < 0 ? flip(o) : o
}

/** Rounded rectangle laid on f around point o: pockets, labels, tape, pads. U = right, V = up (rough directions). */
export function patch(f, o, U, V, w, h, m, { r = 0.02, th = 0.006, bulge = 0, n = clamp(Math.round(max(w, h) / 0.0135), 2, 9), uv, rot = 0, round = 2, sink = 0.6, lift = 0, reach = 5 } = {}) {
  U = norm(U); V = norm(V); if (rot) { const c = cos(rot), s = sin(rot), A = U, B = V; U = [0, 1, 2].map((k) => A[k] * c + B[k] * s); V = [0, 1, 2].map((k) => B[k] * c - A[k] * s) }
  const p = [], u = [], I = [], N = n + 4, at = (k) => (k <= 0 ? -1 : k === 1 ? -1 : k === 2 ? -0.93 : k >= N ? 1 : k === N - 1 ? 1 : k === N - 2 ? 0.93 : -0.93 + 1.86 * (k - 2) / (N - 4)), lv = (k) => (k === 0 || k === N ? -sink : k === 1 || k === N - 1 ? 0.55 : 1)
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    let x = at(i) * w / 2, y = at(j) * h / 2; const cx = w / 2 - r, cy = h / 2 - r, ex = abs(x) - cx, ey = abs(y) - cy
    if (ex > 0 && ey > 0) { const l = hypot(ex, ey), q = max(ex, ey) / l; x = Math.sign(x) * (cx + ex * q); y = Math.sign(y) * (cy + ey * q) }
    const q = project(f, [0, 1, 2].map((k) => o[k] + U[k] * x + V[k] * y), reach), nn = normalAt(f, q, 0.02), H = min(lv(i), lv(j)), a = 1 - (x / (w / 2)) ** 2, b = 1 - (y / (h / 2)) ** 2
    p.push(...mad(q, nn, H * th + lift + (H > 0 ? bulge * (max(0, a) * max(0, b)) ** (1 / round) : 0)))
    if (uv) u.push(uv[0] + (uv[2] - uv[0]) * (x / w + 0.5), uv[1] + (uv[3] - uv[1]) * (y / h + 0.5)); else u.push(0, 0)
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, a + 1, b, b, a + 1, b + 1) }
  const out = { p, n: smoothNormals(p, I), i: I, c: fill(m, p.length / 3), u }
  // keep it facing outwards whatever U and V were
  const mid = (N >> 1) * (N + 1) + (N >> 1), q = [p[mid * 3], p[mid * 3 + 1], p[mid * 3 + 2]], g = normalAt(f, q, 0.02)
  return g[0] * out.n[mid * 3] + g[1] * out.n[mid * 3 + 1] + g[2] * out.n[mid * 3 + 2] < 0 ? flip(out) : out
}
export function flip(g) { for (let t = 0; t < g.i.length; t += 3) { const k = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = k } g.n = g.n.map((v) => -v); return g }

/** Round tube along points. r: number or f(0..1). flat squashes the section. */
export function tube(pts, r, m, { n = 0, sides = 8, closed = false, mode = 0, flat = 1, cap = true } = {}) {
  const c = n ? curve(pts, n, closed) : pts, K = c.length, p = [], nn = [], u = [], I = [], fr = typeof r === 'function' ? r : () => r; let R = null, len = 0
  for (let i = 0; i < K; i++) {
    const t = norm(sub(c[closed ? (i + 1) % K : min(K - 1, i + 1)], c[closed ? (i + K - 1) % K : max(0, i - 1)]))
    if (!R) R = abs(t[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1]
    R = norm(mad(R, t, -(R[0] * t[0] + R[1] * t[1] + R[2] * t[2]))); const B = cross(t, R), q = fr(i / (K - 1)); if (i) len += hypot(...sub(c[i], c[i - 1]))
    for (let j = 0; j <= sides; j++) { const a = j / sides * PI * 2, x = cos(a), y = sin(a) * flat, o = [0, 1, 2].map((k) => R[k] * x + B[k] * y), oo = norm([0, 1, 2].map((k) => R[k] * x * flat + B[k] * sin(a))); p.push(...mad(c[i], o, q)); nn.push(...oo); u.push(mode ? mode + len : 0, mode ? j / sides * 2 - 1 : 0) }
  }
  const S = sides + 1, L = closed ? K : K - 1
  for (let i = 0; i < L; i++) for (let j = 0; j < sides; j++) { const a = i * S + j, b = ((i + 1) % K) * S + j; I.push(a, a + 1, b, b, a + 1, b + 1) }
  if (cap && !closed) for (const [k, s] of [[0, -1], [K - 1, 1]]) { const t = norm(sub(c[min(K - 1, k + 1)], c[max(0, k - 1)])), q = p.length / 3, rr = fr(k / (K - 1)); p.push(...mad(c[k], t, s * rr * 0.55)); nn.push(...t.map((v) => v * s)); u.push(0, 0); for (let j = 0; j < sides; j++) s > 0 ? I.push(k * S + j, k * S + j + 1, q) : I.push(k * S + j + 1, k * S + j, q) }
  return { p, n: nn, i: I, c: fill(m, p.length / 3), u }
}
/** Any three.js geometry as a part. */
export function from(geo, m, uvFn) {
  if (!geo.index) { const n = geo.attributes.position.count; geo.setIndex(Array.from({ length: n }, (_, i) => i)) }
  const p = Array.from(geo.attributes.position.array), N = p.length / 3, u = new Array(N * 2).fill(0)
  if (uvFn) for (let i = 0; i < N; i++) { const q = uvFn(geo.attributes.uv.getX(i), geo.attributes.uv.getY(i), p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); u[i * 2] = q[0]; u[i * 2 + 1] = q[1] }
  return { p, n: Array.from(geo.attributes.normal.array), i: Array.from(geo.index.array), c: fill(m, N), u }
}
export const ball = (r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 18) => from(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).scale(sx, sy, sz).translate(x, y, z), m)
export const lathe = (prof, m, seg = 24) => from(new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(...q)), seg), m)
/** Box with rounded edges, cheap (surface nets is overkill here). */
export function rbox(w, h, d, m, x = 0, y = 0, z = 0, r = 0.01, k = 2) {
  const g = new THREE.BoxGeometry(1, 1, 1, 2 * k + 1, 2 * k + 1, 2 * k + 1), P = g.attributes.position, Q = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = min(r, ...H)
  for (let i = 0; i < P.count; i++) {
    const v = [P.getX(i), P.getY(i), P.getZ(i)], c = [], e = []
    for (let a = 0; a < 3; a++) { const t = Math.round((v[a] + 0.5) * (2 * k + 1)), s = t <= k ? -1 : 1, f = (t <= k ? k - t : t - k - 1) / k; c[a] = s * (H[a] - r); e[a] = s * Math.tan(f * PI / 4) }
    const l = hypot(...e) || 1; P.setXYZ(i, c[0] + e[0] / l * r + x, c[1] + e[1] / l * r + y, c[2] + e[2] / l * r + z); Q.setXYZ(i, e[0] / l, e[1] / l, e[2] / l)
  }
  return from(g, m)
}
const MX = new THREE.Matrix4(), QX = new THREE.Quaternion(), EX = new THREE.Euler(), VX = new THREE.Vector3(), SX = new THREE.Vector3()
/** Move / turn / scale a part in place. */
export function put(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  MX.compose(VX.set(x, y, z), QX.setFromEuler(EX.set(rx, ry, rz)), typeof s === 'number' ? SX.setScalar(s) : SX.set(...s))
  const e = MX.elements, p = g.p, n = g.n, S = typeof s === 'number' ? [1, 1, 1] : s.map((v) => 1 / v / v)
  for (let i = 0; i < p.length; i += 3) {
    let a = p[i], b = p[i + 1], c = p[i + 2]; p[i] = e[0] * a + e[4] * b + e[8] * c + e[12]; p[i + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]; p[i + 2] = e[2] * a + e[6] * b + e[10] * c + e[14]
    a = n[i] * S[0]; b = n[i + 1] * S[1]; c = n[i + 2] * S[2]; const X = e[0] * a + e[4] * b + e[8] * c, Y = e[1] * a + e[5] * b + e[9] * c, Z = e[2] * a + e[6] * b + e[10] * c, l = hypot(X, Y, Z) || 1; n[i] = X / l; n[i + 1] = Y / l; n[i + 2] = Z / l
  }
  return g
}
/** Mirror over x = 0. */
export function mirror(g) { const o = { p: g.p.slice(), n: g.n.slice(), i: g.i.slice(), c: g.c, u: g.u }; for (let i = 0; i < o.p.length; i += 3) { o.p[i] *= -1; o.n[i] *= -1 } for (let t = 0; t < o.i.length; t += 3) { const k = o.i[t + 1]; o.i[t + 1] = o.i[t + 2]; o.i[t + 2] = k } return o }
/** Drop triangles whose corners all satisfy fn(x, y, z): things buried for good. */
export function cull(g, fn) { const o = [], d = []; for (let v = 0; v < g.p.length; v += 3) d.push(fn(g.p[v], g.p[v + 1], g.p[v + 2])); for (let t = 0; t < g.i.length; t += 3) if (!(d[g.i[t]] && d[g.i[t + 1]] && d[g.i[t + 2]])) o.push(g.i[t], g.i[t + 1], g.i[t + 2]); const map = new Map(), q = { p: [], n: [], i: [], c: [], u: [] }; for (const v of o) { let k = map.get(v); if (k === undefined) { k = map.size; map.set(v, k); q.p.push(g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2]); q.n.push(g.n[v * 3], g.n[v * 3 + 1], g.n[v * 3 + 2]); for (let c = 0; c < 6; c++) q.c.push(g.c[v * 6 + c]); q.u.push(g.u[v * 2], g.u[v * 2 + 1]) } q.i.push(k) } return q }
/** Repaint: fn(x, y, z, material) => material. */
export function paint(g, fn) { for (let v = 0; v < g.p.length / 3; v++) { const m = fn(g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2], g.c.slice(v * 6, v * 6 + 6)); for (let k = 0; k < 6; k++) g.c[v * 6 + k] = m[k] } return g }

/** Make the triangle winding agree with the normals. */
function wind(g) {
  const { p, n, i: I } = g; let s = 0
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; s += (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]) }
  if (s < 0) for (let t = 0; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k }
}

/** Collects parts into one BufferGeometry with skin weights. */
export class Sink {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.si = []; this.sw = []; this.i = [] }
  /** bone: index, or (x,y,z) => [i0, w0, i1, w1, ...] */
  add(g, bone = 0) {
    if (Array.isArray(g)) { for (const q of g) this.add(q, bone); return this }
    const o = this.p.length / 3, N = g.p.length / 3; wind(g)
    for (let v = 0; v < g.p.length; v++) { this.p.push(g.p[v]); this.n.push(g.n[v]) }
    for (let v = 0; v < N; v++) {
      const k = v * 6; this.c.push(g.c[k], g.c[k + 1], g.c[k + 2]); this.m.push(g.c[k + 3], g.c[k + 4], g.c[k + 5]); this.u.push(g.u[v * 2], g.u[v * 2 + 1])
      if (typeof bone === 'number') { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0) } else { const w = bone(g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2]); this.si.push(w[0], w[2] ?? 0, w[4] ?? 0, w[6] ?? 0); this.sw.push(w[1], w[3] ?? 0, w[5] ?? 0, w[7] ?? 0) }
    }
    for (let t = 0; t < g.i.length; t++) this.i.push(g.i[t] + o)
    return this
  }
  build(skin = true) {
    const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k))
    F('position', this.p, 3); F('normal', this.n, 3); F('color', this.c, 3); F('mrf', this.m, 3); F('uv', this.u, 2)
    if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.si), 4)); F('skinWeight', this.sw, 4) }
    g.setIndex(this.i); g.computeBoundingSphere(); return g
  }
}
/** Shortcut: rigid geometry out of a list of parts. */
export const solid = (list) => new Sink().add(list.flat(9)).build(false)
