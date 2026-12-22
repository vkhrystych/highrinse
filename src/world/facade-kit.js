import * as THREE from 'three'
import { patch } from './materials.js'
import { clamp } from '../core/util.js'

// Shared tools for the hero buildings: chamfered geometry, a batcher with per-part surface settings, a GPU texture baker.

// ------------------------------------------------------------------ geometry
const Vt = new THREE.Vector3(), Va = new THREE.Vector3(), Vb = new THREE.Vector3(), Mt = new THREE.Matrix4(), Mn = new THREE.Matrix3(), Eu = new THREE.Euler(), Qt = new THREE.Quaternion(), Sc = new THREE.Vector3()

/** Box with a one-segment chamfer. Face normals sit on every corner, so the chamfer shades like a soft round: 44 triangles. */
export function cbox(w, h, d, c = 0.03) {
  c = Math.min(c, w * 0.45, h * 0.45, d * 0.45)
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], id = {}
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let a = 0; a < 3; a++) {
    const s = [sx, sy, sz], p = [0, 1, 2].map((k) => s[k] * (k === a ? H[k] : H[k] - c)), n = [0, 0, 0]; n[a] = s[a]
    id[`${sx}${sy}${sz}${a}`] = pos.length / 3; pos.push(...p); nor.push(...n)
  }
  const tri = (a, b, c0) => {
    Va.fromArray(pos, a * 3); Vb.fromArray(pos, b * 3).sub(Va); Vt.fromArray(pos, c0 * 3).sub(Va); Vb.cross(Vt)
    Vt.fromArray(nor, a * 3).add(Va.fromArray(nor, b * 3)).add(Va.fromArray(nor, c0 * 3))
    Vb.dot(Vt) > 0 ? idx.push(a, b, c0) : idx.push(a, c0, b)
  }
  const quad = (a, b, c0, e) => { tri(a, b, c0); tri(a, c0, e) }
  const g = (s, a) => id[`${s[0]}${s[1]}${s[2]}${a}`]
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3
    for (const s of [-1, 1]) { const q = (i, j) => { const t = [0, 0, 0]; t[a] = s; t[u] = i; t[v] = j; return g(t, a) }; quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)) }
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const t = (k) => { const e = [0, 0, 0]; e[a] = k; e[u] = i; e[v] = j; return e }; quad(g(t(-1), u), g(t(1), u), g(t(1), v), g(t(-1), v)) }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tri(g([sx, sy, sz], 0), g([sx, sy, sz], 1), g([sx, sy, sz], 2))
  return geom(pos, nor, idx)
}
export function geom(pos, nor, idx) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  return g
}
/** Extrude a (z, y) outline along x. Corners sharper than ~35 degrees stay crisp. Outline runs from the bottom out and up. */
export function profile(pts, len, { closed = false, caps = true } = {}) {
  const pos = [], nor = [], idx = [], n = pts.length, segs = closed ? n : n - 1
  for (let i = 0; i < segs; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, N = [dy / l, -dz / l]
    const adj = (j, k) => { const p = pts[(j + n) % n], q = pts[(k + n) % n]; const x = q[0] - p[0], y = q[1] - p[1], m = Math.hypot(x, y) || 1; return [y / m, -x / m] }
    const na = closed || i > 0 ? adj(i - 1, i) : N, nb = closed || i < segs - 1 ? adj(i + 1, i + 2) : N
    const mixN = (o) => { if (o[0] * N[0] + o[1] * N[1] < 0.8) return N; const x = o[0] + N[0], y = o[1] + N[1], m = Math.hypot(x, y); return [x / m, y / m] }
    const A = mixN(na), B = mixN(nb), o = pos.length / 3
    pos.push(-len / 2, a[1], a[0], len / 2, a[1], a[0], len / 2, b[1], b[0], -len / 2, b[1], b[0])
    nor.push(0, A[1], A[0], 0, A[1], A[0], 0, B[1], B[0], 0, B[1], B[0])
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  if (caps) for (const s of [-1, 1]) {
    const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []), o = pos.length / 3
    for (const p of pts) { pos.push(s * len / 2, p[1], p[0]); nor.push(s, 0, 0) }
    for (const t of tris) { const [a, b, c] = t.map((k) => pts[k]), cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); (cr > 0) === (s < 0) ? idx.push(o + t[0], o + t[1], o + t[2]) : idx.push(o + t[0], o + t[2], o + t[1]) }
  }
  return geom(pos, nor, idx)
}
export const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg)
export const cyl = (a, b, h, seg = 14, open = false) => new THREE.CylinderGeometry(a, b, h, seg, 1, open)
export const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h)
export const torus = (r, t, a = 6, b = 18, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc)
export const caps = (r, l, a = 4, b = 10) => new THREE.CapsuleGeometry(r, l, a, b)
/** Pipe or cable through points. `soft` rounds the corners. */
export function tube(pts, r = 0.03, seg = 24, rad = 7, soft = true) {
  const v = pts.map((p) => new THREE.Vector3(...p))
  const c = soft ? new THREE.CatmullRomCurve3(v, false, 'centripetal') : v.slice(1).reduce((k, p, i) => (k.add(new THREE.LineCurve3(v[i], p)), k), new THREE.CurvePath())
  return new THREE.TubeGeometry(c, seg, r, rad)
}
export const sag = (a, b, d = 0.3, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - d * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] })
export const plane = (w, h) => new THREE.PlaneGeometry(w, h)

