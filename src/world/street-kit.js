import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { G } from './materials.js'

// Toolkit for everything on the street: a small modelling API that bakes parts into one indexed geometry,
// and one shader family (vertex colours, per-instance palette, glass / lamp / decal surfaces, a pluggable rig in the vertex stage).
const TAU = Math.PI * 2
const col = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3()
const hexes = new Map()
export const lin = (hex) => { let v = hexes.get(hex); if (!v) { col.set(hex); hexes.set(hex, v = [col.r, col.g, col.b]) } return v }
export const LAMP = { HEAD: 1, TAIL: 2, BLINK: 3, SIGN: 4, GLOW: 5, BULB: 6, SIG: 10 }     // surface codes for light sources (SIG + 0..5: traffic light x red/amber/green, z red/amber/green)
export const GLASS = -1, DECAL = -2

/**
 * Collects parts. Colour: a hex number, or -n for palette slot n (then `k` shades it: number or [r,g,b]).
 * Options: at, rot, sc (transform), bone, piv (vec4 or fn(x,y,z)), rough, metal, lamp, dark (bottom shading), k, fine (skipped in the light version).
 */
export class Geo {
  constructor(q = 1) { this.q = q; this.P = []; this.N = []; this.C = []; this.K = []; this.V = []; this.I = []; this.base = {} }
  seg(n, min = 4) { return Math.max(min, Math.round(n * this.q)) }
  emit(p, n, idx, c, o0 = {}) {
    const o = this.base === null ? o0 : { ...this.base, ...o0 }
    if (o.fine && this.q < 0.7) return this
    const slot = c < 0 ? -c : 0, k = o.k ?? 1, base = slot ? (Array.isArray(k) ? k : [k, k, k]) : lin(c).map((v, i) => v * (Array.isArray(k) ? k[i] : k))
    const b0 = this.P.length / 3, m = p.length / 3
    let has = false; if (o.rot || o.at || o.sc) { has = true; const s = o.sc ?? 1; M.compose(P0.fromArray(o.at ?? [0, 0, 0]), Q.setFromEuler(E.fromArray(o.rot ?? [0, 0, 0])), Array.isArray(s) ? S0.fromArray(s) : S0.setScalar(s)) }
    const e = M.elements, sx = has ? S0.x ** 2 : 1, sy = has ? S0.y ** 2 : 1, sz = has ? S0.z ** 2 : 1
    let lo = 1e9, hi = -1e9; const start = this.P.length
    for (let i = 0; i < m; i++) {
      let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = n[i * 3], b = n[i * 3 + 1], d = n[i * 3 + 2]
      if (has) {
        const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]
        x = X; y = Y; z = Z; a /= sx; b /= sy; d /= sz
        const A = e[0] * a + e[4] * b + e[8] * d, B = e[1] * a + e[5] * b + e[9] * d, D = e[2] * a + e[6] * b + e[10] * d, l = Math.hypot(A, B, D) || 1
        a = A / l; b = B / l; d = D / l
      }
      this.P.push(x, y, z); this.N.push(a, b, d); if (y < lo) lo = y; if (y > hi) hi = y
    }
    const dark = o.dark ?? 0, surf = (o.rough ?? 0.78) + (o.metal ? 2 : 0), piv = o.piv, f = typeof piv === 'function', h = hi - lo || 1
    for (let i = 0; i < m; i++) {
      const y = this.P[start + i * 3 + 1], t = dark ? 1 - dark * (1 - (y - lo) / h) : 1
      this.C.push(base[0] * t, base[1] * t, base[2] * t); this.K.push(slot, o.bone ?? 0, surf, o.lamp ?? 0)
      const v = f ? piv(this.P[start + i * 3], y, this.P[start + i * 3 + 2], i) : piv
      this.V.push(v?.[0] ?? 0, v?.[1] ?? 0, v?.[2] ?? 0, v?.[3] ?? 0)
    }
    if (has && S0.x * S0.y * S0.z < 0) for (let i = 0; i < idx.length; i += 3) this.I.push(b0 + idx[i], b0 + idx[i + 2], b0 + idx[i + 1])
    else for (let i = 0; i < idx.length; i++) this.I.push(b0 + idx[i])
    return this
  }
  /** Any three geometry. */
  geo(g, c, o) { const i = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, k) => k); return this.emit(g.attributes.position.array, g.attributes.normal.array, i, c, o) }
  /** Surface of revolution around y. profile: [r, y] bottom to top. Corners sharper than ~40 degrees stay crisp. o.cols: colour per band. */
  rev(profile, seg, c, o = {}) {
    seg = this.seg(seg, 5)
    const a0 = o.arc?.[0] ?? 0, a1 = o.arc?.[1] ?? TAU, n = profile.length - 1, nn = [], wob = o.wob
    for (let i = 0; i < n; i++) { const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dy) || 1; nn.push([dy / l, -dr / l]) }
    const mix = (i, j) => { const A = nn[i], B = nn[j]; if (!A || !B || A[0] * B[0] + A[1] * B[1] < 0.75) return null; const x = A[0] + B[0], y = A[1] + B[1], l = Math.hypot(x, y); return [x / l, y / l] }
    const bands = new Map()
    for (let i = 0; i < n; i++) {
      const cc = o.cols ? o.cols[i] ?? c : c; if (cc === null) continue
      let b = bands.get(cc); if (!b) bands.set(cc, b = { p: [], n: [], i: [] })
      const ends = [[profile[i], mix(i - 1, i) ?? nn[i]], [profile[i + 1], mix(i, i + 1) ?? nn[i]]], s = b.p.length / 3
      for (const [[r, y], [nr, ny]] of ends) for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, sn = Math.sin(a), cs = Math.cos(a), R = wob ? r * wob(a, y) : r; b.p.push(sn * R, y, cs * R); b.n.push(sn * nr, ny, cs * nr) }
      const w = seg + 1; for (let k = 0; k < seg; k++) { const A = s + k, B = s + k + 1; if (profile[i][0] > 1e-5) b.i.push(A, B, B + w); if (profile[i + 1][0] > 1e-5) b.i.push(A, B + w, A + w) }
    }
    for (const [cc, b] of bands) this.emit(b.p, b.n, b.i, cc, o)
    return this
  }
  /** Sphere, or a slice of it: o.th = polar range from the top. */
  ball(r, at, c, o = {}) {
    const h = Math.max(3, Math.round(this.seg(o.seg ?? 14, 5) * 0.6 * ((o.th?.[1] ?? Math.PI) - (o.th?.[0] ?? 0)) / Math.PI + 0.5)), t0 = o.th?.[0] ?? 0, t1 = o.th?.[1] ?? Math.PI, pr = []
    for (let i = 0; i <= h; i++) { const a = t1 + (t0 - t1) * i / h, x = Math.sin(a) * r; pr.push([x < 1e-6 ? 0 : x, Math.cos(a) * r]) }
    return this.rev(pr, o.seg ?? 14, c, { ...o, at })
  }
  cyl(r0, r1, h, at, c, o = {}) { return this.rev(o.open ? [[r0, -h / 2], [r1, h / 2]] : [[0, -h / 2], [r0, -h / 2], [r1, h / 2], [0, h / 2]], o.seg ?? 12, c, { ...o, at }) }
  /** Cylinder with softened rims. */
  can(r0, r1, h, at, c, o = {}) { const b = o.b ?? Math.min(r0, r1, h) * 0.2; return this.rev([[0, -h / 2], [r0 - b, -h / 2], [r0, -h / 2 + b], [r1, h / 2 - b], [r1 - b, h / 2], [0, h / 2]], o.seg ?? 12, c, { ...o, at }) }
  box(w, h, d, at, c, o = {}) {
    const r = Math.min(o.r ?? 0.03, w / 2.02, h / 2.02, d / 2.02), s = o.bev ?? (this.q > 0.7 ? 1 : 0)
    return this.geo(s && r > 0.004 ? new RoundedBoxGeometry(w, h, d, s, r) : new THREE.BoxGeometry(w, h, d), c, { ...o, at })
  }
  torus(R, r, at, c, o = {}) {
    const n = this.seg(o.seg ?? 16, 6), m = this.seg(o.tube ?? 6, 3), a0 = o.arc?.[0] ?? 0, a1 = o.arc?.[1] ?? TAU, p = [], nr = [], ix = []   // lies in the xy plane
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = a0 + (a1 - a0) * i / n, b = j / m * TAU, x = Math.cos(a), y = Math.sin(a), k = Math.cos(b), z = Math.sin(b); p.push(x * (R + r * k), y * (R + r * k), r * z); nr.push(x * k, y * k, z) }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, b + 1, a, b + 1, a + 1) }
    return this.emit(p, nr, ix, c, { ...o, at })
  }
  /** Round tube through points; r: number or fn(t). Round-ish closed ends. o.w: value per vertex handed to piv as t. */
  tube(pts, r, c, o = {}) {
    const cv = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'centripetal') : new THREE.LineCurve3(new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[1]))
    const L = pts.length > 2 ? this.seg(o.len ?? 10, 2) : o.len ? this.seg(o.len, 1) : 1, m = this.seg(o.seg ?? 8, 4), R = typeof r === 'function' ? r : () => r
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), p = [], nr = [], ix = [], ts = [], rings = []
    cv.getTangent(0, T); N.set(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0)
    for (let i = 0; i <= L; i++) rings.push([i / L, 1, 0])
    if (!o.open) { rings.unshift([0, 0.6, -0.8], [0, 0.01, -1]); rings.push([1, 0.6, 0.8], [1, 0.01, 1]); rings.sort((a, b) => a[0] - b[0] || a[2] - b[2]) }
    for (const [t, k, e] of rings) {
      cv.getPoint(t, C); cv.getTangent(t, T).normalize(); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N)
      const rr = R(t); C.addScaledVector(T, e * rr * (o.cap ?? 0.8))
      for (let j = 0; j <= m; j++) { const a = j / m * TAU, x = Math.cos(a), y = Math.sin(a), n = [N.x * x + B.x * y, N.y * x + B.y * y, N.z * x + B.z * y]; p.push(C.x + n[0] * rr * k, C.y + n[1] * rr * k, C.z + n[2] * rr * k); const q = Math.sqrt(1 - e * e); nr.push(n[0] * q + T.x * e, n[1] * q + T.y * e, n[2] * q + T.z * e); ts.push(t) }
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b + 1, a, b + 1, b) }
    const pv = o.pivT; return this.emit(p, nr, ix, c, pv ? { ...o, piv: (x, y, z, i) => pv(ts[i], x, y, z) } : o)
  }
  /** Flat polygon grid from a function (u, v) -> [x, y, z]; smooth normals; keep(i, j) can drop cells. Winding: u x v points outwards. */
  grid(nu, nv, f, c, o = {}) {
    const p = [], n = new Array((nu + 1) * (nv + 1) * 3).fill(0), ix = [], w = nv + 1
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.push(...f(i, j))
    const face = (a, b, d) => {
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[d * 3] - p[a * 3], vy = p[d * 3 + 1] - p[a * 3 + 1], vz = p[d * 3 + 2] - p[a * 3 + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-14) return false
      for (const q of [a, b, d]) { n[q * 3] += x; n[q * 3 + 1] += y; n[q * 3 + 2] += z } return true
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w, k = !o.keep || o.keep(i, j); for (const t of [[a, b, b + 1], [a, b + 1, a + 1]]) if (face(...(o.flip ? [t[0], t[2], t[1]] : t)) && k) ix.push(...(o.flip ? [t[0], t[2], t[1]] : t)) }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l }
    // weld normals of coincident vertices (closed noses, mirrored seams)
    const key = new Map(); for (let i = 0; i < p.length / 3; i++) { const k = Math.round(p[i * 3] * 500) + ',' + Math.round(p[i * 3 + 1] * 500) + ',' + Math.round(p[i * 3 + 2] * 500); const e = key.get(k); if (e) e.push(i); else key.set(k, [i]) }
    for (const e of key.values()) if (e.length > 1) { let x = 0, y = 0, z = 0; for (const i of e) { x += n[i * 3]; y += n[i * 3 + 1]; z += n[i * 3 + 2] } const l = Math.hypot(x, y, z) || 1; for (const i of e) { n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l } }
    return this.emit(p, n, ix, c, o)
  }
  /** Picture from the shared atlas: name of a cell, w x h metres, facing +z before rot. */
  decal(name, w, h, at, o = {}) {
    const [u0, v0, u1, v1] = ATLAS[name], nx = o.n ?? 1, p = [], n = [], ix = [], uv = []
    for (let i = 0; i <= nx; i++) for (const j of [0, 1]) { const x = (i / nx - 0.5) * w, y = (j - 0.5) * h; p.push(x, y, o.bend ? -o.bend * (i / nx - 0.5) ** 2 * 4 : 0); n.push(0, 0, 1); uv.push([u0 + (u1 - u0) * i / nx, 1 - (v1 + (v0 - v1) * j)]) }
    for (let i = 0; i < nx; i++) { const a = i * 2; ix.push(a, a + 2, a + 3, a, a + 3, a + 1) }
    return this.emit(p, n, ix, o.c ?? 0xffffff, { rough: 0.55, ...o, at, lamp: DECAL, piv: (x, y, z, i) => [...uv[i], o.glow ?? 0, 0] })
  }
  /** Copy another Geo in, moved. */
  put(g, at = [0, 0, 0], ry = 0, s = 1) {
    const b0 = this.P.length / 3, c = Math.cos(ry), k = Math.sin(ry)
    for (let i = 0; i < g.P.length; i += 3) { const x = g.P[i] * s, y = g.P[i + 1] * s, z = g.P[i + 2] * s, a = g.N[i], d = g.N[i + 2]; this.P.push(x * c + z * k + at[0], y + at[1], -x * k + z * c + at[2]); this.N.push(a * c + d * k, g.N[i + 1], -a * k + d * c) }
    for (const [a, b] of [[this.C, g.C], [this.K, g.K], [this.V, g.V]]) for (let i = 0; i < b.length; i++) a.push(b[i])
    for (let i = 0; i < g.I.length; i++) this.I.push(g.I[i] + b0)
    return this
  }
  get tris() { return this.I.length / 3 }
  build() {
    if (this.g) return this.g
    const g = this.g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n)
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('color', f(this.C, 3)); g.setAttribute('aK', f(this.K, 4)); g.setAttribute('aP', f(this.V, 4))
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.I), 1)); g.computeBoundingSphere()
    return g
  }
}

