import * as THREE from 'three'
import { Geo, kitMaterial, batch, dataTex, setPal, eye } from './street-kit.js'
import { clamp, damp, dampAngle, smooth, lerp, TAU } from '../core/util.js'

// The public. ~28 characters built from parts (palette slots: 1 skin, 2 hair, 3 top, 4 bottom, 5 accent, 6 shoes, 7 second accent),
// skinned in the vertex shader: IK legs that never slide, three-joint arms, a head that looks where the person looks.
const SKIN = -1, HAIR = -2, TOP = -3, BOT = -4, ACC = -5, SHOE = -6, ACC2 = -7
const B = { TORSO: 0, HEAD: 1, EYE: 2, PUP: 3, MOUTH: 4, SMILE: 5, ARML: 6, ARMR: 7, HOLDL: 8, HOLDR: 9, PHONE: 10, LEGL: 11, LEGR: 12, PELVIS: 13, SKIRT: 14, RIGID: 15, WHEEL: 16, LEASH: 17, DLEG: 18, DTAIL: 19, DHEAD: 20, CRANK: 21, SWAY: 22 }
const W = 10            // texels of animation per person
const HIP = 0.735, ANK = 0.085, HX = 0.095, THIGH = 0.335, SHIN = 0.335, NECK = 1.19, SHY = 1.09, UP = 0.235, FORE = 0.225, HR = 0.235, HY = NECK + 0.215
const KNEE = HIP - THIGH

const RIG = `
  void kTorso(inout vec3 p, inout vec3 n, float k, int id){
    vec4 b = D(4); p.y -= ${HIP}; RX(p, -b.y * k); RX(n, -b.y * k); RZ(p, b.z * k); RZ(n, b.z * k); RY(p, b.w * k); RY(n, b.w * k); p.y += ${HIP} + b.x; p.z += D(8).w;
  }
  void kArm(inout vec3 p, inout vec3 n, float w, float s, vec4 a, int id){
    vec3 o = vec3(s * D(6).x, D(6).y, 0.); p -= o; float up = D(6).z;
    vec3 q = p + vec3(0., up, 0.), m = n; RX(q, a.w); RX(m, a.w); q.y -= up; p = mix(p, q, w); n = mix(n, m, w);
    RY(p, a.z * s); RY(n, a.z * s); RX(p, a.x); RX(n, a.x); RZ(p, a.y * s); RZ(n, a.y * s); p += o; kTorso(p, n, 1., id);
  }
  vec3 kHand(float s, vec4 a, int id){ vec3 p = vec3(s * D(6).x, D(6).y - D(6).z - ${FORE} - .03, 0.), n = vec3(0., 1., 0.); kArm(p, n, 1., s, a, id); return p; }
  vec2 kKnee(vec4 f, out float a1, out float a2, int id){
    vec2 h = vec2(${HIP} + D(4).x, D(8).w), d = f.yx - h; const float l1 = ${THIGH}, l2 = ${SHIN}; float L = clamp(length(d), .12, l1 + l2 - .0008);
    float a = atan(d.y, -d.x); a1 = a + acos(clamp((l1 * l1 + L * L - l2 * l2) / (2. * l1 * L), -1., 1.));
    vec2 k = h + l1 * vec2(-cos(a1), sin(a1)), e = h + normalize(d) * L - k; a2 = atan(e.y, -e.x); return k;
  }
  void kHead(inout vec3 p, inout vec3 n, int id){
    vec4 h = D(7); vec3 o = vec3(0., ${NECK}, 0.); p -= o;
    if (h.x > 0.) h.x *= 1. - .85 * max(smoothstep(.16, -.02, p.y) * smoothstep(.07, -.07, p.z), smoothstep(.1, -.1, p.y) * smoothstep(.2, .1, p.z));   // long hair keeps hanging when the head tilts back
    RX(p, h.x); RX(n, h.x); RZ(p, h.z); RZ(n, h.z); RY(p, h.y); RY(n, h.y); p += o; p.z += h.x * -.03; kTorso(p, n, 1., id);
  }
  void rig(inout vec3 p, inout vec3 n, int id){
    float b = aK.y; vec4 m8 = D(8), m9 = D(9);
    if (b < .5) kTorso(p, n, smoothstep(${HIP - 0.04}, ${HIP + 0.3}, p.y), id);
    else if (b < 5.5 || b > 21.5) {
      if (b > 1.5 && b < 3.5) { p.y = aP.y + (p.y - aP.y) * m8.x; if (b > 2.5) p.xy += m9.zw * .02; }
      else if (b > 3.5 && b < 4.5) p = aP.xyz + (p - aP.xyz) * D(7).w;
      else if (b > 4.5 && b < 5.5) p = aP.xyz + (p - aP.xyz) * (1. - smoothstep(.1, .3, D(7).w));
      else if (b > 21.5) { vec3 o = aP.xyz; p -= o; float s = sin(m8.z * 6.5 + aP.w) * .22 * m9.x; RX(p, s - .1 * m9.x); RZ(p, s * .5); RX(p, -D(7).x * .8); p += o; }
      kHead(p, n, id);
    }
    else if (b < 7.5) kArm(p, n, aP.x, b < 6.5 ? -1. : 1., b < 6.5 ? D(0) : D(1), id);
    else if (b < 10.5) {
      vec3 h = b < 8.5 ? kHand(-1., D(0), id) : kHand(1., D(1), id);
      if (b > 9.5) { p *= m8.y; RX(p, D(7).x * .8); RX(n, D(7).x * .8); } else { float sw = sin(m8.z * 6.5) * .16 * m9.x * aP.x; RX(p, sw); RX(n, sw); }
      p += h;
    }
    else if (b < 12.5) {
      vec4 f = b < 11.5 ? D(2) : D(3); float a1, a2; vec2 k = kKnee(f, a1, a2, id);
      float sx = clamp((${HIP} - p.y) / ${HIP}, 0., 1.) * f.w;
      vec3 q1 = vec3(0., p.y - ${HIP}, p.z), q2 = vec3(0., p.y - ${KNEE}, p.z), q3 = vec3(0., p.y - ${ANK}, p.z), n1 = n, n2 = n, n3 = n;
      RX(q1, a1); RX(n1, a1); RX(q2, a2); RX(n2, a2); RX(q3, f.z); RX(n3, f.z);
      q1.yz += vec2(${HIP} + D(4).x, m8.w); q2.yz += k; q3.yz += f.yx;
      p.yz = mix(mix(q1, q2, aP.x), q3, aP.y).yz; n = normalize(mix(mix(n1, n2, aP.x), n3, aP.y)); p.x += sx;
    }
    else if (b < 14.5) {
      if (b > 13.5) {
        float a1, a2, c1, c2; kKnee(D(2), a1, a2, id); kKnee(D(3), c1, c2, id);
        float y = max(${HIP} - p.y, 0.), l = min(y, ${THIGH}), r = max(y - ${THIGH}, 0.), zl = sin(a1) * l + sin(a2) * r, zr = sin(c1) * l + sin(c2) * r, side = smoothstep(-.09, .09, p.x);
        float mx = max(max(zl, zr), 0.), mn = min(min(zl, zr), 0.), z = p.z > 0. ? mix(mx, mix(zl, zr, side), .45) : mix(mn, mix(zl, zr, side), .45);
        float fr = abs(p.z) / (abs(p.z) + .05); p.z += z * fr * aP.x + (zl + zr) * .5 * (1. - fr) * aP.x; p.y += (1. - cos(max(a1, c1))) * l * .8 * aP.x * step(0., p.z);
      }
      p.y += D(4).x; p.z += m8.w;
    }
    else if (b < 15.5) {}
    else if (b < 16.5) { vec3 o = vec3(0., aP.xy); p -= o; float a = -m8.z / aP.z; RX(p, a); RX(n, a); p += o; }
    else if (b < 17.5) { vec3 h = kHand(-1., D(0), id), e = vec3(-.42, .36, .95); p += mix(h, e, aP.x); p.y -= 4. * aP.x * (1. - aP.x) * .1; }
    else if (b < 18.5) { vec3 o = vec3(0., aP.xy); p -= o; float a = sin(m8.z * 13. + aP.z) * .6 * m9.x; RX(p, a); RX(n, a); p += o; }
    else if (b < 19.5) { p -= aP.xyz; RY(p, sin(uTime * 13.) * .45); p += aP.xyz; }
    else if (b < 20.5) { p -= aP.xyz; float a = sin(uTime * 1.7) * .12 + sin(m8.z * 13.) * .06 * m9.x; RX(p, a); RY(p, sin(uTime * .9) * .3); p += aP.xyz; }
    else { vec3 o = vec3(0., aP.xy); p -= o; RX(p, -m9.y); RX(n, -m9.y); p += o; }
  }`

