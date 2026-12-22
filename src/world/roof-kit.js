import * as THREE from 'three'
import { patch } from './materials.js'

// A tiny modelling kit for rooftop props. Everything goes into one vertex stream with per-vertex material data,
// so a whole roof full of paint, rust, wood, cloth, rope and print is a single draw call.
export const K = { PLASTIC: 0, PAINT: 1, WOOD: 2, STONE: 3, CLOTH: 4, RUST: 5, ZINC: 6, LEAF: 7, ROPE: 8, PRINT: 9, GLOW: 10, GLASS: 11, WATER: 12, STUCCO: 13, GLAZE: 14, FELT: 15 }
const C = new THREE.Color()
/** Material spec: colour, kind, roughness, metalness, wear 0..1 (for GLOW: r = flicker mode, w = strength / 10). */
export const m = (c, k = 0, r = 0.6, me = 0, w = 0.5) => { C.set(c); return [C.r, C.g, C.b, r, me, w, k] }
export const paint = (c, w = 0.5, r = 0.45) => m(c, K.PAINT, r, 0.05, w)
export const plastic = (c, r = 0.42) => m(c, K.PLASTIC, r, 0, 0.3)
export const wood = (c, w = 0.5) => m(c, K.WOOD, 0.78, 0, w)
export const cloth = (c) => m(c, K.CLOTH, 0.95, 0, 0.4)
export const glow = (c, s = 0.3, mode = 0) => m(c, K.GLOW, mode, 0, s)
export const MAT = {
  zinc: m(0xb4bcc4, K.ZINC, 0.42, 0.75, 0.5), steel: m(0x8d949e, K.ZINC, 0.34, 0.85, 0.3), iron: m(0x4a4f59, K.PAINT, 0.55, 0.2, 0.55), dark: m(0x2a2d36, K.PLASTIC, 0.7, 0, 0.3),
  rubber: m(0x25262b, K.PLASTIC, 0.85, 0, 0.3), rust: m(0x9a4d28, K.RUST, 0.85, 0.05, 0.7), concrete: m(0xa9a398, K.STONE, 0.92, 0, 0.5), chrome: m(0xc9ced6, K.ZINC, 0.18, 0.95, 0.1),
  print: m(0xffffff, K.PRINT, 0.62, 0, 0.4), gloss: m(0xffffff, K.PRINT, 0.2, 0, 0.1), brass: m(0xc99a45, K.ZINC, 0.32, 0.8, 0.3), leaf: m(0x5c9a3c, K.LEAF, 0.75, 0, 0.5),
}

const EPS = 1e-4
export class Kit {
  constructor(atlas, cap = 40000) { this.atlas = atlas; this.n = 0; this.ni = 0; this.F = new Float32Array(cap * 16); this.I = new Uint32Array(cap * 4); this.stack = []; this.M = new THREE.Matrix4(); this.seed = 7; this.wild = 0 }
  rnd(a = 0, b = 1) { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return a + (b - a) * this.seed / 4294967296 }

  // ---- transforms
  push(x = 0, y = 0, z = 0, r = null, s = 1) {
    this.stack.push(this.M.clone())
    T.makeRotationFromEuler(E.set(r?.[0] || 0, r?.[1] || 0, r?.[2] || 0)); if (s !== 1) T.scale(S.setScalar(s)); T.setPosition(x, y, z); this.M.multiply(T); return this
  }
  pop() { this.M.copy(this.stack.pop()); return this }
  at(x, y, z, r, fn, s) { this.push(x, y, z, r, s); fn(this); this.pop(); return this }

