import * as THREE from 'three'
import { Tube } from '../fx/tube.js'
import { ropeTex } from '../world/textures.js'
import { clamp, damp, lerp } from '../core/util.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V()

/** Draws one rope of the rig in whatever state it is in. */
export class RopeView {
  constructor(scene, colA, colB, offset) {
    this.tube = new Tube(64, 7, new THREE.MeshStandardMaterial({ map: ropeTex(colA, colB), roughness: 0.8 }), 0.12)
    this.off = offset; this.lag = V(); this.throwT = 1; scene.add(this.tube)
    this.tube.visible = false
  }
  /** s: { tie, stage:'carry'|'hang'|'climb'|'loose', edge, hand, chest, H, vel } */
  update(dt, t, s) {
    const T = this.tube, P = T.pts, n = T.n
    T.visible = !!s; if (!s) { this.throwT = 0; return }
    const r = 0.027
    if (s.stage === 'carry') {
      const d = s.tie.distanceTo(s.hand), sag = clamp(1.6 - d * 0.1, 0.35, 1.2)
      for (let i = 0; i < n; i++) { const u = i / (n - 1); P[i].lerpVectors(s.tie, s.hand, u); P[i].y = Math.max(s.H + 0.04, P[i].y - Math.sin(u * Math.PI) * sag); P[i].x += Math.sin(u * 14 + this.off * 40) * 0.09 * Math.sin(u * Math.PI) }
      this.throwT = 0
    } else if (s.stage === 'loose') {
      const v = s.vel; for (let i = 0; i < n; i++) { const u = i / (n - 1); P[i].set(s.chest.x + Math.sin(t * 11 + u * 9) * 0.5 * u, s.chest.y + u * clamp(-v.y * 0.35, 0.4, 5.5), s.chest.z + Math.cos(t * 9 + u * 7) * 0.4 * u) }
    } else {
      this.throwT = Math.min(1, this.throwT + dt * 0.8)
      const ex = s.edge.x + this.off, e = a.set(ex, s.edge.y + (s.pad ? 0.05 : 0), -0.13), k1 = 14, k2 = 19
      for (let i = 0; i < k1; i++) { const u = i / (k1 - 1); P[i].lerpVectors(s.tie, e, u); P[i].y -= Math.sin(u * Math.PI) * (s.stage === 'climb' && s.taut ? 0.03 : 0.22) }
      for (let i = k1; i < k2; i++) { const u = (i - k1 + 1) / (k2 - k1), w = u * Math.PI / 2; P[i].set(ex, e.y - (1 - Math.cos(w)) * 0.3, lerp(-0.13, s.edge.z + 0.07, Math.sin(w))) }
      const top = P[k2 - 1]
      let k3 = k2
      const from = b.copy(top)
      if (s.stage === 'climb') {
        k3 = 40; const slack = s.taut ? 0 : 0.35
        for (let i = k2; i < k3; i++) { const u = (i - k2 + 1) / (k3 - k2); P[i].lerpVectors(top, s.chest, u); P[i].x += this.off * 0.6 * Math.sin(u * Math.PI) + Math.sin(u * 40 + t * 30) * 0.006 * (s.vib || 0); P[i].z += Math.sin(u * Math.PI) * slack * Math.min(1, s.chest.distanceTo(top) * 0.12) }
        from.copy(s.chest)
        this.lag.x = damp(this.lag.x, s.vel.x * 0.55, 2.2, dt); this.lag.z = damp(this.lag.z, s.vel.z * 0.4, 2.2, dt)
      } else { this.lag.x = damp(this.lag.x, 0, 1, dt); this.lag.z = damp(this.lag.z, 0, 1, dt) }
      const drop = from.y * (this.throwT * this.throwT)
      for (let i = k3; i < n; i++) {
        const u = (i - k3 + 1) / (n - k3), y = from.y - drop * u
        P[i].set(from.x - this.lag.x * u * u * 1.6 + Math.sin(t * 0.8 + u * 5 + this.off * 9) * 0.28 * u + this.off * u * 1.2, Math.max(0.04, y), Math.max(0.14, from.z * (s.stage === 'climb' ? 1 : 1) - this.lag.z * u + Math.sin(t * 0.6 + u * 4) * 0.12 * u + u * 0.25))
      }
    }
    T.commit(r)
  }
  dispose() { this.tube.removeFromParent() }
}