// surface presets: [roughness, metalness, glow, wear]
export const SURF = { stone: [0.86, 0, 0, 1], paint: [0.55, 0, 0, 0.5], plastic: [0.45, 0, 0, 0.35], metal: [0.38, 0.55, 0, 0.45], rust: [0.8, 0.2, 0, 1], cloth: [0.95, 0, 0, 0.25], food: [0.6, 0, 0, 0.15], glaze: [0.18, 0, 0, 0.05], leaf: [0.7, 0, 0, 0.25], lamp: [0.5, 0, 1.6, 0], room: [0.75, 0, 0.32, 0.25] }

const Co = new THREE.Color()
/** Collects parts with colour and surface settings, bakes them into one indexed mesh. */
export class Batch {
  constructor(base = null) { this.parts = []; this.nv = 0; this.ni = 0; this.base = base }
  /** t: [x, y, z, rx, ry, rz, scale | [sx, sy, sz]]; dark: darken towards the bottom. */
  add(g, color, surf = SURF.paint, t = null, dark = 0) {
    if (t) { const s = t[6] ?? 1; Mt.compose(Vt.set(t[0], t[1], t[2]), Qt.setFromEuler(Eu.set(t[3] || 0, t[4] || 0, t[5] || 0)), Array.isArray(s) ? Sc.fromArray(s) : Sc.setScalar(s)); g.applyMatrix4(Mt) }
    if (this.base) g.applyMatrix4(this.base)
    const n = g.attributes.position.count, ic = g.index ? g.index.count : n
    this.parts.push({ g, c: Co.set(color).toArray(), surf, dark }); this.nv += n; this.ni += ic
    return this
  }
  build(material, parent, { cast = true, receive = true } = {}) {
    const P = new Float32Array(this.nv * 3), N = new Float32Array(this.nv * 3), C = new Float32Array(this.nv * 3), S = new Float32Array(this.nv * 4), I = new Uint32Array(this.ni)
    let v = 0, k = 0
    for (const { g, c, surf, dark } of this.parts) {
      const p = g.attributes.position, n = p.count, cc = g.attributes.color
      P.set(p.array, v * 3); N.set(g.attributes.normal.array, v * 3)
      let lo = 0, hi = 1; if (dark) { g.computeBoundingBox(); lo = g.boundingBox.min.y; hi = g.boundingBox.max.y - lo || 1 }
      for (let i = 0; i < n; i++) {
        const q = dark ? 1 - dark * (1 - clamp((p.getY(i) - lo) / hi)) : 1
        for (let j = 0; j < 3; j++) C[(v + i) * 3 + j] = c[j] * q * (cc ? cc.array[i * cc.itemSize + j] : 1)
        S.set(surf, (v + i) * 4)
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (let i = 0; i < n; i++) I[k++] = v + i
      v += n; g.dispose()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(S, 4)); g.setIndex(new THREE.BufferAttribute(I, 1))
    this.parts = []
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = receive; parent.add(m)
    return m
  }
}

/** GLSL: bump a normal by a height gradient taken in the surface plane of a world axis-aligned projection. */
export const GLSL_TRI = `
  vec2 triUV(vec3 p, vec3 n){ vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? vec2(p.z, p.y) : p.xy; }
  vec3 triT(vec3 n, vec2 g){ vec3 a = abs(n); return a.y > a.x && a.y > a.z ? vec3(g.x, 0., g.y) : a.x > a.z ? vec3(0., g.y, g.x) : vec3(g.x, g.y, 0.); }`

/** The one material for every trim, prop and bit of street furniture on the hero buildings. */
let props
export function propsMaterial() {
  return props ??= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), {
    key: 'hprops',
    vertHead: 'attribute vec4 aSurf; varying vec4 vS;', vert: 'vS = aSurf;',
    fragHead: `varying vec4 vS; vec3 pN = vec3(0.); float pR = 0.; ${GLSL_TRI}`,
    color: `
      { vec3 wn = normalize(vWN); vec2 q = triUV(vW, wn); float dist = length(vViewPosition), near = 1. - smoothstep(14., 40., dist);
        vec4 a = texture2D(uNoise, q * .37), b = texture2D(uNoise, q * 1.9 + .37);
        float w = vS.w, up = clamp(wn.y, 0., 1.), side = 1. - abs(wn.y);
        float m = (a.r - .5) * .55 + (b.r - .5) * .32 * near;
        diffuseColor.rgb *= 1. + m * w;
        // rain streaks on uprights, soot underneath, dust on top
        float st = texture2D(uNoise, vec2((vW.x + vW.z) * .13, vW.y * .012)).b * .6 + texture2D(uNoise, vec2((vW.x + vW.z) * .37, vW.y * .03)).r * .5;
        diffuseColor.rgb *= 1. - .26 * w * side * smoothstep(.45, .85, st);
        float pt = texture2D(uNoise, q * 2.2).g; diffuseColor.rgb *= 1. - .26 * w * w * near * smoothstep(.70, .85, pt) * smoothstep(.62, .8, a.r + b.r * .3);      // pores
        diffuseColor.rgb *= 1. - .28 * w * clamp(-wn.y, 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .72 + vec3(.13, .115, .09), up * w * .34 * smoothstep(.35, .7, a.r));
        // worn, light-catching edges where the surface bends hard
        float cv = length(fwidth(vWN)) / (length(fwidth(vW)) + 1e-5), e = smoothstep(14., 40., cv) * (1. - smoothstep(9., 26., dist)) * w;
        diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.28 + .035, vec3(.86)), e * (.25 + .75 * b.r));
        vec2 h = vec2(texture2D(uNoise, q * 1.9 + .37 + vec2(.006, 0.)).r, texture2D(uNoise, q * 1.9 + .37 + vec2(0., .006)).r) - b.r;
        pN = triT(wn, h) * 3.2 * w * w * near; pR = (b.r - .5) * .35 * w; }`,
    rough: 'roughnessFactor = clamp(vS.x + pR, .06, 1.);',
    emissive: `metalnessFactor = vS.y; normal = normalize(normal - (viewMatrix * vec4(pN, 0.)).xyz);
      totalEmissiveRadiance += diffuseColor.rgb * vS.z;`,
  })
}

