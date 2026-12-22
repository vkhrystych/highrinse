import * as THREE from 'three'
import { Geo, kitMaterial, batch, dataTex, setPal } from './street-kit.js'
import { rng, lerp, clamp, TAU } from '../core/util.js'

// Trees: a dark core of blobs under a coat of real folded leaves. The leaves borrow the normal of the crown, so the tree
// shades like one soft volume, sparkles a little, lets the sun through and moves in the wind.
const LEAF = -1
const RIG = `void rig(inout vec3 p, inout vec3 n, int id){
  vec3 o = kmat()[3].xyz; float h = clamp(p.y / 6., 0., 1.4), g = .6 + .4 * sin(uTime * .37 + o.x * .021 + o.z * .017);
  vec2 s = vec2(sin(uTime * 1.13 + o.x * .11 + o.z * .07), cos(uTime * .91 + o.z * .13)) * .5 + vec2(.7, .25);
  p.xz += s * h * h * uWind * g * .13;
  if (aK.x > .5) p += (n * sin(uTime * 2.3 + aP.x + o.x) + vec3(0., .7 * sin(uTime * 3.7 + aP.x * 1.7), 0.)) * aP.y * uWind * g;
}`
// sun shining through: uses the shadowed sun left in directLight, so trees in the shade stay calm
const LIGHT = `if (vK.x > .5) {
  vec3 sl = directLight.direction; float back = saturate(-dot(normal, sl)), eyeS = pow(saturate(dot(-geometryViewDir, sl)), 3.);
  reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.05, 1.12, .55) * (.10 + .20 * back + .42 * eyeS) * (.4 + .6 * vPp.z);
}`

const D = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
const icos = {}

