import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit, MAT } from './skyline-kit.js'
import { bigUV } from './skyline-signs.js'
import { RIVER } from './skyline-places.js'

// Slow things that move: balloons, an airship, boats, birds.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), E = new THREE.Euler(), TAU = Math.PI * 2
const paint = (g, f) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; C.set(typeof f === 'function' ? f(x, y, z) : f); for (let k = 0; k < 3; k++) a.set([C.r, C.g, C.b], (i + k) * 3) } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const box = (w, h, d, x, y, z, c, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c)

/** Pattern: 0 stripes, 1 zigzag, 2 big dots band, 3 swirl. */
function balloonGeo(R, cols, kind) {
  const gores = 14, seg = gores * 6, rows = 26, prof = (t) => { const a = t * Math.PI; return [Math.sin(a) ** 0.92 * R * (1 - 0.36 * smooth(0.52, 1, t)), Math.cos(a) * R * (t < 0.5 ? 1.02 : 1.28)] }
  const pos = [], id = []; for (let j = 0; j <= rows; j++) { const [r, y] = prof(Math.min(j / rows, 0.945) + 0.0001); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, b = 1 - 0.055 * (1 - Math.abs(Math.sin(a * gores / 2)) ** 0.7); pos.push(Math.sin(a) * r * b, y, Math.cos(a) * r * b) } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; id.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id); g.computeVertexNormals()
  const n = g.attributes.normal, w = seg + 1; for (let j = 0; j <= rows; j++) { const a = j * w, b = a + seg; for (let k = 0; k < 3; k++) { const v = (n.array[a * 3 + k] + n.array[b * 3 + k]) / 2; n.array[a * 3 + k] = n.array[b * 3 + k] = v } }
  const env = paint(g, (x, y, z) => { const a = (Math.atan2(x, z) / TAU + 1) % 1, gi = Math.floor(a * gores), t = y / R; if (t > 0.93) return cols[2]; if (kind === 0) return Math.abs(t) < 0.12 ? cols[2] : cols[gi % 2]; if (kind === 1) { const zz = Math.abs((a * gores) % 1 - 0.5) * 0.45, b = Math.floor((t + zz + 3) / 0.36); return cols[b % 3] } if (kind === 2) return t > 0.42 || t < -0.5 ? cols[0] : gi % 2 ? cols[1] : cols[2]; return cols[Math.floor(a * gores + t * 3.2 + 30) % 3] })
  const [rb, yb] = prof(0.9451), parts = [env, paint(new THREE.CylinderGeometry(rb * 1.0, rb * 0.8, R * 0.16, 28, 1, true).translate(0, yb - R * 0.08, 0), cols[2])], by = yb - R * 0.62, u = R / 6
  parts.push(box(2 * u, 1.25 * u, 2 * u, 0, by, 0, 0x9a6638), box(2.2 * u, 0.22 * u, 2.2 * u, 0, by + 0.66 * u, 0, 0x5f3b22), box(2.1 * u, 0.16 * u, 2.1 * u, 0, by - 0.3 * u, 0, 0x74492a), box(2.1 * u, 0.16 * u, 2.1 * u, 0, by - 0.6 * u, 0, 0x5f3b22))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { parts.push(strut(sx * 0.95 * u, by + 0.6 * u, sz * 0.95 * u, sx * rb * 0.62, yb - R * 0.14, sz * rb * 0.62, 0.07 * u, 0x4a382e)); parts.push(paint(new THREE.IcosahedronGeometry(0.3 * u, 1).scale(1, 1.3, 1).translate(sx * 1.16 * u, by + 0.1 * u, sz * 0.4 * u), cols[(sx + 1) >> 1])) }
  parts.push(paint(new THREE.CylinderGeometry(0.22 * u, 0.3 * u, 0.55 * u, 8).translate(0, by + 1.7 * u, 0), 0x8d9296), paint(new THREE.ConeGeometry(0.2 * u, 0.9 * u, 8).translate(0, by + 2.4 * u, 0), 0xffc058))
  for (const [x, z, c] of [[-0.45, 0.3, 0xd8623e], [0.4, -0.2, 0x3f7f7c]]) parts.push(paint(new THREE.CapsuleGeometry(0.26 * u, 0.5 * u, 3, 8).translate(x * u, by + 0.9 * u, z * u), c), paint(new THREE.IcosahedronGeometry(0.24 * u, 1).translate(x * u, by + 1.55 * u, z * u), 0xe2ad86))
  return mergeGeometries(parts)
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
function strut(x0, y0, z0, x1, y1, z1, t, c) { const a = P.set(x0, y0, z0).clone(), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a), L = d.length(); return paint(new THREE.BoxGeometry(t, L, t).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(x0, y0, z0), c) }

