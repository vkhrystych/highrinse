import * as THREE from 'three'
import { GRID, tint, box, rbox, cyl, merge } from './city.js'

// Everything alive or movable at street level: trees, lamps, traffic, people.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler()

function treeGeo(leaf, r) {
  const parts = [cyl(0.13, 0.22, 2.4, 0, 1.2, 0, 0x7a5236, 8, 0.3)]
  for (const [x, y, z, s] of [[0, 3.5, 0, 1.55], [0.8, 2.9, 0.4, 1.05], [-0.75, 3.0, -0.3, 1.1], [0.1, 4.5, -0.1, 1.05], [-0.1, 2.8, 0.85, 0.9]]) {
    const g = new THREE.IcosahedronGeometry(s, 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i)
      const n = 1 + 0.1 * Math.sin(X * 5 + r * 9) * Math.sin(Y * 6) * Math.cos(Z * 5)
      pos.setXYZ(i, X * n, Y * n * 0.92, Z * n)
    }
    g.computeVertexNormals()
    // point normals away from the crown centre: soft, puffy shading
    const nr = g.attributes.normal
    for (let i = 0; i < pos.count; i++) { P.set(pos.getX(i) + x * 0.9, pos.getY(i) + (y - 3.2) * 0.9, pos.getZ(i) + z * 0.9).normalize(); nr.setXYZ(i, P.x, P.y, P.z) }
    parts.push(tint(g.translate(x, y, z), leaf, 0.35))
  }
  return merge(parts)
}

function carGeos() {
  const body = merge([
    rbox(1.8, 0.62, 4.1, 0, 0.62, 0, 0xffffff, 0.24),
    rbox(1.55, 0.62, 2.1, 0, 1.16, -0.15, 0xffffff, 0.26),
  ])
  const parts = [rbox(1.6, 0.4, 1.7, 0, 1.15, -0.15, 0x27384d, 0.12), rbox(1.36, 0.42, 2.16, 0, 1.15, -0.15, 0x27384d, 0.12), box(1.3, 0.12, 0.08, 0, 0.66, 2.05, 0xfff4d0), box(1.4, 0.12, 0.08, 0, 0.7, -2.05, 0xd8322c)]
  for (const x of [-0.82, 0.82]) for (const z of [-1.25, 1.25]) {
    const w = tint(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14).rotateZ(Math.PI / 2).translate(x, 0.36, z), 0x22222b)
    parts.push(w, tint(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10).rotateZ(Math.PI / 2).translate(x, 0.36, z), 0xc9ccd4))
  }
  return [body, merge(parts)]
}

function pedGeos() {
  const legs = merge([
    tint(new THREE.CapsuleGeometry(0.1, 0.55, 3, 8).translate(-0.12, 0.42, 0), 0x35405c),
    tint(new THREE.CapsuleGeometry(0.1, 0.55, 3, 8).translate(0.12, 0.42, 0), 0x35405c),
    tint(new THREE.SphereGeometry(0.21, 14, 12).scale(1, 1.05, 1).translate(0, 1.62, 0), 0xf2c49e),
    tint(new THREE.SphereGeometry(0.225, 14, 10, 0, 7, 0, 1.6).translate(0, 1.67, -0.03), 0x4a3126),
  ])
  const body = merge([
    tint(new THREE.CapsuleGeometry(0.24, 0.42, 4, 12).translate(0, 1.08, 0), 0xffffff, 0.2),
    tint(new THREE.CapsuleGeometry(0.075, 0.45, 3, 8).rotateZ(0.16).translate(-0.31, 1.04, 0), 0xffffff, 0.2),
    tint(new THREE.CapsuleGeometry(0.075, 0.45, 3, 8).rotateZ(-0.16).translate(0.31, 1.04, 0), 0xffffff, 0.2),
  ])
  return [body, legs]
}

export class Street {
  /** trees: [x, z, scale][]; city.add(geometry, material, count) makes an InstancedMesh in the city group. */
  constructor(city, p, r, trees) {
    const vc = city.vc
    // ---- trees
    const kinds = p.leaves.map((c, i) => treeGeo(c, i + 1))
    kinds.forEach((g, ki) => {
      const mine = trees.filter((_, i) => i % kinds.length === ki)
      const im = city.add(g, vc, mine.length)
      mine.forEach(([x, z, s], k) => im.setMatrixAt(k, M.compose(P.set(x, 0, z), Q.setFromAxisAngle(UP, r() * 6), S.set(s, s * r.range(0.9, 1.25), s))))
    })

    // ---- lamps
    const lampGeo = merge([cyl(0.07, 0.11, 6, 0, 3, 0, 0x3a4150, 8), box(1.5, 0.1, 0.12, 0.6, 6, 0, 0x3a4150), rbox(0.6, 0.14, 0.26, 1.2, 5.93, 0, 0xfff0c8, 0.05)])
    const lamps = []
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of [-24, 24]) {
      const cx = i * GRID.px, cz = -21 + j * GRID.pz
      lamps.push([cx + k, cz + 26.3, -Math.PI / 2], [cx + k, cz - 26.3, Math.PI / 2])
    }
    const lm = city.add(lampGeo, vc, lamps.length)
    lamps.forEach(([x, z, a], k) => lm.setMatrixAt(k, M.compose(P.set(x, 0, z), Q.setFromAxisAngle(UP, a), S.set(1, 1, 1))))