// ---------------------------------------------------------------- modelling
const S = (n) => [-1, 1].map(n)
/** One character. See CAST below for the options. */
function person(o, q) {
  const g = new Geo(q), shX = (o.shX ?? 0.215) - 0.018, by = o.belly ?? 0.165, ch = o.chest ?? 0.178, hp = o.hip ?? 0.158, D = o.depth ?? 0.82, top = o.top ?? 'tee', bare = top === 'tank' || top === 'dress', short = o.sleeves === 'short' || bare
  // ---- head
  const H = { bone: B.HEAD, rough: 0.62 }, h = (x, y, z) => [x * HR, HY + y * HR, z * HR]
  g.ball(HR, [0, HY, 0], SKIN, { ...H, seg: 20, sc: [1, 1.03, 0.97] })
  g.cyl(0.07, 0.062, 0.12, [0, NECK, 0], SKIN, { seg: 9, bone: B.TORSO, k: 0.86 })
  const nose = o.nose ?? 1
  g.ball(0.05 * nose, h(0, -0.1, 0.99), SKIN, { ...H, seg: 9, sc: [o.noseW ?? 1, 0.95, 1.1], k: [1, 0.84, 0.78] })
  for (const s of [-1, 1]) {
    g.ball(0.045, h(s * 1.0, -0.06, -0.04), SKIN, { ...H, seg: 7, sc: [0.55, 1.15, 0.9], k: [1, 0.88, 0.84] })
    if (o.glasses !== 'sun') {
      const e = h(s * 0.36, 0.1, 0.84), pv = [...e, 0]
      g.ball(0.06, e, 0xf6f0e6, { ...H, bone: B.EYE, piv: pv, seg: 14, sc: [0.9, 1.2, 0.6], rough: 0.25 })
      g.ball(0.036, [e[0] - s * 0.007, e[1] - 0.003, e[2] + 0.021], 0x1f1826, { ...H, bone: B.PUP, piv: pv, seg: 11, sc: [0.9, 1.2, 0.55], rough: 0.2 })
      if (!o.fineOff) g.ball(0.0115, [e[0] + 0.008, e[1] + 0.017, e[2] + 0.0385], 0xffffff, { ...H, bone: B.PUP, piv: pv, seg: 5, fine: 1 })
      g.ball(0.0645, e, SKIN, { ...H, seg: 12, sc: [0.95, 1.2, 0.66], th: [0, o.lid ?? 0.72], rot: [0.12, 0, s * -0.12], k: [0.96, 0.88, 0.84] })
      if (o.lash) g.tube([[e[0] - s * 0.04, e[1] + 0.058, e[2] + 0.012], [e[0] + s * 0.004, e[1] + 0.071, e[2] + 0.024], [e[0] + s * 0.046, e[1] + 0.05, e[2] + 0.008], [e[0] + s * 0.066, e[1] + 0.026, e[2] - 0.004], [e[0] + s * 0.08, e[1] + 0.034, e[2] - 0.014]], 0.0085, 0x2b1d28, { ...H, len: 5, seg: 5, fine: 1 })
    }
    const br = o.brow ?? (o.lash ? -0.6 : -0.2), by2 = (o.hat === 'hard' ? 0.36 : 0.53) + (o.browUp ?? 0), k = o.gray ? 1 : 0.8
    g.tube([h(s * 0.17, by2 - br * 0.1, 0.93), h(s * 0.36, by2 + 0.06, 0.9), h(s * 0.56, by2 + br * 0.1 - 0.05, 0.79)], (t) => (o.browR ?? 0.016) * (1 - 0.35 * Math.abs(t - 0.4)), HAIR, { ...H, k, len: 5, seg: 6 })
    if (!o.beard) g.ball(0.05, h(s * 0.62, -0.24, 0.69), SKIN, { ...H, seg: 8, sc: [1, 0.72, 0.42], rot: [0, s * 0.72, 0], k: [1.04, 0.8, 0.75], fine: 1 })
  }
  // ---- mouth: a smile, and an O that opens in awe
  const mo = h(0, -0.47, 0.86), wm = o.smile ?? 1
  if (o.beard !== 'full') g.tube([h(-0.2 * wm, -0.42 + (o.sad ? -0.07 : 0.02), 0.85), h(0, -0.48 + (o.sad ? 0.05 : -0.02), 0.9), h(0.2 * wm, -0.42 + (o.sad ? -0.07 : 0.02), 0.85)], 0.0085, 0x9c4640, { ...H, bone: B.SMILE, piv: [...mo, 0], len: 6, seg: 5 })
  g.ball(0.06, mo, 0x5a1622, { ...H, bone: B.MOUTH, piv: [...mo, 0], seg: 10, sc: [0.82, 1.05, 0.42] }); g.ball(0.034, [mo[0], mo[1] - 0.026, mo[2] + 0.012], 0xe0606a, { ...H, bone: B.MOUTH, piv: [...mo, 0], seg: 7, sc: [1, 0.7, 0.4], fine: 1 })
  // ---- facial hair, glasses
  if (o.stache) for (const s of [-1, 1]) g.tube([h(s * 0.03, -0.3, 0.98), h(s * 0.24, -0.3, 0.93), h(s * 0.46, o.stache === 2 ? -0.14 : -0.42, 0.78)], (t) => 0.03 * (1 - 0.72 * t), HAIR, { ...H, len: 6, seg: 7 })
  if (o.beard) {
    const full = o.beard === 'full'
    g.rev([[0.02, -1.42], [0.5, -1.3], [0.86, -0.92], [1.03, -0.5], [1.05, -0.12], [0.98, 0.06]].map(([r, y]) => [r * HR * (full ? 1 : 0.97), y * HR * (full ? 1 : 0.78)]), 16, HAIR, { ...H, arc: [-1.75, 1.75], at: [0, HY + 0.02, 0.006], sc: [1.02, 1, 1.02], k: 0.92, wob: (a, y) => 1 + 0.035 * Math.sin(a * 7 + y * 30) - (y > -0.09 ? 0.16 * smooth(0.9, 0, Math.abs(a)) : 0) })
    g.tube([h(-0.2, -0.5, 1.02), h(0, -0.55, 1.06), h(0.2, -0.5, 1.02)], 0.011, 0x8a3038, { ...H, bone: B.SMILE, piv: [...mo, 0], len: 5, seg: 5 })
  }
  if (o.glasses) for (const s of [-1, 1]) {
    const c = h(s * 0.37, 0.09, 1.02)
    if (o.glasses === 'sun') g.ball(0.078, [c[0], c[1], c[2] - 0.012], 0x241c2c, { ...H, seg: 12, sc: [1.06, 0.86, 0.3], rot: [0, s * 0.22, 0], rough: 0.12 }); else g.torus(0.068, 0.0085, c, o.glassC ?? 0x2b2330, { ...H, seg: 16, tube: 5, rot: [0, s * 0.2, 0], rough: 0.35 })
    g.tube([[c[0] + s * 0.07, c[1], c[2] - 0.02], h(s * 1.02, 0.08, 0.1)], 0.008, o.glasses === 'sun' ? 0x241c2c : o.glassC ?? 0x2b2330, { ...H, seg: 4, fine: 1 }); if (s > 0) g.tube([h(-0.1, 0.12, 1.04), h(0.1, 0.12, 1.04)], 0.008, 0x2b2330, { ...H, seg: 4 })
  }
  hairdo(g, o, H, h); hat(g, o, H, h)

  // ---- torso
  const T = { bone: B.TORSO, rough: 0.86 }, coat = top === 'coat' || top === 'dress'
  const c0 = top === 'suit' || top === 'cardigan' ? TOP : TOP, prof = [[0.0, 0.635], [hp * 0.97, 0.642], [hp * 1.05, 0.69], [(hp + by) / 2 + 0.004, 0.79], [by, 0.86], [(by + ch) / 2 + 0.002, 0.95], [ch, 1.02], [ch * 0.98, 1.075], [ch * 0.82, 1.13], [0.085, 1.175], [0.066, 1.19]], cols = []
  if (top === 'stripes') for (let i = 0; i < 10; i++) cols[i] = i % 2 ? TOP : ACC
  if (top === 'hivis') { cols[3] = 0xf4f1c8; cols[5] = 0xf4f1c8 }
  if (o.wide) for (const p of prof) if (p[1] > 0.7 && p[1] < 1.0) p[0] += 0
  const tz = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const k = (y - prof[i - 1][1]) / (prof[i][1] - prof[i - 1][1]); return lerp(prof[i - 1][0], prof[i][0], k) * D } return 0.05 }
  g.rev(prof, 18, c0, { ...T, sc: [1, 1, D], cols: top === 'stripes' || top === 'hivis' ? cols : undefined, dark: 0.12 })
  if (!coat && top !== 'hoodie') { g.torus(hp * 1.05 + 0.004, 0.016, [0, 0.69, 0], o.legs === 'skirt' ? BOT : 0x33262a, { ...T, bone: B.PELVIS, seg: 18, rot: [Math.PI / 2, 0, 0], sc: [1, D, 1.2], rough: 0.5 }); g.box(0.045, 0.038, 0.02, [0, 0.69, hp * 1.05 * D + 0.016], 0xe0b84a, { ...T, bone: B.PELVIS, r: 0.008, metal: 1, rough: 0.35, fine: 1 }) }
  if (o.belly > 0.21) g.ball(0.02, [0, 0.8, tz(0.8)], SKIN, { ...T, seg: 6, k: 0.8, fine: 1, sc: [1, 1, 0.3] })
  const front = (y, w, hh, c, x = 0, ex = 0.006, e = {}) => g.box(w, hh, 0.014, [x, y, tz(y) + ex - Math.abs(x) * 0.18], c, { ...T, r: 0.006, ...e })
  if (top === 'suit') {
    g.tube([[0, 1.16, 0.07], [0, 1.09, tz(1.09) + 0.004], [0, 0.97, tz(0.97) + 0.002], [0, 0.88, tz(0.88) - 0.006]], (t) => 0.055 * (1 - t * 0.85), 0xfaf4e8, { ...T, len: 7, seg: 8, sc: [1, 1, 1] })
    g.tube([[0, 1.145, 0.092], [0, 1.06, tz(1.06) + 0.044], [0, 0.95, tz(0.95) + 0.03]], (t) => 0.014 + 0.016 * t, ACC, { ...T, len: 6, seg: 6 })
    for (const s of [-1, 1]) g.tube([[s * 0.075, 1.17, 0.02], [s * 0.082, 1.09, tz(1.09) - 0.006], [s * 0.05, 0.98, tz(0.98) + 0.004], [s * 0.012, 0.88, tz(0.88) + 0.004]], (t) => 0.026 * (1 - t * 0.6), TOP, { ...T, k: 0.84, len: 8, seg: 6 })
    for (const y of [0.83, 0.77]) g.ball(0.011, [0.012, y, tz(y) + 0.004], 0x2b2330, { ...T, seg: 6, fine: 1 }); front(1.03, 0.05, 0.02, 0xfaf4e8, 0.105, 0.012, { fine: 1 })
  } else if (top === 'coat' || top === 'cardigan' || top === 'jacket') {
    g.tube([[0, 1.15, 0.088], [0, 1.03, tz(1.03) + 0.003], [0, 0.86, tz(0.86) + 0.003], [0, 0.69, tz(0.69) + 0.002]], 0.009, TOP, { ...T, k: 0.62, len: 9, seg: 5, fine: 1 })
    if (top !== 'jacket') for (const y of [1.0, 0.9, 0.8]) for (const s of top === 'coat' ? [-1, 1] : [1]) g.ball(0.014, [s * 0.04 + (top === 'coat' ? 0 : -0.02), y, tz(y) + 0.004], top === 'coat' ? 0x4a3226 : 0xfaf0dc, { ...T, seg: 6, sc: [1, 1, 0.5], fine: 1 })
    for (const s of [-1, 1]) g.tube([[s * 0.02, 1.12, 0.12], [s * 0.085, 1.165, 0.06], [s * 0.06, 1.19, -0.06], [0, 1.195, -0.075]], 0.028, TOP, { ...T, k: 0.88, len: 7, seg: 6 })
    if (top !== 'coat') for (const s of [-1, 1]) g.box(0.085, 0.07, 0.016, [s * 0.09, 0.78, tz(0.78) - 0.012], TOP, { ...T, k: 0.84, r: 0.012, fine: 1, rot: [0, s * 0.45, 0] })
  } else if (top === 'hoodie') {
    g.torus(0.1, 0.045, [0, 1.17, -0.035], TOP, { ...T, k: 0.86, seg: 16, rot: [1.25, 0, 0], sc: [1, 1.1, 1.2] }); g.ball(0.1, [0, 1.13, -0.12], TOP, { ...T, k: 0.8, seg: 10, sc: [1, 0.95, 0.6] })
    g.box(0.21, 0.1, 0.03, [0, 0.8, tz(0.8) - 0.004], TOP, { ...T, k: 0.86, r: 0.014 }); for (const s of [-1, 1]) g.tube([[s * 0.035, 1.12, 0.125], [s * 0.042, 1.0, tz(1.0) + 0.012]], 0.0065, 0xfaf4e8, { ...T, seg: 4, fine: 1 })
    g.torus(hp + 0.002, 0.024, [0, 0.69, 0], TOP, { ...T, k: 0.84, bone: B.PELVIS, seg: 18, rot: [Math.PI / 2, 0, 0], sc: [1, D, 1.3] })
  } else g.torus(0.072, 0.014, [0, 1.17, 0.006], bare ? TOP : TOP, { ...T, k: 0.82, seg: 14, rot: [Math.PI / 2 + 0.12, 0, 0] })
  if (o.print) g.ball(0.052, [0, 0.99, tz(0.99) - 0.002], ACC, { ...T, seg: 10, sc: [1, 1, 0.16] })
  if (o.flowers) for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.72 + (i * 0.37 % 1) * 0.38, r = tz(y) / D; g.ball(0.024, [Math.sin(a) * r, y, Math.cos(a) * r * D], i % 3 ? ACC : 0xfff0d0, { ...T, seg: 5, sc: 0.8 }) }
  if (o.apron) { g.box(0.24, 0.42, 0.016, [0, 0.76, tz(0.8) + 0.012], ACC, { ...T, r: 0.03, bone: B.PELVIS }); g.torus(0.1, 0.009, [0, 1.09, 0.05], ACC, { ...T, seg: 12, rot: [0.5, 0, 0] }) }
  if (o.scarf) { g.torus(0.095, 0.038, [0, 1.165, 0.01], ACC, { ...T, seg: 14, rot: [Math.PI / 2 + 0.15, 0, 0], wob: 1 }); g.tube([[0.05, 1.15, 0.12], [0.075, 1.05, tz(1.05) + 0.03], [0.08, 0.88, tz(0.88) + 0.025]], 0.03, ACC, { ...T, len: 6, seg: 6, sc: [1, 1, 1] }) }
  if (o.camera) { g.tube([[-0.1, 1.16, 0], [-0.11, 1.05, 0.13], [0, 0.93, tz(0.93) + 0.03]], 0.008, 0x3a2a26, { ...T, len: 7, seg: 4 }); g.tube([[0.1, 1.16, 0], [0.11, 1.05, 0.13], [0, 0.93, tz(0.93) + 0.03]], 0.008, 0x3a2a26, { ...T, len: 7, seg: 4 }); g.box(0.12, 0.085, 0.06, [0, 0.92, tz(0.92) + 0.03], 0x2f2a33, { ...T, r: 0.015 }); g.cyl(0.032, 0.028, 0.05, [0, 0.92, tz(0.92) + 0.075], 0x4a4650, { ...T, seg: 12, rot: [Math.PI / 2, 0, 0], rough: 0.25 }) }

  // ---- arms
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const bone = i ? B.ARMR : B.ARML, x = s * shX, r0 = o.armR ?? 0.062, wE = (y) => smooth(0.055, -0.055, y - (SHY - UP)), piv = (_x, y) => [wE(y), 0, 0, 0], A = { ...T, bone, piv }
    const wy = SHY - UP - FORE, sl = short ? SHY - (bare ? 0.02 : 0.17) : wy + 0.03
    if (!bare) { g.tube([[x * 0.93, SHY + 0.012, 0], [x, SHY - 0.06, 0], [x, (SHY + sl) / 2, 0], [x, sl, 0]], (t) => r0 * (1.12 - 0.22 * t) * (short ? 1.12 : 1), TOP, { ...A, len: short ? 5 : 11, seg: 9 }); g.torus(short ? r0 * 1.0 : r0 * 0.9, 0.011, [x, sl, 0], TOP, { ...A, k: 0.78, seg: 10, tube: 4, rot: [Math.PI / 2, 0, 0], fine: 1 }) }
    if (top === 'hivis') g.cyl(r0 * 1.09, r0 * 1.09, 0.04, [x, SHY - 0.13, 0], 0xf4f1c8, { ...A, seg: 9, open: 1 })
    if (short) g.tube([[x, SHY - (bare ? -0.01 : 0.05), 0], [x, SHY - UP, 0], [x, wy, 0]], (t) => r0 * (0.92 - 0.24 * t), SKIN, { ...A, len: 10, seg: 8 })
    const Hd = { ...A, piv: [1, 0, 0, 0], rough: 0.62 }, sk = o.gloves ? ACC : SKIN
    g.ball(0.053, [x, wy - 0.03, 0.004], sk, { ...Hd, seg: 9, sc: [0.72, 1.12, 1] }); g.ball(0.022, [x - s * 0.026, wy - 0.02, 0.036], sk, { ...Hd, seg: 6, sc: [1, 1.4, 1], fine: 1 })
    if (o.watch && !i) g.torus(0.047, 0.012, [x, wy + 0.022, 0], 0x2b2330, { ...Hd, seg: 10, tube: 4, rot: [Math.PI / 2, 0, 0], fine: 1 })
  }

  // ---- legs and shoes
  const kind = o.legs ?? 'trousers', skirt = kind === 'skirt' || coat, lr = o.legR ?? 0.083, hem = kind === 'shorts' ? 0.44 : skirt ? 0.62 : 0.125
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const x = s * (o.hx ?? HX), piv = (_x, y) => [smooth(KNEE + 0.06, KNEE - 0.06, y), 0, 0, 0], L = { bone: i ? B.LEGR : B.LEGL, piv, rough: 0.88 }
    const legC = o.tights ?? SKIN
    if (kind !== 'trousers' || skirt) g.tube([[x, HIP, 0], [x, 0.42, 0], [x, 0.24, -0.008], [x, 0.1, 0]], (t) => lerp(0.07, 0.044, t) * (o.calf ?? 1), kind === 'trousers' && coat && top === 'coat' ? BOT : legC, { ...L, len: 10, seg: 8, rough: 0.65 })
    if (!skirt) { g.tube([[x * 0.92, HIP + 0.015, 0], [x, (HIP + hem) / 2 + 0.04, 0], [x, hem, 0]], (t) => lr * lerp(1.12, kind === 'shorts' ? 1.02 : o.flare ?? 0.82, t), BOT, { ...L, len: kind === 'shorts' ? 6 : 12, seg: 10, cap: 0.3 }); if (kind === 'trousers') g.torus(lr * (o.flare ?? 0.82) * 0.97, 0.011, [x, hem + 0.008, 0], BOT, { ...L, k: 0.78, seg: 10, tube: 4, rot: [Math.PI / 2, 0, 0], fine: 1 }) }
    if (kind === 'shorts' || o.socks) g.cyl(0.058 * (o.calf ?? 1), 0.056, 0.1, [x, 0.15, -0.004], o.socks ?? 0xf6f0e4, { ...L, seg: 9, open: 1 })
    const F = { bone: L.bone, piv: [1, 1, 0, 0], rough: 0.5 }, bt = o.shoe === 'boot', he = o.shoe === 'heel'
    g.ball(0.066, [x, 0.062, 0.045], SHOE, { ...F, seg: 11, sc: [0.94, 0.72, 1.62] }); g.ball(0.055, [x, 0.08, -0.01], SHOE, { ...F, seg: 9, sc: [0.98, 0.95, 1.05] })
    if (bt) g.can(0.062, 0.066, 0.14, [x, 0.15, -0.004], SHOE, { ...F, seg: 10 })
    g.can(0.062, 0.064, he ? 0.02 : 0.032, [x, he ? 0.012 : 0.018, 0.035], o.sole ?? 0xe6dccb, { ...F, seg: 14, b: 0.008, sc: [0.98, 1, 1.82] }); if (!bt && !he) for (const z of [0.05, 0.08]) g.box(0.06, 0.008, 0.01, [x, 0.108 - (z - 0.05) * 0.5, z], 0xfaf4e8, { ...F, r: 0, fine: 1 })
  }
  if (!skirt) g.ball(hp * 1.02, [0, 0.69, 0], BOT, { bone: B.PELVIS, seg: 14, sc: [1, 0.62, D], rough: 0.88 })
  if (skirt) {
    const lo = o.hem ?? (kind === 'long' ? 0.2 : 0.42), fl = o.flareS ?? 0.09, cc = coat ? TOP : BOT, wv = (a) => 1 + 0.05 * Math.sin(a * 9)
    g.rev([[hp + fl - 0.018, lo + 0.004], [hp + fl, lo], [hp + fl * 0.75, lerp(lo, 0.74, 0.3)], [hp + fl * 0.35, lerp(lo, 0.74, 0.65)], [hp + 0.006, 0.73], [hp - 0.02, 0.77]], 22, cc, { bone: B.SKIRT, sc: [1, 1, D + 0.05], rough: 0.86, dark: 0.2, wob: (a, y) => 1 + (wv(a) - 1) * smooth(0.72, lo, y), piv: (_x, y) => [smooth(0.74, 0.5, y), 0, 0, 0] })
    if (top === 'dress' || o.belt) g.torus(hp + 0.012, 0.02, [0, 0.76, 0], ACC, { bone: B.PELVIS, seg: 18, rot: [Math.PI / 2, 0, 0], sc: [1, D + 0.03, 1.4], rough: 0.6 })
    if (o.dots) for (let i = 0; i < 30; i++) { const a = i * 2.4, y = lo + 0.03 + (i * 0.618 % 1) * (0.7 - lo), r = lerp(hp + fl, hp + 0.004, smooth(lo, 0.74, y)) * 0.99; g.ball(0.017, [Math.sin(a) * r, y, Math.cos(a) * r * (D + 0.05)], 0xfff6e4, { bone: B.SKIRT, seg: 5, piv: (_x, yy) => [smooth(0.74, 0.5, y), 0, 0, 0] }) }
  }
  extras(g, o, tz)
  return g
}