function hull(L, R, a, b) {
  const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30, s = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.62); pts.push(new THREE.Vector2(Math.max(0.001, s * R), (t - 0.5) * L)) }
  const g = new THREE.LatheGeometry(pts, 40).rotateZ(-Math.PI / 2), out = paint(g, (x, y) => (x > L * 0.40 || x < -L * 0.44 || (Math.abs(y + R * 0.52) < R * 0.13)) ? b : a)
  const parts = [out]; for (let i = 0; i < 4; i++) { const f = new THREE.BoxGeometry(L * 0.17, R * 0.95, 0.35).translate(-L * 0.38, R * 0.85, 0); parts.push(paint(f.rotateX(i * Math.PI / 2 + Math.PI / 4), (x) => (x < -L * 0.42 ? b : a))) }
  const y = -R - 0.8; parts.push(paint(new THREE.CapsuleGeometry(1.25, 6.5, 5, 12).rotateZ(Math.PI / 2).translate(1, y, 0), 0xe6dcc6), box(6, 0.75, 2.56, 1.4, y + 0.35, 0, 0x3d5a68), box(5.2, 1.2, 1, 1, y + 1.2, 0, 0x8d9296)); for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.7, 0.5, 2.4, 12).rotateZ(Math.PI / 2).translate(-5, y + 1.6, s * 3), b), box(4, 0.25, 0.4, -5, y + 1.6, s * 1.4, 0x8d9296, Math.PI / 2))
  return mergeGeometries(parts)
}

