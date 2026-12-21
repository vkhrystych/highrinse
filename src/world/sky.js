import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { cloudPanorama } from './clouds.js'
import { setAir } from './materials.js'

const SKY = `uniform vec3 top, mid, hor, sun, sunCol; uniform sampler2D pano; uniform float drift, cloudAmt;
  vec3 skyAt(vec3 n, float disc){
    float h = max(n.y, 0.);
    vec3 c = mix(hor, mid, 1. - exp(-h * 7.5)); c = mix(c, top, smoothstep(.12, .95, h));
    float s = max(dot(n, sun), 0.);
    float low = exp(-h * 5.);
    c += sunCol * (pow(s, 5.) * .17 + pow(s, 24.) * .22 + low * pow(s, 2.) * .16);
    c += sunCol * disc * (smoothstep(.99955, .9998, s) * 14. + pow(s, 700.) * 2.2);
    if (n.y > .016) {
      float v = sqrt((n.y - .015) / .985); vec2 uv = vec2(atan(n.z, n.x) / 6.2831853 + .5 + drift, v);
      vec4 k = textureLod(pano, uv, 0.) * cloudAmt; c = c * (1. - k.a) + k.rgb;
    }
    return c; }`

/** Sky, clouds, sun, haze and image-based light: one description, everything consistent. */
export class Sky {
  constructor(scene, renderer, p) {
    this.scene = scene
    this.group = new THREE.Group()
    scene.add(this.group)
    const sunDir = this.sunDir = new THREE.Vector3(...p.sunDir).normalize()
    this.pano = cloudPanorama(renderer, p, sunDir)
    this.uniforms = {
      top: { value: new THREE.Color(p.skyTop) }, mid: { value: new THREE.Color(p.skyMid) },
      hor: { value: new THREE.Color(p.skyHorizon) }, sun: { value: sunDir }, sunCol: { value: new THREE.Color(p.sunColor) },
      pano: { value: this.pano.texture }, drift: { value: 0 }, cloudAmt: { value: 1 },
    }
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: `varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(skyAt(normalize(d), 1.), 1.); }`,
    }))
    this.dome.frustumCulled = false; this.dome.renderOrder = -10
    this.group.add(this.dome)

    // image-based light from the very same sky
    const envScene = new THREE.Scene()
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { ...this.uniforms, gnd: { value: new THREE.Color(p.groundBounce) } },
      vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying vec3 d; uniform vec3 gnd; ${SKY} void main(){ vec3 n = normalize(d); vec3 c = skyAt(vec3(n.x, max(n.y, .0), n.z), 0.) + sunCol * pow(max(dot(n, sun), 0.), 90.) * 2.5; gl_FragColor = vec4(mix(gnd, c, smoothstep(-.10, .015, n.y)), 1.); }`,
    })))
    const pm = new THREE.PMREMGenerator(renderer)
    this.envRT = pm.fromScene(envScene, 0.01)
    scene.environment = this.envRT.texture
    scene.environmentIntensity = p.envIntensity ?? 0.55
    pm.dispose()

    scene.fog = new THREE.Fog(p.fog ?? p.skyHorizon, p.fogNear ?? 90, p.fogFar ?? 620)
    setAir(sunDir, new THREE.Color(p.fogSun ?? p.sunColor), p)

    this.sun = new SunLight(p.sunColor, p.sunIntensity ?? 3.4)
    this.sun.position.copy(sunDir)
    this.sun.castShadow = true
    const sh = this.sun.shadow
    sh.mapSize.set(4096, 4096); sh.camera.far = 270
    sh.bias = -0.00025; sh.normalBias = 0.05; sh.radius = 2.6
    // crisp near cascade: the first 30 m get a whole 4k map to themselves
    Object.defineProperty(sh._cascadeSplits, 1, { get: () => 30, set() {} })
    this.group.add(this.sun)
    this.hemi = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity ?? 1.1)
    this.group.add(this.hemi)
  }

  update(dt) { this.uniforms.drift.value += dt * 0.00035 }

  dispose() { this.scene.remove(this.group); this.envRT.dispose(); this.pano.dispose(); this.sun.dispose() }
}
