import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { rng, TAU } from '../core/util.js'

/** Tiling 3D noise. R: puffy billows (inverted worley, 3 octaves), G: finer billows. */
let noise3
function billows(N = 64) {
  if (noise3) return noise3
  const layer = (cells, seed) => {
    const r = rng(seed), p = Array.from({ length: cells ** 3 }, () => [r(), r(), r()])
    return (x, y, z) => {
      const cx = Math.floor(x * cells), cy = Math.floor(y * cells), cz = Math.floor(z * cells); let d = 9
      for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const q = p[((cz + k + cells) % cells * cells + (cy + j + cells) % cells) * cells + (cx + i + cells) % cells]
        const a = cx + i + q[0] - x * cells, b = cy + j + q[1] - y * cells, c = cz + k + q[2] - z * cells, e = a * a + b * b + c * c
        if (e < d) d = e
      }
      return Math.max(0, 1 - d)
    }
  }
  const a = layer(4, 3), b = layer(8, 5), c = layer(16, 7), data = new Uint8Array(N ** 3 * 2)
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = z / N, q = b(u, v, w), s = c(u, v, w)
    data[o++] = 255 * (a(u, v, w) * 0.62 + q * 0.27 + s * 0.11); data[o++] = 255 * (q * 0.6 + s * 0.4)
  }
  const t = noise3 = new THREE.Data3DTexture(data, N, N, N)
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

/** Elevation covered by the panorama: v 0..1 -> y of the view direction. Must match SKY_CLOUD in sky.js. */
export const ELEV = 'float vy = v * v * .985 + .015;'

const CLOUDS = 34, BALLS = 9
/** Hand-tuned scatter: fat towers along the horizon, medium ones above, a few small puffs overhead. */
function layout(p) {
  const r = rng((p.seed ?? 1) * 31 + 7), list = [], amt = p.cloudCover ?? 0.5
  const put = (az, el, dist, size, tall) => {
    const c = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(dist)
    const side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)), out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), balls = []; let R = 0
    for (let k = 0; k < BALLS; k++) {
      const row = k < 4 ? 0 : k < 7 ? 1 : 2, n = [4, 3, 2][row], j = k - [0, 4, 7][row], u = n > 1 ? (j / (n - 1) - 0.5) * 2 : 0
      const w = [0.78, 0.46, 0.2][row], rad = size * [0.34, 0.33, 0.27][row] * r.range(0.8, 1.2) * (row ? 1 : 1 - Math.abs(u) * 0.35)
      const b = c.clone().addScaledVector(side, (u * w + r.range(-0.1, 0.1) + (row ? list.length % 2 ? 0.12 : -0.14 : 0)) * size).addScaledVector(out, r.range(-0.22, 0.22) * size); b.y += ([0.1, 0.38, 0.68][row] * tall + r.range(-0.04, 0.05)) * size
      balls.push(new THREE.Vector4(b.x, b.y, b.z, rad)); R = Math.max(R, b.distanceTo(c) + rad)
    }
    list.push({ c: new THREE.Vector4(c.x, c.y, c.z, R * 1.12), balls, d: dist, size })
  }
  const N0 = Math.round(13 * (0.6 + amt * 0.7)), N1 = Math.round(11 * (0.4 + amt)), N2 = CLOUDS - N0 - N1
  for (let i = 0; i < N0; i++) put((i + r.range(-0.3, 0.3)) / N0 * TAU, r.range(0.045, 0.13), r.range(5200, 8200), r.range(1000, 1900), r.range(0.8, 1.25))
  for (let i = 0; i < N1; i++) put((i + 0.5 + r.range(-0.3, 0.3)) / N1 * TAU, r.range(0.24, 0.5), r.range(2800, 4200), r.range(520, 950), r.range(0.7, 1.0))
  for (let i = 0; i < N2; i++) put((i + r.range(-0.4, 0.4)) / N2 * TAU, r.range(0.55, 1.2), r.range(2600, 3400), r.range(260, 480), r.range(0.55, 0.8))
  return list.sort((a, b) => a.d - b.d)
}

