import * as THREE from 'three'
import { G } from '../world/materials.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color(), P = new THREE.Vector3()

/** Solid little bits: drops, bubbles, confetti, rubble. */
export class Bits {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.18, envMapIntensity: 1.3 }), n)
    this.m.frustumCulled = false; this.m.castShadow = false
    this.p = Array.from({ length: n }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0, g: 1, flat: 0, spin: 0 }))
    M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, M); this.m.setColorAt(i, C.set(0xffffff)) }
    scene.add(this.m)
  }
  add(x, y, z, vx, vy, vz, size, life, color, g = 1, flat = 0) {
    const i = this.i = (this.i + 1) % this.n
    Object.assign(this.p[i], { x, y, z, vx, vy, vz, s: size, life, max: life, g, flat, spin: Math.random() * 9 })
    this.m.setColorAt(i, C.set(color)); this.m.instanceColor.needsUpdate = true
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (p.life <= 0 && p.s === 0) continue
      p.life -= dt
      if (p.life <= 0) { p.s = 0; M.makeScale(0, 0, 0) } else {
        p.vy -= 9.8 * p.g * dt; if (p.flat) { p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.vy = Math.max(p.vy, -1.8) }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6 }
        const k = Math.min(1, p.life / p.max * 3) * p.s, sp = p.flat ? 1 : 1 + Math.min(1.6, Math.hypot(p.vx, p.vy, p.vz) * 0.1)
        if (p.flat) { p.spin += dt * 7; Q.setFromEuler(E.set(p.spin, p.spin * 0.7, 0)); S.set(k, k * 0.15, k * 0.7) } else { Q.setFromUnitVectors(UP, P.set(p.vx, p.vy + 1e-4, p.vz).normalize()); S.set(k, k * sp, k) }
        M.compose(P.set(p.x, p.y, p.z), Q, S)
      }
      this.m.setMatrixAt(i, M)
    }
    this.m.instanceMatrix.needsUpdate = true
  }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose() }
}
const UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler()