  // ---- raw stream
  vert(p, q, mt, e = 0, u = 0, v = 0) {
    if ((this.n + 1) * 16 > this.F.length) { const f = new Float32Array(this.F.length * 2); f.set(this.F); this.F = f }
    const a = this.M.elements, F = this.F; let o = this.n * 16
    F[o] = a[0] * p[0] + a[4] * p[1] + a[8] * p[2] + a[12]; F[o + 1] = a[1] * p[0] + a[5] * p[1] + a[9] * p[2] + a[13]; F[o + 2] = a[2] * p[0] + a[6] * p[1] + a[10] * p[2] + a[14]
    const x = a[0] * q[0] + a[4] * q[1] + a[8] * q[2], y = a[1] * q[0] + a[5] * q[1] + a[9] * q[2], z = a[2] * q[0] + a[6] * q[1] + a[10] * q[2], l = 1 / (Math.hypot(x, y, z) || 1)
    F[o + 3] = x * l; F[o + 4] = y * l; F[o + 5] = z * l
    F[o + 6] = mt[0]; F[o + 7] = mt[1]; F[o + 8] = mt[2]; F[o + 9] = mt[3]; F[o + 10] = mt[4]; F[o + 11] = mt[5]; F[o + 12] = mt[6]; F[o + 13] = e; F[o + 14] = u; F[o + 15] = v
    return this.n++
  }
  tri(a, b, c) { if (this.ni + 3 > this.I.length) { const i = new Uint32Array(this.I.length * 2); i.set(this.I); this.I = i } this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d) }
  /** Grid of vertex ids, rows of equal length; flip if the winding comes out inside. */
  grid(id, nu, nv, flip) { for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = id + j * nu + i, b = a + 1, c = a + nu, d = c + 1; flip ? this.quad(a, c, d, b) : this.quad(a, b, d, c) } }

  // ---- primitives
  /** Bevelled box, centre at x,y,z. o: b bevel, r rotation, t [x,z] top scale, rich edge falloff, flat (12 tris), wob random twist. */
  box(w, h, d, x, y, z, mt, o = NO) {
    const r = o.r || (o.wob ? [this.rnd(-o.wob, o.wob), this.rnd(-o.wob, o.wob), this.rnd(-o.wob, o.wob)] : null)
    this.push(x, y, z, r)
    const H = [w / 2, h / 2, d / 2], mn = Math.min(w, h, d), b = o.flat ? 0 : Math.min(o.b ?? 0.018, mn * 0.42), la = o.grain ?? (w >= h && w >= d ? 0 : h >= d ? 1 : 2), oa = this.rnd(0, 9), ob = this.rnd(0, 9), e = 0.05
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const ua = (ax + 1) % 3, va = (ax + 2) % 3, cu = cols(H[ua], b, o.rich && e), cv = cols(H[va], b, o.rich && e), id = this.n
      for (const [pv, tv, ev] of cv) for (const [pu, tu, eu] of cu) {
        q[ax] = s; q[ua] = tu; q[va] = tv; const l = 1 / Math.hypot(1, tu, tv)
        if (b) { p[ax] = s * (H[ax] - b + b * l); p[ua] = pu + tu * b * l; p[va] = pv + tv * b * l } else { p[ax] = s * H[ax]; p[ua] = pu; p[va] = pv }
        const al = p[la] + oa, ac = p[(la + 1) % 3] + p[(la + 2) % 3] + ob
        if (o.t) { const f = (p[1] / H[1] + 1) / 2; p[0] *= 1 + (o.t[0] - 1) * f; p[2] *= 1 + (o.t[1] - 1) * f }
        ax === la && mt[6] !== K.WOOD ? this.vert(p, q, mt, Math.max(ev, eu), p[(la + 1) % 3] + ob, p[(la + 2) % 3] + oa) : this.vert(p, q, mt, Math.max(ev, eu), ac, al)
      }
      this.grid(id, cu.length, cv.length, s < 0)
    }
    this.pop(); return this
  }
  /** Surface of revolution around y. pts [[r, y], ...] going up on the outside. Sharp corners get bevelled by o.b. */
  lathe(pts, mt, o = NO) {
    this.push(o.x || 0, o.y || 0, o.z || 0, o.r)
    const N = pts.length, b0 = o.b ?? 0.012, L = []; let rm = 0; for (const a of pts) rm = Math.max(rm, a[0])
    const seg = o.seg ?? Math.max(10, Math.min(40, Math.round(12 + rm * 52))), vo = o.v0 ?? this.rnd(0, 9), dir = [], len = []
    for (let i = 0; i < N - 1; i++) { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1; dir.push([dr / l, dy / l]); len.push(l) }
    const nr = (d) => [d[1], -d[0]]
    L.push([...pts[0], ...nr(dir[0]), 0])
    for (let i = 1; i < N - 1; i++) {
      const a = dir[i - 1], c = dir[i], dot = a[0] * c[0] + a[1] * c[1], P0 = pts[i]
      if (dot > 0.82 || o.soft) { const n0 = nr(a), n1 = nr(c); L.push([P0[0], P0[1], n0[0] + n1[0], n0[1] + n1[1], 0]) } else {
        const b = Math.min(b0, len[i - 1] * 0.33, len[i] * 0.33), e = Math.min(0.05, len[i - 1] * 0.5 - b, len[i] * 0.5 - b), cvx = a[0] * c[1] - a[1] * c[0] > 0 ? 1 : 0
        const A = (t, w, nn) => L.push([P0[0] + t[0] * w, P0[1] + t[1] * w, ...nn, w === b || w === -b ? cvx : 0])
        if (e > b && !o.lite) A(a, -b - e, nr(a)); A(a, -b, nr(a)); A(c, b, nr(c)); if (e > b && !o.lite) A(c, b + e, nr(c))
      }
    }
    L.push([...pts[N - 1], ...nr(dir[N - 2]), 0])
    const id = this.n, a0 = o.a0 || 0, a1 = o.a1 ?? Math.PI * 2; let v = 0, pr = null
    for (const [r, y, a, c, e] of L) {
      if (pr) v += Math.hypot(r - pr[0], y - pr[1]); pr = [r, y]
      for (let j = 0; j <= seg; j++) { const t = a0 + (a1 - a0) * j / seg, s = Math.sin(t), k = Math.cos(t); let rr = r; if (o.fn) rr *= o.fn(t, y); p[0] = s * rr; p[1] = y; p[2] = k * rr; q[0] = s * a; q[1] = c; q[2] = k * a; const cap = Math.abs(c) > 0.9 * Math.hypot(a, c); this.vert(p, q, mt, e, cap ? s * rr + vo : t * rm, cap ? k * rr + vo : v + vo) }
    }
    this.grid(id, seg + 1, L.length, false)
    this.pop(); return this
  }
  /** Cylinder, centre at x,y,z. r1 bottom, r2 top. */
  cyl(r1, r2, h, x, y, z, mt, o = NO) { this.push(x, y, z, o.r); this.lathe([[0, -h / 2], [r1, -h / 2], [r2, h / 2], [0, h / 2]], mt, { ...o, r: null, x: 0, y: 0, z: 0, b: o.b ?? Math.min(0.012, h * 0.3), v0: this.rnd(0, 9) }); this.pop(); return this }
  /** Horizontal helper: cylinder between two points. */
  rod(a, b, r, mt, o = NO) { return this.tube([a, b], r, mt, { seg: 8, ...o }) }
  /** Tube through points. o: seg sides, smooth subdivisions, closed, fn(u) radius factor, flat caps by default round. */
  tube(pts, r, mt, o = NO) {
    let P = pts.map((a) => new THREE.Vector3(...a)); const seg = o.seg ?? 8
    if (o.smooth) P = new THREE.CatmullRomCurve3(P, !!o.closed, 'centripetal').getPoints(o.smooth * (P.length - (o.closed ? 0 : 1)))
    if (o.closed && !o.smooth) P.push(P[0].clone())
    const n = P.length, id = this.n, tan = new THREE.Vector3(), R = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(); let len = this.rnd(0, 5), rows = 0
    const ring = (c, rad, bias) => { for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, k = Math.cos(t), s = Math.sin(t); q[0] = Nn.x * k + B.x * s; q[1] = Nn.y * k + B.y * s; q[2] = Nn.z * k + B.z * s; p[0] = c.x + q[0] * rad; p[1] = c.y + q[1] * rad; p[2] = c.z + q[2] * rad; q[0] += tan.x * bias; q[1] += tan.y * bias; q[2] += tan.z * bias; this.vert(p, q, mt, 0.12, mt[6] === K.ROPE ? j / seg : t * r, len) } rows++ }
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]
      if (o.closed && (i === 0 || i === n - 1)) tan.subVectors(P[1], P[n - 2]); else tan.subVectors(b, a); tan.normalize()
      if (i === 0) { R.set(0, 0, 1); if (Math.abs(tan.z) > 0.9) R.set(1, 0, 0) }
      Nn.copy(R).addScaledVector(tan, -R.dot(tan)).normalize(); R.copy(Nn); B.crossVectors(tan, Nn)
      const rad = r * (o.fn ? o.fn(i / (n - 1)) : 1); if (i) len += P[i].distanceTo(P[i - 1])
      if (i === 0 && !o.closed && !o.open) { S.copy(P[0]).addScaledVector(tan, -rad * 0.6); ring(S, rad * 0.01, -9); S.copy(P[0]).addScaledVector(tan, -rad * 0.42); ring(S, rad * 0.72, -1) }
      ring(P[i], rad, 0)
      if (i === n - 1 && !o.closed && !o.open) { S.copy(P[i]).addScaledVector(tan, rad * 0.42); ring(S, rad * 0.72, 1); S.copy(P[i]).addScaledVector(tan, rad * 0.6); ring(S, rad * 0.01, 9) }
    }
    this.grid(id, seg + 1, rows, false)
    return this
  }
  ring(R, r, x, y, z, mt, o = NO) { const n = o.n ?? 22, a = o.arc ?? Math.PI * 2, P = []; for (let i = 0; i < (o.arc ? n + 1 : n); i++) { const t = (o.a0 || 0) + a * i / n; P.push([Math.cos(t) * R, Math.sin(t) * R * (o.sy || 1), 0]) } this.push(x, y, z, o.r); this.tube(P, r, mt, { seg: o.seg ?? 8, closed: !o.arc }); this.pop(); return this }
  /** Parametric surface f(u, v) -> [x, y, z], u and v 0..1, numeric normals. */
  surf(f, nu, nv, mt, o = NO) {
    this.push(o.x || 0, o.y || 0, o.z || 0, o.r)
    const id = this.n, h = 1e-3
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, a = f(u, v), u1 = u > 0.5 ? u - h : u + h, v1 = v > 0.5 ? v - h : v + h, b = f(u1, v), c = f(u, v1), su = u > 0.5 ? -1 : 1, sv = v > 0.5 ? -1 : 1
      const bx = (b[0] - a[0]) * su, by = (b[1] - a[1]) * su, bz = (b[2] - a[2]) * su, cx = (c[0] - a[0]) * sv, cy = (c[1] - a[1]) * sv, cz = (c[2] - a[2]) * sv, k = o.flip ? -1 : 1
      q[0] = (by * cz - bz * cy) * k; q[1] = (bz * cx - bx * cz) * k; q[2] = (bx * cy - by * cx) * k
      if (Math.hypot(q[0], q[1], q[2]) < 1e-12) { const g = f(Math.min(1 - EPS, Math.max(EPS, u + 0.01)), v > 0.5 ? v - 0.04 : v + 0.04), l = o.pole || [0, v > 0.5 ? 1 : -1, 0]; q[0] = l[0]; q[1] = l[1]; q[2] = l[2]; void g }
      this.vert(a, q, mt, o.edge ? o.edge(u, v) : 0, o.uv ? u * o.uv[0] : a[0] + a[2], o.uv ? v * o.uv[1] : a[1])
    }
    this.grid(id, nu + 1, nv + 1, !!o.flip)
    if (o.both) { const id2 = this.n, c = (nu + 1) * (nv + 1); for (let i = 0; i < c; i++) { const s = (id + i) * 16, t = this.n * 16; this.vert(ZERO, UPV, mt); this.F.copyWithin(t, s, s + 16); this.F[t + 3] *= -1; this.F[t + 4] *= -1; this.F[t + 5] *= -1 } this.grid(id2, nu + 1, nv + 1, !o.flip) }
    this.pop(); return this
  }
  /** Ellipsoid; fn(nx, ny, nz) scales the radius for lumps. */
  ball(rx, ry, rz, x, y, z, mt, o = NO) {
    const f = (u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, c = Math.cos(b), X = Math.sin(a) * c, Y = Math.sin(b), Z = Math.cos(a) * c, s = o.fn ? o.fn(X, Y, Z) : 1; return [X * rx * s, Y * ry * s, Z * rz * s] }
    return this.surf(f, o.w ?? 14, o.h ?? 10, mt, { x, y, z, r: o.r, uv: [Math.PI * (rx + rz), Math.PI * ry] })
  }
  /** Extruded polygon in the xy plane, thickness along z, thin chamfer. */
  plate(pts, th, x, y, z, mt, o = NO) {
    this.push(x, y, z, o.r)
    const c = pts.map((a) => new THREE.Vector2(a[0], a[1])); if (THREE.ShapeUtils.isClockWise(c)) c.reverse()
    const n = c.length, tris = THREE.ShapeUtils.triangulateShape(c, []), b = Math.min(o.b ?? 0.006, th * 0.4), nrm = c.map((a, i) => { const d = c[(i + 1) % n]; const l = Math.hypot(d.x - a.x, d.y - a.y) || 1; return [(d.y - a.y) / l, -(d.x - a.x) / l] })
    const mit = c.map((a, i) => { const u = nrm[(i + n - 1) % n], v = nrm[i], k = 1 + u[0] * v[0] + u[1] * v[1]; return [(u[0] + v[0]) / Math.max(0.3, k), (u[1] + v[1]) / Math.max(0.3, k)] })
    for (const s of [1, -1]) {
      const id = this.n; c.forEach((a, i) => this.vert([a.x - mit[i][0] * b, a.y - mit[i][1] * b, s * th / 2], [0, 0, s], mt, 0.25, a.x + a.y * 0.02, a.y))
      for (const t of tris) s > 0 ? this.tri(id + t[0], id + t[1], id + t[2]) : this.tri(id + t[0], id + t[2], id + t[1])
    }
    for (let i = 0; i < n; i++) { const a = c[i], d = c[(i + 1) % n], N = nrm[i], A = mit[i], D = mit[(i + 1) % n], id = this.n, zs = th / 2
      for (const [k, zz, nz, e] of [[b, -zs, -1, 0.8], [0, -zs + b, 0, 0.6], [0, zs - b, 0, 0.6], [b, zs, 1, 0.8]]) for (const [P0, Q] of [[a, A], [d, D]]) this.vert([P0.x - Q[0] * k, P0.y - Q[1] * k, zz], [N[0], N[1], nz * 0.7], mt, e, zz, P0.x + P0.y)
      this.grid(id, 2, 4, false) }
    this.pop(); return this
  }
  /** Hex prism with a chamfered top, for nuts and bolt heads. Axis y, base at y. */
  hex(r, h, x, y, z, mt, o = NO) {
    this.push(x, y, z, o.r); const n = o.n || 6, tw = this.rnd(0, 1), c = this.n
    this.vert([0, h, 0], [0, 1, 0], mt); for (let i = 0; i <= n; i++) { const a = tw + i / n * Math.PI * 2; this.vert([Math.sin(a) * r * 0.82, h, Math.cos(a) * r * 0.82], [0, 1, 0], mt, 0.5) } for (let i = 0; i < n; i++) this.tri(c, c + 1 + i, c + 2 + i)
    for (let i = 0; i < n; i++) { const a = tw + i / n * Math.PI * 2, b = tw + (i + 1) / n * Math.PI * 2, s = (a + b) / 2, N = [Math.sin(s), 0, Math.cos(s)], N2 = [N[0], 1.2, N[2]], id = this.n, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)]
      for (const [k, yy, nn, e] of [[1, 0, N, 0], [1, h * 0.82, N, 0.7], [1, h * 0.82, N2, 0.7], [0.82, h, N2, 0.5]]) for (const q2 of [A, B]) this.vert([q2[0] * r * k, yy, q2[1] * r * k], nn, mt, e)
      this.grid(id, 2, 4, false) }
    this.pop(); return this
  }
  bolt(x, y, z, s = 0.03, o = NO) { this.push(x, y, z, o.r); const mt = o.m || MAT.zinc; this.lathe([[s * 1.75, 0], [s * 1.75, s * 0.32], [0, s * 0.32]], mt, { seg: 10, b: s * 0.12, lite: 1 }); this.hex(s, s * 0.95, 0, s * 0.3, 0, mt); if (o.stud !== 0) this.lathe([[s * 0.52, 0], [s * 0.52, s * 0.62], [0, s * 0.7]], mt, { y: s * 1.2, seg: 7, b: 0.002, lite: 1 }); this.pop(); return this }
  /** Lumpy weld bead along a polyline. */
  weld(pts, r = 0.012, o = NO) { let i = 0; return this.tube(pts, r, o.m || m(0x7d8088, K.ZINC, 0.5, 0.6, 0.3), { seg: 6, smooth: o.smooth ?? 8, closed: o.closed, fn: () => 0.8 + 0.4 * ((i++ % 2)) }) }
  /** Rectangular print from the atlas, facing +z. o.curve wraps it around a vertical cylinder of that radius centred at x,z. */
  print(id, w, h, x, y, z, o = NO) {
    const [u0, v0, u1, v1] = this.atlas.uv(id), mt = o.m || MAT.print, c = o.curve; this.push(x, y, z, o.r)
    const nu = c ? Math.max(8, Math.ceil(w / c / 0.22) + 1) : o.warp ? 6 : 2, nv = o.warp ? 6 : 2, s = this.n
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = i / (nu - 1), b = j / (nv - 1), X = (a - 0.5) * w, Y = (b - 0.5) * h
      if (c) { const t = X / c; this.vert([Math.sin(t) * c, Y, Math.cos(t) * c], [Math.sin(t), 0, Math.cos(t)], mt, 0, u0 + (u1 - u0) * a, v0 + (v1 - v0) * b) } else {
        const q2 = o.warp ? o.warp * (Math.max(0, a - 0.55) * Math.max(0, 0.6 - b) * 5 + Math.sin(a * 5 + b * 3) * 0.12) : 0
        this.vert([X, Y, q2], [o.warp ? -q2 * 2 : 0, 0, 1], mt, 0, u0 + (u1 - u0) * a, v0 + (v1 - v0) * b) }
    }
    this.grid(s, nu, nv, false); this.pop(); return this
  }
  disc(id, r, x, y, z, o = NO) { const [u0, v0, u1, v1] = this.atlas.uv(id), mt = o.m || MAT.print, n = o.n || 20; this.push(x, y, z, o.r); const s = this.vert(ZERO, FWD, mt, 0, (u0 + u1) / 2, (v0 + v1) / 2); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = Math.cos(a), l = Math.sin(a); this.vert([k * r, l * r, 0], FWD, mt, 0, (u0 + u1) / 2 + k * (u1 - u0) / 2, (v0 + v1) / 2 + l * (v1 - v0) / 2) } for (let i = 0; i < n; i++) this.tri(s, s + 1 + i, s + 2 + i); this.pop(); return this }

  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n, F = this.F, take = (o, s) => { const a = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) a[i * s + j] = F[i * 16 + o + j]; return new THREE.BufferAttribute(a, s) }
    g.setAttribute('position', take(0, 3)); g.setAttribute('normal', take(3, 3)); g.setAttribute('color', take(6, 3)); g.setAttribute('aA', take(9, 4)); g.setAttribute('aE', take(13, 3))
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1))
    return g
  }
}
const NO = {}, T = new THREE.Matrix4(), E = new THREE.Euler(), S = new THREE.Vector3(), p = [0, 0, 0], q = [0, 0, 0], ZERO = [0, 0, 0], UPV = [0, 1, 0], FWD = [0, 0, 1]
const cols = (h, b, e) => (!b ? [[-h, 0, 0], [h, 0, 0]] : e && h > (b + e) * 1.3 ? [[-(h - b), -1, 1], [-(h - b), 0, 0.55], [-(h - b - e), 0, 0], [h - b - e, 0, 0], [h - b, 0, 0.55], [h - b, 1, 1]] : [[-(h - b), -1, 1], [-(h - b), 0, 0.1], [h - b, 0, 0.1], [h - b, 1, 1]])