export class Air {
  constructor(city, p, r, metro) {
    this.g = city.group; const vc = city.vc, add = (geo, x, y, z, m = vc) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); this.g.add(o); return o }
    // balloons
    const cl = metro ? [[0xc9563c, 0xe8c88a, 0x2f6f74], [0x2f6f74, 0xe6b45a, 0xe8dcc0], [0x8c3f34, 0xe0a050, 0xe8dcc0], [0xd98a3e, 0x3f5f78, 0xe8dcc0]] : [[0xd8523c, 0xf0e2c4, 0xe8b440], [0x35877f, 0xf0c860, 0xf0e6d0], [0xe8b440, 0xd8623e, 0xf0e6d0], [0x4a7fae, 0xf0e6d0, 0xd8523c]]
    const spots = metro ? [[-70, 24, 118, 6.5], [-190, 46, 235, 6], [95, 38, 170, 6.4], [210, 30, 60, 5.5]] : [[-60, 20, 128, 6.5], [112, 30, 150, 6.6], [35, 52, 250, 6], [190, 15, 235, 5.6]]
    city.balloons = spots.map(([x, y, z, R], k) => { const m = add(balloonGeo(R, cl[k], k), x, p.H + y, z); m.userData = { y: m.position.y, k }; return m })
    // the airship reviews your work
    this.ship = new THREE.Group(); this.ship.add(new THREE.Mesh(hull(46, 6.4, metro ? 0xd8b070 : 0xe8dcc2, metro ? 0x8c3a30 : 0xc9503a), vc)); const k = new Kit(r), J = k.at(0, 0, 0); for (const s of [0, Math.PI]) J.sub(0, 0, 0, s).box(1.5, -2.2, 6.36, 21, 4.6, 0.12, 0xffffff, MAT.sign, { b: ((u) => [u[0] + u[2] * 0.01, u[1] + u[3] * 0.2, u[2] * 0.98, u[3] * 0.6])(bigUV(14)), trim: [0.22, 0, 0] }); k.build(this.ship, city.kitMat, () => false); this.g.add(this.ship); this.a0 = metro ? -0.1 : 0.74; this.shipY = p.H + (metro ? 40 : 30)
    // boats
    const boat = (a, b) => { const h = new THREE.CylinderGeometry(1.35, 0.8, 1.5, 4, 1).rotateY(Math.PI / 4).scale(3.4, 1, 1.15).translate(0, 0.45, 0); const parts = [paint(h, a), paint(new THREE.ConeGeometry(1.0, 2.6, 4).rotateY(Math.PI / 4).rotateZ(-Math.PI / 2).scale(1, 0.95, 1.18).translate(4.4, 0.5, 0), a), box(6.8, 0.16, 2.4, 0, 1.22, 0, 0x9a6a42), box(3.6, 1.3, 1.8, -0.4, 1.9, 0, b), box(4.2, 0.18, 2.3, -0.4, 2.62, 0, 0x2f6f74), box(0.5, 1.0, 0.5, -1.6, 3.1, 0, 0xc9503a)]; for (let i = 0; i < 4; i++) parts.push(box(0.6, 0.55, 1.86, -1.7 + i * 0.86, 2.0, 0, 0x34505c)); return mergeGeometries(parts) }
    this.boats = city.add(boat(0xefe6d2, 0xf0e2c4), vc, 5, false); this.bd = Array.from({ length: 5 }, (_, i) => ({ s: i * 160 - 380, v: (i % 2 ? 1 : -1) * r.range(2.4, 4), z: RIVER.z + (i % 2 ? 8 : -8) + r.range(-3, 3) }))
    this.bd.forEach((_, i) => this.boats.setColorAt(i, C.set([0xffffff, 0xf0b0a0, 0xa8d8d8, 0xf0d890, 0xffffff][i])))
    // birds
    const wing = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, s * 0.55, 0.2, 0.05, 0, 0, -0.2, s * 0.55, 0.2, 0.05, s * 1.15, 0.08, -0.22, 0, 0, -0.2], 3)); g.computeVertexNormals(); return paint(g, 0xf0ece2) }
    this.birds = city.add(mergeGeometries([wing(1), wing(-1), paint(new THREE.OctahedronGeometry(0.2).scale(0.7, 0.6, 2.2).deleteAttribute('uv'), 0xf4f0e8)].map((g) => { g.deleteAttribute('uv'); return g })), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 26, false)
    this.bi = Array.from({ length: 26 }, (_, i) => ({ f: i % 2, r: r.range(16, 44), h: p.H + r.range(-16, 5), a: r() * TAU, v: r.range(0.16, 0.24), ph: r() * 9, s: r.range(0.8, 1.2) }))
  }
  tick(dt, t, balloons) {
    for (const b of balloons) { const k = b.userData.k; b.position.y = b.userData.y + Math.sin(t * 0.25 + k * 2) * 3; b.position.x += dt * 0.35 * (k % 2 ? -1 : 1); if (Math.abs(b.position.x) > 330) b.position.x *= -1; b.rotation.y = t * 0.05 * (k % 2 ? -1 : 1); b.rotation.z = Math.sin(t * 0.4 + k) * 0.03 }
    const a = t * 0.012 + this.a0, R = 205; this.ship.position.set(Math.sin(a) * R, this.shipY + Math.sin(t * 0.2) * 1.6, Math.cos(a) * R * 0.92 + 20); this.ship.rotation.y = a + Math.sin(t * 0.1) * 0.04
    this.bd.forEach((b, i) => { b.s += b.v * dt; if (Math.abs(b.s) > 430) b.s = -430 * Math.sign(b.v); this.boats.setMatrixAt(i, M.compose(P.set(b.s, RIVER.y + 0.35 + Math.sin(t * 0.9 + i) * 0.08, b.z), Q.setFromEuler(E.set(Math.sin(t * 0.8 + i * 2) * 0.03, b.v > 0 ? 0 : Math.PI, Math.sin(t * 0.7 + i) * 0.02)), S.setScalar(1.15))) }); this.boats.instanceMatrix.needsUpdate = true
    this.bi.forEach((b, i) => { const q = b.a + t * b.v, cx = b.f ? 45 : -52, cz = b.f ? 92 : 70, fl = Math.sin(t * 9 + b.ph) * (Math.sin(t * 0.7 + b.ph) > 0 ? 1 : 0.15); this.birds.setMatrixAt(i, M.compose(P.set(cx + Math.sin(q) * b.r, b.h + Math.sin(t * 0.5 + b.ph) * 2, cz + Math.cos(q) * b.r), Q.setFromEuler(E.set(0, q + Math.PI / 2, 0.3)), S.set(b.s, b.s * (0.5 + fl * 2.2), b.s))) }); this.birds.instanceMatrix.needsUpdate = true
  }
}
