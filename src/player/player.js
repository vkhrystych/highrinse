import * as THREE from 'three'
import { Character } from './character.js'
import { clamp, damp, dampAngle, smooth, lerp, TAU } from '../core/util.js'
import { TOOLS } from '../world/workmask.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const HIP = 0.88            // hip height when standing
const WALL = 0.74                  // hips to wall with the feet planted
const GRAV = 15
const a = V(), b = V(), c = V(), q = new THREE.Quaternion(), e = new THREE.Euler()

/** What a client sends to the simulation. Keep it serialisable: this is the future network packet. */
export const emptyInput = () => ({ x: 0, y: 0, run: false, jump: false, use1: false, use2: false, yaw: Math.PI, aimX: 0, aimY: 0, aiming: false })

export class Player {
  constructor(game, outfit) {
    this.g = game
    this.ch = new Character(game.scene, outfit)
    this.pos = V(); this.vel = V(); this.yaw = 0         // pos = hips
    this.mode = 'walk'; this.t = 0
    this.E = V(); this.L = 0
    this.footW = [V(), V()]; this.footStep = [0, 0]; this.footFrom = [V(), V()]
    this.aim = V(); this.lastAim = null; this.using = null
    this.grounded = true; this.air = 0; this.dizzy = 0; this.busy = null
    this.lag = 0
  }
  place(x, y, z, yaw) { this.pos.set(x, y + HIP, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.mode = 'walk'; this.ch.dead = false; this.ch.scareT = 0; this.ch.squash = 1; this.ch.root.quaternion.setFromEuler(e.set(0, yaw, 0)); this.ch.gear.visible = false }

  // ------------------------------------------------------------------ helpers
  support(x, y, z, r = 0.28) {
    let h = 0, hit = null
    for (const k of this.g.colliders) if (x > k.min[0] - r && x < k.max[0] + r && z > k.min[2] - r && z < k.max[2] + r && k.max[1] <= y + 0.36 && k.max[1] > h) { h = k.max[1]; hit = k }
    return [h, hit]
  }
  push(p, r = 0.32) {
    const lo = p.y - HIP + 0.36, hi = p.y + 0.9
    for (const k of this.g.colliders) {
      if (hi < k.min[1] || lo > k.max[1]) continue
      const x0 = k.min[0] - r, x1 = k.max[0] + r, z0 = k.min[2] - r, z1 = k.max[2] + r
      if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue
      const d = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = Math.min(...d)
      if (m === d[0]) p.x = x0; else if (m === d[1]) p.x = x1; else if (m === d[2]) p.z = z0; else p.z = z1
    }
  }

  // ------------------------------------------------------------------ main step
  update(dt, inp, t) {
    this.t += dt; this.using = null
    const m = this.mode
    if (m === 'walk') this.walk(dt, inp, t)
    else if (m === 'over') this.over(dt, t)
    else if (m === 'rope') { const n = 2; for (let i = 0; i < n; i++) this.rope(dt / n, inp); this.ropePose(dt, inp, t) } else if (m === 'fall') this.fall(dt, t)
    else if (m === 'splat') this.splat(dt, t)
    if (this.mode !== 'rope') this.lastAim = null
    const ch = this.ch
    ch.root.position.copy(this.pos)
    if (this.dizzy > 0) this.dizzy -= dt
    ch.stars.visible = this.mode === 'splat' ? this.t > 0.35 : this.dizzy > 0
    ch.update(dt, t)
  }

  walk(dt, inp, t) {
    const ch = this.ch, p = this.pos, v = this.vel
    const sp = this.busy ? 0 : inp.run ? 6.2 : 3.9, len = Math.hypot(inp.x, inp.y)
    let tx = 0, tz = 0
    if (len > 0.05 && sp) { const s = Math.sin(inp.yaw), k = Math.cos(inp.yaw), ix = inp.x / Math.max(1, len), iy = inp.y / Math.max(1, len); tx = (s * iy - k * ix) * sp; tz = (k * iy + s * ix) * sp }
    const acc = this.grounded ? 14 : 3
    v.x = damp(v.x, tx, acc, dt); v.z = damp(v.z, tz, acc, dt)
    p.x += v.x * dt; p.z += v.z * dt; this.push(p)
    v.y -= GRAV * dt; p.y += v.y * dt
    const [h, hit] = this.support(p.x, p.y - HIP + Math.max(0, -v.y * dt), p.z)
    const was = this.grounded; this.grounded = false
    if (p.y - HIP <= h && v.y <= 0) {
      if (hit?.bounce && v.y < -4) { v.y *= -hit.bounce; this.g.on('boing', p) } else {
        if (!was && v.y < -5) { ch.squash = 0.86; this.g.on('land', p) }
        p.y = h + HIP; v.y = 0; this.grounded = true
      }
    }
    this.air = this.grounded ? 0 : this.air + dt
    if (inp.jump && this.grounded && !this.busy) { v.y = 6.1; this.grounded = false; this.g.on('jump', p) }
    ch.squash = damp(ch.squash, 1, 10, dt)
    // more than a couple of storeys down is a proper fall
    if (!this.grounded && v.y < -11.5) return this.startFall(null)
    const sv = Math.hypot(v.x, v.z)
    if (sv > 0.4) this.yaw = dampAngle(this.yaw, Math.atan2(v.x, v.z), 12, dt)
    if (this.busy) { this.yaw = dampAngle(this.yaw, Math.atan2(this.busy.x - p.x, this.busy.z - p.z), 9, dt) }
    ch.root.quaternion.setFromEuler(e.set(0, this.yaw, 0))
    const ph = ch.phase
    ch.stand(t, this.grounded ? sv : 0, this.air > 0.08, dt)
    if (this.busy) ch.reach(this.busy, 0.07 + 0.05 * Math.sin(t * 9))
    if (Math.floor(ph / Math.PI) !== Math.floor(ch.phase / Math.PI) && sv > 0.6 && this.grounded) this.g.on('step', p)
    ch.setTool(null)
    let ly = inp.yaw - this.yaw; ly = Math.atan2(Math.sin(ly), Math.cos(ly)); ch.look.ty = Math.abs(ly) < 1.9 ? ly : 0; ch.look.tp = this.busy ? 0.35 : -(inp.pitch || 0) * 0.6
    ch.scareT = p.y > 20 && p.z > -1.2 && this.g.nearEdge(p) ? 0.35 : 0
  }

  // ------------------------------------------------------------------ roof edge -> facade
  startOver(strip, attached) {
    const B = this.g.b, x = B.strips[strip]
    this.mode = 'over'; this.t = 0; this.from = this.pos.clone(); this.attached = attached; this.strip = strip
    this.E.set(x, B.edgeY, B.edgeZ); this.to = V(x, B.edgeY - 1.75, WALL + B.bump(x, B.edgeY - 1.75)); this.yaw0 = this.yaw
    this.ch.gear.visible = attached
  }
  over(dt, t) {
    const T = 1.25, k = clamp(this.t / T), B = this.g.b, ch = this.ch, p = this.pos
    const top = a.set(this.to.x, B.edgeY + 0.5, -0.05)
    if (k < 0.5) { const s = smooth(0, 0.5, k); p.lerpVectors(this.from, top, s); p.y = lerp(this.from.y, top.y, Math.sin(s * Math.PI / 2)) } else { const s = smooth(0.5, 1, k); p.lerpVectors(top, this.to, s); p.z = lerp(top.z, this.to.z, Math.sin(s * Math.PI / 2)) + Math.sin(s * Math.PI) * 0.25 }
    this.yaw = dampAngle(this.yaw, k > 0.3 ? Math.PI : 0, 9, dt)
    ch.root.quaternion.setFromEuler(e.set(0, this.yaw, 0))
    ch.stand(t, 0, false, dt); ch.reach(b.set(p.x, B.edgeY, 0), 0.2); ch.scareT = 0.5
    ch.look.ty = 0; ch.look.tp = 0.5
    if (k >= 1) {
      if (!this.attached) { this.vel.set(0, -1, 0.6); this.startFall('noclip'); return }
      this.mode = 'rope'; this.t = 0; this.vel.set(0, 0, 0); this.L = p.distanceTo(this.E); this.contact = true
      for (const i of [0, 1]) { this.footW[i].set(p.x + (i ? -0.17 : 0.17), p.y - 0.42, this.g.b.bump(p.x, p.y - 0.42)); this.footStep[i] = 0 }
      this.g.on('hang', p)
    }
  }
  climbBack() {
    this.mode = 'walk'; this.pos.set(this.E.x, this.g.b.H + HIP, -0.85); this.vel.set(0, 0, 0); this.yaw = Math.PI; this.ch.gear.visible = false; this.g.on('back', this.pos)
  }

  // ------------------------------------------------------------------ hanging: a pendulum with feet
  rope(dt, inp) {
    const p = this.pos, v = this.vel, E = this.E, B = this.g.b
    const bump = B.bump(p.x, p.y - 0.42), wz = WALL + bump
    this.contact = p.z <= wz + 0.05
    const L = Math.max(1, this.L), gx = 9.8 * (p.x - E.x) / L
    if (this.contact) {
      // feet on the wall: run sideways, friction holds small angles
      const target = inp.x * (inp.run ? 3.4 : 2.4)
      let ax = clamp((target - v.x) * 9, -7.2, 7.2)
      if (!inp.x) { ax = clamp(gx - v.x * 9, -3.2, 3.2) }
      v.x += (ax - gx) * dt
    } else { v.x += (-gx + inp.x * 1.6) * dt; v.x *= 1 - 0.25 * dt }
    v.x += (this.g.windX || 0) * (this.contact ? 0.35 : 1) * dt
    v.y -= GRAV * dt
    v.z -= (this.contact ? 2 : 8.2) * dt                  // stylised pull back to the wall: real long ropes would take forever
    // rope through the descender
    let rate = 0
    if (inp.y < 0) rate = this.contact ? (inp.run ? 4.6 : 2.0) : 5.6
    else if (inp.y > 0 && this.contact && this.g.rig.active === 'main') rate = -1.35
    this.rate = damp(this.rate || 0, rate, 7, dt)
    if (inp.jump && this.contact && !this.jumped) { v.z = 4.4; v.y += 1.0; this.contact = false; this.jumped = true; this.g.on('push', p) }
    if (!inp.jump) this.jumped = false

    const ox = p.x, oy = p.y
    let nL = Math.max(1.2, this.L + this.rate * dt)
    p.addScaledVector(v, dt)
    // constraint
    a.subVectors(p, E); const d = a.length()
    if (d > nL) { a.divideScalar(d); p.copy(E).addScaledVector(a, nL); const vn = v.dot(a); if (vn > 0) { v.addScaledVector(a, -vn) } this.tension = 1 } else this.tension = 0.4
    if (this.rate < -0.01 && this.contact) v.y = 0
    // obstacles: shallow ledges you step over, deep ones you have to clear by pushing off
    const nb = B.bump(p.x, p.y - 0.42)
    this.blocked = false
    if (nb > bump + 0.3 && p.z < WALL + nb - 0.12 && !(inp.y > 0 && B.bump(ox, p.y - 0.42) > bump + 0.3)) {
      if (B.bump(ox, p.y - 0.42) <= bump + 0.3) { p.x = ox; v.x *= -0.2; this.blocked = !!inp.x } else { p.y = oy; v.y = 0; if (B.bump(p.x, oy - 0.42) > bump + 0.3) { p.x = ox; v.x = 0 } nL = this.L; this.rate = Math.min(0, this.rate); this.blocked = inp.y < 0 }
    }
    this.L = nL
    const fz = WALL + B.bump(p.x, p.y - 0.42)
    if (p.z < fz) {
      if (!this.contact && v.z < -1.2) { this.g.on('thump', p, -v.z); this.ch.squash = 0.94; this.g.rig.shock(0.5) }
      p.z = Math.max(p.z, Math.min(fz, damp(p.z, fz, 26, dt) + 0.002)); if (v.z < 0) v.z = 0
    }
    p.x = clamp(p.x, -B.W / 2 - 1.5, B.W / 2 + 1.5)
    if (p.y > E.y - 1.5 && inp.y > 0) return this.climbBack()
    if (p.y <= HIP + 0.02) { p.y = HIP; this.mode = 'walk'; this.grounded = true; this.vel.set(0, 0, 0); this.yaw = Math.PI; this.ch.gear.visible = false; this.g.on('ground', p) }
  }
  /** Main rope let go: drop until the second one bites. */
  drop(m) { this.L += m; this.vel.y -= 2; this.vel.x += (Math.random() - 0.5) * 3; this.vel.z += 1.6; this.panic = 1.8 }

  ropePose(dt, inp, t) {
    if (this.mode !== 'rope') return
    const ch = this.ch, p = this.pos, v = this.vel, B = this.g.b
    const lean = clamp((p.x - this.E.x) / Math.max(3, this.L), -0.5, 0.5)
    this.panic = Math.max(0, (this.panic || 0) - dt)
    ch.speed = 18; ch.squash = damp(ch.squash, 1, 9, dt)
    e.set(0.06, Math.PI, -lean * 0.8 - v.x * 0.03, 'YXZ'); q.setFromEuler(e); ch.root.quaternion.slerp(q, 1 - Math.exp(-10 * dt)); this.yaw = Math.PI
    ch.root.position.copy(p); ch.root.updateMatrixWorld(true)
    // feet
    for (const i of [0, 1]) {
      const s = i ? 1 : -1
      if (this.contact) {
        const wx = p.x - s * 0.18 + v.x * 0.1, wy = p.y - 0.42 + (v.y * 0.09), wz = B.bump(wx, wy, 0.05) + 0.1
        const f = this.footW[i]
        if (this.footStep[i] <= 0 && Math.hypot(f.x - wx, f.y - wy) > 0.3 && this.footStep[1 - i] <= 0.4) { this.footStep[i] = 1; this.footFrom[i].copy(f); this.g.on('wallstep', p) }
        if (Math.hypot(f.x - wx, f.y - wy) > 0.75) f.set(wx, wy, wz)
        if (this.footStep[i] > 0) { this.footStep[i] = Math.max(0, this.footStep[i] - dt * 6.5); const k = 1 - this.footStep[i]; f.lerpVectors(this.footFrom[i], a.set(wx, wy, wz), smooth(0, 1, k)); f.z += Math.sin(k * Math.PI) * 0.16 } else f.z = damp(f.z, wz, 20, dt)
        ch.toLocal(f, ch.footT[i]); ch.footPitchT[i] = -1.25
      } else {
        this.footW[i].set(p.x - s * 0.18, p.y - 0.42, p.z - WALL + 0.1); this.footStep[i] = 0
        ch.footT[i].set(s * 0.2, -0.5 - 0.05 * Math.sin(t * 5 + i * 2), 0.5); ch.footPitchT[i] = -0.9
      }
    }
    ch.leanT = -0.2 + (this.contact ? 0 : 0.18); ch.twistT = 0; ch.rollT = 0; ch.bob = 0
    // one hand on the rope, the other works: whichever is on the side of the aim
    if (inp.aiming) { const ax = inp.aimX - p.x; if (ax < -0.25) ch.useHand(1); else if (ax > 0.25) ch.useHand(0) }
    const W = ch.toolHand, O = 1 - W, S = W ? 1 : -1
    ch.handT[O].set(-0.06 * S, 0.5 + 0.04 * Math.sin(t * 9) * Math.min(1, Math.abs(this.rate || 0)), 0.36)
    ch.handT[W].set(0.34 * S, 0.08, 0.3)
    const tools = this.g.L.tools
    const want = this.busyUse || (inp.use1 ? tools[0] : inp.use2 ? tools[1] : null)
    ch.work = want ? 1 : 0                                 // acting only: eyes on the tool, tongue out
    if (want) this.held = want
    ch.setTool(this.held || tools[0])
    const T = TOOLS[ch.tool]
    if (inp.aiming) {
      // clamp the aim to what the arm can reach
      const sx = p.x, sy = p.y + 0.45, reach = Math.sqrt(Math.max(0.05, T.reach * T.reach - Math.max(0, p.z - 0.3) ** 2))
      let dx = inp.aimX - sx, dy = inp.aimY - sy; const d = Math.hypot(dx, dy); if (d > reach) { dx *= reach / d; dy *= reach / d }
      a.set(sx + dx, sy + dy, 0); if (!this.lastAim) this.aim.copy(a)
      this.aim.lerp(a, 1 - Math.exp(-(want ? 17 : 26) * dt))
      const inReach = p.z < T.reach - 0.25
      this.canWork = inReach
      ch.toLocal(b.set(this.aim.x, this.aim.y, 0), c)
      const tip = ch.tip[ch.tool]
      // hand sits on the shoulder->aim line, one tool length back from the glass
      const sh = b.set(0.2 * S, 0.42, 0); c.sub(sh); const D = c.length(); c.divideScalar(D)
      const off = ch.tool === 'jet' ? 0.42 : clamp(D - tip - 0.02, 0.2, 0.6)
      if (want || ch.tool === 'jet') { ch.handT[W].copy(sh).addScaledVector(c, off); if (ch.tool === 'jet') { ch.handT[W].y -= 0.16; ch.handT[W].x += 0.05 * S } ch.toolDirT.copy(ch.toLocal(b.set(this.aim.x, this.aim.y, 0), a)).sub(ch.handT[W]).normalize() } else ch.toolDirT.set(0.1 * S, 0.75, 0.6)
      if (want && inReach) {
        const from = this.lastAim || this.aim.clone()
        const r = this.g.mask.stroke(want, from.x, from.y, this.aim.x, this.aim.y, dt)
        this.using = { tool: want, ...r, speed: from.distanceTo(this.aim) / dt, x: this.aim.x, y: this.aim.y }
        ch.toolRoll = want === 'squeegee' || want === 'roller' ? damp(ch.toolRoll || 0, 0, 5, dt) : 0
      }
      this.lastAim = (this.lastAim || V()).copy(this.aim)
      ch.look.ty = clamp((this.aim.x - p.x) * -0.45, -0.7, 0.7); ch.look.tp = clamp((p.y + 0.8 - this.aim.y) * 0.4, -0.6, 0.6)
    } else {
      this.lastAim = null; ch.toolDirT.set(0.1 * S, 0.8, 0.5)
      const ly = Math.atan2(Math.sin(inp.yaw - Math.PI), Math.cos(inp.yaw - Math.PI)); ch.look.ty = clamp(ly, -1.1, 1.1); ch.look.tp = -(inp.pitch || 0) * 0.8
    }
    if (!this.contact) { ch.handT[O].y = 0.62 }
    ch.scareT = this.panic > 0 ? 1 : this.g.rig.creaked ? 0.75 : !this.contact ? 0.2 : 0
    if (this.panic > 0) { ch.handT[O].set(-0.04 * S, 0.62, 0.3); ch.handT[W].set(0.06 * S, 0.5, 0.32) }
  }

  // ------------------------------------------------------------------ gravity wins
  startFall(why) {
    this.mode = 'fall'; this.t = 0; this.why = why; this.spin = V((Math.random() - 0.3) * 3.4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2.6)
    this.fallFrom = this.pos.y; this.bounces = 0; this.ch.scareT = 1; this.ch.setTool(null); this.held = null
    this.g.on('fall', this.pos, why)
  }
  fall(dt, t) {
    const p = this.pos, v = this.vel, ch = this.ch
    v.y = Math.max(-34, v.y - 11.5 * dt); v.x *= 1 - 0.2 * dt; v.z *= 1 - 0.2 * dt
    if (p.z > 0 && p.z < 1.1 && Math.abs(p.x) < this.g.b.W / 2) v.z += 3.2 * dt
    p.addScaledVector(v, dt)
    q.setFromEuler(e.set(this.spin.x * dt, this.spin.y * dt, this.spin.z * dt)); ch.root.quaternion.multiply(q)
    ch.fallPose(t)
    // side walls
    const r = 0.45
    for (const k of this.g.colliders) if (p.y < k.max[1] - 0.5 && p.y > k.min[1] && p.x > k.min[0] - r && p.x < k.max[0] + r && p.z > k.min[2] - r && p.z < k.max[2] + r) { const o = p.clone(); this.push(p, r); if (o.x !== p.x) v.x *= -0.4; if (o.z !== p.z) v.z = Math.abs(v.z) * 0.4 }
    let h = 0, hit = null
    for (const k of this.g.colliders) if (p.x > k.min[0] && p.x < k.max[0] && p.z > k.min[2] && p.z < k.max[2] && k.max[1] <= p.y - v.y * dt + 0.1 && k.max[1] > h) { h = k.max[1]; hit = k }
    if (p.y - 0.3 <= h && v.y < 0) {
      if (hit?.bounce && this.bounces < 3) { this.bounces++; v.y = Math.min(15, -v.y * hit.bounce); v.z = 2.5 + Math.random() * 2; v.x = (Math.random() - 0.5) * 3; p.y = h + 0.32; this.g.on('boing', p); return }
      p.y = h + 0.16; this.base = h; const s = -v.y; v.set(0, 0, 0); this.mode = 'splat'; this.t = 0; ch.dead = true
      this.splatYaw = Math.atan2(2 * (ch.root.quaternion.w * ch.root.quaternion.y + ch.root.quaternion.x * ch.root.quaternion.z), 1 - 2 * (ch.root.quaternion.y ** 2 + ch.root.quaternion.x ** 2))
      this.g.on('splat', p, s, h)
    }
  }
  splat(dt, t) {
    const ch = this.ch, T = 2.7, up = 0.8, k = smooth(T, T + up, this.t), base = this.base ?? 0
    if (this.t < T) { ch.splatPose(); ch.look.ty = 0; ch.look.tp = -0.5; ch.squash = damp(ch.squash, 1, 10, dt) } else { ch.dead = false; ch.stand(t, 0, false, dt); ch.scareT = 0 }
    q.setFromEuler(e.set(Math.PI / 2 * (1 - k), this.splatYaw, 0, 'YXZ')); if (this.t < 0.1) ch.root.quaternion.copy(q); else ch.root.quaternion.slerp(q, 1 - Math.exp(-14 * dt))
    this.pos.y = lerp(base + 0.17, base + HIP, k)
    if (this.t > T + up) { this.mode = 'walk'; this.yaw = this.splatYaw; this.dizzy = 3; this.grounded = true; this.g.on('up', this.pos) }
  }
}

// ==================================================================== camera
export class FollowCam {
  constructor(cam) { this.cam = cam; this.yaw = 0; this.pitch = -0.2; this.pivot = V(); this.dist = 4; this.d = 4; this.side = 0.6; this.shake = 0; this.fov = 64; this.t = 0; this.snap = true }
  turn(dx, dy, s = 1) { this.yaw -= dx * 0.0023 * s; this.pitch = clamp(this.pitch - dy * 0.0021 * s, -1.45, 1.2) }
  dir(out) { const cp = Math.cos(this.pitch); return out.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp) }
  update(dt, pl, g) {
    this.t += dt
    const m = pl.mode, rope = m === 'rope' || m === 'over', fall = m === 'fall', splat = m === 'splat'
    const target = a.copy(pl.pos); target.y += rope ? 0.62 : fall ? 0.2 : splat ? 0.5 : 0.72
    if (this.snap) { this.pivot.copy(target); this.snap = false } else { const k = fall ? 22 : rope ? 15 : 13; this.pivot.x = damp(this.pivot.x, target.x, k, dt); this.pivot.z = damp(this.pivot.z, target.z, k, dt); this.pivot.y = damp(this.pivot.y, target.y, fall ? 30 : k, dt) }
    this.dist = damp(this.dist, rope ? 4.7 : fall ? 5.6 : splat ? 4.6 : pl.busy ? 2.6 : 4.0, 4, dt)
    this.side = damp(this.side, rope ? this.ropeSide ?? 0.4 : fall || splat ? 0 : 0.55, 4, dt)
    this.fov = damp(this.fov, fall ? 88 : rope && !pl.contact ? 74 : rope ? 68 : 64, fall ? 2.5 : 5, dt)
    const f = this.dir(b), right = c.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw))
    // walk outwards until something is in the way
    const px = this.pivot.x, py = this.pivot.y, pz = this.pivot.z
    let free = this.dist; const N = 22
    for (let i = 1; i <= N; i++) {
      const s = i / N * this.dist, x = px - f.x * s + right.x * this.side * Math.min(1, s), y = py - f.y * s + 0.28 * Math.min(1, s), z = pz - f.z * s + right.z * this.side * Math.min(1, s)
      let hit = y < 0.25
      if (!hit && rope && z < 0.42 + g.b.bump(x, y, 0.2) && y < g.b.edgeY + 0.3 && Math.abs(x) < g.b.W / 2 + 0.5) hit = true
      if (!hit) for (const k of g.colliders) if (x > k.min[0] - 0.22 && x < k.max[0] + 0.22 && y > k.min[1] - 0.2 && y < k.max[1] + 0.22 && z > k.min[2] - 0.22 && z < k.max[2] + 0.22) { hit = true; break }
      if (hit) { free = Math.max(0.05, s - this.dist / N); break }
    }
    this.d = free < this.d ? damp(this.d, free, 30, dt) : damp(this.d, free, 5, dt)
    const s = this.d, k = Math.min(1, s)
    this.cam.position.set(px - f.x * s + right.x * this.side * k, py - f.y * s + 0.28 * k, pz - f.z * s + right.z * this.side * k)
    // sway with height, shake with trouble
    this.shake = Math.max(0, this.shake - dt * 1.8)
    const sh = this.shake * this.shake * 0.09, sw = rope ? 0.004 : 0
    e.set(this.pitch + (Math.sin(this.t * 31) * sh) + Math.sin(this.t * 0.9) * sw, this.yaw + Math.PI + Math.sin(this.t * 37) * sh, Math.sin(this.t * 27) * sh * 0.7 + (rope ? clamp(pl.vel.x * -0.008, -0.05, 0.05) : 0), 'YXZ')
    this.cam.quaternion.setFromEuler(e)
    this.cam.fov = this.fov; this.cam.updateProjectionMatrix()
    pl.ch.root.visible = this.d > 0.95 || splat
  }
}
export { TAU }