function hairdo(g, o, H, h) {
  const st = o.hair ?? 'short', cap = (k, a, t, e = {}) => g.ball(HR * k, [0, HY + 0.012, -0.008], HAIR, { ...H, seg: 18, th: [0, a], rot: [-t, 0, 0], rough: 0.7, ...e })
  if (st === 'none' || (o.hat && ['chef', 'helmet', 'hard'].includes(o.hat) && st === 'short')) { if (st !== 'none') g.rev([[HR * 0.96, -0.09], [HR * 1.06, -0.03], [HR * 1.06, 0.08]], 14, HAIR, { ...H, arc: [1.25, TAU - 1.25], at: [0, HY, -0.005] }); return }
  const covered = !!o.hat
  if (st === 'bald') { g.rev([[HR * 0.93, -0.1], [HR * 1.09, -0.07], [HR * 1.11, 0.0], [HR * 1.0, 0.045]], 16, HAIR, { ...H, arc: [1.2, TAU - 1.2], at: [0, HY, -0.005], wob: (a) => 1 + 0.03 * Math.sin(a * 11) }); return }
  if (st === 'afro') { g.ball(HR * 1.42, [0, HY + 0.1, -0.075], HAIR, { ...H, seg: 20, rough: 0.95, wob: (a, y) => 1 + 0.03 * Math.sin(a * 9 + y * 40) * Math.cos(y * 33) }); return }
  if (st === 'curly') { cap(1.06, 1.45, 0.5); for (let i = 0; i < 30; i++) { const a = i * 2.399, y = 1 - (i / 30) * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * r; if (z > 0.45 && y < 0.62) continue; g.ball(0.066 + (i % 3) * 0.008, h(Math.sin(a) * r * 1.03, y * 1.05 + 0.05, z * 1.02 - 0.06), HAIR, { ...H, seg: 7, k: 0.86 + (i % 4) * 0.07 }) } return }
  if (st === 'mohawk') { cap(1.03, 1.35, 0.42, { k: 0.6 }); for (let i = 0; i < 7; i++) { const a = -0.75 + i * 0.42; g.ball(0.085, [0, HY + Math.cos(a) * HR * 1.12, -Math.sin(a) * HR * 1.12], ACC, { ...H, seg: 7, sc: [0.42, 1.45, 0.85], rot: [-a, 0, 0] }) } return }
  if (st === 'spiky') { cap(1.05, 1.42, 0.5); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.25 + (i / 14) * 0.62, z = Math.cos(a) * r - 0.12, x = Math.sin(a) * r, y = Math.sqrt(Math.max(0, 1 - r * r)); if (z > 0.6) continue; g.tube([h(x, y, z), h(x * 1.32, y * 1.36 + 0.06, z * 1.25 + 0.12)], (t) => 0.055 * (1 - t * 0.92), HAIR, { ...H, seg: 6, k: 0.9 + (i % 3) * 0.08 }) } return }
  cap(1.075, 1.5, 0.52)
  for (const s of [-1, 1]) g.ball(0.05, h(s * 0.98, 0.1, 0.22), HAIR, { ...H, seg: 7, sc: [0.42, 1.25, 0.75] })
  if (!covered && (st === 'short' || st === 'quiff' || st === 'bun' || st === 'pony')) { const q = st === 'quiff' ? 1.45 : 1; for (const [x, y, z, r, sz] of [[-0.42, 0.72, 0.62, 0.085, 1], [0.02, 0.86, 0.62, 0.1 * q, 1.1], [0.42, 0.76, 0.56, 0.085, 1]]) g.ball(r, h(x, y, z), HAIR, { ...H, seg: 9, sc: [1.25, 0.62 * q, sz], rot: [-0.2, 0, -x * 0.5], k: 1.06 }) }
  if (st === 'bob' || st === 'long') {
    const lo = st === 'bob' ? -0.86 : -1.75, pr = [[0.86, lo], [1.07, lo + 0.1], [1.17, lo * 0.5], [1.13, -0.1], [1.07, 0.3], [0.9, 0.62]].map(([r, y]) => [r * HR, y * HR])
    g.rev(pr, 20, HAIR, { ...H, arc: [0.86, TAU - 0.86], at: [0, HY, -0.012], rough: 0.65, dark: 0.12, wob: (a) => 1 + 0.018 * Math.sin(a * 14) }); g.rev(pr.map(([r, y]) => [r * 0.93, y]).reverse(), 14, HAIR, { ...H, arc: [0.86, TAU - 0.86], at: [0, HY, -0.012], k: 0.55 })
    if (!covered) for (const s of [-1, 1]) g.tube([h(s * 0.06, 0.95, 0.42), h(s * 0.5, 0.72, 0.68), h(s * 0.86, 0.26, 0.52)], (t) => 0.055 * (1 - 0.4 * t), HAIR, { ...H, len: 6, seg: 7, k: 1.05 })
  }
  if (st === 'bun') { g.ball(0.105, h(0, 0.86, -0.72), HAIR, { ...H, seg: 11, sc: [1, 0.92, 1], k: 1.05 }); g.torus(0.06, 0.017, h(0, 0.66, -0.62), ACC, { ...H, seg: 10, tube: 4, rot: [-0.9 + Math.PI / 2, 0, 0], fine: 1 }) }
  if (st === 'pony') { const o0 = h(0, 0.42, -1.0); g.ball(0.036, o0, ACC, { ...H, seg: 7 }); g.tube([o0, h(0, 0.38, -1.42), h(0, -0.4, -1.62), h(0, -1.1, -1.4)], (t) => 0.062 * Math.sin(0.5 + t * 2.4), HAIR, { ...H, bone: B.SWAY, piv: [...o0, 0], len: 9, seg: 8 }) }
  if (st === 'pigtails') for (const s of [-1, 1]) { const o0 = h(s * 0.98, 0.25, -0.2); g.ball(0.034, o0, ACC, { ...H, seg: 7 }); g.tube([o0, h(s * 1.36, 0.12, -0.24), h(s * 1.46, -0.5, -0.2)], (t) => 0.055 * Math.sin(0.6 + t * 2.3), HAIR, { ...H, bone: B.SWAY, piv: [...o0, s], len: 7, seg: 7 }) }
}

