import * as THREE from 'three'
import { M, mixM, shadeM, smin, smax, ell, caps, rboxd, bump, net, tube, from, ball, rbox, put, lathe, solid, curve, KNIT, strip } from './character-geo.js'
import { STEEL, DARK, BRASS, RUBBER, carabiner } from './character-body.js'
import { lerp, smooth, TAU } from '../core/util.js'

const { sin, cos, abs, hypot, PI, max, min } = Math
/** Distance from the hand to the working edge, per tool. The simulation relies on these. */
export const TIP = { sponge: 0.42, squeegee: 0.39, jet: 1.1, roller: 0.97 }
const zcyl = (r0, r1, z0, z1, m, seg = 14) => from(new THREE.CylinderGeometry(r1, r0, z1 - z0, seg).rotateX(PI / 2).translate(0, 0, (z0 + z1) / 2), m)
const xcyl = (r0, r1, x0, x1, y, z, m, seg = 16) => from(new THREE.CylinderGeometry(r0, r1, x1 - x0, seg).rotateZ(PI / 2).translate((x0 + x1) / 2, y, z), m)
/** Ergonomic rubber grip with finger rings. */
const grip = (z0, z1, r, m) => { const g = zcyl(r, r, z0, z1, m, 14), out = [g]; for (let z = z0 + 0.012; z < z1; z += 0.0165) out.push(from(new THREE.TorusGeometry(r, 0.0042, 5, 14).translate(0, 0, z), m)); out.push(from(new THREE.TorusGeometry(r + 0.002, 0.0075, 7, 16).translate(0, 0, z0), m), from(new THREE.TorusGeometry(r + 0.002, 0.0065, 7, 16).translate(0, 0, z1), m)); return out }
const bolt = (x, y, z, ax = 'z', r = 0.008) => { const g = new THREE.CylinderGeometry(r, r, 0.008, 6); if (ax === 'z') g.rotateX(PI / 2); if (ax === 'x') g.rotateZ(PI / 2); return from(g.translate(x, y, z), STEEL) }

