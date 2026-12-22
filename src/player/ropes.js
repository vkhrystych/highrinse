import * as THREE from 'three'
import { Tube } from '../fx/tube.js'
import { patch } from '../world/materials.js'
import { GLSL_BRAID, GLSL_LIGHT, K, Kit, LIGHTS, MAT, m, propMaterial } from '../world/roof-kit.js'
import { coil } from '../world/roof-props.js'
import { clamp, damp, lerp } from '../core/util.js'
import { KNOTS, curve, crossings } from '../rig/knot.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), c = V(), Q = new THREE.Quaternion(), FWD = V(0, 0, 1)
/** max() with a rounded corner, so a rope settles on the floor instead of folding. */
const smax = (x, y, k) => { const h = Math.max(k - Math.abs(x - y), 0) / k; return Math.max(x, y) + h * h * k * 0.25 }
const N = 104, K1 = 26, K2 = 36, K3 = 68, R = 0.027

/** Kernmantle: braided sheath with a tracer pair, round shading, a lit halo of fibres along the edge. uv = turns, metres. */
function sheath(colA, colB) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.78 }), {
    key: 'ropesheath', uniforms: { ...LIGHTS, cA: { value: new THREE.Color(colA) }, cB: { value: new THREE.Color(colB) } },
    vertHead: 'varying vec2 vR;', vert: 'vR = uv;', fragHead: `varying vec2 vR; uniform vec3 cA, cB; float gH; ${GLSL_LIGHT} ${GLSL_BRAID}`,
    color: `{ vec3 b = braid(vR, .040); float fz = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal)));
      vec3 c = mix(cA * .80, cB * .74, b.z) * b.x * (.90 + .2 * texture2D(uNoise, vec2(vR.x, vR.y * 1.7)).r);
      c *= mix(1., .80, smoothstep(.35, .80, fz)); c = mix(c, c * 1.5 + .05, smoothstep(.80, 1., fz) * .8); gH = b.y * .0045; diffuseColor.rgb = clamp(c, 0., .72); }`,
    emissive: 'normal = bumpN(normal, gH, vViewPosition); totalEmissiveRadiance += diffuseColor.rgb * roofLights(vW, vWN);',
  })
}
/**
 * Figure-eight on a bight, clipped to the anchor with a locking carabiner; the rope leaves along +z. KNOT = where the standing part comes out.
 * Same centreline as the mini-game: two strands side by side, lifted over and under each other at the crossings.
 */