/** blobs: [x, y, z, r, flat]; lod 0 near, 1 mid, 2 far. */
function tree(blobs, lod, o) {
  const g = new Geo(lod === 0 ? 1 : 0.6), r = rng(o.seed), lo = Math.min(...blobs.map((b) => b[1] - b[3])), hi = Math.max(...blobs.map((b) => b[1] + b[3] * (b[4] ?? 1))), mid = [0, lerp(lo, hi, 0.42), 0]
  const shade = (y, out) => lerp(0.5, 1.1, clamp((y - lo) / (hi - lo)) ** 0.8) * lerp(0.8, 1, out)
  const tone = (s, k) => [s * (1 + 0.16 * k + 0.1 * (s - 0.8)), s * (1 + 0.05 * k), s * (0.92 - 0.2 * k - 0.12 * (s - 0.8))]
  const crownN = (x, y, z, d, k) => N.set(x - mid[0], (y - mid[1]) * 1.15, z - mid[2]).normalize().multiplyScalar(1 - k).addScaledVector(d, k).normalize()
  // ---- trunk
  if (lod < 2) { for (const [pts, a, b] of o.wood) g.tube(pts, (t) => lerp(a, b, t) * (1 + 0.55 * Math.max(0, 0.12 - t) / 0.12 * (a > 0.12 ? 1 : 0)), o.bark, { len: lod ? 3 : 9, seg: lod ? 5 : 9, dark: 0.35, rough: 0.95, open: 1 }); if (o.marks && !lod) for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 0.3 + i * 0.16; g.box(0.1, 0.03, 0.02, [Math.sin(a) * 0.1 + y * 0.014, y, Math.cos(a) * 0.1], 0x4a4248, { r: 0.008, rot: [0, a, 0], bev: 0 }) } } else { const [p, a, b] = o.wood[0]; g.cyl(a, b, p.at(-1)[1], [0, p.at(-1)[1] / 2, 0], o.bark, { seg: 5, open: 1, dark: 0.3 }) }
  // ---- cores
  const list = lod === 2 ? o.far ?? blobs.slice(0, 3) : blobs
  for (const [bx, by, bz, br, fl = 0.92] of list) {
    const det = lod === 2 ? 1 : lod === 1 ? 1 : 2, ico = (icos[det] ??= new THREE.IcosahedronGeometry(1, det)).attributes.position, p = [], n = [], idx = [], ks = lod === 2 ? 1.04 : 0.88
    for (let i = 0; i < ico.count; i++) { D.fromBufferAttribute(ico, i); const w = br * ks * (1 + (lod === 2 ? 0.11 : 0.07) * Math.sin(D.x * 7 + bx * 9) * Math.sin(D.y * 6 + br * 5) * Math.cos(D.z * 7)); const x = bx + D.x * w, y = by + D.y * w * fl, z = bz + D.z * w; p.push(x, y, z); crownN(x, y, z, D, 0.5); n.push(N.x, N.y, N.z); idx.push(i) }
    const b0 = g.C.length; g.emit(p, n, idx, LEAF, { rough: 0.9, piv: [br * 7, 0, 0, 0] })
    for (let i = 0; i < ico.count; i++) { const s = shade(p[i * 3 + 1], 1) * (lod === 2 ? 0.92 + 0.12 * Math.sin(p[i * 3] * 9 + p[i * 3 + 1] * 7) : 0.62), c = tone(s, lod === 2 ? 0 : -0.5); for (let k = 0; k < 3; k++) g.C[b0 + i * 3 + k] = Math.max(0, c[k]) }
  }
  if (lod === 2) return g
  // ---- leaves
  const size = (o.leaf ?? 0.36) * (lod ? 1.75 : 0.78), dens = (o.dens ?? 26) * (lod ? 1 / 3.4 : 1.45), wide = o.wide ?? 0.62, p = [], n = [], ix = [], cs = [], pv = []
  for (const [bx, by, bz, br, fl = 0.92] of blobs) {
    const cnt = Math.round(4 * Math.PI * br * br * dens)
    for (let i = 0; i < cnt; i++) {
      const y = 1 - 2 * (i + 0.5) / cnt, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - y * y); D.set(Math.sin(a) * q, y, Math.cos(a) * q)
      const k = 0.9 + r() * 0.16; C.set(bx + D.x * br * k, by + D.y * br * k * fl, bz + D.z * br * k)
      if (blobs.some(([x, yy, z, R, f = 0.92]) => (x !== bx || yy !== by || z !== bz) && ((C.x - x) / R) ** 2 + ((C.y - yy) / (R * f)) ** 2 + ((C.z - z) / R) ** 2 < 0.8)) continue
      if (D.y < -0.55 && r() < 0.45) continue
      // leaf frame: points along the surface, lifts at the tip, hangs with gravity
      X.set(r() - 0.5, r() - 0.75, r() - 0.5).addScaledVector(D, -X.dot(D)).normalize(); Y.copy(X).addScaledVector(D, 0.35 + r() * 0.45).addScaledVector(UP, -(o.hang ?? 0.15)).normalize(); X.crossVectors(Y, D).normalize(); Z.crossVectors(X, Y).normalize()
      const l = size * (0.75 + r() * 0.5), w = l * wide / 2, b = p.length / 3, ph = r() * TAU, s = shade(C.y, k) * (0.86 + r() * 0.3), c = tone(s, r() * 2 - 0.7)
      crownN(C.x, C.y, C.z, D, 0.55); const nx = N.x, ny = N.y, nz = N.z
      const v = (u, t, h, f) => { p.push(C.x + X.x * u + Y.x * t + Z.x * h, C.y + X.y * u + Y.y * t + Z.y * h, C.z + X.z * u + Y.z * t + Z.z * h); N.set(nx + (X.x * f + Z.x * 0.25) * 0.42, ny + (X.y * f + Z.y * 0.25) * 0.42, nz + (X.z * f + Z.z * 0.25) * 0.42).normalize(); n.push(N.x, N.y, N.z) }
      v(0, -l * 0.35, 0, 0); v(w, l * 0.12, l * 0.1, 0.9); v(0, l * 0.65, -l * 0.08, 0); v(-w, l * 0.12, l * 0.1, -0.9); if (lod) { ix.push(b, b + 1, b + 2, b, b + 2, b + 3) } else { v(w * 0.6, l * 0.44, l * 0.05, 0.6); v(-w * 0.6, l * 0.44, l * 0.05, -0.6); ix.push(b, b + 1, b + 4, b, b + 4, b + 2, b, b + 2, b + 5, b, b + 5, b + 3) }
      for (let q2 = 0; q2 < (lod ? 4 : 6); q2++) { const e = q2 === 0 ? 0.8 : q2 === 2 ? 1.1 : 1; cs.push(c[0] * e, c[1] * e, c[2] * e); pv.push(ph, q2 === 0 ? 0.004 : 0.028, 1, 0) }
    }
  }
  const b0 = g.C.length, v0 = g.V.length; g.emit(p, n, ix, LEAF, { rough: 0.62 }); for (let i = 0; i < cs.length; i++) g.C[b0 + i] = cs[i]; for (let i = 0; i < pv.length; i++) g.V[v0 + i] = pv[i]
  return g
}