// ---------------------------------------------------------------- shared pictures: liveries, signs, menus
const ATLAS = {}, CELLS = []
let atlasTex = null
const cell = (name, x, y, w, h, draw) => { ATLAS[name] = [(x + 1) / 1024, (y + 1) / 1024, (x + w - 1) / 1024, (y + h - 1) / 1024]; CELLS.push([x, y, w, h, draw]) }
const F = (px, w = 800) => `${w} ${px}px "Unbounded Variable", "Arial Rounded MT Bold", sans-serif`
const word = (c, s, x, y, px, fill, o = {}) => { c.font = F(px, o.w); c.textAlign = o.al ?? 'center'; c.textBaseline = 'middle'; while (o.max && c.measureText(s).width > o.max) c.font = F(--px, o.w); if (o.st) { c.lineJoin = 'round'; c.lineWidth = o.lw ?? px * 0.3; c.strokeStyle = o.st; c.strokeText(s, x, y) } c.fillStyle = fill; c.fillText(s, x, y) }
const disc = (c, x, y, r, f, ry = r, a = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill() }

// a snail with a rocket: the courier company of this town
cell('snail', 0, 0, 512, 256, (c) => {
  c.save(); c.translate(150, 128)
  c.fillStyle = '#ffd9a0'; c.beginPath(); c.moveTo(-96, 74); c.quadraticCurveTo(-70, 40, 40, 44); c.quadraticCurveTo(66, 40, 66, -6); c.quadraticCurveTo(66, -40, 96, -38); c.quadraticCurveTo(124, -34, 118, 4); c.quadraticCurveTo(112, 74, 60, 76); c.closePath(); c.fill()
  c.strokeStyle = '#ffd9a0'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(88, -34); c.lineTo(80, -72); c.moveTo(104, -34); c.lineTo(116, -70); c.stroke(); disc(c, 80, -76, 11, '#fff'); disc(c, 117, -74, 11, '#fff'); disc(c, 84, -76, 5, '#2b2138'); disc(c, 121, -74, 5, '#2b2138')
  disc(c, -12, -2, 62, '#f2543d'); c.strokeStyle = '#ffb48a'; c.lineWidth = 11; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.24, r = 4 + i * 0.8; const x = -12 + Math.cos(a) * r, y = -2 + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y) } c.stroke()
  c.fillStyle = '#ffd23d'; c.beginPath(); c.moveTo(-78, -30); c.lineTo(-146, -52); c.lineTo(-112, -22); c.lineTo(-150, -4); c.lineTo(-112, 6); c.lineTo(-140, 34); c.lineTo(-74, 20); c.fill()
  c.strokeStyle = '#7a2440'; c.lineWidth = 5; c.beginPath(); c.arc(100, -8, 13, 0.2, 2.2); c.stroke(); c.restore()
  word(c, 'SNAIL', 388, 84, 54, '#fff6e4', { max: 220 }); word(c, 'EXPRESS', 388, 136, 38, '#ffd23d', { max: 220 }); word(c, 'same-month delivery', 388, 184, 17, '#fff6e4', { w: 600, max: 220 })
})
cell('movers', 512, 0, 512, 256, (c) => {
  // a mouse carrying a piano
  c.fillStyle = '#2b2138'; c.beginPath(); c.moveTo(40, 60); c.lineTo(214, 40); c.quadraticCurveTo(226, 92, 176, 106); c.lineTo(52, 122); c.fill(); c.fillStyle = '#fff6e4'; c.save(); c.rotate(-0.115); c.fillRect(36, 118, 132, 14); c.fillStyle = '#2b2138'; for (let i = 0; i < 9; i++) c.fillRect(46 + i * 14, 118, 5, 8); c.restore()
  c.strokeStyle = '#2b2138'; c.lineWidth = 7; c.beginPath(); c.moveTo(62, 122); c.lineTo(60, 146); c.moveTo(196, 104); c.lineTo(198, 128); c.stroke()
  disc(c, 122, 180, 27, '#9a8f9c', 32); disc(c, 126, 140, 21, '#9a8f9c'); disc(c, 106, 126, 12, '#e8a0a8'); disc(c, 146, 124, 12, '#e8a0a8'); disc(c, 119, 138, 3.5, '#2b2138'); disc(c, 134, 137, 3.5, '#2b2138'); disc(c, 127, 147, 4, '#e8506a')
  c.strokeStyle = '#9a8f9c'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(100, 170); c.lineTo(76, 126); c.moveTo(146, 168); c.lineTo(172, 112); c.moveTo(112, 206); c.lineTo(104, 232); c.moveTo(132, 206); c.lineTo(142, 232); c.stroke()
  word(c, 'OOPS', 370, 78, 74, '#e8503a', { max: 250 }); word(c, '& SONS', 370, 134, 38, '#2b5566', { max: 250 }); word(c, 'careful removals', 370, 184, 20, '#2b5566', { w: 600, max: 250 })
})
cell('lody', 0, 256, 256, 128, (c) => { word(c, 'LODY', 128, 66, 62, '#f2543d', { st: '#fff6e4', max: 220 }) })
cell('taxi', 256, 256, 128, 64, (c, w, h) => { c.fillStyle = '#ffe27a'; c.fillRect(0, 0, w, h); word(c, 'TAXI', 64, 34, 30, '#2b2138', { max: 112 }) })
cell('plate', 256, 320, 128, 32, (c, w, h) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f5fb8'; c.fillRect(0, 0, 14, h); word(c, 'H1GH 5', 70, 17, 19, '#2b2138', { w: 700, max: 104 }) })
cell('plate2', 256, 352, 128, 32, (c, w, h) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f5fb8'; c.fillRect(0, 0, 14, h); word(c, 'OOPS 07', 70, 17, 19, '#2b2138', { w: 700, max: 104 }) })
cell('dest', 384, 256, 256, 64, (c, w, h) => { c.fillStyle = '#1d1a26'; c.fillRect(0, 0, w, h); word(c, '13  UP & DOWN', 128, 34, 27, '#ffb23d', { w: 700, max: 236 }) })
cell('stop', 640, 256, 128, 128, (c, w, h) => { disc(c, 64, 64, 62, '#fff6e4'); disc(c, 64, 64, 54, '#e23b32'); c.fillStyle = '#fff6e4'; c.fillRect(20, 52, 88, 24) })
cell('park', 768, 256, 128, 128, (c, w, h) => { c.fillStyle = '#fff6e4'; c.beginPath(); c.roundRect(2, 2, 124, 124, 18); c.fill(); c.fillStyle = '#2f6fc4'; c.beginPath(); c.roundRect(9, 9, 110, 110, 13); c.fill(); word(c, 'P', 65, 70, 84, '#fff6e4') })
cell('up', 896, 256, 128, 128, (c) => { c.fillStyle = '#fff6e4'; c.beginPath(); c.moveTo(64, 4); c.lineTo(126, 118); c.lineTo(2, 118); c.fill(); c.fillStyle = '#e23b32'; c.beginPath(); c.moveTo(64, 14); c.lineTo(117, 112); c.lineTo(11, 112); c.fill(); c.fillStyle = '#ffe9b0'; c.beginPath(); c.moveTo(64, 32); c.lineTo(103, 104); c.lineTo(25, 104); c.fill()
  // beware of falling climbers
  c.strokeStyle = '#2b2138'; c.lineWidth = 7; c.lineCap = 'round'; disc(c, 66, 88, 8, '#2b2138'); c.beginPath(); c.moveTo(64, 80); c.lineTo(62, 64); c.moveTo(63, 76); c.lineTo(46, 88); c.moveTo(63, 76); c.lineTo(82, 86); c.moveTo(62, 64); c.lineTo(52, 50); c.moveTo(62, 64); c.lineTo(74, 52); c.stroke() })
cell('busstop', 384, 320, 128, 64, (c, w, h) => { c.fillStyle = '#ffd23d'; c.fillRect(0, 0, w, h); word(c, 'BUS', 64, 24, 27, '#2b2138'); word(c, '13 · 7 · maybe 9', 64, 50, 11, '#2b2138', { w: 600, max: 118 }) })
cell('poster', 0, 384, 192, 288, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff9a5a'); g.addColorStop(1, '#e8486a'); c.fillStyle = g; c.fillRect(0, 0, w, h); disc(c, 96, 128, 62, '#ffe27a')
  c.fillStyle = '#2b2138'; c.beginPath(); c.moveTo(30, 240); c.lineTo(80, 96); c.lineTo(104, 140); c.lineTo(122, 112); c.lineTo(170, 240); c.fill(); c.fillStyle = '#fff6e4'; c.beginPath(); c.moveTo(80, 96); c.lineTo(68, 132); c.lineTo(80, 126); c.lineTo(90, 134); c.lineTo(95, 124); c.fill()
  word(c, 'LOOK UP', 96, 34, 27, '#fff6e4', { max: 170 }); word(c, 'in cinemas, probably', 96, 266, 13, '#fff6e4', { w: 600, max: 170 })
})
cell('lost', 192, 384, 128, 160, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); word(c, 'LOST', 64, 22, 26, '#e23b32'); c.fillStyle = '#f2b632'; c.beginPath(); c.moveTo(34, 96); c.lineTo(38, 54); c.lineTo(52, 66); c.lineTo(76, 66); c.lineTo(90, 54); c.lineTo(94, 96); c.quadraticCurveTo(64, 122, 34, 96); c.fill(); disc(c, 52, 84, 5, '#2b2138'); disc(c, 76, 84, 5, '#2b2138'); word(c, 'he is on the roof', 64, 134, 11, '#2b2138', { w: 600, max: 116 }); word(c, 'again', 64, 149, 11, '#2b2138', { w: 600 }) })
cell('press', 320, 384, 192, 64, (c, w, h) => { c.fillStyle = '#1f6b66'; c.fillRect(0, 0, w, h); word(c, 'PRASA', 96, 34, 36, '#ffe9b0', { max: 170 }) })
cell('flowers', 320, 448, 192, 64, (c, w, h) => { c.fillStyle = '#e8587e'; c.fillRect(0, 0, w, h); word(c, 'BUKIET', 96, 34, 34, '#fff6e4', { max: 170 }) })
cell('mags', 320, 512, 192, 128, (c, w, h) => { const cs = ['#e8503a', '#3aa6a0', '#f2b632', '#7a5bc4', '#3f8fd0', '#f08bb0', '#fff0d8', '#2fb573']; c.fillStyle = '#2b3a44'; c.fillRect(0, 0, w, h); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { c.fillStyle = cs[(i * 3 + j * 5) % 8]; c.fillRect(5 + i * 31, 5 + j * 42, 27, 35); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(8 + i * 31, 8 + j * 42, 21, 5); disc(c, 18 + i * 31, 27 + j * 42, 7, cs[(i + j * 3 + 2) % 8]) } })
cell('menu', 192, 544, 128, 160, (c, w, h) => { c.fillStyle = '#7a4a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#26333a'; c.fillRect(8, 8, w - 16, h - 16); word(c, 'KAWA', 64, 30, 23, '#ffe9b0'); c.strokeStyle = '#fff6e4'; c.lineWidth = 5; c.beginPath(); c.moveTo(42, 62); c.lineTo(46, 104); c.lineTo(78, 104); c.lineTo(82, 62); c.closePath(); c.stroke(); c.beginPath(); c.arc(86, 80, 10, -1.3, 1.3); c.stroke(); c.lineWidth = 3; for (const x of [52, 64, 76]) { c.beginPath(); c.moveTo(x, 54); c.quadraticCurveTo(x + 5, 48, x, 42); c.stroke() } word(c, 'hot. mostly.', 64, 130, 12, '#fff6e4', { w: 600, max: 104 }) })
cell('newspaper', 512, 384, 128, 160, (c, w, h) => { c.fillStyle = '#f0eadb'; c.fillRect(0, 0, w, h); word(c, 'THE LEDGE', 64, 16, 17, '#2b2138', { max: 118 }); c.fillStyle = '#8f8a94'; c.fillRect(8, 30, 66, 52); for (let i = 0; i < 12; i++) c.fillRect(i < 5 ? 80 : 8, i < 5 ? 32 + i * 10 : 40 + i * 10, i < 5 ? 40 : 112, 4) })
cell('arrow', 512, 544, 192, 96, (c, w, h) => { c.fillStyle = '#ff8a2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2138'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(18 + i * 44, 12); c.lineTo(38 + i * 44, 12); c.lineTo(58 + i * 44, 48); c.lineTo(38 + i * 44, 84); c.lineTo(18 + i * 44, 84); c.lineTo(38 + i * 44, 48); c.fill() } })
cell('ad', 640, 384, 384, 128, (c, w, h) => { c.fillStyle = '#ffd23d'; c.fillRect(0, 0, w, h); disc(c, 66, 66, 44, '#f08a8a', 36); disc(c, 66, 72, 17, '#e8607a', 12); disc(c, 60, 72, 4, '#7a2440'); disc(c, 73, 72, 4, '#7a2440'); disc(c, 46, 50, 5, '#2b2138'); disc(c, 86, 50, 5, '#2b2138'); word(c, 'PIGS CAN FLY', 246, 48, 34, '#2b2138', { max: 250 }); word(c, 'learn how · evening classes', 246, 90, 16, '#2b2138', { w: 600, max: 250 }) })
cell('chk', 704, 512, 128, 32, (c) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#2b2138' : '#fff6e4'; c.fillRect(i * 8, j * 8, 8, 8) } })
cell('face', 832, 512, 128, 128, (c) => { disc(c, 64, 64, 58, '#fff6e4'); c.strokeStyle = '#2b2138'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 55, 0, TAU); c.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.lineWidth = i % 3 ? 3 : 7; c.beginPath(); c.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.lineTo(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36); c.stroke() } c.lineWidth = 7; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 28); c.moveTo(64, 64); c.lineTo(88, 74); c.stroke() })
cell('manhole', 704, 640, 192, 192, (c) => { disc(c, 96, 96, 94, '#4a4650'); disc(c, 96, 96, 86, '#6a6570'); disc(c, 96, 96, 80, '#57525e'); c.fillStyle = '#6f6a76'; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i * i + j * j < 18) c.fillRect(96 + i * 17 - 5, 96 + j * 17 - 5, 10, 10); disc(c, 96, 96, 17, '#4a4650'); disc(c, 96, 96, 11, '#6f6a76') })
cell('hopscotch', 896, 640, 96, 288, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 5; const s = 42; for (const [i, x, y] of [[1, 0, 5], [2, 0, 4], [3, -0.5, 3], [4, 0.5, 3], [5, 0, 2], [6, -0.5, 1], [7, 0.5, 1], [8, 0, 0]]) { const X = 48 + x * s - s / 2, Y = 8 + y * s + 8; c.strokeRect(X, Y, s, s); word(c, String(i), X + s / 2, Y + s / 2, 20, '#fff', { w: 600 }) } })
cell('grate', 704, 832, 160, 160, (c) => { c.fillStyle = '#5b5560'; c.fillRect(0, 0, 160, 160); c.fillStyle = '#6b4a38'; c.beginPath(); c.arc(80, 80, 32, 0, TAU); c.fill(); c.fillStyle = '#332e38'; for (let i = 0; i < 24; i++) { c.save(); c.translate(80, 80); c.rotate(i / 24 * TAU); c.fillRect(38, -2.5, 34, 5); c.restore() } c.strokeStyle = '#7b7480'; c.lineWidth = 6; c.strokeRect(4, 4, 152, 152) })

