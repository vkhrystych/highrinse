import * as THREE from 'three'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color(), P = new THREE.Vector3()

/** Solid little bits: drops, bubbles, confetti, rubble. */
export class Bits {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.25 }), n)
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
        if (vB.a < 0.) { float s = max(0., 1. - abs(q.x) * abs(q.y) * 160.) * smoothstep(.5, .0, length(q)); al = s * -vB.a; }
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

/** The pressure-washer fan. */
export class Spray {
  constructor(scene) {
    const g = new THREE.CylinderGeometry(1, 0.03, 1, 24, 8, true).translate(0, 0.5, 0)
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; void main(){ u = uv; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 u; varying vec3 n; varying vec3 v; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2))) * 43758.5); }
        void main(){ float s = h(vec2(floor(u.x * 46.), floor(u.y * 5. - t * 26.))); float s2 = h(vec2(floor(u.x * 90.), floor(u.y * 9. - t * 38.)));
          float a = (.14 + .5 * step(.55, s) + .35 * step(.7, s2)) * (1. - .55 * u.y) * (.35 + .65 * abs(dot(n, v))); gl_FragColor = vec4(vec3(.93, .98, 1.), a); }`,
    }))
    this.m.visible = false; this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m)
  }
  set(on, from, to, r, dt) {
    this.m.visible = on; if (!on) return
    this.m.material.uniforms.t.value += dt
    this.m.position.copy(from); P.subVectors(to, from); const l = P.length()
    this.m.quaternion.setFromUnitVectors(UP, P.divideScalar(l)); this.m.scale.set(r, l, r)
  }
  dispose() { this.m.removeFromParent() }
}