function hat(g, o, H, h) {
  const c = o.hatC ?? ACC, up = (y, z = 0) => [0, HY + y * HR, z * HR], R = HR
  if (o.hat === 'cap') { g.ball(R * 1.12, up(0.06, -0.04), c, { ...H, seg: 18, th: [0, 1.38], rot: [-0.12, 0, 0] }); g.rev([[0, 0], [R * 1.14, 0], [R * 1.14, 0.016], [0, 0.02]], 14, c, { ...H, arc: [-1.05, 1.05], at: up(0.24, 0.42), sc: [0.9, 1, 1.05], rot: [0.16, 0, 0], k: 0.85 }); g.ball(0.018, up(1.16, -0.16), c, { ...H, seg: 6, k: 0.8, fine: 1 }) }
  else if (o.hat === 'beanie') { g.ball(R * 1.13, up(0.1, -0.05), c, { ...H, seg: 18, th: [0, 1.32], sc: [1, 1.12, 1], rot: [-0.16, 0, 0], rough: 0.95 }); g.torus(R * 1.09, 0.034, up(0.36, -0.09), c, { ...H, seg: 20, rot: [Math.PI / 2 - 0.16, 0, 0], sc: [1, 1, 1.25], k: 0.82, rough: 0.95 }); if (o.pom) g.ball(0.068, up(1.32, -0.24), 0xfff6e4, { ...H, seg: 9, rough: 1 }) }
  else if (o.hat === 'sunhat') { g.rev([[R * 2.0, -0.02], [R * 1.95, 0.0], [R * 1.05, 0.035], [R * 1.02, 0.14], [R * 0.82, 0.2], [0, 0.215]], 24, c, { ...H, at: up(0.42, -0.04), rot: [-0.12, 0, 0], wob: (a, y) => (y < 0.02 ? 1 + 0.03 * Math.sin(a * 3) : 1), rough: 0.9 }); g.rev([[0, -0.03], [R * 1.95, -0.026]].reverse(), 24, c, { ...H, at: up(0.42, -0.04), rot: [-0.12, 0, 0], k: 0.7 }); g.torus(R * 1.05, 0.02, up(0.62, -0.06), ACC2, { ...H, seg: 20, rot: [Math.PI / 2 - 0.12, 0, 0], sc: [1, 1, 1.5] }) }
  else if (o.hat === 'fedora') { g.rev([[0, -0.012], [R * 1.42, 0.004], [R * 1.4, 0.022], [R * 1.02, 0.014], [R * 0.98, 0.13], [R * 0.72, 0.185], [0, 0.155]], 22, c, { ...H, at: up(0.42, -0.04), rot: [-0.1, 0, 0], sc: [0.95, 1, 1.05] }); g.torus(R * 0.99, 0.022, up(0.56, -0.05), ACC2, { ...H, seg: 18, rot: [Math.PI / 2 - 0.1, 0, 0], sc: [0.96, 1.05, 1.5] }) }
  else if (o.hat === 'hard') { g.ball(R * 1.15, up(0.14, -0.04), c, { ...H, seg: 18, th: [0, 1.45], rough: 0.3 }); g.rev([[0, 0], [R * 1.42, 0], [R * 1.4, 0.02], [R * 1.1, 0.03]], 20, c, { ...H, at: up(0.22, 0.06), sc: [0.94, 1, 1.06], rough: 0.3 }); g.torus(R * 1.16, 0.02, up(0.14, -0.04), c, { ...H, seg: 14, arc: [0.35, Math.PI - 0.35], rot: [0, Math.PI / 2, 0], sc: [1, 1, 2], rough: 0.3 }) }
  else if (o.hat === 'chef') { g.cyl(R * 0.98, R * 1.04, 0.13, up(0.62, -0.05), 0xf8f4ea, { ...H, seg: 18, open: 1 }); g.ball(R * 1.28, up(1.3, -0.08), 0xf8f4ea, { ...H, seg: 18, sc: [1, 0.62, 1], wob: (a) => 1 + 0.06 * Math.sin(a * 8) }) }
  else if (o.hat === 'band') g.torus(R * 1.05, 0.026, up(0.42, -0.04), c, { ...H, seg: 20, rot: [Math.PI / 2 - 0.16, 0, 0], sc: [1, 1, 1.5], rough: 0.95 })
  else if (o.hat === 'beret') { g.ball(R * 1.2, up(0.72, -0.1), c, { ...H, seg: 18, sc: [1.06, 0.42, 1.06], rot: [-0.22, 0, 0.16], rough: 0.95 }); g.tube([up(1.1, -0.2), up(1.3, -0.22)], 0.012, c, { ...H, seg: 5, fine: 1 }) }
  else if (o.hat === 'flat') { g.ball(R * 1.17, up(0.36, 0), c, { ...H, seg: 18, th: [0, 1.5], sc: [1.02, 0.68, 1.1], rot: [0.1, 0, 0], rough: 0.95 }); g.rev([[0, 0], [R * 1.08, -0.01], [R * 1.08, 0.012], [0, 0.03]], 12, c, { ...H, arc: [-0.95, 0.95], at: up(0.36, 0.42), rot: [0.24, 0, 0], sc: [0.95, 1, 0.92], k: 0.85 }) }
  else if (o.hat === 'helmet') { g.ball(R * 1.16, up(0.16, -0.06), c, { ...H, seg: 18, th: [0, 1.42], sc: [0.95, 0.95, 1.16], rot: [-0.05, 0, 0], rough: 0.3 }); for (const x of [-0.5, 0, 0.5]) g.box(0.028, 0.03, 0.3, [x * R, HY + R * (1.23 - x * x * 0.55), -0.02], 0x2b2330, { ...H, r: 0.012 }); g.tube([h(-0.98, 0.2, 0.1), h(-0.5, -0.9, 0.35), h(0.5, -0.9, 0.35), h(0.98, 0.2, 0.1)], 0.009, 0x2b2330, { ...H, len: 10, seg: 4 }) }
  else if (o.hat === 'moto') { g.ball(R * 1.24, up(0.1, -0.04), c, { ...H, seg: 20, th: [0, 1.95], rot: [-0.3, 0, 0], rough: 0.25 }); g.rev([[R * 1.2, -0.05], [R * 1.27, 0.03], [R * 1.22, 0.11]], 16, 0x2b3a4a, { ...H, arc: [-1.15, 1.15], at: up(0.16, 0.02), rough: 0.1 }); g.torus(R * 1.25, 0.012, up(0.1, -0.04), 0xfff6e4, { ...H, seg: 14, arc: [0.2, 2.9], rot: [0, Math.PI / 2, 0], sc: [1, 1, 3] }) }
  else if (o.hat === 'phones' || o.phones) { g.torus(R * 1.13, 0.017, up(0.05, -0.05), 0x2b2330, { ...H, seg: 14, arc: [0, Math.PI], sc: [1, 1.05, 1.6] }); for (const s of [-1, 1]) g.can(0.07, 0.06, 0.05, h(s * 1.1, -0.02, -0.04), c, { ...H, seg: 12, rot: [0, 0, s * Math.PI / 2] }) }
}

function extras(g, o, tz) {
  const HL = { bone: B.HOLDL }, HRr = { bone: B.HOLDR }, RG = { bone: B.RIGID }
  // everybody owns a phone; it only shows while filming
  g.box(0.085, 0.165, 0.014, [-0.01, 0.07, 0.03], 0x2b2330, { bone: B.PHONE, r: 0.01, rough: 0.3 }); g.box(0.073, 0.145, 0.004, [-0.01, 0.07, 0.021], 0x8fd4f0, { bone: B.PHONE, r: 0, lamp: 5, k: 0.5 }); g.ball(0.011, [0.012, 0.13, 0.038], 0x6a6570, { bone: B.PHONE, seg: 6, fine: 1 })
  const it = o.hold
  if (it === 'cup') { g.cyl(0.028, 0.038, 0.11, [0, 0.045, 0.02], 0xfff6e4, { ...HL, seg: 11 }); g.cyl(0.036, 0.0375, 0.045, [0, 0.045, 0.02], 0xb07a4a, { ...HL, seg: 11, open: 1, sc: 1.04 }); g.can(0.042, 0.038, 0.02, [0, 0.107, 0.02], 0x4a3226, { ...HL, seg: 11 }) }
  if (it === 'phone') { g.box(0.08, 0.15, 0.014, [0, 0.055, 0.03], ACC2, { ...HL, r: 0.01, rough: 0.3, rot: [-0.7, 0, 0] }); g.box(0.068, 0.132, 0.004, [0, 0.063, 0.024], 0x9fdcf4, { ...HL, r: 0, rot: [-0.7, 0, 0], lamp: 5, k: 0.5 }) }
  if (it === 'brief') { g.box(0.09, 0.24, 0.34, [0, -0.2, 0], ACC2, { ...HL, r: 0.025, piv: [1, 0, 0, 0], rough: 0.45 }); g.torus(0.045, 0.012, [0, -0.065, 0], 0x33262a, { ...HL, seg: 10, arc: [0, Math.PI], rot: [0, Math.PI / 2, 0], piv: [1, 0, 0, 0] }); for (const z of [-0.09, 0.09]) g.box(0.1, 0.03, 0.03, [0, -0.13, z], 0xe0b84a, { ...HL, r: 0.006, piv: [1, 0, 0, 0], metal: 1, rough: 0.3, fine: 1 }) }
  if (it === 'bag') { g.box(0.11, 0.24, 0.24, [0, -0.29, 0], ACC2, { ...HL, r: 0.04, piv: [1, 0, 0, 0], rough: 0.6 }); g.box(0.12, 0.09, 0.25, [0, -0.2, 0], ACC2, { ...HL, r: 0.03, piv: [1, 0, 0, 0], k: 0.82 }); g.torus(0.09, 0.011, [0, -0.11, 0], ACC2, { ...HL, k: 0.7, seg: 12, arc: [0, Math.PI], rot: [0, Math.PI / 2, 0], sc: [1, 1.2, 1], piv: [1, 0, 0, 0] }) }
  if (it === 'shop') for (const [x, c] of [[0.02, ACC2], [-0.05, 0xfff0d8]]) { g.box(0.1, 0.27, 0.22, [x, -0.28, x], c, { ...HL, r: 0.006, piv: [1, 0, 0, 0] }); g.torus(0.045, 0.006, [x, -0.14, x], 0x5a4030, { ...HL, seg: 9, tube: 4, arc: [0, Math.PI], rot: [0, Math.PI / 2, 0], sc: [1, 2, 1], piv: [1, 0, 0, 0], fine: 1 }) }
  if (it === 'cone') { g.rev([[0, -0.07], [0.036, 0.06], [0, 0.062]], 10, 0xe0a052, { ...HL, at: [0, 0.03, 0.02] }); g.ball(0.05, [0, 0.12, 0.02], ACC2, { ...HL, seg: 10 }); g.ball(0.04, [0.005, 0.185, 0.02], 0xfff0d8, { ...HL, seg: 9 }); g.ball(0.013, [0.005, 0.228, 0.025], 0xe23b32, { ...HL, seg: 6 }) }
  if (it === 'dog?') return
  if (it === 'umbrella') {
    g.tube([[0, -0.08, 0.02], [0, 0.98, -0.02]], 0.0095, 0x4a3a40, { ...HL, seg: 6 }); g.torus(0.03, 0.01, [0, -0.09, 0.05], 0x8a5a34, { ...HL, seg: 8, tube: 4, arc: [Math.PI, TAU], rot: [0, Math.PI / 2, 0] })
    const n = 8; for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, C = i % 2 ? ACC : ACC2, f = (sg) => (u, v) => { const a = lerp(a0, a1, v / 4), t = (sg > 0 ? u : 5 - u) / 5, r = 0.66 * Math.sin(t * 1.25) / Math.sin(1.25), sc = 1 - 0.055 * Math.sin(v / 4 * Math.PI) * t * t; return [Math.sin(a) * r * sc, 0.98 - 0.3 * (1 - Math.cos(t * 1.25)) / (1 - Math.cos(1.25)) - (sg < 0 ? 0.006 : 0) + 0.02 * Math.sin(v / 4 * Math.PI) * t, Math.cos(a) * r * sc - 0.02] }; g.grid(5, 4, f(1), C, HL); if (g.q > 0.7) g.grid(5, 4, f(-1), C, { ...HL, k: 0.62 }) }
    g.ball(0.018, [0, 1.0, -0.02], 0x4a3a40, { ...HL, seg: 6, sc: [1, 2, 1] })
  }
  if (it === 'balloon') { g.tube([[0, 0, 0], [0.04, 0.4, -0.05], [-0.02, 0.8, -0.1]], 0.005, 0xfff6e4, { ...HL, len: 8, seg: 4 }); g.ball(0.2, [-0.02, 1.05, -0.1], ACC2, { ...HL, seg: 16, sc: [1, 1.18, 1], rough: 0.25 }); g.cyl(0.03, 0.004, 0.04, [-0.02, 0.81, -0.1], ACC2, { ...HL, seg: 7, k: 0.8 }) }
  if (it === 'flowers') { g.rev([[0.012, -0.12], [0.075, 0.1]], 10, 0xfff0d8, { ...HL, at: [0, 0.05, 0.03], rot: [0.25, 0, 0] }); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.028 * Math.sqrt(i); g.ball(0.033, [Math.sin(a) * r, 0.19 - r * 0.4, 0.08 + Math.cos(a) * r], [ACC2, 0xffd23d, 0xf27a9a, 0xfff0e0][i % 4], { ...HL, seg: 6 }) } for (let i = 0; i < 5; i++) { const a = i * 1.26; g.ball(0.04, [Math.sin(a) * 0.08, 0.14, 0.07 + Math.cos(a) * 0.08], 0x5a9a4a, { ...HL, seg: 5, sc: [0.6, 1.3, 0.6] }) } }
  if (it === 'cane') { g.tube([[0, 0.02, 0.02], [0, -0.58, 0.04]], 0.014, 0x7a4a2c, { ...HL, seg: 6 }); g.torus(0.035, 0.014, [0, 0.02, -0.015], 0x7a4a2c, { ...HL, seg: 8, tube: 5, arc: [0, Math.PI], rot: [0, Math.PI / 2, 0] }) }
  if (it === 'paper') { g.decal('newspaper', 0.3, 0.38, [0.22, 0.05, 0.1], { ...HL, rot: [0, Math.PI, 0] }); g.box(0.6, 0.38, 0.006, [0.22, 0.05, 0.11], 0xe4decf, { ...HL, r: 0 }); g.decal('newspaper', 0.6, 0.38, [0.22, 0.05, 0.12], { ...HL }) }
  if (it === 'tray') { g.can(0.15, 0.15, 0.014, [0, 0.05, 0.02], 0xd8dce2, { ...HL, seg: 16, metal: 1, rough: 0.3 }); for (const [x, z] of [[-0.05, 0], [0.06, 0.05]]) { g.cyl(0.026, 0.032, 0.06, [x, 0.09, z], 0xfff6e4, { ...HL, seg: 9 }); g.cyl(0.027, 0.027, 0.004, [x, 0.119, z], 0x5a3422, { ...HL, seg: 9 }) } }
  if (it === 'baguette') { const t = { bone: B.TORSO }; g.tube([[-0.2, 0.86, -0.28], [-0.27, 0.93, 0], [-0.2, 1.02, 0.36]], 0.04, 0xd89a4e, { ...t, len: 8, seg: 8 }); for (let i = 0; i < 4; i++) g.ball(0.022, [-0.235 + i * 0.01, 0.985 + i * 0.016, 0.06 + i * 0.075], 0xf4cf8e, { ...t, seg: 5, sc: [1, 0.5, 1.6], fine: 1 }) }
  if (it === 'shovel') { g.tube([[0, 0.25, -0.1], [0, -0.55, 0.32]], 0.017, 0xb07a4a, { ...HL, seg: 6 }); g.box(0.2, 0.25, 0.03, [0, -0.62, 0.38], 0x8a93a0, { ...HL, r: 0.012, rot: [-0.5, 0, 0], metal: 1, rough: 0.4 }) }

  if (o.back === 'pack') { const t = { bone: B.TORSO, rough: 0.85 }; g.box(0.27, 0.34, 0.16, [0, 0.97, -tz(0.95) - 0.07], ACC2, { ...t, r: 0.06, bev: 2 }); g.box(0.2, 0.15, 0.06, [0, 0.9, -tz(0.95) - 0.16], ACC2, { ...t, r: 0.025, k: 0.8 }); for (const s of [-1, 1]) g.tube([[s * 0.1, 1.13, -0.1], [s * 0.115, 1.155, 0.02], [s * 0.12, 1.03, tz(1.03) - 0.012], [s * 0.13, 0.86, tz(0.86) - 0.06], [s * 0.13, 0.82, -0.08]], 0.018, ACC2, { ...t, k: 0.75, len: 9, seg: 5 }); g.torus(0.028, 0.008, [0, 1.16, -tz(0.95) - 0.05], ACC2, { ...t, k: 0.7, seg: 8, fine: 1 }) }
  if (o.back === 'box') { const t = { bone: B.TORSO, rough: 0.6 }; g.box(0.44, 0.44, 0.4, [0, 1.06, -0.33], ACC2, { ...t, r: 0.04, bev: 2 }); g.box(0.45, 0.03, 0.41, [0, 1.17, -0.33], 0xfff6e4, { ...t, r: 0.01 }); g.decal('snail', 0.4, 0.2, [0, 1.03, -0.536], { ...t, rot: [0, Math.PI, 0] }) }
  if (o.back === 'side') { const t = { bone: B.TORSO, rough: 0.8 }; g.tube([[-0.13, 1.14, 0.03], [0.02, 0.95, tz(0.95) + 0.008], [0.2, 0.72, 0.06], [0.2, 0.72, -0.06], [0.02, 0.95, -tz(0.95) - 0.008], [-0.13, 1.14, -0.03]], 0.013, ACC2, { ...t, k: 0.8, len: 18, seg: 5 }); g.box(0.09, 0.21, 0.27, [0.225, 0.66, 0], ACC2, { ...t, bone: B.PELVIS, r: 0.03 }); g.box(0.1, 0.1, 0.28, [0.23, 0.72, 0], ACC2, { ...t, bone: B.PELVIS, r: 0.03, k: 0.82 }) }

  if (o.guitar) { const t = { bone: B.TORSO, rough: 0.4 }, a = 0.42; const p = (x, y, z = 0.235) => [0.02 + x * Math.cos(a) - y * Math.sin(a), 0.85 + x * Math.sin(a) + y * Math.cos(a), z]; g.can(0.15, 0.15, 0.09, p(-0.17, 0), 0xe0913a, { ...t, seg: 18, rot: [Math.PI / 2, 0, 0], b: 0.012 }); g.can(0.115, 0.115, 0.09, p(0.03, 0), 0xe0913a, { ...t, seg: 18, rot: [Math.PI / 2, 0, 0], b: 0.012 }); g.cyl(0.045, 0.045, 0.004, p(-0.05, 0, 0.282), 0x3a2018, { ...t, seg: 14, rot: [Math.PI / 2, 0, 0] }); g.box(0.52, 0.045, 0.03, p(0.36, 0, 0.27), 0x5a3422, { ...t, r: 0.008, rot: [0, 0, a] }); g.box(0.12, 0.07, 0.026, p(0.66, 0, 0.262), 0x3a2018, { ...t, r: 0.012, rot: [0, 0, a] }); g.box(0.7, 0.02, 0.004, p(0.2, 0, 0.289), 0xf6ead2, { ...t, r: 0, rot: [0, 0, a] }) }
  if (o.dog) dog(g, o.dog)
  if (o.trolley) { const w = { rough: 0.8 }, z = -0.4; g.box(0.34, 0.5, 0.27, [-0.3, 0.44, z - 0.12], ACC2, { ...RG, ...w, r: 0.05, bev: 2, rot: [-0.32, 0, 0] }); g.box(0.36, 0.13, 0.29, [-0.3, 0.68, z - 0.21], ACC2, { ...RG, ...w, r: 0.04, k: 0.8, rot: [-0.32, 0, 0] }); for (const i of [0, 1, 2, 3, 4, 5]) g.ball(0.026, [-0.4 + (i % 3) * 0.1, 0.34 + (i > 2 ? 0.14 : 0), z + 0.055 - (i > 2 ? 0.046 : 0)], 0xfff0d8, { ...RG, seg: 6, fine: 1 }); g.tube([[-0.3, 0.7, z - 0.1], [-0.27, 0.74, z + 0.14], [-0.24, 0.66, z + 0.3]], 0.015, 0x8a93a0, { ...RG, len: 6, seg: 5 }); for (const s of [-1, 1]) g.can(0.085, 0.085, 0.045, [-0.3 + s * 0.19, 0.085, z - 0.02], 0x2b2330, { bone: B.WHEEL, piv: [0.085, z - 0.02, 0.085, 0], seg: 12, rot: [0, 0, Math.PI / 2] }); g.tube([[-0.42, 0.62, z - 0.2], [-0.44, 0.86, z - 0.22]], 0.02, 0x4f9a55, { ...RG, seg: 5 }); for (const k of [0, 1, 2]) g.ball(0.05, [-0.44 + (k - 1) * 0.045, 0.88 + (k % 2) * 0.05, z - 0.22], 0x6db04a, { ...RG, seg: 6, sc: [0.6, 1.4, 0.6] }) }
  if (o.pram) pram(g)
  if (o.board) { g.box(0.2, 0.025, 0.72, [0, 0.105, 0], ACC2, { ...RG, r: 0.012, bev: 1 }); for (const s of [-1, 1]) g.box(0.2, 0.022, 0.13, [0, 0.128, s * 0.4], ACC2, { ...RG, r: 0.01, rot: [-s * 0.4, 0, 0] }); for (const z of [-0.23, 0.23]) for (const s of [-1, 1]) g.can(0.038, 0.038, 0.045, [s * 0.075, 0.04, z], 0xfff0d8, { bone: B.WHEEL, piv: [0.04, z, 0.038, 0], seg: 10, rot: [0, 0, Math.PI / 2] }) }
  if (o.bike) bike(g, o); if (o.scooter) scooter(g)
}