// ------------------------------------------------------------------ GPU baker
const HEAD = `#version 300 es
precision highp float; uniform vec2 size; uniform float seed; out vec4 o;
float h1(vec2 p){ p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19 + seed); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 71.7)); }
float vn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y); }
float fbm(vec2 uv, vec2 per){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(uv * per + float(i) * 17., per); per *= 2.; a *= .5; } return s / .97; }
vec3 worley(vec2 uv, vec2 per){ vec2 p = uv * per, i = floor(p); float d1 = 9., d2 = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y), k = mod(c, per); float d = length(c + h2(k) - p); if (d < d1) { d2 = d1; d1 = d; id = h1(k + 5.); } else if (d < d2) d2 = d; } return vec3(d1, d2, id); }
`
const baked = new Map()
let ctx = null
/** Run a fragment shader once and keep the pixels: tiling surface maps for next to nothing. body defines `void main()`, writes `o`, uv = gl_FragCoord.xy / size. */
export function bake(key, w, h, body, { seed = 0, srgb = false } = {}) {
  if (baked.has(key)) return baked.get(key)
  if (!ctx) { const c = document.createElement('canvas'); ctx = c.getContext('webgl2', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true, depth: false }) }
  const g = ctx; g.canvas.width = w; g.canvas.height = h; g.viewport(0, 0, w, h)
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error('bake ' + key + ' ' + g.getShaderInfoLog(x)); return x }
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }')); g.attachShader(p, sh(g.FRAGMENT_SHADER, HEAD + body)); g.linkProgram(p); g.useProgram(p)
  g.uniform2f(g.getUniformLocation(p, 'size'), w, h); g.uniform1f(g.getUniformLocation(p, 'seed'), seed)
  g.drawArrays(g.TRIANGLES, 0, 3)
  const d = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, d); g.deleteProgram(p)
  const t = new THREE.DataTexture(d, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  baked.set(key, t); return t
}
/** Module-level cache: jobs are rebuilt on every start, their textures are not. */
const memo = new Map()
export const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k) }