// ------------------------------------------------------------------ shared lighting extras: neon sign and a few warm lamps, only for rooftop materials
export const LIGHTS = { uH: { value: 0 }, uNeon: { value: new THREE.Vector4(0, -999, 0, 1) }, uNeonC: { value: new THREE.Color(0) }, uLamp: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -999, 0, 0)) } }
export const GLSL_LIGHT = `uniform float uH; uniform vec4 uNeon; uniform vec3 uNeonC; uniform vec4 uLamp[5];
  vec3 roofLights(vec3 w, vec3 n){
    vec3 d = vec3(uNeon.x + clamp(w.x - uNeon.x, -uNeon.w, uNeon.w), uNeon.y, uNeon.z) - w; float r2 = dot(d, d);
    vec3 c = uNeonC * (max(dot(n, d) / sqrt(r2), 0.) * .8 + .2) * smoothstep(-1.5, 1.5, w.z - uNeon.z + .8) * 9. / (9. + r2);
    for (int i = 0; i < 5; i++) { vec3 e = uLamp[i].xyz - w; float q = dot(e, e); c += vec3(1., .56, .22) * uLamp[i].w * (max(dot(n, e) / sqrt(q), 0.) * .8 + .2) / (1. + q * 1.6); }
    return c; }
  vec3 bumpN(vec3 N, float h, vec3 vp){ vec3 dx = dFdx(-vp), dy = dFdy(-vp), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); return normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`

