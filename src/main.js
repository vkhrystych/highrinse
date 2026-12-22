import '@fontsource-variable/unbounded'
import '@fontsource-variable/rubik'
import './ui/style.css'
import * as THREE from 'three'
import { initMaterials } from './world/materials.js'
import { LEVELS } from './world/levels.js'
import { Post } from './fx/post.js'
import { Game } from './game.js'
import { Hud, Menus } from './ui/hud.js'
import { KnotGame } from './rig/knot.js'
import { Audio } from './core/audio.js'
import { setLang, t } from './core/i18n.js'
import { emptyInput } from './player/player.js'
import { damp } from './core/util.js'

const KEY = 'highrinse.v1', params = new URLSearchParams(location.search)
class App {
  constructor() {
    const nav = (navigator.language || 'en').slice(0, 2)
    let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
    this.save = { best: s.best || {}, settings: { sens: 1, vol: 0.8, music: 0.4, gfx: 'high', lang: ['ru', 'uk', 'be'].includes(nav) ? 'ru' : 'en', ...s.settings, ...(s.look === 2 ? {} : { gfx: 'high' }) }, look: 2 }   // look 2: the art overhaul starts everyone on high, autoQuality steps down if needed
    if (params.get('lang')) this.save.settings.lang = params.get('lang')
    setLang(this.save.settings.lang)
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), powerPreference: 'high-performance' })
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.12, 2000)
    initMaterials()
    this.audio = new Audio(); const ui = document.getElementById('ui'); this.hud = new Hud(ui); this.menus = new Menus(ui, this); this.knot = new KnotGame(this.audio)
    this.keys = new Set(); this.v3 = new THREE.Vector3(); this.mouse = { l: false, r: false }; this.level = 0; this.state = 'boot'; this.blur = 0; this.ft = []
    this.bind()
  }
  async boot() {
    await Promise.all([document.fonts.load('800 40px "Unbounded Variable"', 'AБ'), document.fonts.load('500 16px "Rubik Variable"', 'AБ')])
    this.level = Math.min(LEVELS.length - 1, +(params.get('l') || 0))
    this.toMenu(); this.applySettings(); this.last = performance.now()
    if (!params.has('manual')) this.renderer.setAnimationLoop(() => this.frame()); else this.step(3)
    document.getElementById('load').classList.add('off'); setTimeout(() => document.getElementById('load').remove(), 700)
    window.ready = true
  }
  setGame(L, demo) {
    this.game?.dispose(); this.game = new Game(this, L, demo)
    if (!this.post) this.post = new Post(this.renderer, this.game.scene, this.camera, this.save.settings.gfx); else { this.post.ao.scene = this.game.scene }
    this.post.mood(this.game.sky.sunDir, L.env); this.post.grade.uniforms.dof.value = demo ? 1 : 0
  }
  toMenu(keep) { this.state = 'menu'; if (!keep || !this.game?.demo) this.setGame(LEVELS[this.level], true); this.hud.show(false); this.hud.clearCard(); this.menus.main(LEVELS, this.save, this.level); this.unlock() }
  pickLevel(i) { if (i === this.level) return; this.level = i; this.hud.fade(() => this.toMenu()) }
  start() { this.audio.resume(); this.audio.play('click'); return this.hud.fade(() => { this.menus.close(); this.setGame(LEVELS[this.level], false); this.hud.show(true); this.hud.clearCard(); this.hud.title(t('lv_' + LEVELS[this.level].id)); this.state = 'play'; this.lock() }) }
  next() { this.level = Math.min(LEVELS.length - 1, this.level + 1); this.start() }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.menus.pause(); this.audio.pause(true) }
  resume() { this.menus.close(); this.state = 'play'; this.audio.pause(false); this.lock() }
  finished(r) {
    const id = LEVELS[this.level].id, b = this.save.best[id]; if (!b || r.stars > b.stars || (r.stars === b.stars && r.time < b.time)) this.save.best[id] = r; this.store()
    setTimeout(() => { if (!this.game.over) return; this.state = 'result'; this.audio.play('fanfare'); this.hud.show(false); this.unlock(); this.game.pl.ch.root.visible = true; this.menus.result(r, this.level < LEVELS.length - 1) }, 2600)
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)) } catch {} }
  applySettings() { const s = this.save.settings; this.audio.setVol(s.vol, s.music); if (this.post && this.post.q !== s.gfx) this.post.setQuality(s.gfx); this.store() }
  async knotGame(kind, col) { this.state = 'knot'; this.unlock(); const r = await this.knot.start(kind, col); this.state = 'play'; this.lock(); return r }

  lock(retry = 3) { const again = () => { if (retry) setTimeout(() => { if (this.state === 'play' && !this.locked) this.lock(retry - 1) }, 500) }; try { const p = this.renderer.domElement.requestPointerLock?.(); p?.catch?.(again) } catch { again() } }
  /** Release the mouse ourselves; only an unlock we did not ask for (Esc) means pause. */
  unlock() { if (this.locked) { this.selfUnlock = true; document.exitPointerLock() } }
  get locked() { return document.pointerLockElement === this.renderer.domElement }
  bind() {
    const typing = (e) => e.target instanceof HTMLInputElement
    addEventListener('keydown', (e) => {
      if (typing(e)) return
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code) && this.state === 'play') e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'KeyM') { const s = this.save.settings; s.vol = s.vol ? 0 : 0.8; s.music = s.vol ? 0.4 : 0; this.applySettings() }
      if (this.state === 'play') { const k = { KeyE: 'E', KeyF: 'F', KeyR: 'R' }[e.code]; if (k) this.act(k); if (e.code === 'Escape' || e.code === 'KeyP') { this.unlock(); this.pause() } } else if (this.state === 'pause' && e.code === 'Escape' && this.menus.kind === 'pause') this.resume()
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false })
    const cv = this.renderer.domElement
    cv.addEventListener('mousedown', (e) => { this.audio.resume(); if (this.state !== 'play') return; if (!this.locked) { this.lock(); if (this.sawLock) return } if (e.button === 0) this.mouse.l = true; if (e.button === 2) this.mouse.r = true })
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false }); addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('mousemove', (e) => { if (this.state === 'play' && (this.locked || !this.sawLock) && this.game && !this.game.demo && performance.now() - (this.lockT || 0) > 120 && Math.hypot(e.movementX, e.movementY) < 400) this.game.mouse(e.movementX, e.movementY, this.save.settings.sens, this.keys.has('KeyC')) })
    document.addEventListener('pointerlockchange', () => { if (this.locked) { this.sawLock = true; this.lockT = performance.now() } else { this.mouse.l = this.mouse.r = false; const own = this.selfUnlock; this.selfUnlock = false; if (this.state === 'play' && !own && !params.has('manual')) this.pause() } })
    addEventListener('resize', () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.post?.resize() })
    addEventListener('pointerdown', () => this.audio.resume(), { once: false })
  }
  act(k) { const o = this.game.options().find((x) => x[0] === k); if (o) o[2]() }
  input() {
    const k = this.keys, i = emptyInput(), g = this.game, d = (...c) => c.some((x) => k.has(x)); if (this.state !== 'play') { i.yaw = g.cam.yaw; return i }
    i.x = (d('KeyD', 'ArrowRight') ? 1 : 0) - (d('KeyA', 'ArrowLeft') ? 1 : 0); i.y = (d('KeyW', 'ArrowUp') ? 1 : 0) - (d('KeyS', 'ArrowDown') ? 1 : 0)
    i.run = d('ShiftLeft', 'ShiftRight'); i.jump = k.has('Space'); i.use1 = this.mouse.l; i.use2 = this.mouse.r; i.yaw = g.cam.yaw; i.pitch = g.cam.pitch; i.free = k.has('KeyC')
    if (g.pl.mode === 'rope') { const c = -Math.cos(g.cam.yaw); this.flip = Math.abs(c) > 0.25 ? Math.sign(c) : this.flip || 1; i.x *= this.flip }
    return i
  }
  hudUpdate() {
    const g = this.game, H = this.hud, p = g.pl, m = p.mode
    H.stats(g.cash, g.mask.total()); H.list(g.todo()); const o = this.state === 'play' ? g.options() : []; H.prompt(o.map(([k, s]) => [k, s]))
    H.map(g.mask, g.b.H, p.pos, g.b.strips); H.cross.classList.toggle('wide', m === 'rope'); H.cross.hidden = m !== 'rope' || g.lookAway() > 1.0
    if (m === 'rope') { this.camera.updateMatrixWorld(); const v = this.v3.set(p.pos.x + g.aimOff.x, p.pos.y + 0.45 + g.aimOff.y, 0).project(this.camera); H.cross.style.left = `${(v.x + 1) * 50}%`; H.cross.style.top = `${(1 - v.y) * 50}%` }
    const T0 = g.L.tools
    H.help(m === 'rope' ? [['LMB', t('tool_' + T0[0])], ['RMB', t('tool_' + T0[1])], ['S', t('c_down')], ['W', t('c_up')], ['A D', t('c_side')], ['SPACE', t('c_jump')], ['SHIFT', t('c_fast')], ['C', t('c_look')]] : m === 'walk' ? [['W A S D', t('c_move')], ['SHIFT', t('c_run')], ['SPACE', t('c_hop')]] : [])
    const goal = g.goal(); if (goal && this.state === 'play') { const v = goal[0].project(this.camera), W = innerWidth, h = innerHeight; let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1 } const k = Math.max(1, Math.abs(x) / 0.86, Math.abs(y) / 0.7); H.marker([(x / k * 0.5 + 0.5) * W, (-y / k * 0.5 + 0.5) * h], goal[1]) } else H.marker(null)
    H.grab.hidden = this.locked || this.state !== 'play' || !this.sawLock; H.grab.textContent = t('click')
  }
  sim(dt) {
    const g = this.game
    if (this.state === 'knot') this.knot.update(dt)
    if (this.state !== 'pause') g.update(dt, this.input())
    if (this.state === 'result') { const a = g.t * 0.1, R = g.b.H * 0.95; this.camera.position.set(Math.sin(a * 0.6 - 0.4) * R * 0.5 - 6, g.b.H * 0.62, R); this.camera.lookAt(g.b.H * 0.16, g.b.H * 0.5, 0); this.camera.fov = 58; this.camera.updateProjectionMatrix() }
    this.hud.el.style.visibility = this.state === 'knot' ? 'hidden' : ''
    if (!g.demo && this.state !== 'result') this.hudUpdate()
    this.blur = damp(this.blur, ['knot', 'pause'].includes(this.state) ? 1 : 0, 9, dt); this.post.grade.uniforms.blur.value = this.blur < 0.02 ? 0 : this.blur
  }
  frame() {
    const n = performance.now(), dt = Math.min(0.05, (n - this.last) / 1000); this.last = n
    this.sim(dt); this.post.render(this.camera, dt); this.autoQuality(dt)
  }
  /** Drop a quality step if this machine clearly struggles. */
  autoQuality(dt) { if (document.hidden || this.state !== 'play') { this.ft.length = 0; return } this.ft.push(dt); if (this.ft.length < 150) return; const m = this.ft.reduce((a, b) => a + b) / this.ft.length; this.ft.length = 0; this.fps = 1 / m; const s = this.save.settings; if (m > 0.03 && s.gfx !== 'low' && !params.has('q')) { s.gfx = s.gfx === 'high' ? 'mid' : 'low'; this.applySettings() } }
  /** Headless stepping (?manual). */
  step(n = 1, dt = 1 / 60, draw = true) { for (let i = 0; i < n; i++) this.sim(dt); if (draw) this.post.render(this.camera, dt) }
}
const app = window.app = new App(); window.THREE = THREE
app.boot()
