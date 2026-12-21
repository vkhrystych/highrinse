import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng } from '../core/util.js'

export class Sky {
  constructor(scene, renderer, p) {
    this.scene = scene
    this.group = new THREE.Group()
    scene.add(this.group)
    const sunDir = new THREE.Vector3(...p.sunDir).normalize()
    this.uniforms = {
      top: { value: new THREE.Color(p.skyTop) }, mid: { value: new THREE.Color(p.skyMid) },
      hor: { value: new THREE.Color(p.skyHorizon) }, sun: { value: sunDir }, sunCol: { value: new THREE.Color(p.sunColor) },
    }
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: `varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, hor, sun, sunCol;
        void main(){ vec3 n = normalize(d); float h = n.y;
          vec3 c = mix(hor, mid, smoothstep(-0.02, 0.28, h)); c = mix(c, top, smoothstep(0.22, 0.85, h));
          float s = max(dot(n, sun), 0.);
          c += sunCol * (pow(s, 900.) * 9. + pow(s, 60.) * .28 + pow(s, 7.) * .16);
          gl_FragColor = vec4(c, 1.); }`,
    })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), domeMat)
    this.dome.frustumCulled = false; this.dome.renderOrder = -10
    this.group.add(this.dome)

    // environment light from the same gradient
    const envScene = new THREE.Scene()
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { ...this.uniforms, gnd: { value: new THREE.Color(p.groundBounce) } },
      vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, hor, sun, sunCol, gnd;
        void main(){ vec3 n = normalize(d); float h = n.y;
          vec3 c = mix(hor, mid, smoothstep(0., .3, h)); c = mix(c, top, smoothstep(.25, .9, h));
          c = mix(gnd, c, smoothstep(-.08, .02, h)); c += sunCol * pow(max(dot(n, sun),0.), 40.) * 1.2;
          gl_FragColor = vec4(c, 1.); }`,
    }))
    envScene.add(envDome)
    const pm = new THREE.PMREMGenerator(renderer)
    this.envRT = pm.fromScene(envScene, 0.02)
    scene.environment = this.envRT.texture
    scene.environmentIntensity = p.envIntensity ?? 0.55
    pm.dispose()

    scene.fog = new THREE.Fog(p.fog ?? p.skyHorizon, p.fogNear ?? 90, p.fogFar ?? 620)

    this.sun = new SunLight(p.sunColor, p.sunIntensity ?? 3.4)
    this.sun.position.copy(sunDir)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(p.shadowSize ?? 4096, p.shadowSize ?? 4096)
    this.sun.shadow.camera.far = 230
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.09
    this.sun.shadow.radius = 2.2
    this.group.add(this.sun)
    this.hemi = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity ?? 1.1)
    this.group.add(this.hemi)

    this.clouds = this.makeClouds(p)
  }

  makeClouds(p) {
    const r = rng(p.seed ?? 5)
    const g = new THREE.Group()
    const m = new THREE.ShaderMaterial({
      fog: false, transparent: false,
      uniforms: {
        sun: this.uniforms.sun, lit: { value: new THREE.Color(p.cloudLit) }, shade: { value: new THREE.Color(p.cloudShade) },
        hor: this.uniforms.hor,
      },
      vertexShader: `varying vec3 n; varying vec3 w; varying vec3 v; void main(){ n = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position,1.); w = wp.xyz; v = normalize(cameraPosition - w); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `varying vec3 n; varying vec3 w; varying vec3 v; uniform vec3 sun, lit, shade, hor;
        void main(){ vec3 N = normalize(n); float l = dot(N, sun) * .5 + .5; l = smoothstep(.25, .8, l) * .75 + smoothstep(-.6, .6, N.y) * .25;
          vec3 c = mix(shade, lit, l); float rim = pow(1. - max(dot(N, v), 0.), 2.); c = mix(c, lit * 1.08, rim * .5);
          float d = length(w.xz - cameraPosition.xz); c = mix(c, hor, smoothstep(250., 1100., d) * .8); gl_FragColor = vec4(c, 1.); }`,
    })
    for (let i = 0; i < 26; i++) {
      const parts = [], n = 5 + Math.floor(r() * 6), len = r.range(20, 52)
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? 0 : k / (n - 1) - 0.5, rad = (1 - Math.abs(t) * 1.3) * r.range(8, 15) + 4
        const s = new THREE.IcosahedronGeometry(rad, 4)
        s.scale(1.25, 0.72, 1); s.translate(t * len + r.range(-3, 3), rad * 0.42, r.range(-7, 7))
        parts.push(s)
      }
      const geo = mergeGeometries(parts)
      // flatten the bottom like a cartoon cumulus
      const pos = geo.attributes.position
      for (let q = 0; q < pos.count; q++) if (pos.getY(q) < 0) pos.setY(q, pos.getY(q) * 0.18)
      geo.computeVertexNormals()
      const c = new THREE.Mesh(geo, m)
      const a = r() * Math.PI * 2, d = r.range(230, 760)
      c.position.set(Math.cos(a) * d, r.range(95, 235), Math.sin(a) * d)
      c.rotation.y = r() * 6; c.scale.setScalar(r.range(0.8, 1.7))
      c.userData.v = r.range(0.6, 1.6)
      g.add(c)
    }
    this.group.add(g)
    return g
  }

  update(dt) {
    for (const c of this.clouds.children) {
      c.position.x += c.userData.v * dt
      if (c.position.x > 800) c.position.x = -800
    }
  }

  dispose() { this.scene.remove(this.group); this.envRT.dispose(); this.sun.dispose() }
}