/** Braided sheath: u = turns around the rope, v = metres along it. Returns albedo factor in x, height in y, tracer mask in z. */
export const GLSL_BRAID = `
  vec3 braid(vec2 uv, float pitch){
    vec2 q = vec2(uv.x * 8., uv.y / pitch); vec2 g = vec2(q.x + q.y, q.x - q.y); vec2 id = floor(g), f = fract(g) - .5;
    float over = mod(id.x + id.y, 2.);                                    // which family lies on top here
    float across = over > .5 ? f.x : f.y, along = over > .5 ? f.y : f.x;
    float w = max(fwidth(g.x), fwidth(g.y)), k = 1. - smoothstep(.25, .8, w);
    float h = (1. - 4. * across * across) * (1. - 1.6 * along * along);
    float thread = .5 + .5 * cos(across * 25.); 
    float tr = over > .5 ? step(mod(id.x, 8.), .5) + step(mod(id.x - 1., 8.), .5) : step(mod(id.y + 3., 8.), .5);
    return vec3(mix(.86, .62 + .42 * h + .10 * (thread - .5) * (1. - smoothstep(.04, .14, w)), k), h * k, tr * k + (1. - k) * .18); }`

let shared = null
/** The one material for everything built with the kit. */
export function propMaterial(atlasTex) {
  if (shared) return shared
  const mt = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), {
    key: 'roofprop', uniforms: { ...LIGHTS, uAtlas: { value: atlasTex } },
    vertHead: 'attribute vec4 aA; attribute vec3 aE; varying vec4 vA; varying vec3 vE; varying vec3 vP; varying vec3 vPN;',
    vert: 'vA = aA; vE = aE; vP = position; vPN = normal;',
    fragHead: `varying vec4 vA; varying vec3 vE; varying vec3 vP; varying vec3 vPN; uniform sampler2D uAtlas; float gR, gM, gH, gB; vec3 gE; ${GLSL_LIGHT} ${GLSL_BRAID}
      float h11(float x){ return fract(sin(x * 91.345) * 47453.5453); }`,
    color: `
    {
      int kd = int(vA.w + .5); vec3 c = diffuseColor.rgb; float wr = vA.z, ed = vE.x; gR = vA.x; gM = vA.y; gH = 0.; gB = 1.; gE = vec3(0.);
      vec2 q = kd == 9 || kd == 10 || kd == 12 || kd == 13 ? vP.xy + vP.z * vec2(.71, .47) : vE.yz * vec2(1., .93); float px = max(length(fwidth(vP)), 1e-5), near = 1. - smoothstep(.004, .016, px), soft = .02 + px * 3.;
      vec4 nA = texture2D(uNoise, q * .31 + .13), nB = texture2D(uNoise, q * 1.27 + .37), nC = texture2D(uNoise, q * 5.3), pr = texture2D(uAtlas, vE.yz);
      float streak = texture2D(uNoise, vec2((vP.x + vP.z) * .9, vP.y * .13)).b, up = clamp(vPN.y, 0., 1.);
      float grime = (nA.r - .5) * .34 + (nB.r - .5) * .16;
      if (kd == 0) { c *= 1. + grime * .5; c = mix(c, c * 1.18 + .02, ed * .4); gR += (nB.r - .5) * .16; }
      else if (kd == 1) {
        c *= 1. + grime * .7; c = mix(c, c * .72, smoothstep(.62, .95, streak) * .35 * (1. - up));
        float ch = ed * .42 * smoothstep(.05, .5, wr + .1) + nB.r * .62 + nC.r * .34 + nA.r * .12, th = 1.13 - wr * .36;
        float chip = smoothstep(th - soft, th + soft, ch), lip = smoothstep(th - .05 - soft, th - .03, ch) * (1. - chip);
        vec3 under = mix(vec3(.30, .105, .04), vec3(.17, .17, .19), smoothstep(.35, .6, nA.r + (nC.r - .5) * .5)) * (.7 + .6 * nC.r);
        c = mix(c, c * 1.22 + .03, lip * .8 * near); c = mix(c, under, chip); gR = mix(gR, .72, chip); gM = mix(gM, .35, chip); gH = -.0022 * chip;
        c = mix(c, vec3(.27, .10, .04), smoothstep(.70, .95, texture2D(uNoise, vec2((vP.x + vP.z) * 1.7, vP.y * .2 + .5)).b * (.55 + wr * .6)) * .4 * (1. - up) * wr);
      }
      else if (kd == 2) {
        float g1 = texture2D(uNoise, vec2(vE.y * 1.3, vE.z * .45)).b, g2 = texture2D(uNoise, vec2(vE.y * 5., vE.z * 1.1)).b, kn = texture2D(uNoise, vE.yz * vec2(1.6, .5) + .2).r;
        float rings = .5 + .5 * sin((vE.y + (kn - .5) * .09) * 190.); rings = mix(.5, rings, 1. - smoothstep(.002, .012, px));
        c *= .62 + .42 * g1 + .22 * g2 + .16 * rings; c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.06, 1.02, .96), wr * (.25 + .5 * nA.r));
        c = mix(c, c * 1.35 + .03, ed * .5); c *= 1. - smoothstep(.72, .8, kn) * .45; gH = (g2 * .0016 + rings * .0006) * near; gR += .1 * (g1 - .5);
      }
      else if (kd == 3) {
        float pit = smoothstep(.80 - soft, .86 + soft, nC.g) * near, sp = nC.a - .5; c *= 1. + grime * 1.1 + sp * .22 * near; c *= 1. - pit * .45;
        c = mix(c, c * .66, smoothstep(.55, .9, streak) * .55 * (1. - up)); float ch = smoothstep(.86 - wr * .2 - soft, .9 - wr * .2 + soft, ed * .5 + nB.r * .55 + (nC.r - .5) * .4 - .02);
        c = mix(c, c * 1.32 + (nC.g - .5) * .12, ch * .8); gH = -.004 * pit - .003 * ch + nC.r * .0012 * near;
      }
      else if (kd == 4) { float wv = 1. - smoothstep(.0008, .004, px); vec2 t = vE.yz * 700.; c *= 1. + grime * .5; c *= 1. - wv * .16 * (.5 + .5 * sin(t.x) * sin(t.y)); c = mix(c, c * 1.15, ed * .5); gE += c * pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.5) * .10; }
      else if (kd == 5) {
        vec3 a = vec3(.235, .088, .040), b = vec3(.095, .048, .036), o = vec3(.36, .165, .065); float f = nB.r + (nC.r - .5) * .5; vec3 ru = mix(b, a, smoothstep(.28, .55, f)); ru = mix(ru, o, smoothstep(.6, .85, f) * .8);
        float keep = smoothstep(.28 + wr * .34 - soft, .31 + wr * .34 + soft, nA.r * .7 + nB.b * .3 + (nC.r - .5) * .18); c = mix(ru, c * (1. + grime), keep); c *= 1. - .35 * keep * (1. - smoothstep(.28 + wr * .34, .40 + wr * .34, nA.r * .7 + nB.b * .3)); gR = mix(.92, .55, keep); gH = keep * .0025 + nC.r * .003 * near; c = mix(c, c * 1.3, ed * .35);
      }
      else if (kd == 6) {
        float sp = texture2D(uNoise, q * 1.9 + .6).g; c *= .90 + .16 * smoothstep(.15, .85, sp) * near + (1. - near) * .08 + grime * .6; gR += (sp - .5) * .16 + (nB.r - .5) * .14; c = mix(c, c * 1.25, ed * .5);
        float st = smoothstep(.74, .95, streak * (.6 + wr * .5)) * (1. - up); c = mix(c, vec3(.24, .12, .07), st * .5); gM *= 1. - st * .5;
      }
      else if (kd == 7) { c *= .72 + .7 * nB.r; c = mix(c, c * vec3(1.5, 1.3, .7), ed * .5); gE += c * .10; }
      else if (kd == 8) { vec3 b = braid(vE.yz, .034); c = mix(c, vec3(.80, .76, .66), b.z * wr) * b.x * (1. + grime * .4); gH = b.y * .0035; float fz = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal))); c += c * pow(fz, 2.) * .55; }
      else if (kd == 9) { c *= pr.rgb * (1. + grime * .5); c = mix(c, vec3(.62, .58, .5) * (.6 + .5 * dot(pr.rgb, vec3(.4))), smoothstep(.70 - soft, .74 + soft, nB.r * .6 + nC.r * .4) * wr * .75); }
      else if (kd == 10) {
        float s = floor(vA.x * 10. + .5), id = floor(vE.y), on = 1.;
        if (s == 1.) on = .82 + .18 * sin(uTime * 1.7 + id * 2.4); else if (s == 2.) { float k = floor(uTime * 11.); on = h11(floor(uTime * .55) + id) < .38 ? step(.45, h11(k + id * 3.1)) * .9 + .1 : 1.; } else if (s == 3.) on = smoothstep(.25, .6, fract(vE.z - uTime * .9)) * .85 + .15; else if (s == 9.) on = 0.;
        float fc = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0., 1.); vec3 gl = c; gE += (gl + vec3(.35) * dot(gl, vec3(.33)) * pow(fc, 3.)) * wr * 10. * on * (.55 + .45 * fc); c = mix(c * .35 + .05, c * .25, on); gR = .22; gM = 0.;
      }
      else if (kd == 11) { c *= .8 + .4 * nA.r; float du = smoothstep(.45, .8, nA.r * .6 + nB.r * .4) * .35; gR = mix(gR, .55, du * .7); c = mix(c, vec3(.42, .39, .35), du * .5 * up); gE += c * wr * 6.; }
      else if (kd == 12) { vec2 w = vP.xz * .8; float r1 = texture2D(uNoise, w + uTime * .03).r, r2 = texture2D(uNoise, w * 1.7 - uTime * .04).g; gH = (r1 + r2 * .5) * .03; c *= .8 + .5 * smoothstep(.45, 1., texture2D(uNoise, w * .9 + (r1 - .5) * .25 + uTime * .015).g); }
      else if (kd == 13) {
        float u = vP.x + vP.z, y = vP.y; vec2 b = vec2(u / .26, y / .085); b.x += mod(floor(b.y), 2.) * .5; vec2 bf = abs(fract(b) - .5); float bid = h11(dot(floor(b), vec2(3.7, 17.3)));
        float hole = nA.r * .84 + nB.r * .13 + nC.r * .05 + smoothstep(.9, .0, y) * .07 * wr + ed * .05, th = .80 - wr * .13, op = smoothstep(th - soft * .5, th + soft * .5, hole) * step(.01, wr), lip = smoothstep(th - .035, th, hole) * (1. - op);
        vec3 br = mix(vec3(.50, .19, .11), vec3(.62, .30, .18), bid) * (.8 + .4 * nC.r); float mo = max(smoothstep(.44, .48, bf.x), smoothstep(.36, .43, bf.y)); br = mix(br, vec3(.40, .36, .32), mo);
        c *= 1. + grime * .8 + (nC.a - .5) * .08 * near; c = mix(c, c * vec3(.62, .58, .56), smoothstep(.5, .95, streak) * .5); c = mix(c, c * 1.16, lip); c = mix(c, br * .85, op); gH = (nC.r * .003 + nB.r * .002) * (1. - op) * near - op * (.012 + mo * .008);
        c = mix(c, vec3(.13, .15, .07), smoothstep(.45, .0, y + (nB.r - .5) * .6) * .55);
      }
      else if (kd == 14) {
        c *= 1. + grime * .35; float ch = smoothstep(1.02 - wr * .3 - soft, 1.05 - wr * .3 + soft, ed * .3 + nB.r * .62 + nC.r * .36); vec3 pl = vec3(.60, .55, .47) * (.8 + .4 * nC.r); c = mix(c, pl, ch); gR = mix(gR, .9, ch); gH = -.0025 * ch;
        float cr = smoothstep(.035, .0, abs(nA.r - .5 + (nB.r - .5) * .3)) * near; c *= 1. - cr * .10; c = mix(c, vec3(.14, .16, .07), smoothstep(.62, .8, nA.r * .5 + nB.r * .3 + up * .06 + smoothstep(.3, .0, vP.y) * .22) * .65);
      }
      else if (kd == 15) { vec4 nD = texture2D(uNoise, q * 13.); c *= 1. + grime * 1.4 + ((nD.r - .5) * .5 + (nD.a - .5) * .7) * near; gH = nC.r * .003 * near; c = mix(c, c * 1.3, ed * .4); }
      if (kd != 10 && kd != 11 && kd != 12 && kd != 15) { float low = 1. - smoothstep(.0, .30, vP.y + (nB.r - .5) * .22); c = mix(c, c * vec3(.42, .37, .34) + vec3(.012, .010, .008), low * .55); }
      diffuseColor.rgb = clamp(c, vec3(.004), vec3(.60));
    }`,
    rough: 'roughnessFactor = clamp(gR, .04, 1.);',
    emissive: 'metalnessFactor = gM; normal = bumpN(normal, gH, vViewPosition); totalEmissiveRadiance += gE + diffuseColor.rgb * roofLights(vW, vWN);',
  })
  return (shared = mt)
}