const KNOT = 0.57, KS = 0.074, KR = 0.0225
function knotPath() {
  const C = curve(KNOTS.fig8.pts, 420), h = new Float32Array(C.length)
  for (const { over, under } of crossings(C, KNOTS.fig8.seq)) for (let d = -34; d <= 34; d++) { const w = Math.cos(d / 34 * Math.PI / 2) ** 2; if (h[over + d] !== undefined) h[over + d] += w; if (h[under + d] !== undefined) h[under + d] -= w }
  const Z = (y) => 0.372 - y * KS, A = [], B = []                       // knot centre at z = .372, bight towards the anchor
  const i0 = C.findIndex((q) => Z(q[1]) < KNOT - 0.02), i1 = C.length - 1
  for (let i = i0; i <= i1; i += 3) {
    const p = C[i], a = C[Math.max(0, i - 3)], b = C[Math.min(i1, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = KR * 1.02 * smoothIn((i1 - i) / 30), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l
    const x = p[0] * KS * 1.12, y = h[i] * KR * 1.12, z = Z(p[1])
    A.push([x + nx * o, y, z - ny * o]); B.push([x - nx * o, y, z + ny * o])
  }
  // the bight itself: an eye round the carabiner, standing upright
  const e = Z(C[i1][1])
  const E = Array.from({ length: 17 }, (_, k) => { const t = k / 16, g = (t - 0.5) * 2; return [-g * KR * 1.02 * (1 + 0.55 * Math.sin(t * Math.PI)), 0, e - 0.05 * Math.sqrt(Math.max(0, 1 - g * g))] })
  return [...A, ...(A.at(-1)[0] < 0 ? E.map(([x, y, z]) => [-x, y, z]) : E).slice(1, -1), ...B.reverse()]
}
const smoothIn = (u) => clamp(u) ** 0.5 * 0.35 + 0.65
/** Locking carabiner: a D lying along the rope, through the eye of the anchor at one end and the bight at the other. The gate is a part of its own. */
const GATE = [0, 0.0585, 0.074], GATE_L = 0.082
function binerGeo() {
  const k = new Kit(null, 6000), S = MAT.chrome
  k.tube([[0, 0.0605, -0.012], [0, 0.056, -0.036], [0, 0.038, -0.054], [0, 0.0, -0.062], [0, -0.038, -0.054], [0, -0.0605, -0.02], [0, -0.0605, 0.03], [0, -0.056, 0.076], [0, -0.034, 0.108], [0, 0.0, 0.118], [0, 0.034, 0.108], [0, 0.055, 0.083], GATE], 0.0125, S, { seg: 12, smooth: 5 })
  k.ball(0.0135, 0.0135, 0.0135, 0, 0.0605, -0.012, S); k.cyl(0.0095, 0.0095, 0.031, GATE[0], GATE[1], GATE[2], S, { r: [0, 0, Math.PI / 2], seg: 14 })
  return k.geometry()
}
/** Origin at the hinge, pointing to the nose (-z). The sleeve sits over the nose when it is screwed shut. */
function gateGeo(open) {
  const k = new Kit(null, 6000), Z = m(0xc9862a, K.ZINC, 0.3, 0.6), D = m(0x9a6420, K.ZINC, 0.3, 0.6), r = [Math.PI / 2, 0, 0], z = open ? -0.03 : -0.062
  k.cyl(0.0108, 0.0108, GATE_L - 0.004, 0, 0, -GATE_L / 2, MAT.chrome, { r, seg: 14 }); k.cyl(0.0205, 0.0205, 0.05, 0, 0, z, Z, { r, seg: 18 }); for (const d of [-0.022, 0.022]) k.cyl(0.0225, 0.0225, 0.006, 0, 0, z + d, D, { r, seg: 18 })
  return k.geometry()
}
function coilGeo(col) { const k = new Kit(null, 9000); coil(k, 0, 0.026, 0, 0.17, 7, col, { t: 0.025, pack: 0.62, wrap: 0 }); return k.geometry() }

const PATH = knotPath()

/** Draws one rope of the rig in whatever state it is in, with its knot and the spare coil at the anchor. */
export class RopeView {
  constructor(scene, colA, colB, offset) {
    const mt = sheath(colA, colB), pm = propMaterial(), mesh = (g) => { const o = new THREE.Mesh(g, pm); o.castShadow = o.receiveShadow = true; o.visible = false; scene.add(o); return o }
    this.tube = new Tube(N, 11, mt, 1); this.tail = new Tube(22, 9, mt, 1); this.knot = mesh(binerGeo()); this.eight = new Tube(PATH.length, 12, mt, 1); PATH.forEach((p, i) => this.eight.pts[i].fromArray(p)); this.eight.commit(KR); this.knot.add(this.eight); this.gates = [gateGeo(false), gateGeo(true)].map((g) => { const o = mesh(g); o.position.fromArray(GATE); this.knot.add(o); return o }); this.ajar = 0; this.coil = mesh(coilGeo(colA))
    this.off = offset; this.lag = V(); this.throwT = 1; scene.add(this.tube, this.tail)
    this.tube.visible = this.tail.visible = false; this.tied = V(NaN); this.dir = V(); this.dirNow = V()
  }
  /** The rope begins where it leaves the knot: drop the first KNOT metres and bend smoothly into the rest. */
  start(P) {
    const o = a.copy(P[0]).addScaledVector(this.dirNow, KNOT - 0.03); let j = 1; while (j < P.length - 2 && P[j].distanceTo(P[0]) < KNOT + 0.12) j++
    for (let i = 0; i < j; i++) P[i].lerpVectors(o, P[j], i / j)
  }
  /** s: { tie, stage:'carry'|'hang'|'climb'|'loose', edge, hand, chest, H, vel } */
  update(dt, t, s) {
    const T = this.tube, P = T.pts, n = T.n
    T.visible = !!s; this.knot.visible = this.coil.visible = this.tail.visible = !!s && s.stage !== 'loose'
    if (!s) { this.throwT = 0; this.tied.x = NaN; return }
    if (s.stage === 'carry') {
      const d = s.tie.distanceTo(s.hand), sag = clamp(1.6 - d * 0.1, 0.35, 1.2), fl = s.H + R + 0.006
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), w = Math.sin(u * Math.PI); P[i].lerpVectors(s.tie, s.hand, u); const y = P[i].y - w * sag, g = clamp(1 - (y - fl) * 5, 0, 1)
        P[i].y = smax(y, fl, 0.22); P[i].x += (Math.sin(u * 14 + this.off * 40) * 0.09 + Math.sin(u * 31 + this.off * 70) * 0.035 * g) * w
      }
      this.throwT = 0
    } else if (s.stage === 'loose') {
      const v = s.vel; for (let i = 0; i < n; i++) { const u = i / (n - 1); P[i].set(s.chest.x + Math.sin(t * 11 + u * 9) * 0.5 * u, s.chest.y + u * clamp(-v.y * 0.35, 0.4, 5.5), s.chest.z + Math.cos(t * 9 + u * 7) * 0.4 * u) }
    } else {
      this.throwT = Math.min(1, this.throwT + dt * 0.8)
      const ex = s.edge.x + this.off, e = a.set(ex, s.edge.y + (s.pad ? 0.08 : 0), -0.13), k1 = K1, k2 = K2
      for (let i = 0; i < k1; i++) { const u = i / (k1 - 1); P[i].lerpVectors(s.tie, e, u); P[i].y -= Math.sin(u * Math.PI) * (s.stage === 'climb' && s.taut ? 0.03 : 0.22) }
      for (let i = k1; i < k2; i++) { const u = (i - k1 + 1) / (k2 - k1), w = clamp((u - 0.3) / 0.7, 0, 1) * Math.PI / 2, zo = s.edge.z + (s.pad ? 0.175 : 0.14); P[i].set(ex, e.y - (1 - Math.cos(w)) * 0.12, u < 0.3 ? lerp(-0.13, zo - 0.12, u / 0.3) : zo - 0.12 + Math.sin(w) * 0.12) }   // flat over the coping, then round the lip
      const top = P[k2 - 1]
      let k3 = k2
      const from = b.copy(top)
      if (s.stage === 'climb') {
        k3 = K3; const slack = s.taut ? 0 : 0.35
        for (let i = k2; i < k3; i++) { const u = (i - k2 + 1) / (k3 - k2); P[i].lerpVectors(top, s.chest, u); P[i].x += this.off * 0.6 * Math.sin(u * Math.PI) + Math.sin(u * 40 + t * 30) * 0.006 * (s.vib || 0); P[i].z += Math.sin(u * Math.PI) * slack * Math.min(1, s.chest.distanceTo(top) * 0.12) }
        from.copy(s.chest)
        this.lag.x = damp(this.lag.x, s.vel.x * 0.55, 2.2, dt); this.lag.z = damp(this.lag.z, s.vel.z * 0.4, 2.2, dt)
      } else { this.lag.x = damp(this.lag.x, 0, 1, dt); this.lag.z = damp(this.lag.z, 0, 1, dt) }
      const drop = from.y * (this.throwT * this.throwT)
      for (let i = k3; i < n; i++) {
        const u = (i - k3 + 1) / (n - k3), y = from.y - drop * u
        P[i].set(from.x - this.lag.x * u * u * 1.6 + Math.sin(t * 0.8 + u * 5 + this.off * 9) * 0.28 * u + this.off * u * 1.2, Math.max(0.04, y), Math.max(0.14, from.z - this.lag.z * u + Math.sin(t * 0.6 + u * 4) * 0.12 * u + u * 0.25))
      }
    }
    if (s.stage !== 'loose') { this.gates[0].visible = !s.open; this.gates[1].visible = !!s.open; this.gates[1].rotation.x = -0.1 - this.ajar; this.dirNow.subVectors(P[3], P[0]).normalize(); this.start(P); this.anchor(s) }
    T.commit(R)
  }
  /** Knot follows the rope; the coil and the tail only move when the anchor or the direction does. */
  anchor(s) {
    const d = this.dirNow; this.knot.position.copy(s.tie); this.knot.quaternion.copy(Q.setFromUnitVectors(FWD, d))
    if (this.tied.distanceToSquared(s.tie) < 1e-4 && this.dir.dot(d) > 0.999) return
    this.tied.copy(s.tie); this.dir.copy(d)
    const H = s.H ?? s.edge.y - 1.02, sd = this.off < 0 ? -1 : 1, C = this.coil.position.set(s.tie.x + sd * 0.42, H + 0.004, s.tie.z + 0.74), W = this.tail.pts, n = W.length, x0 = s.tie.x + d.x * (KNOT - 0.03) + sd * KR, y0 = s.tie.y + d.y * (KNOT - 0.03) - 0.012, z0 = s.tie.z + d.z * (KNOT - 0.03)
    this.coil.rotation.y = sd * 0.7
    // down from the knot, one lazy bend on the floor, into the coil
    for (let i = 0; i < n; i++) { const u = i / (n - 1), f = u * u * (3 - 2 * u), k = 1 - u, y = y0 * k * k * k + (H + 0.03) * (1 - k * k * k); W[i].set(lerp(x0, C.x - sd * 0.12, f) + sd * 0.05 * Math.sin(u * 6), Math.max(H + 0.032, y - Math.sin(u * Math.PI) * 0.25 * (y0 - H)), lerp(z0, C.z + 0.13, u) + 0.07 * Math.sin(u * Math.PI)) }
    this.tail.commit(R)
  }
  dispose() { for (const o of [this.tube, this.tail, this.knot, this.coil]) o.removeFromParent() }
}