/** Tools point along +z from the hand; the wall is at z = TIP. */
export function tools(o) {
  const YEL = M(0xd99a12, 0.35), RED = M(0xc23a2c, 0.38), BLU = M(0x2a86b0, 0.38), GR = M(0x35333d, 0.6), ALU = M(0xb6bcc6, 0.3, 0.75)
  const out = {}
  // ---- window washer: T-bar with a fluffy soapy sleeve
  const sleeve = (x, y, z) => rboxd(x, y, z, 0, 0, 0.382, 0.25, 0.062, 0.04, 0.038) + 0.0075 * sin(x * 88 + y * 40) * sin(y * 95 + z * 60) * sin(z * 90 + x * 30) + 0.003 * sin(x * 190) * sin(y * 170 + z * 120)
  const suds = (x, y, z) => { let d = 9; for (const [a, b, c, r] of [[-0.19, 0.055, 0.4, 0.032], [-0.14, 0.07, 0.385, 0.024], [-0.05, 0.066, 0.4, 0.03], [0.03, 0.072, 0.39, 0.036], [0.085, 0.062, 0.4, 0.024], [0.19, 0.06, 0.395, 0.034], [0.235, 0.02, 0.4, 0.024], [-0.24, 0.0, 0.4, 0.028], [-0.1, -0.06, 0.4, 0.022], [0.12, -0.062, 0.4, 0.026]]) d = smin(d, hypot(x - a, y - b, z - c) - r, 0.012); return d }
  out.sponge = solid([zcyl(0.0155, 0.0155, -0.02, 0.3, ALU), grip(-0.13, 0.055, 0.02, M(0xc8871a, 0.6)), ball(0.023, GR, 0, 0, -0.135, 1, 1, 0.7, 12), zcyl(0.022, 0.03, 0.27, 0.315, BLU), rbox(0.2, 0.036, 0.034, BLU, 0, 0, 0.33, 0.012), rbox(0.44, 0.024, 0.026, shadeM(BLU, 0.8), 0, 0, 0.342, 0.01), bolt(0, 0.02, 0.328, 'y'), [-1, 1].map((s) => rbox(0.03, 0.05, 0.02, GR, s * 0.17, 0, 0.342, 0.006)), net(sleeve, [-0.29, -0.09, 0.32], [0.29, 0.09, 0.45], 0.0115, (x, y, z) => { const v = 0.84 + 0.22 * abs(sin(x * 60 + z * 40) * sin(y * 66)); return abs(abs(x) - 0.19) < 0.013 ? shadeM(M(0x3f8fc0, 0.9, 0, 1), v) : shadeM(M(0xcfc8b4, 0.92, 0, 1), v) }), net(suds, [-0.29, -0.1, 0.34], [0.29, 0.125, 0.45], 0.011, M(0xdde1e4, 0.42))])
  // ---- squeegee: brass channel, rubber blade, swivel head
  out.squeegee = solid([zcyl(0.015, 0.015, 0.03, 0.28, ALU), grip(-0.13, 0.065, 0.021, GR), ball(0.023, RED, 0, 0, -0.135, 1, 1, 0.7, 12), zcyl(0.026, 0.019, 0.07, 0.11, RED), zcyl(0.02, 0.026, 0.255, 0.3, RED), rbox(0.075, 0.03, 0.05, RED, 0, 0, 0.312, 0.01), rbox(0.15, 0.016, 0.034, STEEL, 0, 0.006, 0.325, 0.005), bolt(-0.05, 0.017, 0.322, 'y'), bolt(0.05, 0.017, 0.322, 'y'), rbox(0.92, 0.028, 0.026, BRASS, 0, 0, 0.334, 0.008), rbox(0.92, 0.012, 0.02, shadeM(BRASS, 0.8), 0, 0.013, 0.345, 0.004), rbox(0.935, 0.009, 0.05, RUBBER, 0, -0.002, 0.367, 0.003), [-1, 1].map((s) => rbox(0.02, 0.036, 0.036, GR, s * 0.462, 0, 0.334, 0.007))])
  // ---- pressure lance: gun body, trigger, guard, valve, insulated tube, brass nozzle
  const body = (x, y, z) => { let d = rboxd(x, y, z, 0, 0.004, 0.06, 0.03, 0.038, 0.15, 0.022); d = smin(d, caps(x, y, z, 0, -0.02, -0.055, 0, -0.17, -0.095, 0.0265, 0.025), 0.03); d = smin(d, caps(x, y, z, 0, 0.0, 0.18, 0, 0.0, 0.25, 0.028, 0.022), 0.02); return d }
  out.jet = solid([net(body, [-0.06, -0.21, -0.16], [0.06, 0.06, 0.3], 0.0115, (x, y, z) => (y < -0.05 || (abs(x) > 0.024 && y < 0.02 && z > -0.04 && z < 0.15) ? GR : z > 0.195 ? GR : YEL)), tube([[0, -0.035, 0.045], [0, -0.075, 0.05], [0, -0.115, 0.028]], 0.0085, RED, { n: 9, sides: 7, flat: 1.6 }), tube([[0, -0.03, 0.115], [0, -0.1, 0.105], [0, -0.165, 0.04], [0, -0.18, -0.07]], 0.0075, GR, { n: 16, sides: 7 }), zcyl(0.0135, 0.0135, 0.24, 1.0, STEEL), zcyl(0.024, 0.024, 0.4, 0.62, GR, 16), [0.42, 0.45, 0.48, 0.51, 0.54, 0.57, 0.6].map((z) => from(new THREE.TorusGeometry(0.024, 0.005, 5, 16).translate(0, 0, z), GR)), zcyl(0.019, 0.019, 0.985, 1.02, BRASS, 6), zcyl(0.022, 0.017, 1.015, 1.055, RED, 14), zcyl(0.012, 0.019, 1.05, 1.095, BRASS, 14), xcyl(0.012, 0.012, 0.03, 0.055, 0.01, 0.13, BRASS, 10), rbox(0.012, 0.05, 0.02, RED, 0.057, 0.02, 0.13, 0.005), bolt(-0.032, 0.012, 0.13, 'x', 0.01), bolt(-0.032, 0.008, -0.05, 'x', 0.008), put(from(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8), BRASS), 0, -0.19, -0.099, 0.26), put(rbox(0.004, 0.034, 0.1, M(0xdad0b0, 0.5), 0, 0, 0, 0.002), -0.0305, 0.012, 0.06), put(rbox(0.004, 0.034, 0.1, M(0xdad0b0, 0.5), 0, 0, 0, 0.002), 0.0305, 0.012, 0.06)])
  // ---- roller on a pole: wire cage, fluffy sleeve, dried drips of every colour he ever used
  const fl = (x, y, z) => { const r = hypot(y, z - 0.87); return smax(r - 0.098, abs(x) - 0.455, 0.018) + 0.005 * sin(x * 110 + y * 60) * sin(y * 100 + z * 70) * sin(z * 95 + x * 20) }
  const drip = (x, y, z, r, c) => ball(r, M(c, 0.4), x, y, z, 1, 0.55, 1.7, 9)
  out.roller = solid([zcyl(0.0165, 0.0165, -0.02, 0.62, M(0xb98144, 0.6)), grip(-0.13, 0.055, 0.021, GR), ball(0.025, RED, 0, 0, -0.135, 1, 1, 0.7, 12), zcyl(0.0225, 0.0225, 0.54, 0.585, STEEL), zcyl(0.021, 0.028, 0.585, 0.64, RED), tube([[0, 0, 0.63], [0, 0, 0.69], [0.03, 0, 0.72], [0.3, 0, 0.72], [0.47, 0, 0.72], [0.505, 0, 0.75], [0.505, 0, 0.84], [0.49, 0, 0.87], [0.44, 0, 0.87]], 0.0085, STEEL, { n: 46, sides: 8 }), xcyl(0.036, 0.036, 0.44, 0.475, 0, 0.87, RED, 18), xcyl(0.036, 0.036, -0.475, -0.445, 0, 0.87, RED, 18), xcyl(0.013, 0.013, -0.49, -0.47, 0, 0.87, STEEL, 10), net(fl, [-0.49, -0.12, 0.74], [0.49, 0.12, 1.0], 0.0155, (x, y, z) => shadeM(M(0xcfc4a8, 0.92, 0, 1), 0.84 + 0.24 * abs(sin(x * 61 + z * 30) * sin(y * 70 + z * 50)))), drip(0.01, 0.014, 0.5, 0.012, 0xc9412f), drip(-0.009, 0.013, 0.44, 0.009, 0xc9412f), drip(0.012, 0.01, 0.34, 0.01, 0x2a86b0), drip(-0.012, 0.012, 0.25, 0.012, 0xd99a12), drip(0.004, 0.018, 0.61, 0.013, 0x3b8f5a), drip(0.2, 0.007, 0.72, 0.01, 0xd99a12), drip(0.34, 0.007, 0.72, 0.011, 0x2a86b0)])
  return out
}