function dog(g, kind) {
  const x = -0.42, z = 0.72, D = { bone: B.RIGID, rough: 0.92 }, sau = kind === 'sausage', c = sau ? 0x8a4a2a : 0xf4e2c4, c2 = sau ? 0x5a2e1c : 0xfff6e8, L = sau ? 0.28 : 0.17, y = sau ? 0.18 : 0.24, r = sau ? 0.085 : 0.12
  g.tube([[x, y, z - L], [x, y + 0.012, z], [x, y + 0.015, z + L * 0.8]], (t) => r * (0.92 + 0.12 * Math.sin(t * 3.1)), c, { ...D, len: 8, seg: 10 })
  if (!sau) for (let i = 0; i < 16; i++) { const a = i * 2.4; g.ball(0.07, [x + Math.sin(a) * 0.1, y + 0.02 + Math.cos(a) * 0.09, z - L + (i / 16) * L * 2], c, { ...D, seg: 6, k: 0.93 + (i % 3) * 0.05, fine: 1 }) }
  for (const s of [-1, 1]) for (const [zz, ph] of [[z - L * 0.85, 0], [z + L * 0.72, Math.PI]]) { const py = y - 0.02, pv = [py, zz, ph + (s > 0 ? Math.PI : 0), 0]; g.tube([[x + s * 0.055, py, zz], [x + s * 0.058, 0.03, zz]], 0.027, c, { bone: B.DLEG, piv: pv, seg: 6 }); g.ball(0.034, [x + s * 0.058, 0.026, zz + 0.016], c2, { bone: B.DLEG, piv: pv, seg: 6, sc: [1, 0.7, 1.3] }) }
  const hy = y + (sau ? 0.15 : 0.2), hz = z + L + (sau ? 0.05 : 0.02), pv = [x, y + 0.04, z + L * 0.8, 0], Hh = { bone: B.DHEAD, piv: pv, rough: 0.9 }
  g.tube([[x, y + 0.02, z + L * 0.75], [x, hy, hz]], 0.062, c, { ...Hh, seg: 8 }); g.ball(0.088, [x, hy + 0.03, hz], c, { ...Hh, seg: 11, sc: [0.95, 0.95, 1.05] }); g.ball(0.05, [x, hy + 0.008, hz + (sau ? 0.11 : 0.085)], c, { ...Hh, seg: 9, sc: [0.9, 0.8, sau ? 1.75 : 1.2] }); g.ball(0.022, [x, hy + 0.024, hz + (sau ? 0.195 : 0.145)], 0x2b1d20, { ...Hh, seg: 7, rough: 0.2 })
  for (const s of [-1, 1]) { g.ball(0.02, [x + s * 0.043, hy + 0.055, hz + 0.074], 0x1f1826, { ...Hh, seg: 7, rough: 0.2 }); g.ball(0.052, [x + s * 0.085, hy + (sau ? -0.01 : 0.07), hz - 0.01], c2, { ...Hh, seg: 8, sc: [0.4, 1.35, 0.85], rot: [0, 0, s * 0.25], k: sau ? 1 : 0.86 }) }
  g.torus(0.068, 0.013, [x, y + (hy - y) * 0.5 + 0.02, (z + L * 0.75 + hz) / 2], 0xe23b32, { ...Hh, seg: 12, tube: 4, rot: [Math.PI / 2 - 0.5, 0, 0] })
  const tp = [x, y + 0.05, z - L - 0.03, 0]; g.tube([[x, y + 0.05, z - L - 0.03], [x, y + 0.13, z - L - 0.13], [x, y + 0.24, z - L - 0.13]], (t) => 0.022 * (1 - 0.6 * t), c, { bone: B.DTAIL, piv: tp, len: 6, seg: 6 })
  if (sau) g.box(0.19, 0.03, 0.22, [x, y + 0.085, z], 0x3aa6a0, { ...D, r: 0.014 })
  const n = 9; for (let i = 0; i < n; i++) g.emit([0, 0.007, 0, 0.007, -0.004, 0, -0.007, -0.004, 0, 0, 0.007, 0, 0.007, -0.004, 0, -0.007, -0.004, 0], [0, 1, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 1, 0, 0, -1, 0, 0], [0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0], 0xe23b32, { bone: B.LEASH, piv: (a, b, c3, k) => [(i + (k > 2 ? 1 : 0)) / n, 0, 0, 0] })
}

function pram(g) {
  const R = { bone: B.RIGID, rough: 0.7 }, z = 0.78
  g.ball(0.28, [0, 0.62, z], ACC2, { ...R, seg: 18, th: [Math.PI / 2, Math.PI], sc: [0.8, 0.9, 1.3] }); g.torus(0.28, 0.016, [0, 0.62, z], 0xfff6e4, { ...R, seg: 20, tube: 5, rot: [Math.PI / 2, 0, 0], sc: [0.8, 1.3, 1] })
  for (let i = 0; i < 4; i++) g.rev([[0.285, 0], [0.285 * 0.93, 0.105], [0.285 * 0.72, 0.2], [0.285 * 0.38, 0.262], [0, 0.285]], 8, i % 2 ? ACC2 : ACC, { ...R, arc: [0.35 + i * 0.6, 0.35 + (i + 1) * 0.6], at: [0, 0.62, z], rot: [0, 0, 0], sc: [0.8, 1.05, 1.3] })
  g.ball(0.2, [0, 0.62, z - 0.02], 0xfff0d8, { ...R, seg: 12, sc: [0.95, 0.5, 1.45] }); g.ball(0.085, [0, 0.72, z - 0.14], 0xf4cba6, { ...R, seg: 10 }); for (const s of [-1, 1]) g.ball(0.012, [s * 0.03, 0.74, z - 0.215], 0x1f1826, { ...R, seg: 5, fine: 1 }); g.ball(0.018, [0, 0.705, z - 0.225], 0x7fc4e8, { ...R, seg: 6, fine: 1 })
  for (const s of [-1, 1]) { g.tube([[s * 0.17, 0.42, z + 0.24], [s * 0.18, 0.2, z - 0.22]], 0.012, 0xd8dce2, { ...R, seg: 5, metal: 1, rough: 0.3 }); g.tube([[s * 0.17, 0.42, z - 0.24], [s * 0.18, 0.2, z + 0.22]], 0.012, 0xd8dce2, { ...R, seg: 5, metal: 1, rough: 0.3 }); g.tube([[s * 0.17, 0.58, z - 0.28], [s * 0.17, 0.86, 0.3]], 0.013, 0xd8dce2, { ...R, seg: 5, metal: 1, rough: 0.3 })
    for (const zz of [z - 0.24, z + 0.24]) { const p = { bone: B.WHEEL, piv: [0.15, zz, 0.15, 0] }; g.torus(0.132, 0.02, [s * 0.2, 0.15, zz], 0x2b2330, { ...p, seg: 16, tube: 5, rot: [0, Math.PI / 2, 0] }); g.can(0.026, 0.026, 0.05, [s * 0.2, 0.15, zz], 0xfff6e4, { ...p, seg: 8, rot: [0, 0, Math.PI / 2] }); for (let i = 0; i < 4; i++) g.box(0.008, 0.25, 0.01, [s * 0.2, 0.15, zz], 0xd8dce2, { ...p, r: 0, rot: [i * Math.PI / 4, 0, 0], fine: 1 }) } }
  g.tube([[-0.17, 0.86, 0.3], [0.17, 0.86, 0.3]], 0.018, 0x33262a, { ...R, seg: 6 })
}