/** Soft camera-facing puffs: mist, dust, steam, sparkles (kind 1). */
export class Puffs {
  constructor(scene, n = 320) {
    this.n = n; this.i = 0
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; const pl = new THREE.PlaneGeometry(1, 1)
    g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv)
    this.a = new Float32Array(n * 4); this.b = new Float32Array(n * 4)
    g.setAttribute('a', new THREE.InstancedBufferAttribute(this.a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(this.b, 4)); g.instanceCount = n
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute vec4 a, b; varying vec2 vUv; varying vec4 vB; void main(){ vUv = uv; vB = b; vec4 mv = viewMatrix * vec4(a.xyz, 1.); mv.xy += position.xy * abs(a.w); gl_Position = projectionMatrix * mv; if (a.w < 0.) vB.a = -vB.a; }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vB; void main(){ vec2 q = vUv - .5; float al;
        if (vB.a < 0.) { float r = length(q), s = exp(-abs(q.x) * 34.) * smoothstep(.5, 0., abs(q.y)) + exp(-abs(q.y) * 34.) * smoothstep(.36, 0., abs(q.x)) + exp(-r * r * 260.); al = min(1., s) * -vB.a; }
        else al = smoothstep(.5, .12, length(q)) * vB.a;
        if (al < .004) discard; gl_FragColor = vec4(vB.rgb, al); }`,
    }))
    this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m)
    this.p = Array.from({ length: n }, () => ({ life: 0 }))
  }
  add(x, y, z, vx, vy, vz, size, grow, life, color, alpha, star = 0) {
    const i = this.i = (this.i + 1) % this.n; C.set(color)
    this.p[i] = { x, y, z, vx, vy, vz, size, grow, life, max: life, r: C.r, g: C.g, b: C.b, alpha, star }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i], o = i * 4
      if (p.life <= 0) { this.a[o + 3] = 0; continue }
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.6; p.vy *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6
      const t = Math.max(0, p.life / p.max), s = p.star ? p.size * Math.sin(t * Math.PI) : p.size + p.grow * (1 - t)
      this.a[o] = p.x; this.a[o + 1] = p.y; this.a[o + 2] = p.z; this.a[o + 3] = p.star ? -s : s
      this.b[o] = p.r; this.b[o + 1] = p.g; this.b[o + 2] = p.b; this.b[o + 3] = p.star ? 1 : p.alpha * Math.min(1, t * 2)
    }
    const at = this.m.geometry.attributes; at.a.needsUpdate = at.b.needsUpdate = true
  }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose() }
}

/** The pressure-washer fan: a dense core, ragged sheets of water around it, spray blooming where it hits. */
export class Spray {
  constructor(scene) {
    this.g = new THREE.Group(); this.u = { t: { value: 0 }, noise: G.uNoise }
    const head = `varying vec2 u; varying vec3 n; varying vec3 v; uniform float t; uniform sampler2D noise;`
    const vs = 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){ u = uv; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }'
    const cone = (r0, r1, frag) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 28, 10, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: vs, fragmentShader: head + frag })); m.frustumCulled = false; m.renderOrder = 4; this.g.add(m); return m }
    cone(0.03, 1, `void main(){ float y = u.y, f = abs(dot(n, v));
      float a = texture2D(noise, vec2(u.x * 3., y * .30 - t * 2.1)).b, b = texture2D(noise, vec2(u.x * 6. + .3, y * .55 - t * 3.4)).r, k = smoothstep(.38, .82, a * .65 + b * .5);
      float al = (k * .62 + .07) * smoothstep(0., .35, f) * mix(1., .30, y) * smoothstep(1., .90, y); gl_FragColor = vec4(mix(vec3(.80, .92, 1.), vec3(1.), k), al); }`)
    cone(0.022, 0.42, `void main(){ float y = u.y, f = abs(dot(n, v)); float b = texture2D(noise, vec2(u.x * 4., y * .4 - t * 4.2)).b;
      gl_FragColor = vec4(vec3(1.), (.30 + .55 * smoothstep(.35, .75, b)) * smoothstep(.05, .8, f) * mix(1., .12, y)); }`)
    this.hit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: vs,
      fragmentShader: head + `void main(){ vec2 q = (u - .5) * 2.; float r = length(q), a = atan(q.y, q.x) / 6.2831853; float s = texture2D(noise, vec2(a * 5., r * .35 - t * 1.7)).b, w = texture2D(noise, vec2(a * 9. + .4, r * .5 - t * 2.6)).r;
        float al = smoothstep(1., .25, r + (1. - s) * .35) * (.25 + .75 * smoothstep(.35, .75, s * .6 + w * .5)); gl_FragColor = vec4(vec3(.96, .99, 1.), al * .72); }` })); this.hit.renderOrder = 3; this.hit.visible = false
    this.g.visible = false; scene.add(this.g, this.hit)
  }
  set(on, from, to, r, dt) {
    this.g.visible = this.hit.visible = on; if (!on) return
    this.u.t.value += dt
    this.g.position.copy(from); P.subVectors(to, from); const l = P.length()
    this.g.quaternion.setFromUnitVectors(UP, P.divideScalar(l)); this.g.scale.set(r, l, r)
    this.hit.position.copy(to); this.hit.position.z += 0.1; this.hit.scale.setScalar(r * 3.1)
  }
  dispose() { this.g.removeFromParent(); this.hit.removeFromParent() }
}

/** The "that's clean!" glint sweeping across a finished window. */
export class Shine {
  constructor(scene, n = 5) {
    this.i = 0; this.list = Array.from({ length: n }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec2 u; uniform float k, asp; void main(){ float d = u.x * asp + u.y - mix(-.7, asp + 1.7, k); float b = exp(-d * d * 26.) + .55 * exp(-pow(d + .42, 2.) * 160.);
          float e = min(min(u.x * asp, (1. - u.x) * asp), min(u.y, 1. - u.y)), edge = exp(-e * 16.) * sin(k * 3.1416); gl_FragColor = vec4(vec3(1., .97, .88) * (b * .34 + edge * .30), 1.); }` }))
      m.visible = false; m.renderOrder = 6; m.userData.t = 9; scene.add(m); return m })
  }
  play(x, y, z, w, h) { const m = this.list[this.i = (this.i + 1) % this.list.length]; m.position.set(x, y, z); m.scale.set(w, h, 1); m.material.uniforms.asp.value = w / h; m.userData.t = 0; m.visible = true }
  update(dt) { for (const m of this.list) if (m.visible) { m.userData.t += dt / 0.85; const t = m.userData.t; m.material.uniforms.k.value = t * t * (3 - 2 * Math.min(1, t)); if (t >= 1) m.visible = false } }
}