const wood = (h, x = 0.06, r = 0.2) => [[[0, 0, 0], [x, h * 0.35, 0.03], [-x * 0.4, h * 0.7, -0.03], [x * 0.6, h, 0]], r, r * 0.5]
const SPECIES = {
  linden: { seed: 3, bark: 0x7a5640, wood: [wood(3.0), [[[0.03, 1.7, 0], [0.5, 2.3, 0.2], [0.85, 2.9, 0.35]], 0.09, 0.05], [[[0, 1.9, 0], [-0.4, 2.4, -0.15], [-0.8, 3, -0.3]], 0.08, 0.045]], leaf: 0.36, dens: 24,
    blobs: [[0, 3.7, 0, 1.3], [0.95, 3.1, 0.4, 0.92], [-0.9, 3.15, -0.35, 0.95], [0.15, 4.75, -0.1, 0.92], [-0.15, 3.0, 0.95, 0.85], [0.3, 3.15, -0.98, 0.82], [0.75, 4.15, -0.4, 0.78], [-0.72, 4.2, 0.4, 0.8]], far: [[0, 3.6, 0, 1.55], [0.7, 3.2, 0.3, 1.1], [-0.7, 3.25, -0.3, 1.1], [0.05, 4.7, 0, 1.0]] },
  plane: { seed: 5, bark: 0xa08a70, wood: [wood(2.2, 0.1, 0.19), [[[0.02, 1.5, 0], [0.7, 2.5, 0.1], [1.15, 3.2, 0.3]], 0.11, 0.06], [[[0, 1.6, 0], [-0.6, 2.6, 0.1], [-0.95, 3.6, -0.2]], 0.1, 0.055], [[[0.02, 2.1, 0], [0.12, 3.2, -0.2], [0.1, 4.4, -0.1]], 0.1, 0.05]], leaf: 0.4, wide: 0.8, dens: 21,
    blobs: [[1.2, 3.3, 0.35, 1.0, 0.68], [-1.1, 3.75, -0.2, 1.08, 0.66], [0.12, 4.75, -0.1, 1.15, 0.66], [0.2, 3.35, -1.05, 0.88, 0.68], [-0.25, 3.1, 1.05, 0.86, 0.68], [0.9, 4.2, 0.6, 0.72, 0.7]], far: [[1.05, 3.4, 0.2, 1.05, 0.7], [-1.0, 3.8, -0.1, 1.15, 0.7], [0.1, 4.7, 0, 1.2, 0.7]] },
  poplar: { seed: 7, bark: 0x6a5244, wood: [wood(3, 0.04, 0.17)], leaf: 0.32, dens: 24, hang: -0.3, blobs: [[0, 1.9, 0, 0.66, 1.1], [0.1, 2.9, 0.08, 0.86, 1.15], [-0.08, 4.1, -0.05, 0.86, 1.2], [0.05, 5.3, 0.03, 0.7, 1.25], [0, 6.4, 0, 0.46, 1.5]], far: [[0, 2.7, 0, 0.98, 1.5], [0, 4.7, 0, 0.9, 1.7], [0, 6.2, 0, 0.5, 1.7]] },
  birch: { seed: 9, bark: 0xefe6da, marks: 1, wood: [[[[0, 0, 0], [0.05, 1.6, 0.03], [0.02, 3.2, -0.05], [0.1, 4.9, 0]], 0.115, 0.035], [[[0.03, 2.2, 0], [0.4, 2.9, 0.15], [0.7, 3.3, 0.25]], 0.045, 0.025], [[[0.03, 2.6, 0], [-0.35, 3.3, -0.12], [-0.6, 3.8, -0.2]], 0.042, 0.022]], leaf: 0.25, wide: 0.75, dens: 34, hang: 0.55,
    blobs: [[0.65, 3.1, 0.25, 0.68, 1.15], [-0.55, 3.55, -0.2, 0.72, 1.2], [0.1, 4.6, 0, 0.8, 1.2], [-0.1, 2.9, 0.65, 0.5, 1.2], [0.25, 3.8, -0.6, 0.55, 1.15], [0.12, 5.5, 0, 0.45, 1.3]], far: [[0.4, 3.2, 0.1, 0.85, 1.2], [-0.4, 3.7, -0.1, 0.9, 1.2], [0.1, 4.8, 0, 0.85, 1.3]] },
}
const KEYS = Object.keys(SPECIES)
let cache