/** Cumulus clouds ray-marched once into a panorama: rgb = light (premultiplied), a = cover. */
export function cloudPanorama(renderer, p, sunDir, W = 4096, H = 1024) {
  const L = layout(p), rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, depthBuffer: false })
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { n: { value: billows() }, cl: { value: L.map((c) => c.c) }, balls: { value: L.flatMap((c) => c.balls) }, sun: { value: sunDir }, lit: { value: new THREE.Color(p.cloudLit) }, shade: { value: new THREE.Color(p.cloudShade) }, glow: { value: new THREE.Color(p.sunColor) }, hor: { value: new THREE.Color(p.skyHorizon) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp sampler3D; varying vec2 u; uniform sampler3D n; uniform vec4 cl[${CLOUDS}], balls[${CLOUDS * BALLS}]; uniform vec3 sun, lit, shade, glow, hor;
      // cauliflower cumulus: smooth union of balls, flat base, billow displacement. Lengths are relative to the cloud radius S.
      float dens(vec3 q, int c, float S, float fine){
        float d = 1e9, k = S * .10; for (int i = 0; i < ${BALLS}; i++) { vec4 b = balls[c * ${BALLS} + i]; float e = length(q - b.xyz) - b.w; float h = clamp(.5 + .5 * (d - e) / k, 0., 1.); d = mix(d, e, h) - k * h * (1. - h); }
        float base = cl[c].y - S * .02; d = max(d, (base - q.y) * 1.3 - S * .02 * texture(n, q * .9 / S).r);
        d -= (texture(n, q * .52 / S + float(c) * .37).r - .62) * S * .42;
        if (fine > .5) d -= (texture(n, q * 1.9 / S).g - .62) * S * .10;
        return smoothstep(S * .012, -S * .05, d);
      }
      void main(){
        float a = (u.x - .5) * 6.2831853, v = u.y; ${ELEV} float r = sqrt(max(0., 1. - vy * vy));
        vec3 d = vec3(cos(a) * r, vy, sin(a) * r), col = vec3(0.); float T = 1., mu = max(dot(d, sun), 0.);
        for (int c = 0; c < ${CLOUDS}; c++) {
          vec4 s = cl[c]; float b = dot(s.xyz, d), h2 = s.w * s.w - dot(s.xyz, s.xyz) + b * b; if (h2 <= 0. || b < 0. || T < .02) continue;
          float S = s.w, h = sqrt(h2), dt = 2. * S / 60., far = smoothstep(2600., 9500., length(s.xyz));
          vec3 cc = vec3(0.); float t = 1.;
          for (float x = b - h; x < b + h; x += dt) {
            vec3 q = d * x; float k = dens(q, c, S, 1.); if (k <= .002) continue;
            float o = 0., l = S * .035; for (int j = 0; j < 5; j++) { o += dens(q + sun * l, c, S, 0.) * l; l *= 1.75; }
            float light = exp(-o / S * 5.2), y = clamp((q.y - s.y) / (S * 1.1), 0., 1.);
            float crease = clamp((texture(n, q * .52 / S + float(c) * .37).r - .42) * 2.4, 0., 1.);        // soft shade between the billows
            vec3 amb = mix(shade * .80, mix(shade, lit, .62), y * .75 + crease * .25);
            vec3 e = mix(amb, lit * 1.14, light * (.72 + .28 * crease)) + glow * light * (pow(mu, 4.) * .35 + pow(mu, 30.) * .8);
            float al = 1. - exp(-k * dt / S * 26.); cc += t * al * e; t *= 1. - al; if (t < .01) break;
          }
          cc = mix(cc, mix(hor, lit, .15) * (1. - t), far * .55);
          col += T * cc; T *= t;
        }
        // a few high wisps
        vec2 w = d.xz / (d.y + .12); float ci = texture(n, vec3(w.x * .09 + w.y * .05, w.y * .5, .2)).r * .6 + texture(n, vec3(w.x * .21, w.y * 1.3, .7)).g * .4;
        ci = smoothstep(.60, .86, ci) * smoothstep(.06, .4, d.y) * .34; col += T * ci * mix(lit, hor, .2); T *= 1. - ci;
        gl_FragColor = vec4(col, 1. - T);
      }`,
  })
  const q = new FullScreenQuad(m), old = renderer.getRenderTarget(), K = 16
  // in slices, so no single draw is long enough to stall the GPU
  rt.scissorTest = true
  for (let i = 0; i < K; i++) { rt.scissor.set(i * W / K, 0, W / K, H); renderer.setRenderTarget(rt); q.render(renderer) }
  rt.scissorTest = false; renderer.setRenderTarget(old); q.dispose(); m.dispose()
  return rt
}
