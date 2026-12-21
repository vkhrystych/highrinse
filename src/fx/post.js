import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { N8AOPass } from 'n8ao'

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.15 }, far: { value: 1 },
    ink: { value: new THREE.Color(0x2a1838) }, inkAmt: { value: 0.6 }, vig: { value: 0.28 }, blur: { value: 0 }, speed: { value: 0 }, sat: { value: 0.98 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tDepth; uniform vec2 px; uniform float near, far, inkAmt, vig, blur, speed, sat; uniform vec3 ink;
    float iz(vec2 uv){ float d = texture2D(tDepth, uv).x; return (far - d * (far - near)) / (near * far); }   // 1 / view depth, affine in d
    void main(){
      vec3 c;
      vec2 q = vUv - .5;
      if (blur > .001) { c = vec3(0.); float w = 0.; for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 24.); vec3 s = min(texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * px * 22. * blur).rgb, vec3(3.)); c += s; w += 1.; } c /= w; c *= mix(1., .8, blur); }
      else if (speed > .001) { c = vec3(0.); for (int i = 0; i < 10; i++) c += texture2D(tDiffuse, .5 + q * (1. - speed * .10 * float(i) / 10. * smoothstep(.05, .5, length(q)))).rgb; c /= 10.; }
      else c = texture2D(tDiffuse, vUv).rgb;
      // ink: second difference of 1/z is zero on planes, spikes on silhouettes and creases
      float m = iz(vUv), z = 1. / max(m, 1e-6);
      vec2 o = px * 1.1;
      float e = abs(iz(vUv + vec2(o.x, 0.)) + iz(vUv - vec2(o.x, 0.)) - 2. * m) + abs(iz(vUv + vec2(0., o.y)) + iz(vUv - vec2(0., o.y)) - 2. * m);
      e *= z; float k = smoothstep(.02, .10, e) * (1. - smoothstep(18., 85., z)) * inkAmt * (1. - blur);
      c = mix(c, ink * (.15 + .5 * dot(c, vec3(.33))), k);
      float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, sat), 0.);
      c = mix(c, c * vec3(1.04, 1., .95), smoothstep(.2, 1.2, l)); c += (1. - smoothstep(0., .35, l)) * vec3(.006, .002, .014);
      c *= 1. - vig * smoothstep(.35, .95, length(q * vec2(1.05, 1.15)) * 1.25);
      gl_FragColor = vec4(c, 1.);
    }`,
}

export class Post {
  constructor(renderer, scene, camera, quality) {
    this.renderer = renderer
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }))
    this.ao = new N8AOPass(scene, camera, 4, 4)
    Object.assign(this.ao.configuration, { aoRadius: 1.6, distanceFalloff: 0.6, intensity: 2.6, gammaCorrection: false, halfRes: true, aoSamples: 16, denoiseSamples: 6, denoiseRadius: 8 })
    this.ao.configuration.color = new THREE.Color(0x24143a)
    this.composer.addPass(this.ao)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.6, 1.0)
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
    this.ao.configuration.intensity = q === 'low' ? 0 : 2.6
    this.bloom.enabled = q !== 'low'
    this.resize()
  }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, this.q === 'high' ? 2 : this.q === 'low' ? 1 : 1.5)
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h)
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h)
    this.grade.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)).multiplyScalar(Math.max(1, pr))
  }
  render(camera, dt) {
    const u = this.grade.uniforms
    u.tDepth.value = this.ao.beautyRenderTarget.depthTexture
    u.near.value = camera.near; u.far.value = camera.far
    this.composer.render(dt)
  }
}