export const BIKE = { crankY: 0.3, crankZ: 0.06, crankR: 0.13, seat: 0.12 }
function bike(g, o) {
  const R = { bone: B.RIGID, rough: 0.35 }, zf = 0.62, zr = -0.46, r = 0.31, c = ACC, tb = (a, b, w = 0.02, k = c) => g.tube([a, b], w, k, { ...R, seg: 7 })
  for (const z of [zf, zr]) { const p = { bone: B.WHEEL, piv: [r, z, r, 0] }; g.torus(r - 0.022, 0.024, [0, r, z], 0x2b2330, { ...p, seg: 26, tube: 6, rot: [0, Math.PI / 2, 0] }); g.torus(r - 0.05, 0.01, [0, r, z], 0xfff0d8, { ...p, seg: 24, tube: 4, rot: [0, Math.PI / 2, 0] }); g.can(0.028, 0.028, 0.09, [0, r, z], 0xd8dce2, { ...p, seg: 8, rot: [0, 0, Math.PI / 2] }); for (let i = 0; i < 7; i++) g.box(0.006, r * 1.82, 0.006, [0, r, z], 0xd8dce2, { ...p, r: 0, rot: [i * Math.PI / 7, 0, 0], fine: 1 }) }
  const bb = [0, BIKE.crankY, BIKE.crankZ], st = [0, 0.72, -0.14], hd = [0, 0.74, 0.46]
  tb(bb, st); tb(bb, [0, 0.66, 0.48], 0.024); tb([0, 0.69, -0.12], hd, 0.022); for (const s of [-1, 1]) { tb([s * 0.03, r, zr], [s * 0.012, 0.68, -0.12], 0.012); tb([s * 0.03, r, zr], bb, 0.012); tb([s * 0.035, r, zf], [s * 0.02, 0.62, 0.5], 0.014) }
  tb([0, 0.6, 0.505], [0, 0.88, 0.42], 0.018, 0xd8dce2); g.tube([[-0.25, 0.9, 0.3], [-0.12, 0.92, 0.41], [0.12, 0.92, 0.41], [0.25, 0.9, 0.3]], 0.014, 0xd8dce2, { ...R, len: 10, seg: 6 }); for (const s of [-1, 1]) g.tube([[s * 0.25, 0.9, 0.3], [s * 0.255, 0.895, 0.24]], 0.02, 0x33262a, { ...R, seg: 6 })
  g.ball(0.1, [0, 0.755, -0.16], 0x33262a, { ...R, seg: 10, sc: [0.8, 0.35, 1.35] }); g.can(0.07, 0.07, 0.02, bb, 0xd8dce2, { bone: B.CRANK, piv: [bb[1], bb[2], 0, 0], seg: 14, rot: [0, 0, Math.PI / 2] })
  for (const s of [-1, 1]) { const p = { bone: B.CRANK, piv: [bb[1], bb[2], 0, 0] }; g.box(0.018, BIKE.crankR, 0.022, [s * 0.05, bb[1] - s * BIKE.crankR / 2, bb[2]], 0xd8dce2, { ...p, r: 0.004 }); g.box(0.09, 0.02, 0.07, [s * 0.1, bb[1] - s * BIKE.crankR, bb[2]], 0x33262a, { ...p, r: 0.006 }) }
  g.ball(0.035, [0, 0.8, 0.52], 0xfff0c0, { ...R, seg: 8, lamp: 1 }); g.ball(0.024, [0, 0.62, -0.24], 0xe23b32, { ...R, seg: 7, lamp: 2, piv: [0, 0, 0, 0] })
  if (o.basket) { g.rev([[0.0, 0], [0.12, 0.0], [0.16, 0.2], [0.14, 0.2], [0.11, 0.02], [0, 0.02]], 12, 0xc8955a, { ...R, at: [0, 0.8, 0.62], sc: [1.1, 1, 0.85], rough: 0.9 }); g.tube([[-0.05, 0.86, 0.62], [0.1, 1.12, 0.66]], 0.032, 0xd89a4e, { ...R, len: 3, seg: 6 }); g.ball(0.06, [0.05, 0.98, 0.58], 0xe23b32, { ...R, seg: 7 }); g.ball(0.055, [-0.06, 0.99, 0.64], 0x8cc152, { ...R, seg: 7 }) }
}
function scooter(g) {
  const R = { bone: B.RIGID, rough: 0.28 }, c = ACC, zf = 0.62, zr = -0.52, r = 0.2
  for (const z of [zf, zr]) { const p = { bone: B.WHEEL, piv: [r, z, r, 0] }; g.torus(r - 0.05, 0.055, [0, r, z], 0x2b2330, { ...p, seg: 18, tube: 7, rot: [0, Math.PI / 2, 0] }); g.can(0.1, 0.1, 0.07, [0, r, z], 0xd8dce2, { ...p, seg: 12, rot: [0, 0, Math.PI / 2] }) }
  g.box(0.34, 0.05, 0.56, [0, 0.25, 0.14], c, { ...R, r: 0.024, bev: 2 }); g.box(0.29, 0.015, 0.46, [0, 0.282, 0.14], 0x4a4048, { ...R, r: 0.006 })
  g.ball(0.26, [0, 0.42, -0.44], c, { ...R, seg: 18, sc: [0.82, 0.86, 1.5] }); g.box(0.24, 0.34, 0.24, [0, 0.42, -0.24], c, { ...R, r: 0.08, bev: 2 }); g.ball(0.2, [0, 0.665, -0.36], 0x5a3a30, { ...R, seg: 14, sc: [0.82, 0.32, 1.7], rough: 0.7 })
  g.grid(8, 6, (u, v) => { const a = (u / 8 - 0.5) * 1.9, y = 0.28 + v / 6 * 0.62, w = 0.24 * (1 - 0.35 * (v / 6) ** 2); return [Math.sin(a) * w, y, 0.32 + 0.17 * Math.cos(a) - v / 6 * 0.06] }, c, R); g.grid(8, 6, (u, v) => { const a = (0.5 - u / 8) * 1.9, y = 0.28 + v / 6 * 0.62, w = 0.23 * (1 - 0.35 * (v / 6) ** 2); return [Math.sin(a) * w, y, 0.3 + 0.17 * Math.cos(a) - v / 6 * 0.06] }, c, { ...R, k: 0.75 })
  g.rev([[0.0, 0.0], [0.19, 0.02], [0.23, 0.1], [0.2, 0.18], [0, 0.23]], 14, c, { ...R, at: [0, 0.2, zf], sc: [0.62, 1, 1.15] }); g.tube([[0, 0.4, 0.56], [0, 0.95, 0.4]], 0.032, c, { ...R, seg: 8 }); g.ball(0.1, [0, 0.98, 0.42], c, { ...R, seg: 12, sc: [1, 0.85, 0.9] }); g.ball(0.066, [0, 0.98, 0.475], 0xfff0c0, { ...R, seg: 12, sc: [1, 1, 0.6], lamp: 1 })
  g.tube([[-0.29, 0.98, 0.28], [-0.1, 1.0, 0.39], [0.1, 1.0, 0.39], [0.29, 0.98, 0.28]], 0.018, 0xd8dce2, { ...R, len: 8, seg: 6 }); for (const s of [-1, 1]) { g.tube([[s * 0.29, 0.98, 0.28], [s * 0.3, 0.975, 0.2]], 0.026, 0x33262a, { ...R, seg: 6 }); g.tube([[s * 0.2, 1.0, 0.35], [s * 0.26, 1.17, 0.33]], 0.008, 0xd8dce2, { ...R, seg: 4 }); g.ball(0.05, [s * 0.265, 1.19, 0.33], 0xd8dce2, { ...R, seg: 9, sc: [1, 0.8, 0.35] }) }
  g.box(0.12, 0.05, 0.03, [0, 0.52, -0.83], 0xe23b32, { ...R, r: 0.012, lamp: 2, piv: [0, 0, 0, 0] }); g.box(0.36, 0.32, 0.34, [0, 0.88, -0.72], ACC2, { ...R, r: 0.05, bev: 2 }); g.box(0.37, 0.03, 0.35, [0, 0.95, -0.72], 0xfff6e4, { ...R, r: 0.008 }); g.decal('snail', 0.3, 0.15, [0, 0.85, -0.895], { ...R, rot: [0, Math.PI, 0] })
}