    // ---- traffic
    const [cb, cp] = carGeos()
    this.cars = []
    const cc = [0xe8503a, 0xf2b632, 0x3f8fd0, 0xf4f0e6, 0x35b39a, 0x7a5bc4, 0xf08bb0, 0x2f3b52]
    for (let k = 0; k < 70; k++) {
      const alongX = r.chance(0.55), lane = r.chance(0.5) ? 1 : -1
      const road = alongX ? GRID.rz + Math.round(r.range(-2.4, 2.4)) * GRID.pz : GRID.rx + Math.round(r.range(-2.9, 1.9)) * GRID.px
      this.cars.push({ alongX, lane, road, s: r.range(-280, 280), v: r.range(6, 11), c: r.pick(cc) })
    }
    // the street right under the player always has traffic
    for (let k = 0; k < 8; k++) Object.assign(this.cars[k], { alongX: true, road: GRID.rz, s: -260 + k * 66 })
    this.carBody = city.add(cb, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1 }), this.cars.length)
    this.carParts = city.add(cp, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), this.cars.length)
    this.cars.forEach((c, k) => this.carBody.setColorAt(k, C.set(c.c)))

    // ---- people
    const [pb, pl] = pedGeos()
    this.peds = []
    for (let k = 0; k < 90; k++) {
      const j = k < 26 ? 0 : Math.round(r.range(-1.4, 1.4)), side = r.chance(0.5) ? 1 : -1
      this.peds.push({ z: GRID.rz + j * GRID.pz + side * r.range(7.2, 9.2), x: r.range(-110, 110), v: r.range(0.9, 1.7) * (r.chance(0.5) ? 1 : -1), ph: r() * 6, s: r.range(0.88, 1.08), look: 0 })
    }
    this.pedBody = city.add(pb, vc, this.peds.length)
    this.pedLegs = city.add(pl, vc, this.peds.length)
    this.peds.forEach((_, k) => this.pedBody.setColorAt(k, C.set(r.pick([0xe86a4a, 0x4aa3c8, 0xf0c04a, 0x6fbf73, 0xc86aa8, 0xf4efe4, 0x5a6bb0]))))
  }

  tick(dt, t, player) {
    const one = S.set(1, 1, 1)
    this.cars.forEach((c, k) => {
      c.s += c.v * dt
      if (c.s > 300) c.s -= 600
      const off = c.lane * 3, s = c.s * c.lane
      if (c.alongX) M.compose(P.set(s, 0, c.road + off), Q.setFromAxisAngle(UP, c.lane * Math.PI / 2), one)
      else M.compose(P.set(c.road - off, 0, s), Q.setFromAxisAngle(UP, c.lane > 0 ? 0 : Math.PI), one)
      this.carBody.setMatrixAt(k, M); this.carParts.setMatrixAt(k, M)
    })
    this.carBody.instanceMatrix.needsUpdate = this.carParts.instanceMatrix.needsUpdate = true
    this.peds.forEach((p, k) => {
      // people under the job stop and stare
      const stare = player && Math.abs(p.x - player.x) < 7 && p.z < GRID.rz && player.y > 2 && p.ph % 1 > 0.35
      p.look += ((stare ? 1 : 0) - p.look) * Math.min(1, dt * 4)
      p.x += p.v * dt * (1 - p.look)
      if (p.x > 120) p.x = -120; if (p.x < -120) p.x = 120
      const w = t * 7 * Math.abs(p.v) + p.ph
      Q.setFromEuler(E.set(0, (p.v > 0 ? Math.PI / 2 : -Math.PI / 2) * (1 - p.look) + Math.PI * p.look, Math.sin(w) * 0.06 * (1 - p.look)))
      M.compose(P.set(p.x, Math.abs(Math.sin(w)) * 0.07 * (1 - p.look), p.z), Q, S.setScalar(p.s))
      this.pedBody.setMatrixAt(k, M); this.pedLegs.setMatrixAt(k, M)
    })
    this.pedBody.instanceMatrix.needsUpdate = this.pedLegs.instanceMatrix.needsUpdate = true
  }
}
