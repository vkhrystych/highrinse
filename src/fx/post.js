import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { N8AOPass } from 'n8ao'

const V = new THREE.Vector3(), D = new THREE.Vector3()
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.15 }, far: { value: 1 },
    ink: { value: new THREE.Color(0x2a1838) }, inkAmt: { value: 0.5 }, vig: { value: 0.16 }, blur: { value: 0 }, speed: { value: 0 }, sat: { value: 1.06 },
    lift: { value: new THREE.Vector3(0.004, 0.002, 0.012) }, gain: { value: new THREE.Vector3(1.03, 1.0, 0.96) }, contrast: { value: 0.14 },
    sunUv: { value: new THREE.Vector3(0.5, 0.5, 0) }, sunCol: { value: new THREE.Color(1, 0.9, 0.7) }, aspect: { value: 1.6 },
    dof: { value: 0 }, focus: { value: 7 }, time: { value: 0 }, rays: { value: 1 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tDepth; uniform vec2 px; uniform float near, far, inkAmt, vig, blur, speed, sat, contrast, aspect, dof, focus, time, rays; uniform vec3 ink, lift, gain, sunUv, sunCol;
    float iz(vec2 uv){ float d = texture2D(tDepth, uv).x; return (far - d * (far - near)) / (near * far); }   // 1 / view depth, affine in d
    float coc(float m){ return clamp(abs(m - 1. / focus) * focus * 1.5 - .22, 0., 1.) * dof; }
    void main(){
      vec3 c; vec2 q = vUv - .5; float m = iz(vUv), z = 1. / max(m, 1e-6), here = 0.;
      if (blur > .001) { c = vec3(0.); for (int i = 0; i < 32; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 32.); c += min(texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * px * 24. * blur).rgb, vec3(3.)); } c /= 32.; c *= mix(1., .82, blur); }
      else if (speed > .001) { c = vec3(0.); for (int i = 0; i < 12; i++) c += texture2D(tDiffuse, .5 + q * (1. - speed * .11 * float(i) / 12. * smoothstep(.05, .5, length(q)))).rgb; c /= 12.; }
      else if (dof > .001) {
        here = coc(m); c = texture2D(tDiffuse, vUv).rgb; float w = 1.;
        for (int i = 1; i < 120; i++) { float a = float(i) * 2.39996, r = sqrt(float(i) / 120.); vec2 o = vUv + vec2(cos(a), sin(a)) * r * px * 13.; float mm = iz(o), k = coc(mm); k = mm < m ? min(k, here) : k;   // sharp foreground never bleeds, far blur never leaks over it
          float s = smoothstep(r - .12, r + .12, k); vec3 t = min(texture2D(tDiffuse, o).rgb, vec3(1.8)); s *= 1. + dot(t, vec3(.33)) * .8; c += t * s; w += s; } c /= w; }
      else c = texture2D(tDiffuse, vUv).rgb;
      // ink: second difference of 1/z is zero on planes, spikes on silhouettes and creases
      vec2 o = px * 1.05;
      float e = abs(iz(vUv + vec2(o.x, 0.)) + iz(vUv - vec2(o.x, 0.)) - 2. * m) + abs(iz(vUv + vec2(0., o.y)) + iz(vUv - vec2(0., o.y)) - 2. * m);
      e *= z; float k = smoothstep(.03, .14, e) * (1. - smoothstep(10., 60., z)) * inkAmt * (1. - blur) * (1. - here);
      c = mix(c, c * mix(ink, vec3(1.), .12) * 1.4, k);          // tinted by what it outlines, never flat black
      // sun shafts: march to the sun over the open-sky mask
      if (sunUv.z > .001 && rays > .5) {
        vec2 st = (sunUv.xy - vUv) / 28.; float L = 0., w = 1.; vec2 p = vUv + st * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
        for (int i = 0; i < 28; i++) { L += step(.99999, texture2D(tDepth, clamp(p, 0., 1.)).x) * w; w *= .955; p += st; }
        float dS = length((sunUv.xy - vUv) * vec2(aspect, 1.)); c += sunCol * L / 28. * sunUv.z * (.30 * exp(-dS * 2.4) + .05);
      }
      float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, sat), 0.);
      c = c * gain + lift * (1. - smoothstep(0., .5, l));
      vec3 x = sqrt(clamp(c, 0., 1.)), y = 1. - x; c *= 1. + contrast * (x * y * 2.4 - y * y * 1.5);   // soft S-curve, exactly neutral at white
      c *= 1. - vig * smoothstep(.35, 1., length(q * vec2(1.05, 1.15)) * 1.25);
      c += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004;
      gl_FragColor = vec4(max(c, 0.), 1.);
    }`,
}

export class Post {
  constructor(renderer, scene, camera, quality) {
    this.renderer = renderer
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }))
    this.ao = new N8AOPass(scene, camera, 4, 4)
    Object.assign(this.ao.configuration, { aoRadius: 1.7, distanceFalloff: 0.7, intensity: 2.4, gammaCorrection: false, halfRes: true, aoSamples: 16, denoiseSamples: 8, denoiseRadius: 10 })
    this.ao.configuration.color = new THREE.Color(0x3a1d3a)
    this.composer.addPass(this.ao)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.75, 1.0)
    this.composer.addPass(this.bloom)
    this.grade = new ShaderPass(GradeShader)
    this.composer.addPass(this.grade)
    this.composer.addPass(new OutputPass())
    this.setQuality(quality)
  }
  setQuality(q) {
    this.q = q
    const rt = this.ao.beautyRenderTarget
    rt.samples = q === 'low' ? 0 : 4; rt.dispose()
    this.ao.configuration.intensity = q === 'low' ? 0 : 2.4; this.grade.uniforms.rays.value = q === 'low' ? 0 : 1
    this.bloom.enabled = q !== 'low'
    this.resize()
  }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, this.q === 'high' ? 2 : this.q === 'low' ? 1 : 1.5)
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h)
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h)
    this.grade.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)).multiplyScalar(Math.max(1, pr))
  }
  /** Mood of a job: sun for the shafts, colour grade. */
  mood(sun, p) {
    const u = this.grade.uniforms; this.sun = sun; u.sunCol.value.set(p.sunColor)
    u.lift.value.fromArray(p.lift ?? [0.004, 0.002, 0.012]); u.gain.value.fromArray(p.gain ?? [1.03, 1, 0.96]); u.sat.value = p.sat ?? 1.06; u.contrast.value = p.contrast ?? 0.14
  }
  render(camera, dt) {
    const u = this.grade.uniforms
    u.tDepth.value = this.ao.beautyRenderTarget.depthTexture
    u.near.value = camera.near; u.far.value = camera.far
    u.aspect.value = camera.aspect; u.time.value = (u.time.value + dt * 60) % 997
    if (this.sun) { V.copy(this.sun).multiplyScalar(1000).add(camera.position).project(camera); camera.getWorldDirection(D); const f = D.dot(this.sun); u.sunUv.value.set(V.x * 0.5 + 0.5, V.y * 0.5 + 0.5, Math.max(0, Math.min(1, (f - 0.25) * 2.2))) }
    this.composer.render(dt)
  }
}
