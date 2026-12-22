import * as THREE from 'three'
import { Sky } from './world/sky.js'
import { City, GRID, box, merge, tint } from './world/city.js'
import { Building } from './world/building.js'
import { Roof } from './world/roof.js'
import { G, tickAir } from './world/materials.js'
import { AirLife } from './world/air.js'
import { Player, FollowCam, HIP, emptyInput } from './player/player.js'
import { RopeView } from './player/ropes.js'
import { OUTFITS } from './player/character.js'
import { Tube } from './fx/tube.js'
import { Bits, Puffs, Spray, Shine } from './fx/particles.js'
import { Rig } from './rig/rig.js'
import { TOOLS } from './world/workmask.js'
import { clamp, damp, dampAngle, lerp } from './core/util.js'
import { t as T } from './core/i18n.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), a = V(), b = V(), c = V(), rnd = (s = 1) => (Math.random() - 0.5) * 2 * s
const RINGS = ['#ffd23d', '#ff7a2e', '#3f8fe0', '#2fb573', '#e8385f']

/** One job: world + rules + one local climber. UI and input come from the App. */
export class Game {
  constructor(app, L, demo = false) {
    this.app = app; this.L = L; this.demo = demo; this.audio = app.audio; this.hud = app.hud
    this.scene = new THREE.Scene(); this.t = 0; this.time = 0; this.cash = 0; this.falls = 0; this.over = false
    this.sky = new Sky(this.scene, app.renderer, L.env); this.city = new City(this.scene, L.env); this.air = new AirLife(this.scene, L)
    this.b = new Building(this.scene, L); this.roof = new Roof(this.scene, this.b, L); this.mask = this.b.mask
    this.colliders = [...this.b.colliders, ...this.roof.colliders, ...this.city.colliders.filter((k) => Math.abs(k.min[0]) < 190 && Math.abs(k.min[2]) < 190)]
    this.rig = new Rig(); this.hasRopes = false; this.windX = 0; this.gustT = 14; this.stripPaid = [false, false, false]
    this.pl = new Player(this, OUTFITS[0])
    this.bits = new Bits(this.scene); this.puffs = new Puffs(this.scene); this.spray = new Spray(this.scene); this.shine = new Shine(this.scene)
    this.ropeA = new RopeView(this.scene, '#ff6a3d', '#ffe2bd', -0.11); this.ropeB = new RopeView(this.scene, '#3f8fe0', '#e6f3ff', 0.11)
    this.hose = new Tube(30, 6, new THREE.MeshStandardMaterial({ color: 0x23262f, roughness: 0.5 })); this.scene.add(this.hose); this.hose.visible = false
    this.decals = []; this.flyers = []; this.aimOff = { x: 0.5, y: 0.2 }; this.free = false; this.working = false; this.cam = new FollowCam(app.camera); this.lastEdge = null
    if (demo) this.setupDemo(); else this.toRoof()
  }
  dispose() {
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of Array.isArray(m) ? m : [m]) { x.map?.dispose?.() } })
    this.sky.envRT.dispose(); this.sky.pano.dispose(); this.sky.sun.dispose(); this.b.maskTex.dispose(); this.audio.stopScream()
  }

  toRoof() { const l = this.roof.lift; this.pl.place(l.x, this.b.H, l.z, 0); this.pl.busy = null; this.cam.yaw = 0; this.cam.pitch = -0.22; this.cam.snap = true }
  /** Skip straight to hanging, for the menu backdrop and tests. */
  hang(strip = 1, y = this.b.H - 8, quality = 1) {
    const r = this.rig, A = this.roof.anchors; r.reset(); r.tie('main', A[1], quality, 1); r.tie('backup', A[0], quality, 1); r.thrown = strip; r.pad = true; r.clip = quality; r.start()
    this.hasRopes = true; this.roof.crateRopes.visible = false; this.roof.pads[strip].visible = true
    const p = this.pl; p.strip = strip; p.E.set(this.b.strips[strip], this.b.edgeY, this.b.edgeZ); p.pos.set(p.E.x, y, 0.74); p.vel.set(0, 0, 0); p.L = p.pos.distanceTo(p.E); p.mode = 'rope'; p.contact = true; p.ch.gear.visible = true; p.attached = true
    this.ropeA.throwT = this.ropeB.throwT = 1; this.cam.yaw = Math.PI; this.cam.pitch = -0.1; this.cam.snap = true
  }
  setupDemo() { this.hang(1, this.b.H - (this.L.kind === 'mural' ? 11 : 9)) }

  // -------------------------------------------------------------- mouse
  /** On the rope the mouse moves the tool over the wall, 1:1. Pushing past arm's reach (or holding C) turns the head instead. */
  mouse(dx, dy, sens, free) {
    const C = this.cam, o = this.aimOff
    if (this.pl.mode !== 'rope') { C.turn(dx, dy, sens); return }
    this.free = free
    if (free || this.lookAway() > 1.0) { C.turn(dx, dy, sens); return }
    const k = 0.0066 * sens, R = TOOLS[this.pl.ch.tool || this.L.tools[0]].reach - 0.2, x = o.x + dx * k, y = o.y - dy * k, d = Math.hypot(x, y), s = d > R ? R / d : 1
    o.x = x * s; o.y = y * s
    if (s < 1 && !this.working) C.turn((x - o.x) / k, -(y - o.y) / k, sens * 0.8)
  }
  lookAway() { return Math.abs(Math.atan2(Math.sin(this.cam.yaw - Math.PI), Math.cos(this.cam.yaw - Math.PI))) }
  /** Ease the camera back behind the climber, leaning a little towards the work. */
  ropeCam(dt) {
    const C = this.cam, o = this.aimOff, R = TOOLS[this.pl.ch.tool || this.L.tools[0]].reach - 0.2
    C.ropeSide = clamp(0.25 + o.x * 0.3, -0.9, 1.1)
    if (this.free || (!this.working && Math.hypot(o.x, o.y) > R * 0.88 && (this.lookAway() > 0.25 || Math.abs(C.pitch) > 0.5))) return
    const k = this.working ? 5 : 3
    C.yaw = dampAngle(C.yaw, Math.PI - o.x * 0.05, k, dt); C.pitch = damp(C.pitch, -0.2 + o.y * 0.1, k, dt)
  }

  nearEdge(p) { return Math.abs(p.x) < this.b.W / 2 && p.y > this.b.H - 1 }

  // -------------------------------------------------------------- events from the player
  on(type, p, k) {
    const A = this.audio
    if (this.demo && type !== 'thump' && type !== 'push') return
    switch (type) {
      case 'step': A.play('step'); break
      case 'wallstep': A.play('wallstep'); break
      case 'jump': A.play('step', 1.4); break
      case 'land': A.play('thump', 0.6); this.dust(p.x, p.y - HIP, p.z, 6, 0.5); break
      case 'push': A.play('push'); break
      case 'thump': A.play('thump', clamp(k / 6)); this.cam.shake = Math.max(this.cam.shake, 0.25); this.dust(p.x, p.y - 0.4, 0.15, 5, 0.35); break
      case 'boing': A.play('boing'); this.cam.shake = 0.4; break
      case 'hang': A.play('creak'); this.aimOff.x = 0.5; this.aimOff.y = 0; break
      case 'back': this.rig.release(false); break
      case 'ground': this.landed(); break
      case 'fall': this.falls++; A.play('scream', 3); this.cam.shake = 0.6; this.fallWhy = k || (this.pl.mode === 'fall' && this.pl.why) || 'jump'; break
      case 'splat': this.impact(p, k); break
      case 'up': this.hud.clearCard(); if (this.fallWhy !== 'car') this.resetRopes(); break
    }
  }
  landed() { this.audio.play('ok'); this.dust(this.pl.pos.x, 0, this.pl.pos.z, 6, 0.5); this.rig.release(true) }
  resetRopes() { this.rig.reset(); this.roof.pads.forEach((p) => { p.visible = false }) }

  impact(p, s) {
    const A = this.audio, h = this.pl.base; A.stopScream(); A.play('splat'); this.cam.shake = 1.35; this.pl.ch.squash = 0.35
    this.dust(p.x, h, p.z, 26, 1.7)
    for (let i = 0; i < 34; i++) { const g = Math.random() * 6.28, v = 2 + Math.random() * 5; this.bits.add(p.x, h + 0.1, p.z, Math.cos(g) * v, 3 + Math.random() * 6, Math.sin(g) * v, 0.02 + Math.random() * 0.045, 1.6 + Math.random(), h < 1 ? 0x9a8f8a : 0x8d93a6) }
    // cartoon imprint
    const m = 0x3a2f3f, d = new THREE.Mesh(merge([tint(new THREE.CircleGeometry(0.95, 9).scale(1, 1.15, 1), 0x7d7078), tint(new THREE.CircleGeometry(0.34, 20).translate(0, 0.86, 0.002), m), tint(new THREE.CapsuleGeometry(0.29, 0.5, 4, 14).scale(1, 1, 0.001).translate(0, 0.22, 0.002), m), ...[-1, 1].flatMap((q) => [tint(new THREE.CapsuleGeometry(0.1, 0.62, 4, 10).rotateZ(q * -0.75).scale(1, 1, 0.001).translate(q * 0.42, 0.62, 0.002), m), tint(new THREE.CapsuleGeometry(0.12, 0.7, 4, 10).rotateZ(q * 0.45).scale(1, 1, 0.001).translate(q * 0.3, -0.45, 0.002), m)]), ...Array.from({ length: 9 }, (_, i) => tint(new THREE.CircleGeometry(0.16, 3).scale(3.4 + Math.random() * 2.4, 0.4, 1).translate(1.15, 0, 0.001).rotateZ(i * 0.7 + rnd(0.2)), m))]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    d.rotation.set(-Math.PI / 2, 0, this.pl.splatYaw + Math.PI, 'XYZ'); d.position.set(p.x, h + 0.02, p.z); d.receiveShadow = true; this.scene.add(d); this.decals.push(d); if (this.decals.length > 8) this.decals.shift().removeFromParent()
    const w = this.fallWhy, at = this.rigWhyType
    this.hud.fallCard(T('fell', { m: Math.max(1, Math.round(this.pl.fallFrom - h - HIP)) }), T('w_' + w, { a: T('a_' + (at || 'pipe')) }))
  }
  dust(x, y, z, n, s) { for (let i = 0; i < n; i++) { const g = Math.random() * 6.28, v = s * (0.6 + Math.random() * 1.6); this.puffs.add(x + Math.cos(g) * 0.2, y + 0.12, z + Math.sin(g) * 0.2, Math.cos(g) * v * 1.6, Math.random() * v * 0.9, Math.sin(g) * v * 1.6, 0.25 * s + 0.1, 0.9 * s, 0.7 + Math.random() * 0.7, 0xe8d8c2, 0.6) } }

  rigEvent(e) {
    const slot = e.type === 'switch' ? 'main' : this.rig.active, hold = this.rig[slot]
    if (e.type === 'creak') { this.audio.play('creak', 1.6); this.hud.toast(T('e_creak'), 'bad', 2400); this.cam.shake = 0.3; const an = this.roof.anchors[hold.anchor]; an.shake = 2.5; return }
    this.audio.play('snap'); this.rigWhyType = hold?.type
    if (e.why === 'anchor') this.tearOut(this.roof.anchors[hold.anchor])
    if (e.type === 'switch') { this.pl.drop(1.5); this.cam.shake = 1; this.hud.toast(T('e_switch'), 'bad', 4200); this.brokeMain = true } else { this.pl.vel.z += 1; this.pl.startFall(e.why) }
  }
  tearOut(an) { if (an.gone) return; an.gone = true; this.flyers.push({ an, v: V((this.pl.E.x - an.tie.x) * 0.8, 3.5, 7.5), home: an.obj.position.clone() }) }

  // -------------------------------------------------------------- roof interactions
  options() {
    const p = this.pl, r = this.rig, out = []
    if (p.mode !== 'walk' || p.busy || this.demo) return out
    const pos = p.pos, onRoof = pos.y > this.b.H + 0.3 && Math.abs(pos.x) < this.b.W / 2 && pos.z < 0.3 && pos.z > -this.b.D
    if (!onRoof) { if (pos.y < 2) { const d = Math.hypot(pos.x - this.b.door.x, pos.z - this.b.door.z); out.push(d < 2.2 ? ['E', T('p_lift'), () => this.lift()] : ['R', T('p_lift'), () => this.lift()]) } else out.push(['R', T('p_lift'), () => this.lift()]); return out }
    if (!this.hasRopes && Math.hypot(pos.x - this.roof.crate.x, pos.z - this.roof.crate.z) < 2.0) return [['E', T('p_crate'), () => { this.hasRopes = true; this.roof.crateRopes.visible = false; this.audio.play('rope'); this.audio.play('ok') }]]
    let an = null, bd = 1.55
    for (const k of this.roof.anchors) if (!k.gone) { const d = Math.hypot(k.tie.x - pos.x, k.tie.z - pos.z) - (k.type === 'beam' ? 0.7 : 0); if (d < bd) { bd = d; an = k } }
    if (an && this.hasRopes) {
      const slot = r.slotAt(an.id), nx = r.nextSlot()
      if (slot) out.push(['E', T('p_untie'), () => { r.untie(slot); r.thrown = null; r.pad = r.padSkipped = false; r.clip = null; r.clipSkipped = false; this.roof.pads.forEach((q) => { q.visible = false }); this.audio.play('rope') }])
      else if (nx) out.push(['E', T('p_tie_' + nx), () => this.tie(nx, an)])
      if (!slot && nx) { out.push(['F', T('p_tug'), () => this.tug(an)]); return out }
      if (slot) { return out }
    }
    const s = this.b.strips.findIndex((x) => Math.abs(x - pos.x) < 1.35)
    if (s >= 0 && pos.z > -1.9) {
      const st = r.stage(s)
      if (st === 'throw') out.push(['E', T(r.backup ? 'p_throw' : 'p_throw1'), () => { r.thrown = s; r.pad = r.padSkipped = r.clipSkipped = false; r.clip = null; this.ropeA.throwT = this.ropeB.throwT = 0; this.audio.play('whoosh') }])
      else if (st === 'elsewhere') out.push(['E', T('p_pull'), () => { r.thrown = null; r.pad = r.padSkipped = r.clipSkipped = false; r.clip = null; this.roof.pads.forEach((q) => { q.visible = false }); this.audio.play('rope') }])
      else if (st === 'pad') out.push(['E', T('p_pad'), () => { r.pad = true; this.roof.pads[s].visible = true; this.audio.play('thump', 0.5) }], ['F', T('p_skip'), () => { r.padSkipped = true }])
      else if (st === 'clip') out.push(['E', T('p_clip'), () => this.clipIn()], ['F', T('p_skip'), () => { r.clipSkipped = true }])
      else if (st === 'go') out.push(['E', T('p_go'), () => this.goOver(s, r.clip !== null)])
      else out.push(['F', T('p_yolo'), () => this.goOver(s, false)])
    }
    return out
  }
  tug(an) {
    this.pl.busy = an.tie; an.shake = 0.9; this.audio.play('creak', an.strength < 0.7 ? 1 : 0.35)
    setTimeout(() => { this.pl.busy = null; this.hud.toast(T(an.strength >= 0.7 ? 't_solid' : an.strength > 0.25 ? 't_meh' : 't_bad'), an.strength >= 0.7 ? 'good small' : 'bad small', 2000) }, 750)
  }
  async tie(slot, an) { this.pl.busy = an.tie; const r = await this.app.knotGame(slot === 'main' ? 'fig8' : 'bowline', slot); this.pl.busy = null; if (r) this.rig.tie(slot, an, r.knot, r.lock) }
  async clipIn() { this.pl.busy = V(this.pl.pos.x, this.b.edgeY - 0.1, 0); const r = await this.app.knotGame('clip', 'clip'); this.pl.busy = null; if (r) this.rig.clip = Math.min(r.knot, r.lock) }
  goOver(s, att) { this.rigWhyType = null; this.brokeMain = false; if (att) this.rig.start(); this.pl.startOver(s, att); this.cam.targetYaw = Math.PI }
  lift() { if (this.lifting) return; this.lifting = true; this.audio.play('lift'); this.hud.fade(() => { this.toRoof(); this.lifting = false }) }

  goal() {
    const r = this.rig, p = this.pl.pos, B = this.b, open = (s) => !this.mask.stripDone(s)
    if (this.over || this.pl.mode !== 'walk') return null
    if (p.y < B.H - 2) return p.y < 2 ? [V(B.door.x, 3.4, 1), T('p_lift')] : null
    if (!this.hasRopes) return [V(this.roof.crate.x, B.H + 1.1, this.roof.crate.z), T('p_crate')]
    if (r.main && (r.backup || r.thrown !== null)) { const s = r.thrown !== null && open(r.thrown) ? r.thrown : [0, 1, 2].filter(open).sort((i, j) => Math.abs(B.strips[i] - p.x) - Math.abs(B.strips[j] - p.x))[0]; if (s !== undefined) return [V(B.strips[s], B.H + 1.6, -0.5), `${T('strip')} ${s + 1}`] }
    return null
  }
  todo() {
    const r = this.rig, ok = (v) => (v ? 'ok' : ''), m = this.pl.mode
    if (this.over || m === 'fall' || m === 'splat') return []
    if (m === 'rope') return [[T('s_work'), 'on']]
    if (m === 'walk' && this.pl.pos.y < this.b.H - 2) return [[T('s_lift'), 'on']]
    const stale = r.thrown !== null && this.mask.stripDone(r.thrown) // the ropes still hang on a finished strip
    const L = [[T('s_ropes'), ok(this.hasRopes)], [T('s_main'), ok(r.main)], [T('s_backup'), ok(r.backup)], [T('s_throw'), ok(r.thrown !== null && !stale)], [T('s_pad'), stale ? '' : r.padSkipped ? 'bad' : ok(r.pad)], [T('s_clip'), stale ? '' : r.clipSkipped ? 'bad' : ok(r.clip !== null)], [T('s_go'), '']]
    const i = L.findIndex((x) => !x[1]); if (i >= 0) L[i][1] = 'on'
    return L
  }

  // -------------------------------------------------------------- frame
  update(dt, input) {
    this.t += dt; G.uTime.value = this.t
    const p = this.pl, t = this.t
    if (!this.demo && !this.over) this.time += dt
    if (this.demo) input = this.demoInput(dt)
    // aim point on the facade, relative to the body
    if (!this.demo) {
      input.aiming = false
      if (p.mode === 'rope') {
        input.aimX = p.pos.x + this.aimOff.x; input.aimY = p.pos.y + 0.45 + this.aimOff.y; input.aiming = this.lookAway() < 1.0
        this.working = (input.use1 || input.use2) && input.aiming; this.free = !!input.free
      }
      this.wind(dt)
    }
    p.update(dt, input, t)
    if (p.mode === 'rope' && !this.demo) {
      const load = 1 + (p.contact ? 0 : 0.8) + Math.min(1, Math.abs(p.rate || 0) * 0.15), e = this.rig.tick(dt, load); if (e) this.rigEvent(e)
      if (p.blocked) this.hud.hint(T('h_block'))
      if ((input.use1 || input.use2) && input.aiming && !p.canWork) this.hud.hint(T('h_far'))
    }
    if (p.mode === 'walk' && p.pos.y < 1.4 && !this.demo) this.traffic()
    this.work(dt, t); this.mask.update(dt, p.mode === 'rope' ? p.pos.y : null)
    if (this.mask.dirty) { this.b.maskTex.needsUpdate = true; this.mask.dirty = false }
    for (const e of this.mask.events.splice(0)) this.cellDone(e)
    this.fly(dt); this.sky.update(dt); this.city.tick(dt, t, p.pos); this.air.update(dt); tickAir(t)
    if (this.roof.update(dt, t, p.pos) && !this.demo) this.audio.play('flap')
    this.ropes(dt, t); this.bits.update(dt); this.puffs.update(dt); this.shine.update(dt)
    p.ch.coil.visible = this.hasRopes && !(this.rig.main && this.rig.backup) && this.rig.thrown === null && p.mode !== 'rope'
    if (this.demo) this.demoCam(dt); else {
      if (this.cam.targetYaw != null && p.mode === 'over') { const d = Math.atan2(Math.sin(Math.PI - this.cam.yaw), Math.cos(Math.PI - this.cam.yaw)); this.cam.yaw += d * Math.min(1, dt * 7) * clamp((p.t - 0.3) * 3); this.cam.pitch = lerp(this.cam.pitch, -0.22, dt * 3.5) }
      if (p.mode === 'rope') this.ropeCam(dt)
      this.cam.update(dt, p, this)
    }
    this.app.post.grade.uniforms.speed.value = p.mode === 'fall' ? clamp((-p.vel.y - 8) / 22) : 0
    this.sounds(dt)
  }
  wind(dt) {
    if (!this.L.wind || this.pl.mode !== 'rope') { this.windX = 0; return }
    this.gustT -= dt
    if (this.gustT <= 0) { if (!this.gusting) { this.gusting = true; this.gustDir = Math.random() < 0.5 ? -1 : 1; this.gustT = 2.2; this.audio.play('whoosh'); this.hud.toast(T('e_gust'), 'small', 1500) } else { this.gusting = false; this.gustT = 11 + Math.random() * 9 } }
    this.windX = this.gusting ? this.gustDir * 7 * Math.sin(clamp(this.gustT / 2.2) * Math.PI) : 0
    if (this.gusting) for (let i = 0; i < 2; i++) this.puffs.add(this.pl.pos.x - this.gustDir * 7 + rnd(3), this.pl.pos.y + rnd(3.5), 0.6 + Math.random() * 3, this.gustDir * 15, rnd(0.5), 0, 0.12, 0.35, 0.9, 0xffffff, 0.35)
  }
  traffic() {
    const p = this.pl
    for (const c0 of this.city.cars) {
      const s = c0.s * c0.lane, off = c0.lane * 3, x = c0.alongX ? s : c0.road - off, z = c0.alongX ? c0.road + off : s, hx = c0.alongX ? 2.2 : 1.1, hz = c0.alongX ? 1.1 : 2.2
      if (Math.abs(p.pos.x - x) < hx + 0.25 && Math.abs(p.pos.z - z) < hz + 0.25) { this.audio.play('horn'); this.audio.play('thump'); p.vel.set((c0.alongX ? c0.lane : 0) * 8, 9.5, (c0.alongX ? 0 : c0.lane) * 8); p.pos.y += 0.3; p.startFall('car'); this.fallWhy = 'car'; return }
    }
  }
  work(dt, t) {
    const p = this.pl, u = p.using, ch = p.ch
    const jet = ch.tool === 'jet' && !!u && p.mode === 'rope'
    if (jet) { ch.toolTip(a); this.spray.set(true, a, b.set(p.aim.x, p.aim.y, 0.05), 0.72, dt) } else this.spray.set(false)
    if (!u) return
    const x = p.aim.x, y = p.aim.y, B = this.bits, P = this.puffs, act = u.change > 0.002
    if (u.tool === 'jet') {
      for (let i = 0; i < 4; i++) { const g = Math.random() * 6.28, r = Math.random() * 0.75; B.add(x + Math.cos(g) * r, y + Math.sin(g) * r, 0.08, Math.cos(g) * 2.6, Math.sin(g) * 2.2 + 0.8, 1 + Math.random() * 2.2, 0.012 + Math.random() * 0.018, 0.55, act && i < 2 ? 0x6b5f48 : 0xdff4ff) }
      if (Math.random() < 0.75) P.add(x + rnd(0.35), y + rnd(0.35), 0.25, rnd(0.6), 0.3 + Math.random() * 0.5, 0.9, 0.35, 1.0, 0.7, 0xf4fbff, 0.26)
      this.cam.shake = Math.max(this.cam.shake, 0.13)
    } else if (u.tool === 'sponge') { if (Math.random() < 0.6) B.add(x + rnd(0.3), y + rnd(0.2), 0.08, rnd(0.5), Math.random() * 0.6, 0.3 + Math.random() * 0.5, 0.02 + Math.random() * 0.045, 0.9, 0xffffff, 0.12) } else if (u.tool === 'squeegee') {
      if (act && u.speed > 0.4) { for (let i = 0; i < 2; i++) B.add(x + rnd(0.45), y - 0.05, 0.06, rnd(0.3), -0.5, 0.25, 0.018 + Math.random() * 0.02, 0.7, 0xcfe9f5); if (Math.random() < 0.07) this.audio.play('squeak', clamp(u.speed / 3)) }
    } else if (u.tool === 'roller' && act && this.b.pick) { const m = this.mask; for (let i = 0; i < 2; i++) { const xx = x + rnd(0.35); B.add(xx, y + rnd(0.1), 0.1, rnd(0.6), Math.random() * 0.8, 0.5 + Math.random() * 0.6, 0.016 + Math.random() * 0.026, 0.8, this.b.pick((xx - m.x0) / m.w, (y - m.y0) / m.h)) } }
    if (!this.demo && u.refused > 0.25 && !act) this.hud.hint(T(u.tool === 'roller' ? 'h_wash' : 'h_soap'))
  }
  cellDone({ type, cell }) {
    if (this.demo) return
    if (type === 'washed') { this.audio.play('wash'); this.hud.pop(T('e_washed')); this.sparkle(cell, 8); return }
    this.cash += this.L.payCell; this.audio.play('ding'); this.audio.play('coin'); this.hud.pop(`+$${this.L.payCell}`); this.sparkle(cell, 14); this.shine.play(cell.x, cell.y, this.L.kind === 'mural' ? 0.05 : -0.12, cell.w, cell.h); this.pl.ch.happy = 1.3
    const s = cell.strip
    if (!this.stripPaid[s] && this.mask.stripDone(s)) { this.stripPaid[s] = true; this.cash += 100; this.audio.play('fanfare'); this.hud.toast(`${T('e_strip')}  +$100`, 'good', 3200); this.confetti(cell.x, cell.y, 50) }
    if (!this.over && this.mask.cells.every((q) => q.done)) this.finish()
  }
  sparkle(q, n) { for (let i = 0; i < n; i++) this.puffs.add(q.x + rnd(q.w / 2), q.y + rnd(q.h / 2), 0.2 + Math.random() * 0.3, 0, 0.15, 0, 0.22 + Math.random() ** 3 * 0.8, 0, 0.5 + Math.random() * 0.8, 0xfffbe0, 1, 1) }
  confetti(x, y, n) { for (let i = 0; i < n; i++) this.bits.add(x + rnd(2), y + rnd(1), 0.8 + Math.random() * 2, rnd(3), 3 + Math.random() * 4, 1 + Math.random() * 3, 0.07 + Math.random() * 0.05, 3 + Math.random() * 2, RINGS[i % 5], 0.7, 1) }
  finish() {
    this.over = true; const stars = this.falls === 0 && this.time < this.L.par ? 3 : this.falls <= 2 ? 2 : 1
    this.result = { cash: this.cash, time: this.time, falls: this.falls, stars }
    this.app.finished(this.result)
  }
  fly(dt) {
    for (const f of this.flyers) { const o = f.an.obj; f.v.y -= 12 * dt; if (o.position.y <= this.b.H && o.position.z < 0.4 && f.v.y < 0) { f.v.y = 4.5; o.position.y = this.b.H } o.position.addScaledVector(f.v, dt); o.rotation.x += dt * 6; o.rotation.z += dt * 4; if (o.position.y < 0.3) { o.position.y = 0.3; if (f.v.y < -5) { this.audio.play('thump'); this.dust(o.position.x, 0, o.position.z, 8, 0.7) } f.v.set(0, 0, 0); f.done = true } }
    this.flyers = this.flyers.filter((f) => !f.done)
  }
  ropes(dt, t) {
    const r = this.rig, p = this.pl, B = this.b, ch = p.ch, A = this.roof.anchors
    const st = (slot, off) => {
      const k = r[slot]; if (!k) return null
      if (p.mode === 'fall' || p.mode === 'splat') if (this.fallWhy !== 'car') return p.attached && p.why !== 'jump' ? { stage: 'loose', chest: ch.chest(V()), vel: p.vel } : null
      if (slot === 'main' && this.brokeMain && r.active === 'backup') return null
      const tie = A[k.anchor].tie, open = k.lock < 0.5
      if (r.thrown === null) return { stage: 'carry', tie, open, hand: a.set(0, 0.05, -0.2).applyMatrix4(ch.root.matrixWorld).clone(), H: B.H }
      const edge = c.set(B.strips[r.thrown], B.edgeY, B.edgeZ).clone(), on = p.mode === 'rope' && p.attached
      return { stage: on ? 'climb' : 'hang', tie, open, edge, pad: r.pad, chest: ch.chest(V()).add(a.set(off, off > 0 ? 0.2 : 0, 0)), vel: p.vel, taut: on && (slot === 'main') !== (r.active === 'backup'), vib: r.creaked ? 2 : Math.abs(p.rate || 0) * 0.4 }
    }
    this.ropeA.update(dt, t, st('main', 0)); this.ropeB.update(dt, t, st('backup', 0.1))
    this.hose.visible = this.L.kind === 'mural' && p.mode === 'rope' && ch.tool === 'jet'
    if (this.hose.visible) {
      const P = this.hose.pts, n = P.length; ch.arms[ch.toolHand].end.getWorldPosition(a); const top = b.set(p.E.x + 0.75, Math.min(B.edgeY, p.pos.y + 14), 0.3)
      for (let i = 0; i < n; i++) { const u = i / (n - 1), w = 1 - u; P[i].set(w * w * a.x + 2 * u * w * (p.pos.x + 0.75) + u * u * top.x, w * w * a.y + 2 * u * w * (p.pos.y - 2.6) + u * u * top.y, w * w * a.z + 2 * u * w * (p.pos.z + 0.7) + u * u * top.z) }
      this.hose.commit(0.032)
    }
  }
  sounds(dt) {
    const A = this.audio; if (!A.ctx) return
    const p = this.pl, u = p.using, h = clamp(p.pos.y / this.b.H), dm = this.demo ? 0 : 1
    A.set('wind', (0.02 + h * 0.075 + Math.abs(this.windX) * 0.03) * (0.4 + 0.6 * dm), 330 + h * 160 + Math.sin(this.t * 0.5) * 90 + Math.abs(this.windX) * 60)
    A.set('city', (1 - h * 0.8) * 0.12); A.set('rush', p.mode === 'fall' ? clamp(-p.vel.y / 34) * 0.5 : p.mode === 'rope' && !p.contact ? 0.05 : 0, 500 + Math.abs(p.vel.y) * 40)
    A.set('jet', u?.tool === 'jet' ? 0.17 * dm : 0); A.set('foam', u?.tool === 'sponge' ? clamp(u.speed / 5) * 0.13 * dm : 0); A.set('roll', u?.tool === 'roller' ? clamp(u.speed / 5) * 0.24 * dm : 0); A.set('slide', p.mode === 'rope' ? clamp(Math.abs(p.rate || 0) / 5) * 0.075 * dm : 0, 1300 + Math.abs(p.rate || 0) * 260)
    if (p.pos.y > 30 && Math.random() < dt * 0.05) A.play('tweet')
  }

  // -------------------------------------------------------------- menu backdrop: a colleague quietly doing the job
  demoInput(dt) {
    const i = emptyInput(), p = this.pl, s = this.t % 13, k = this.L.kind === 'mural'; i.yaw = Math.PI
    const first = s < 6.5; i.use1 = first; i.use2 = !first; const u = (s % 6.5) / 6.5, row = Math.floor(u * 5), f = u * 5 % 1; i.aiming = true
    i.aimX = p.E.x + (row % 2 ? 1 - 2 * f : 2 * f - 1) * 1.75; i.aimY = (this.dy ??= this.mask.cells.filter((q) => q.strip === 1).reduce((m, q) => (Math.abs(q.y - p.pos.y - 0.4) < Math.abs(m - p.pos.y - 0.4) ? q.y : m), 0)) + (k ? 1.4 : 0.8) * (1 - 2 * row / 4)
    i.x = clamp((i.aimX * 0.45 + p.E.x * 0.55 - p.pos.x) * 1.4, -0.7, 0.7); if (Math.abs(i.x) < 0.12) i.x = 0
    if (s < 0.05 && !this.wiped) { this.wiped = true } if (s > 12.9) { for (const q of this.mask.cells) if (Math.abs(q.y - this.dy) < 2 && q.strip === 1) { q.done = q.washed = false; q.finishing = 0; this.mask.fill(q, 230, 0, 0) } }
    return i
  }
  demoCam(dt) { const p = this.pl.pos, a0 = 0.62 + Math.sin(this.t * 0.11) * 0.13, d = 6.6, C = this.app.camera; C.position.set(p.x + Math.sin(a0) * d - 1.4, p.y + 1.9 + Math.sin(this.t * 0.17) * 0.4, p.z + Math.cos(a0) * d); C.lookAt(p.x - 3.0, p.y - 0.7, 0.4); C.fov = 58; C.updateProjectionMatrix(); this.pl.ch.root.visible = true }
}
export { GRID, box }
