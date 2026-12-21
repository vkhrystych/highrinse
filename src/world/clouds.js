import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { rng } from '../core/util.js'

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

/** Cumulus field ray-marched once into a panorama: rgb = light (premultiplied), a = cover. */
export function cloudPanorama(renderer, p, sunDir, W = 3072, H = 896) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, depthBuffer: false })
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { n: { value: billows() }, sun: { value: sunDir }, lit: { value: new THREE.Color(p.cloudLit) }, shade: { value: new THREE.Color(p.cloudShade) }, glow: { value: new THREE.Color(p.sunColor) }, hor: { value: new THREE.Color(p.skyHorizon) }, cover: { value: p.cloudCover ?? 0.5 }, seed: { value: (p.seed ?? 1) * 1.37 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp sampler3D; varying vec2 u; uniform sampler3D n; uniform vec3 sun, lit, shade, glow, hor; uniform float cover, seed;
      const float LO = 700., HI = 1500.;
      float field(vec2 q){ return texture(n, vec3(q * .00017 + seed, .31)).r * .62 + texture(n, vec3(q * .00041 - seed, .77)).r * .38; }
      float dens(vec3 q, float fine){
        float h = (q.y - LO) / (HI - LO); if (h < 0. || h > 1.) return 0.;
        float c = (field(q.xz) - .665) * 2.6 + (cover - .5) * .8;
        c -= h * h * .55 + smoothstep(.06, 0., h) * .3;               // domed tops, flat bases
        if (c < -.2) return 0.;
        float b = texture(n, q * .00115 + seed).r; c += (b - .66) * 1.0;
        if (fine > .5) c += (texture(n, q * .0042).g - .66) * .30;
        return clamp(c * 6., 0., 1.);
      }
      void main(){
        float a = (u.x - .5) * 6.2831853, v = u.y; ${ELEV} float r = sqrt(max(0., 1. - vy * vy));
        vec3 d = vec3(cos(a) * r, vy, sin(a) * r);
        float t0 = LO / d.y, t1 = min(HI / d.y, t0 + 5200.), dt = (t1 - t0) / 72.;
        vec3 col = vec3(0.); float T = 1., tHit = 0., wHit = 0.; float mu = dot(d, sun);
        float ph = .55 + .45 * pow(max(mu, 0.), 6.) * 2.2;
        for (int i = 0; i < 72; i++) {
          float t = t0 + (float(i) + .5) * dt; vec3 q = d * t; float k = dens(q, 1.); if (k <= .001) continue;
          float s = 0., L = 26.; for (int j = 0; j < 6; j++) { s += dens(q + sun * L, 0.) * L * .55; L *= 1.62; }
          float beer = exp(-s * .0105), powder = 1. - exp(-(k * 60. + s) * .035);
          float h = (q.y - LO) / (HI - LO);
          vec3 amb = mix(shade * .82, mix(shade, lit, .55), smoothstep(0., .75, h));
          vec3 c = mix(amb, lit * 1.18, clamp(beer * (.62 + .38 * powder), 0., 1.)) + glow * beer * pow(max(mu, 0.), 5.) * .55;
          float al = 1. - exp(-k * dt * .034);
          col += T * al * c; tHit += T * al * t; wHit += T * al; T *= 1. - al; if (T < .01) break;
        }
        float A = 1. - T; float far = smoothstep(3500., 24000., tHit / max(wHit, 1e-3));
        col = mix(col, hor * A, far * .85); A *= 1. - smoothstep(.75, 1., far) ; col *= 1. - smoothstep(.75, 1., far);
        gl_FragColor = vec4(col, A);
      }`,
  })
  const q = new FullScreenQuad(m), old = renderer.getRenderTarget()
  // in slices, so no single draw is long enough to stall the GPU
  renderer.setRenderTarget(rt); rt.scissorTest = true
  for (let i = 0; i < 8; i++) { rt.scissor.set(i * W / 8, 0, W / 8, H); renderer.setRenderTarget(rt); q.render(renderer) }
  rt.scissorTest = false; renderer.setRenderTarget(old); q.dispose(); m.dispose()
  return rt
}