/** Descender, ascender handle and lanyard on the chest: shown once the climber is on the rope. Torso space, rope passes (0, y, 0.36). */
export function gear(o) {
  const RED = M(0xc23a2c, 0.35), YEL = M(0xd99a12, 0.32), GR = M(0x35333d, 0.5), BLU = M(0x2a86b0, 0.35)
  const plate = (x, y, z) => { let d = smin(rboxd(x, y, z, 0.004, 0.135, 0.355, 0.045, 0.07, 0.03, 0.022), ell(x, y, z, 0.03, 0.17, 0.355, 0.045, 0.045, 0.028), 0.03); return smax(d, -(hypot(x, z - 0.355) - 0.015), 0.006) }
  return solid([net(plate, [-0.07, 0.04, 0.3], [0.1, 0.24, 0.41], 0.0095, (x, y, z) => (abs(z - 0.355) < 0.006 ? GR : YEL)), bolt(0.03, 0.172, 0.386, 'z', 0.015), bolt(-0.018, 0.1, 0.386, 'z', 0.01), tube([[0.035, 0.115, 0.385], [0.06, 0.09, 0.395], [0.105, 0.06, 0.4], [0.125, 0.05, 0.4]], (t) => 0.0125 + 0.003 * sin(t * PI), RED, { n: 12, sides: 9 }),
    carabiner(STEEL).map((g) => put(g, 0, 0.075, 0.325, 0.5, 1.57, 0, 1.0)), tube([[0, 0.03, 0.27], [0, 0.02, 0.31], [0, 0.045, 0.325], [0, 0.06, 0.3]], 0.0085, M(o.webbing, 0.7, 0, 0.5), { n: 12, sides: 7, closed: true }),
    // back-up device on the second rope
    rbox(0.05, 0.085, 0.04, BLU, 0.1, 0.345, 0.345, 0.012), rbox(0.054, 0.02, 0.044, GR, 0.1, 0.375, 0.345, 0.006), bolt(0.1, 0.34, 0.369, 'z', 0.011), tube([[0.092, 0.305, 0.34], [0.075, 0.27, 0.335], [0.045, 0.262, 0.305], [0.01, 0.295, 0.275]], 0.0095, M(o.webbing, 0.7, 0, 0.5), { n: 14, sides: 7, flat: 0.6 })])
}

/** Rope coils carried over the shoulder on the way to the anchors. Torso space. */
export function coil() {
  const out = [], loop = (r, k, c, i) => tube(Array.from({ length: 12 }, (_, q) => { const a = q / 12 * TAU, x = cos(a) * r * 0.86, y = sin(a) * r * 1.22; return [x, y, 0.012 * sin(a * 3 + i * 2) + k] }), 0.0165, c, { n: 48, sides: 7, closed: true })
  const A = M(0xd2572c, 0.75, 0, 0.7), Bl = M(0x2f77c2, 0.75, 0, 0.7)
  for (let i = 0; i < 9; i++) out.push(put(loop(0.238 + 0.022 * ((i * 5) % 4) / 3, (i - 4) * 0.0145, i % 9 < 5 ? shadeM(A, 0.86 + 0.07 * (i % 4)) : shadeM(Bl, 0.86 + 0.07 * (i % 4)), i), 0.03, 0.2, -0.33, -0.1, 0.06 * sin(i * 3), 0.5 + 0.04 * sin(i * 5)))
  for (const [a, c] of [[0.95, 0], [1.02, 1], [-2.1, 0]]) out.push(put(tube([[0, -0.03, -0.075], [0, 0.03, -0.075], [0, 0.036, 0], [0, 0.03, 0.075], [0, -0.03, 0.075], [0, -0.036, 0]], 0.0125, c ? A : M(0xc9b98e, 0.75, 0, 0.7), { n: 20, sides: 6, closed: true }), 0.03 + cos(a + 0.5) * 0.215, 0.2 + sin(a + 0.5) * 0.3, -0.33, 0, 0, a + 0.9))
  return solid(out)
}