export function atlas() {
  if (atlasTex) return atlasTex
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024
  const c = cv.getContext('2d')
  for (const [x, y, w, h, draw] of CELLS) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); draw(c, w, h); c.restore() }
  atlasTex = new THREE.CanvasTexture(cv); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 8
  return atlasTex
}

// ---------------------------------------------------------------- shader
export const U = { uNight: { value: 0 }, uSig: { value: new Float32Array(6) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uWind: { value: 0.6 } }

/**
 * rig: GLSL `void rig(inout vec3 p, inout vec3 n, int id)`; may use aK, aP, D(k) = per-instance texel k, uTime.
 * Returns [material, depth material for shadows].
 */
export function kitMaterial({ key, data, palette, rig = 'void rig(inout vec3 p, inout vec3 n, int id){}', frag = '', light = '', side = THREE.FrontSide }) {
  const un = { uTime: G.uTime, uNoise: G.uNoise, uInst: { value: data ?? null }, uPal: { value: palette ?? null }, uAtlas: { value: atlas() }, ...U }
  const head = `attribute vec4 aK, aP; uniform float uTime, uWind; uniform highp sampler2D uInst, uPal; varying vec4 vK; varying vec4 vPp; varying vec3 vR; varying vec3 vRn;
    #define D(k) texelFetch(uInst, ivec2(k, id), 0)`
  const fns = `
    #ifdef USE_BATCHING
      int kid(){ return int(getIndirectIndex(gl_DrawID)); }
      mat4 kmat(){ return getBatchingMatrix(getIndirectIndex(gl_DrawID)); }
    #elif defined(USE_INSTANCING)
      int kid(){ return gl_InstanceID; }
      mat4 kmat(){ return instanceMatrix; }
    #else
      int kid(){ return 0; }
      mat4 kmat(){ return mat4(1.); }
    #endif
    void RX(inout vec3 v, float a){ float c = cos(a), s = sin(a); v.yz = vec2(v.y * c + v.z * s, v.z * c - v.y * s); }   // + leans / swings forward (down goes to +z)
    void RY(inout vec3 v, float a){ float c = cos(a), s = sin(a); v.xz = vec2(v.x * c + v.z * s, v.z * c - v.x * s); }
    void RZ(inout vec3 v, float a){ float c = cos(a), s = sin(a); v.xy = vec2(v.x * c - v.y * s, v.y * c + v.x * s); }
    ${rig}`
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, un)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${head}`).replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${fns}`)
      .replace('#include <color_vertex>', `vColor = vec4(color, 1.); vK = aK; vPp = aP; vR = position; vRn = normal; ${palette ? `if (aK.x > .5) vColor.rgb *= texelFetch(uPal, ivec2(int(aK.x + .5), kid()), 0).rgb; { vec4 ov = texelFetch(uPal, ivec2(0, kid()), 0); vColor.rgb = mix(vColor.rgb, ov.rgb * (.35 + .65 * dot(vColor.rgb, vec3(.33))), ov.a); }` : ''}
        #ifdef USE_INSTANCING_COLOR
          if (aK.x > .5) vColor.rgb *= instanceColor.rgb;
        #endif`)
      .replace('#include <beginnormal_vertex>', 'vec3 kP = position, kN = normal; rig(kP, kN, kid()); vec3 objectNormal = kN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = kP;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vK, vPp; varying vec3 vR, vRn; uniform sampler2D uNoise, uAtlas; uniform float uTime, uNight; uniform float uSig[6]; uniform vec3 uSun, uSunC; float kGlass = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kL = vK.w;
        if (kL > -1.5 && kL < -.5) {                     // window glass: dark tint, sky sliding over it, one sharp streak
          kGlass = 1.; vec3 vd = normalize(vViewPosition), rd = inverseTransformDirection(reflect(-vd, normalize(vNormal)), viewMatrix);
          float up = smoothstep(-.15, .75, rd.y), st = fract((vR.x * .6 + vR.y + vR.z * .62) * .85); st = smoothstep(.0, .02, st) * smoothstep(.26, .24, st) + .6 * smoothstep(.33, .35, st) * smoothstep(.41, .39, st);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, fogColor, .62), up * .85) * (1. + st * .22);
        } else if (kL < -1.5) { vec4 tx = texture2D(uAtlas, vPp.xy); if (tx.a < .45) discard; diffuseColor.rgb = tx.rgb * .9 * diffuseColor.rgb; }
        else { float gn = texture2D(uNoise, (abs(vRn.y) > .7 ? vR.xz : vec2(vR.x + vR.z, vR.y)) * 1.3).r; diffuseColor.rgb *= mix(1., .93 + .14 * gn, smoothstep(.3, .6, fract(vK.z))); }
        ${frag}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        ${side === THREE.DoubleSide ? 'if (vK.x > .5) normal = normalize(vNormal);' : ''}`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${light}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kGlass > .5 ? .09 : fract(min(vK.z, vK.z < 1.5 ? .999 : 2.999));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = step(1.5, vK.z) * .85;')
      .replace('#include <emissivemap_fragment>', `
        if (kL > .5) {
          float e = kL < 1.5 ? .25 + 1.9 * uNight : kL < 2.5 ? (.12 + .5 * uNight) + 2.2 * vPp.w : kL < 3.5 ? .1 + 2.2 * vPp.w * step(.5, fract(uTime * 1.4)) : kL < 4.5 ? .28 + 1.1 * uNight : kL < 5.5 ? 1.2 : kL < 9.5 ? .16 + 2.6 * uNight : .06 + 2.6 * uSig[int(kL - 9.5)];
          totalEmissiveRadiance += vColor.rgb * e;
        } else if (kL < -1.5) totalEmissiveRadiance += diffuseColor.rgb * vPp.z * (.25 + uNight);`)
  }
  m.customProgramCacheKey = () => 'kit-' + key
  const d = new THREE.MeshDepthMaterial({ side })
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, un)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${head}`).replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${fns}`)
      .replace('#include <begin_vertex>', 'vec3 kP = position, kN = normal; rig(kP, kN, kid()); vec3 transformed = kP;')
  }
  d.customProgramCacheKey = () => 'kitd-' + key
  return [m, d]
}

export const eye = new THREE.Vector3(0, 60, 0)          // camera of the last main pass, for level of detail
/** Many different geometries, many instances, one draw call, culled one by one. */
export function batch(parent, geos, n, [m, d], { cast = true, sort = false } = {}) {
  const G_ = geos.map((g) => (g.build ? g.build() : g)); let v = 0, i = 0; for (const g of G_) { v += g.attributes.position.count; i += g.index.count }
  const b = new THREE.BatchedMesh(n, v, i, m); b.ids = G_.map((g) => b.addGeometry(g))
  b.customDepthMaterial = d; b.castShadow = cast; b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = sort
  const base = b.onBeforeRender; b.onBeforeRender = function (r, s, cam, ...a) { if (cam.isPerspectiveCamera) eye.setFromMatrixPosition(cam.matrixWorld); base.call(this, r, s, cam, ...a) }
  // shadows are drawn from simpler models: b.shade(geometry id, far cascade?) -> geometry id, or -1 to leave it out
  b.onBeforeShadow = function (r, o, cam, sc, geo, mat) {
    const L = this._instanceInfo, far = (sc.right - sc.left) / (sc.zoom || 1) > 90, keep = this.keep ??= [], vis = this.kvis ??= []
    if (this.shade) for (let i = 0; i < L.length; i++) { const e = L[i]; keep[i] = e.geometryIndex; vis[i] = e.visible; if (e.visible) { const k = this.shade(e.geometryIndex, far); if (k < 0) e.visible = false; else e.geometryIndex = k } }
    base.call(this, r, null, sc, geo, mat)
    if (this.shade) for (let i = 0; i < L.length; i++) { L[i].geometryIndex = keep[i]; L[i].visible = vis[i] }
  }
  parent.add(b); return b
}
export function dataTex(w, h) { const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
export const setPal = (tex, id, slot, hex) => { const o = (id * tex.image.width + slot) * 4, a = tex.image.data; const c = Array.isArray(hex) ? hex : lin(hex); a[o] = c[0]; a[o + 1] = c[1]; a[o + 2] = c[2]; a[o + 3] = c[3] ?? 1; tex.needsUpdate = true }
