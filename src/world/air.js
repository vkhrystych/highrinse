import * as THREE from 'three'
import { rng, TAU } from '../core/util.js'

/** Things that live between the roofs and the clouds: bird flocks and a tiny airliner drawing a line. */
export class AirLife {
  constructor(scene, L) {
    this.group = new THREE.Group(); scene.add(this.group); this.t = 0
    const r = rng((L.seed || 1) + 77), H = L.H, n = 46
    // a bird is a body and two wings; the wings flap in the vertex shader
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, .42, -.09, 0, -.1, .09, 0, -.1,   -.09, 0, -.1, 0, 0, -.45, .09, 0, -.1,
      0, 0, .16, 0, 0, -.16, -.55, 0, .02,   -.55, 0, .02, 0, 0, -.16, -1.15, 0, -.22,
      0, 0, .16, .55, 0, .02, 0, 0, -.16,   .55, 0, .02, 1.15, 0, -.22, 0, 0, -.16], 3))
    const a = new Float32Array(n * 4), b = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) {
      const f = Math.floor(i / 16), q = [[60, 70, 14, 0.13], [-85, 120, 34, -0.1], [30, 48, -9, 0.17]][f]
      a.set([q[0] + r.range(-3, 3), H + q[2] + r.range(-4, 4), 60 + f * 55, q[1] + r.range(-9, 9)], i * 4)      // cx, y, cz, radius
      b.set([f * 2.1 + r.range(-0.17, 0.17), q[3], r.range(0, 9), r.range(0.85, 1.25)], i * 4)                   // phase, speed, flap, size
    }
    g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4))
    this.u = { t: { value: 0 }, col: { value: new THREE.Color(L.env.cloudShade).multiplyScalar(0.32) }, fog: { value: new THREE.Color(L.env.fog) } }
    const ig = new THREE.InstancedBufferGeometry(); ig.attributes = g.attributes; ig.instanceCount = n
    const birds = new THREE.Mesh(ig, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 a, b; uniform float t; varying float z; void main(){
        float an = b.x + t * b.y, w = abs(position.x), glide = smoothstep(-.1, .5, sin(t * .35 + b.z)); vec3 p = position * b.w * 1.15;
        p.y += sin(t * 9. + b.z * 3.) * w * w * .42 * glide + w * .12; float s = sign(b.y), bank = -.35 * s; p.xy = mat2(cos(bank), sin(bank), -sin(bank), cos(bank)) * p.xy;
        vec3 fw = vec3(-sin(an), 0., cos(an)) * s, rt = vec3(fw.z, 0., -fw.x);
        vec3 c = vec3(a.x + cos(an) * a.w, a.y + sin(t * .4 + b.z) * 1.6, a.z + sin(an) * a.w);
        vec4 mv = viewMatrix * vec4(c + fw * p.z + rt * p.x + vec3(0., p.y, 0.), 1.); z = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'uniform vec3 col, fog; varying float z; void main(){ gl_FragColor = vec4(mix(col, fog, smoothstep(60., 420., z) * .75), 1.); }',
    })); birds.frustumCulled = false; this.group.add(birds)

    // airliner + contrail
    this.plane = new THREE.Group()
    const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(L.env.cloudLit), fog: false })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(2.2, 26, 4, 10).rotateZ(Math.PI / 2), white), wing = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 34), white), tail = new THREE.Mesh(new THREE.BoxGeometry(3, 8, 0.6).translate(-13, 4, 0), white)
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(620, 9, 1, 1).rotateX(-Math.PI / 2).translate(-326, 0, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(L.env.cloudLit) } }, vertexShader: 'varying vec2 u; void main(){ u = uv; vec3 p = position; p.z *= mix(3.2, .5, uv.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 c; void main(){ gl_FragColor = vec4(c, smoothstep(0., .7, u.x) * smoothstep(0., .45, .5 - abs(u.y - .5)) * .75); }' }))
    this.plane.add(body, wing, tail, trail); this.plane.rotation.y = 0.5; this.group.add(this.plane); this.H = H
  }
  update(dt) {
    this.t += dt; this.u.t.value = this.t
    const s = ((this.t * 26 + 700) % 2600) - 1300; this.plane.position.set(Math.cos(0.5) * s, this.H + 520, 900 - Math.sin(0.5) * s)
  }
}