// ---------------------------------------------------------------- the cast
const skins = [0xf6cba4, 0xefb48a, 0xd9966a, 0xb87a4e, 0x8a5636, 0xffd9bd], hairs = [0x4a2a1e, 0x2b1d20, 0x8a4a26, 0xd99a45, 0xb8502c, 0x6a4a38], greys = [0xd8d2cc, 0xb9b2b0, 0xf0ebe2]
const brights = [0xe8604a, 0x3f9fc4, 0xf0b840, 0x5fae7a, 0xc8609a, 0x7a68c0, 0xf08a5a, 0x3fae9f], softs = [0xf2e6d0, 0xc9d8e0, 0xe8c4b0, 0xb8cfae, 0xd8c0dc], darks = [0x3a4a6a, 0x4a3f52, 0x2f5a5e, 0x6a3f46, 0x4f4a44], denim = [0x4a6a9a, 0x35507a, 0x7a92b4, 0x3a3f52, 0x8a6a4a, 0x5a6a50]
// v: speed m/s, w: weight in the crowd, s: size, poses: L arm holding pose
const CAST = {
  boss: { o: { top: 'suit', hair: 'bald', stache: 1, hold: 'brief', brow: -0.5, sad: 1, belly: 0.185, watch: 1, shoe: 0, sole: 0x2b2330 }, pal: { 2: hairs, 3: darks, 4: darks, 5: [0xe23b32, 0xf0b840, 0x3f9fc4], 6: [0x33262a], 7: [0x7a4a2c, 0x5a2e22] }, v: 1.55, w: 3, same: [3, 4] },
  coat: { o: { top: 'coat', hair: 'bun', lash: 1, scarf: 1, hold: 'bag', legs: 'trousers', hip: 0.15, belly: 0.145, chest: 0.162, shX: 0.195, armR: 0.056, hem: 0.34, belt: 1, shoe: 'boot', nose: 0.8 }, pal: { 2: hairs, 3: [0xf0b840, 0xe8604a, 0x3fae9f, 0xf2c4a0, 0xb84a5a], 4: darks, 5: [0xfff0d8, 0x7a68c0, 0xe8604a], 6: [0x6a3f2c, 0x33262a], 7: [0x8a3a3a, 0x3a4a6a, 0xd9a05a] }, v: 1.3, w: 4 },
  jogger: { o: { top: 'tank', hair: 'pony', hat: 'band', legs: 'shorts', phones: 1, lash: 1, hip: 0.145, belly: 0.14, chest: 0.16, shX: 0.19, armR: 0.052, print: 1, nose: 0.8, hatC: ACC }, pal: { 2: hairs, 3: brights, 4: [0x3a3f52, 0x35507a], 5: brights, 6: [0xf27a4a, 0x7ae0c8, 0xf0508a], 7: brights }, v: 2.7, w: 2, run: 1 },
  granny: { o: { top: 'cardigan', hair: 'bun', gray: 1, glasses: 'round', legs: 'skirt', hem: 0.27, trolley: 1, belly: 0.19, hip: 0.19, chest: 0.182, armR: 0.06, scarf: 0, tights: 0xc9a08a, nose: 1.15, lid: 1.0, glassC: 0xb84a5a }, pal: { 2: greys, 3: [0xc8609a, 0x7a68c0, 0x5fae7a, 0xd88a6a], 4: [0x6a4a72, 0x4a5a7a, 0x7a4a4a], 5: softs, 6: [0x5a3a34], 7: [0xb83a4a, 0x3a7a8a, 0x7a5aa0] }, v: 0.7, w: 3, s: 0.87, lean: 0.24, arm: 'pull' },
  kid: { o: { top: 'stripes', hair: 'spiky', back: 'pack', legs: 'shorts', hold: 'balloon', smile: 1.4, nose: 0.75, hip: 0.15, belly: 0.155, chest: 0.16, shX: 0.19 }, pal: { 2: hairs, 3: brights, 4: denim, 5: [0xfff6e4, 0xffe27a], 6: brights, 7: [0xe23b32, 0x3f8fe0, 0xffd23d, 0xf08bb0] }, v: 1.25, w: 3, s: 0.66, head: 1, arm: 'balloon' },
  girl: { o: { top: 'dress', hair: 'pigtails', legs: 'skirt', hem: 0.42, flareS: 0.13, dots: 1, lash: 1, smile: 1.4, nose: 0.7, hip: 0.135, belly: 0.135, chest: 0.145, shX: 0.17, armR: 0.052, socks: 0xfff6e4, hold: 'cone' }, pal: { 2: hairs, 3: [0xe8604a, 0xf0b840, 0x3f9fc4, 0xf08bb0], 4: denim, 5: [0xfff6e4], 6: [0xe23b32, 0x4a3f52], 7: [0xf7a8c4, 0x9adcc0, 0x8a5a3c] }, v: 1.15, w: 3, s: 0.64, arm: 'cup' },
  round: { o: { top: 'tee', sleeves: 'short', hair: 'short', stache: 2, legs: 'shorts', belly: 0.262, chest: 0.215, hip: 0.215, shX: 0.255, hx: 0.115, armR: 0.074, legR: 0.105, depth: 0.95, nose: 1.35, hold: 'cone', calf: 1.25, socks: 0xf6f0e4, browR: 0.021 }, pal: { 2: hairs, 3: brights, 4: denim, 5: brights, 6: [0x7a4a2c, 0x3a3f52], 7: [0xf7a8c4, 0x9adcc0, 0x8a5a3c] }, v: 0.95, w: 3, s: 1.0, arm: 'cup', waddle: 1 },
  hipster: { o: { top: 'jacket', hair: 'short', hat: 'beanie', beard: 'full', glasses: 'round', hold: 'cup', back: 'side', shoe: 'boot', brow: 0.2, legR: 0.072, sole: 0x4a3226 }, pal: { 2: [0x8a4a26, 0x4a2a1e, 0xb8602c], 3: [0x5a7a5a, 0xb8683a, 0x4a5a7a], 4: denim, 5: [0xe8a04a, 0xc84a4a, 0x3f8f9a], 6: [0x8a5a34], 7: [0x7a4a2c, 0x5a5a4a] }, v: 1.15, w: 4, arm: 'cup' },
  scroller: { o: { top: 'hoodie', hair: 'quiff', hold: 'phone', phones: 1, lid: 1.05, legR: 0.078, smile: 0.7, hatC: ACC }, pal: { 2: hairs, 3: [0x7a68c0, 0xe8604a, 0x3fae9f, 0xf0b840, 0x5a5a6a], 4: denim, 5: brights, 6: [0xf6f0e4, 0xe23b32], 7: [0x2b2330, 0xe8604a, 0xf6f0e4] }, v: 0.95, w: 4, arm: 'phone' },
  dogwoman: { o: { top: 'jacket', hair: 'bob', lash: 1, dog: 'sausage', hip: 0.158, belly: 0.15, chest: 0.165, shX: 0.198, armR: 0.056, shoe: 'boot', scarf: 1, legR: 0.076, nose: 0.85, hat: 'beret' }, pal: { 2: hairs, 3: [0x4a7a9a, 0xe88a5a, 0x6a8a5a, 0xc85a6a], 4: denim, 5: [0xe23b32, 0xf0b840, 0x2f5a5e], 6: [0x5a3a2c], 7: brights }, v: 1.05, w: 2, arm: 'leash' },
  dogman: { o: { top: 'cardigan', hair: 'bald', gray: 1, dog: 'poodle', hat: 'flat', stache: 1, nose: 1.25, belly: 0.19, lid: 0.95 }, pal: { 2: greys, 3: [0x8a6a4a, 0x5a7a6a, 0x7a4a4a], 4: [0x6a5a4a, 0x4a4a5a], 5: [0x8a7a6a, 0x5a6a5a, 0x7a5a4a], 6: [0x4a3226], 7: brights }, v: 0.85, w: 2, s: 0.95, arm: 'leash', lean: 0.1 },
  parasol: { o: { top: 'dress', hair: 'long', lash: 1, legs: 'skirt', hem: 0.3, hold: 'umbrella', hip: 0.142, belly: 0.134, chest: 0.158, shX: 0.186, armR: 0.05, shoe: 'heel', nose: 0.75, dots: 0, belt: 1 }, pal: { 2: hairs, 3: [0xf4efe0, 0xe8604a, 0x3f9fc4, 0x5fae7a], 4: denim, 5: [0xe8504a, 0x3fae9f, 0xf0b840, 0x7a68c0], 6: [0xe23b32, 0x33262a], 7: [0xfff0d8] }, v: 1.05, w: 5, arm: 'cup' },
  tourist: { o: { top: 'tee', sleeves: 'short', hair: 'short', hat: 'sunhat', glasses: 'sun', flowers: 1, camera: 1, legs: 'shorts', socks: 0xfff6e4, belly: 0.2, hip: 0.18, sole: 0x7a4a2c, nose: 1.15, smile: 1.3 }, pal: { 2: hairs, 3: [0x3fae9f, 0xe8604a, 0x3f7fc4], 4: [0xd8c49a, 0xb8a07a], 5: [0xf6e2b0, 0xe8d09a], 6: [0x9a6a44], 7: brights }, v: 0.9, w: 3 },
  afro: { o: { top: 'dress', hair: 'afro', lash: 1, glasses: 'sun', legs: 'skirt', hem: 0.36, flareS: 0.12, hip: 0.156, belly: 0.142, chest: 0.166, shX: 0.19, armR: 0.052, shoe: 'heel', hold: 'shop', smile: 1.3, nose: 0.9 }, skin: [0x8a5636, 0x6a3f2a, 0xa86a44], pal: { 2: [0x2b1d20, 0x4a2a1e], 3: [0xf0b840, 0xe8504a, 0xf07a3a, 0x3fae9f], 4: denim, 5: brights, 6: [0xf0b840, 0xe23b32], 7: brights }, v: 1.25, w: 3 },
  thin: { o: { top: 'suit', hair: 'curly', glasses: 'round', hold: 'baguette', belly: 0.128, chest: 0.15, hip: 0.13, shX: 0.186, armR: 0.05, legR: 0.066, nose: 1.4, noseW: 0.8, browUp: 0.1 }, pal: { 2: hairs, 3: [0x8a7a5a, 0x5a7a8a, 0x9a5a4a], 4: darks, 5: brights, 6: [0x5a3a2c], 7: brights }, v: 1.3, w: 3, s: 1.14, arm: 'under' },
  grandpa: { o: { top: 'cardigan', hair: 'bald', gray: 1, hat: 'fedora', beard: 'full', glasses: 'round', hold: 'cane', nose: 1.3, belly: 0.18, lid: 1.0 }, pal: { 2: greys, 3: [0x7a5a4a, 0x4a6a5a, 0x5a5a7a], 4: [0x6a5f52, 0x4a4a52], 5: [0x6a5a4a, 0x4a4a5a], 6: [0x4a3226], 7: [0xe23b32, 0x2b2330] }, v: 0.62, w: 2, s: 0.93, lean: 0.2, arm: 'cane' },
  mum: { o: { top: 'stripes', hair: 'pony', lash: 1, pram: 1, hip: 0.16, belly: 0.15, chest: 0.165, shX: 0.198, armR: 0.055, legR: 0.076, nose: 0.8, lid: 0.95 }, pal: { 2: hairs, 3: [0xe8604a, 0x3f7fc4, 0x3a4a6a], 4: denim, 5: [0xfff6e4], 6: [0xf6f0e4], 7: [0x3f8f9a, 0x7a68c0, 0xe88a5a] }, v: 1.0, w: 2, arm: 'pram' },
  punk: { o: { top: 'jacket', hair: 'mohawk', board: 1, back: 'side', legR: 0.07, brow: -0.6, shoe: 'boot', smile: 0.8 }, pal: { 2: [0x2b1d20], 3: [0x3a3440, 0x5a3a4a], 4: [0xa83a4a, 0x35507a], 5: [0x5fe08a, 0xf0508a, 0x3fc4e8], 6: [0x33262a], 7: [0xf0b840, 0xe8504a] }, v: 2.4, w: 2, skate: 1 },
  courier: { o: { top: 'jacket', hair: 'short', hat: 'helmet', back: 'box', bike: 1, legs: 'shorts', socks: 0xfff6e4, shoe: 0 }, pal: { 2: hairs, 3: [0x3fae9f, 0xf27a4a], 4: [0x3a3f52], 5: [0xf27a4a, 0xf0b840], 6: [0xf6f0e4], 7: [0xe8503a] }, v: 4.6, w: 0, ride: 'bike' },
  lady: { o: { top: 'dress', hair: 'long', lash: 1, hat: 'sunhat', bike: 1, basket: 1, legs: 'skirt', hem: 0.45, hip: 0.142, belly: 0.134, chest: 0.158, shX: 0.186, armR: 0.05, nose: 0.75 }, pal: { 2: hairs, 3: [0xf2e6d0, 0xf0b840, 0xe88aa0], 4: denim, 5: [0x4aa8a0, 0xe8604a], 6: [0xe23b32], 7: [0xe8504a] }, v: 3.4, w: 0, ride: 'bike' },
  rider: { o: { top: 'jacket', hair: 'none', hat: 'moto', scooter: 1, gloves: 1, scarf: 1 }, pal: { 2: hairs, 3: [0x4a5a7a, 0x7a4a3a, 0x5a7a6a], 4: denim, 5: [0x4ac0b0, 0xe8604a, 0xf0b840, 0xf4efe0], 6: [0x4a3226], 7: [0xe8503a] }, v: 8, w: 0, ride: 'scooter' },
  worker: { o: { top: 'hivis', hair: 'short', hat: 'hard', shoe: 'boot', belly: 0.2, hold: 'cup', nose: 1.2, sole: 0x4a3226, stache: 1 }, pal: { 2: hairs, 3: [0xff8a2e], 4: [0x3a4a6a], 5: [0xffd23d, 0xf6f0e4], 6: [0x8a5a34], 7: brights }, v: 1, w: 0, arm: 'cup' },
  digger: { o: { top: 'hivis', hair: 'short', hat: 'hard', shoe: 'boot', hold: 'shovel', gloves: 1, brow: -0.3 }, pal: { 2: hairs, 3: [0xff8a2e], 4: [0x3a4a6a], 5: [0xffd23d], 6: [0x8a5a34], 7: brights }, v: 1, w: 0, arm: 'dig' },
  busker: { o: { top: 'jacket', hair: 'long', hat: 'fedora', guitar: 1, beard: 'short', legR: 0.074, shoe: 'boot' }, pal: { 2: [0x8a4a26], 3: [0x7a4a3a], 4: [0x4a6a9a], 5: [0x4a3a34], 6: [0x5a3a2c], 7: [0xe23b32] }, v: 0, w: 0, arm: 'guitar' },
  waiter: { o: { top: 'tee', hair: 'quiff', hold: 'tray', apron: 1, stache: 2, legR: 0.072, sole: 0x2b2330, sleeves: 'long' }, pal: { 2: [0x2b1d20], 3: [0xfaf4e8], 4: [0x33303c], 5: [0x7a2f3a], 6: [0x2b2330], 7: brights }, v: 0, w: 0, arm: 'tray' },
  chef: { o: { top: 'cardigan', hair: 'short', hat: 'chef', belly: 0.235, chest: 0.2, hip: 0.2, shX: 0.24, hx: 0.108, armR: 0.07, legR: 0.095, stache: 2, apron: 1, nose: 1.3 }, pal: { 2: hairs, 3: [0xf6f0e4], 4: [0x5a6a7a], 5: [0xfff6e4], 6: [0x33262a], 7: brights }, v: 0.9, w: 1, waddle: 1 },
  reader: { o: { top: 'suit', hair: 'bald', gray: 1, glasses: 'round', hold: 'paper', nose: 1.25, hat: 'fedora' }, pal: { 2: greys, 3: [0x6a6a5a, 0x5a4a5a], 4: [0x5a5a52], 5: [0x7a6a5a], 6: [0x4a3226], 7: [0x2b2330] }, v: 0, w: 0, arm: 'paper' },
}
const KINDS = Object.keys(CAST)

// arm poses: [pitch forward, roll out, twist in, elbow]
const POSE = {
  hang: [0.04, 0.1, 0, 0.16], cup: [0.42, 0.14, -0.35, 1.62], phone: [0.62, 0.06, -0.5, 1.62], balloon: [0.75, 0.25, 0, 1.35], pull: [-0.62, 0.14, 0, 0.1], leash: [0.45, 0.1, 0, 0.55], under: [0.1, 0.24, -0.6, 1.25], cane: [0.32, 0.08, 0, 0.2],
  pram: [0.62, 0.02, -0.12, 0.42], bike: [1.02, 0.12, -0.06, 0.12], scooter: [0.92, 0.18, -0.1, 0.42], tray: [0.35, 0.3, 0.2, 1.95], paper: [0.85, 0.12, -0.25, 1.05], dig: [0.7, 0.1, -0.35, 0.7], guitar: [0.62, 0.42, 0.1, 1.35],
  point: [2.62, 0.18, 0, 0.12], film: [1.28, 0.05, -0.3, 1.0], shade: [1.9, 0.7, -1.1, 2.05], wave: [2.75, 0.45, 0, 0.5], hips: [-0.35, 0.72, -1.1, 1.5], knee: [0.72, 0.1, -0.12, 0.72], scratch: [2.0, 0.8, -1.2, 2.3], strum: [0.45, 0.3, -0.85, 1.35], drink: [1.0, 0.2, -0.75, 2.0], clap: [0.9, 0.0, -0.45, 1.1], bench: [0.3, 1.1, 0, 0.35],
}