/** list: [x, z, scale, species?, colour?, y?]. Near ones are detailed and culled one by one, far ones live in cheap sectors. */
export class Trees {
  constructor(parent, list, p, r) {
    cache ??= [0, 1, 2].map((l) => KEYS.map((k) => tree(SPECIES[k].blobs, l, SPECIES[k])))
    const blossom = (p.litWindows ?? 0) > 0.1 ? [0xc8583a, 0xd9a03a] : [0xf0a0b8, 0xf6c8d4]
    const all = list.map(([x, z, s, sp, c, y]) => {
      const k = sp ? KEYS.indexOf(sp) : r.chance(0.42) ? 0 : r.chance(0.45) ? 1 : r.chance(0.5) ? 3 : 2, hx = c ?? (k !== 2 && r.chance(0.07) ? r.pick(blossom) : r.pick(p.leaves)), col = new THREE.Color(hx); if (!c) col.offsetHSL(r.range(-0.018, 0.018), r.range(-0.05, 0.05), r.range(-0.03, 0.035))
      return { x, z, y: y ?? 0, s: s * r.range(0.92, 1.1), sy: r.range(0.94, 1.14), a: r() * TAU, k, col, d: Math.hypot(x, z - 6) }
    })
    const near = all.filter((t) => t.d < 150), far = all.filter((t) => t.d >= 150)
    this.pal = dataTex(2, near.length + 1)
    const base = { rig: RIG, light: LIGHT, side: THREE.DoubleSide }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), mtx = (t) => M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.a), S.set(t.s, t.s * t.sy, t.s))
    this.mesh = batch(parent, [...cache[0], ...cache[1], ...cache[2]], near.length, kitMaterial({ key: 'trees', palette: this.pal, ...base }))
    const K = KEYS.length; this.mesh.shade = (g, far) => g % K + (far ? 2 : 1) * K
    near.forEach((t) => { const id = this.mesh.addInstance(this.mesh.ids[t.k + (t.d < 46 ? 0 : KEYS.length)]); this.mesh.setMatrixAt(id, mtx(t)); setPal(this.pal, id, 0, [0, 0, 0, 0]); setPal(this.pal, id, 1, [t.col.r, t.col.g, t.col.b]) })
    // far: six pie slices per species, each culled as a whole
    const [fm, fd] = this.farM = kitMaterial({ key: 'treesF', ...base }), NS = 6, bins = new Map()
    for (const t of far) { const key = t.k * NS + Math.floor((Math.atan2(t.z, t.x) / TAU + 0.5) * NS * 0.9999); if (!bins.has(key)) bins.set(key, []); bins.get(key).push(t) }
    this.far = []
    for (const [key, l] of bins) { const im = new THREE.InstancedMesh(cache[2][Math.floor(key / NS)].build(), fm, l.length); l.forEach((t, i) => { im.setMatrixAt(i, mtx(t)); im.setColorAt(i, t.col) }); im.customDepthMaterial = fd; im.castShadow = Math.min(...l.map((t) => t.d)) < 260; im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im); this.far.push(im) }
    this.near = near
  }
}
export const treeStats = () => cache?.map((l) => l.map((g) => g.tris))
