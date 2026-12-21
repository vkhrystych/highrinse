import * as THREE from 'three'

const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), Pn = new THREE.Vector3(), R = new THREE.Vector3()

/** Tube whose centreline is rewritten every frame. Used for ropes and for the climber's noodle limbs. */
export class Tube extends THREE.Mesh {
  constructor(n, sides, material, uvLen = 0.25) {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(n * (sides + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(n * (sides + 1) * 2), idx = []
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage))
    g.setIndex(idx)
    super(g, material)
    this.n = n; this.sides = sides; this.uvLen = uvLen
    this.frustumCulled = false; this.castShadow = true; this.receiveShadow = true
    this.pts = Array.from({ length: n }, () => new THREE.Vector3())
  }
  /** Call after filling this.pts. radius: number or f(0..1). */
  commit(radius, squash = 1) {
    const { n, sides, pts } = this, g = this.geometry
    const P = g.attributes.position.array, Q = g.attributes.normal.array, U = g.attributes.uv.array
    R.set(0, 0, 1); let len = 0, o = 0, u = 0
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]
      T.subVectors(b, a); if (T.lengthSq() < 1e-10) T.set(0, -1, 0); T.normalize()
      if (i === 0) { R.set(0, 0, 1); if (Math.abs(T.z) > 0.9) R.set(1, 0, 0) }
      N.copy(R).addScaledVector(T, -R.dot(T)).normalize(); R.copy(N); B.crossVectors(T, N)
      if (i) len += Pn.distanceTo(p); Pn.copy(p)
      const rad = typeof radius === 'number' ? radius : radius(i / (n - 1))
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t) * squash
        const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s
        P[o] = p.x + nx * rad; P[o + 1] = p.y + ny * rad; P[o + 2] = p.z + nz * rad
        Q[o] = nx; Q[o + 1] = ny; Q[o + 2] = nz; o += 3
        U[u++] = j / sides; U[u++] = len / this.uvLen
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true
  }
}