let geosHi, geosLo, geosSh
export class People {
  constructor(parent, max) {
    geosHi ??= KINDS.map((k) => person(CAST[k].o, 1)); geosLo ??= KINDS.map((k) => person(CAST[k].o, 0.5)); geosSh ??= KINDS.map((k) => person(CAST[k].o, 0.3))
    this.data = dataTex(W, max); this.pal = dataTex(8, max); this.max = max
    const n = KINDS.length
    this.mesh = batch(parent, [...geosHi, ...geosLo, ...geosSh], max, kitMaterial({ key: 'people', data: this.data, palette: this.pal, rig: RIG })); this.n = n; this.mesh.shade = (g) => g % n + 2 * n
    this.list = []
  }
  /** p: x, z, yaw, act: walk | stand | sit | ride..., colours picked with r. */
  add(kind, r, p = {}) {
    const c = CAST[kind], gi = KINDS.indexOf(kind), id = this.mesh.addInstance(this.mesh.ids[gi])
    const q = { id, gi, kind, c, x: 0, y: 0, z: 0, yaw: 0, act: 'walk', v: c.v * r.range(0.88, 1.12), vel: 0, dist: r() * 9, ph: r(), s: (c.s ?? 1) * r.range(0.95, 1.05), look: 0, seed: r(), hp: 0, hy: 0, react: r(), lod: 0, L: [...POSE.hang], R: [...POSE.hang], mouth: 0, blink: 1, phone: 0, walk: 0, base: 0, ...p }
    const set = (k, v) => setPal(this.pal, id, k, v)
    set(0, [0, 0, 0, 0]); set(1, r.pick(c.skin ?? skins))
    for (const k of [2, 3, 4, 5, 6, 7]) set(k, r.pick(c.pal[k])); if (c.same) { const o = (id * 8 + c.same[0]) * 4, a = this.pal.image.data; a.copyWithin(o + 4, o, o + 4) }
    const a = this.data.image.data, o = (id * W + 5) * 4; a[o + 4] = (c.o.shX ?? 0.215) - 0.018; a[o + 5] = SHY; a[o + 6] = UP; a[o + 7] = NECK
    this.list.push(q); return q
  }
  /** Turn somebody into a living statue. */
  gild(q, hex) { const c = new THREE.Color(hex); setPal(this.pal, q.id, 0, [c.r, c.g, c.b, 0.92]) }

  /** Write the pose of q for this frame. up = 0..1 how much they stare at the climber, tx/ty/tz = what they look at. */
  pose(q, dt, t, target) {
    const c = q.c, a = this.data.image.data, o = q.id * W * 4, k6 = Math.min(1, dt * 7), run = c.run && q.vel > 1.6, s = q.s
    const far = (q.x - eye.x) ** 2 + (q.z - eye.z) ** 2 + (eye.y - 1) ** 2, lod = q.lod ? (far < 30 * 30 ? 0 : 1) : far > 34 * 34 ? 1 : 0
    if (lod !== q.lod) { q.lod = lod; this.mesh.setGeometryIdAt(q.id, this.mesh.ids[q.gi + (lod ? this.n : 0)]) }
    q.dist += q.vel * dt / s; const w = q.walk = damp(q.walk, clamp(Math.abs(q.vel) / 0.5), 9, dt), d = q.dist
    // ---- legs
    const half = run ? 0.36 : clamp(0.13 + q.vel / s * 0.1, 0.1, 0.27), cyc = half * 4 * (run ? 1.35 : 1), ph = q.ph = (q.ph + q.vel * dt / s / cyc) % 1
    let offY = 0.018 * (1 - w), lean = (c.lean ?? 0) + (run ? 0.2 : 0.03 * w), roll = 0, twist = 0, offZ = 0, crank = 0
    if (q.act === 'ride') {
      if (c.ride === 'bike') { crank = d / 0.75; offY = 0.155; offZ = -0.2; lean = 0.5; for (const i of [0, 1]) { const an = -crank + (i ? 0 : Math.PI), y = BIKE.crankY - Math.cos(an) * BIKE.crankR + 0.085, z = BIKE.crankZ + Math.sin(an) * BIKE.crankR - 0.03, f = o + (2 + i) * 4; a[f] = z; a[f + 1] = y; a[f + 2] = -0.18 + 0.15 * Math.sin(an); a[f + 3] = i ? 0.01 : -0.01 } }
      else { offY = 0.02; offZ = -0.34; lean = 0.02; for (const i of [0, 1]) { const f = o + (2 + i) * 4; a[f] = 0.2; a[f + 1] = 0.375; a[f + 2] = 0; a[f + 3] = i ? 0.01 : -0.01 } }
    } else if (q.act === 'sit') {
      const h = q.seat ?? 0.46; offY = (h + 0.1) / s - HIP; lean = q.lean ?? -0.08; const cr = q.cross ? 1 : 0, sw = Math.sin(t * 2.2 + q.seed * 9) * 0.05
      for (const i of [0, 1]) { const f = o + (2 + i) * 4, up = cr && i; a[f] = up ? 0.5 + sw * 0.4 : s < 0.8 ? 0.3 + Math.sin(t * 3 + i * 3.1 + q.seed * 9) * 0.09 : 0.36; a[f + 1] = up ? 0.27 + sw * 0.3 : s < 0.8 ? Math.max(ANK, offY + HIP - 0.42) : ANK; a[f + 2] = up ? 0.25 : 0; a[f + 3] = up ? -0.13 : (i ? 0.03 : -0.03) }
    } else if (c.skate && q.act === 'walk') {
      offY = -0.03; const push = smooth(0.62, 0.72, d * 0.16 % 1) * smooth(1, 0.9, d * 0.16 % 1), pz = lerp(0.3, -0.42, smooth(0.7, 0.92, d * 0.16 % 1)); lean = 0.12; twist = 0.5
      a[o + 8] = lerp(0.2, pz, push); a[o + 9] = lerp(0.2, 0.09, push); a[o + 10] = 0; a[o + 11] = 0.05 - push * 0.12; a[o + 12] = -0.2; a[o + 13] = 0.2; a[o + 14] = 0; a[o + 15] = -0.05
    } else {
      for (const i of [0, 1]) {
        const f = o + (2 + i) * 4, u = (ph + i * 0.5) % 1, duty = run ? 0.37 : 0.5; let z, y = ANK, p = 0
        if (u < duty) { const k = u / duty; z = half * (1 - 2 * k); p = k < 0.2 ? 0.28 * (1 - k / 0.2) : k > 0.62 ? -0.5 * ((k - 0.62) / 0.38) ** 1.5 : 0; y += p < 0 ? -p * 0.13 : p * 0.03 }
        else { const k = (u - duty) / (1 - duty), e = k * k * (3 - 2 * k); z = half * (-1 + 2 * e); y += Math.sin(k * Math.PI) * (run ? 0.2 : 0.075) + 0.065 * (1 - k) ** 2; p = lerp(-0.5, 0.28, smooth(0.1, 0.9, k)) }
        a[f] = lerp(q.act === 'stand' && q.step ? (i ? 0.05 : -0.05) : 0, z, w); a[f + 1] = lerp(ANK, y, w); a[f + 2] = p * w; a[f + 3] = (i ? 1 : -1) * (0.02 * (1 - w) - 0.045 * w)
      }
      offY += w * (run ? 0.045 * Math.sin(ph * TAU * 2 + 0.6) - 0.02 : -0.022 - 0.014 * Math.cos(ph * TAU * 2 - 0.35)); roll = Math.sin(ph * TAU) * (c.waddle ? 0.09 : 0.025) * w; twist = Math.cos(ph * TAU) * (run ? 0.18 : 0.1) * w
    }
    if (w < 0.5) { offY += Math.sin(t * 1.9 + q.seed * 9) * 0.004; roll += Math.sin(t * 0.6 + q.seed * 20) * 0.02 }
    // ---- attention
    const L = q.look; let hp = 0, hy = 0, mouth = 0, gx = 0, gy = 0, ph1 = 0
    if (q.act !== 'ride' && !L) { hy = Math.sin(t * 0.37 + q.seed * 30) * 0.35 * (1 - 0.6 * w) + (q.glance ?? 0); hp = c.arm === 'phone' ? -0.42 : c.arm === 'paper' ? -0.25 : Math.sin(t * 0.53 + q.seed * 11) * 0.08; if (c.arm === 'phone') gy = -0.7 }
    if (L > 0 && target) {
      const dx = target.x - q.x, dz = target.z - q.z, dist = Math.hypot(dx, dz), el = Math.atan2(target.y + 0.3 - 1.45 * s, dist); let rel = Math.atan2(dx, dz) - q.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel))
      hp = lerp(hp, clamp(el, -0.6, 0.8), L); hy = lerp(hy, clamp(rel, -1.1, 1.1), L); lean = lerp(lean, lean - clamp(el - 0.7, 0, 0.5) * 0.5, L); gy = clamp(el - 0.45, -0.5, 0.9) * L; mouth = L * (el > 0.35 && q.react > 0.25 ? 0.55 + 0.45 * Math.sin(t * 0.8 + q.seed * 20) ** 2 : 0)
    }
    if (q.talk) { mouth = Math.max(0, Math.sin(t * 9 + q.seed * 7)) * Math.max(0, Math.sin(t * 1.3 + q.seed * 5)) * 0.6; hp += Math.sin(t * 3.1 + q.seed) * 0.05 }
    if (q.nod) { hp += Math.sin(t * q.nod) * 0.12; roll += Math.sin(t * q.nod * 0.5) * 0.04 }
    q.hp = damp(q.hp, hp, 6, dt); q.hy = damp(q.hy, hy, 6, dt); q.mouth = damp(q.mouth, mouth, 10, dt)
    // ---- arms
    const sw = Math.sin(ph * TAU + Math.PI / 2) * (run ? 0.75 : 0.42) * w, el = run ? 1.5 : 0.2 + 0.18 * w
    const arm = (A, name, i) => {
      const P = POSE[name] ?? POSE.hang, sg = i ? 1 : -1; let p0 = P[0], p1 = P[1], p2 = P[2], p3 = P[3]
      if (name === 'hang') { p0 = -sg * sw + 0.04; p3 = el + Math.max(0, -sg * sw) * 0.3; p2 = run ? -0.25 : 0 } else if (name === 'wave') p1 += Math.sin(t * 9) * 0.35; else if (name === 'strum') p3 += Math.sin(t * 13) * 0.22; else if (name === 'point') { p0 = 1.2 + q.hp * 1.15; p1 += Math.sin(t * 2 + q.seed) * 0.05 } else if (name === 'film') p0 = 0.95 + q.hp * 0.55
      else if (name === 'dig') { const e = Math.sin(t * 2.6); p0 += e * 0.32; p3 -= e * 0.25 } else if (name === 'clap') p2 += Math.sin(t * 14) * 0.16; else if (name === 'drink') { const e = smooth(0.55, 0.75, Math.sin(t * 0.5 + q.seed * 17)); p0 = lerp(0.42, 1.05, e); p1 = lerp(0.14, 0.3, e); p2 = lerp(-0.35, -0.8, e); p3 = lerp(1.62, 2.12, e) } else if (name === 'cup' || name === 'phone' || name === 'tray') p0 += Math.sin(ph * TAU * 2) * 0.03 * w
      A[0] += (p0 - A[0]) * (name === 'hang' && w > 0.3 ? 1 : k6); A[1] += (p1 - A[1]) * k6; A[2] += (p2 - A[2]) * k6; A[3] += (p3 - A[3]) * k6
    }
    const hands = c.arm === 'pram' || c.arm === 'paper' || c.arm === 'dig' || q.act === 'ride', two = q.act === 'ride' ? c.ride : c.arm
    let nameL = q.poseL ?? (hands ? two : c.arm && c.arm !== 'under' ? c.arm : c.arm === 'under' ? 'under' : 'hang'), nameR = q.poseR ?? (hands ? two : c.arm === 'guitar' ? 'strum' : 'hang')
    if (L > 0.45 && !hands && q.act !== 'ride' && c.arm !== 'guitar') { nameR = q.hp < 0.25 ? nameR : q.react > 0.68 ? 'film' : q.react > 0.4 ? 'point' : q.react > 0.22 ? 'shade' : 'hips'; if (nameR === 'film') ph1 = 1 }
    arm(q.L, nameL, 0); arm(q.R, nameR, 1); q.phone = damp(q.phone, ph1, 9, dt)
    // ---- blink
    const bl = (t * 0.9 + q.seed * 40) % (3.2 + q.seed * 2), open = bl < 0.14 ? Math.abs(bl - 0.07) / 0.07 : 1
    for (let i = 0; i < 4; i++) { a[o + i] = q.L[i]; a[o + 4 + i] = q.R[i] }
    let i = o + 16; a[i++] = offY; a[i++] = lean; a[i++] = roll; a[i++] = twist
    i = o + 28; a[i++] = q.hp - (lean > 0 ? -lean * 0.8 : 0) * (L > 0.3 ? 0 : 1); a[i++] = q.hy - twist; a[i++] = -roll * 0.7; a[i++] = q.mouth
    a[i++] = Math.max(0.06, open); a[i++] = q.phone; a[i++] = d; a[i++] = offZ; a[i++] = w; a[i++] = crank; a[i++] = gx; a[i++] = gy
  }
  place(q, m, sc = 1) { const s = q.s * sc, c = Math.cos(q.yaw) * s, k = Math.sin(q.yaw) * s, a = this.mesh._matricesTexture.image.data, o = q.id * 16; a[o] = c; a[o + 1] = 0; a[o + 2] = -k; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = k; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = q.x; a[o + 13] = q.y; a[o + 14] = q.z; a[o + 15] = 1 }
  flush() { this.data.needsUpdate = true; this.mesh._matricesTexture.needsUpdate = true }
}
export { CAST, KINDS, dampAngle }
