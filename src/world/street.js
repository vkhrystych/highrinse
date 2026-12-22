import * as THREE from 'three'
import { GRID } from './city.js'
import { rng, clamp, damp, dampAngle, smooth, lerp, TAU } from '../core/util.js'
import { U } from './street-kit.js'
import { People, KINDS, CAST } from './street-people.js'
import { Cars } from './street-cars.js'
import { Trees } from './street-trees.js'
import { Props, Pigeons, steam, pools, petals } from './street-props.js'

// Everything alive or movable at street level. This file is the director: it lays the street out, runs the traffic lights,
// drives the cars, walks the people. Models live in street-*.js, the shared shader in street-kit.js.
let LX, LZ                 // lane length, set later: city.js and this file import each other
const GREEN = 15, AMBER = 2, CLEAR = 2.5, CYC = 2 * (GREEN + AMBER + CLEAR), SX = 38   // SX: half length of the hand-made home street
const wrap = (x, l) => ((x % l) + l) % l
const near = (v, o, p) => o + Math.round((v - o) / p) * p         // closest road axis
/** 0 red, 1 amber, 2 green and seconds left, for traffic along x or z. */
const light = (t, x) => { const k = wrap(t + (x ? 0 : CYC / 2), CYC); return k < GREEN ? [2, GREEN - k, k] : k < GREEN + AMBER ? [1, 0, k] : [0, 0, k] }

export class Street {
  /** trees: [x, z, scale][]; city.add(geometry, material, count) makes an InstancedMesh in the city group. */
  constructor(city, p, r0, trees) {
    LX = GRID.px * 8; LZ = GRID.pz * 10
    const r = rng(p.seed * 131 + 7), g = this.group = new THREE.Group(); city.group.add(g)
    this.night = (p.litWindows ?? 0) > 0.1; U.uNight.value = this.night ? 1 : 0; U.uWind.value = this.night ? 1 : 0.65; U.uSunC.value.set(p.sunColor); U.uSun.value.set(...p.sunDir).normalize()
    this.solid = (x, z, hx, hz, h) => city.colliders.push({ min: [x - hx, 0, z - hz], max: [x + hx, h, z + hz] })
    this.lamps = []
    const pr = this.props = new Props(g, 1500), forest = this.layout(pr, trees, r, p)
    this.trees = new Trees(g, forest, p, r)
    this.buildTraffic(g, r, city)
    this.buildPeople(g, r)
    this.pigeons = new Pigeons(g, [[-21.2, 3.3, 9, 0, 1.6], [3.5, 20.2, 8, 0, 1.6], [16.4, 3.4, 5, 0, 1.2], [-24, 6.4, 1, 5.88, 0.04], [24, 17.6, 1, 5.88, 0.04], [-15, 5.0, 2, 2.6, 0.5], [-26, 20.6, 5, 0, 1.3]], r)
    this.steam = steam(g, [[-16.5, 11.2], [27, 12.9], [40.4, 26], [-40, -8]])
    petals(g, 70, this.night ? [0xd98a3a, 0xc8583a, 0xe8b04a] : [0xf6c0d0, 0xf0a0b8, 0xb8d070], r)
    if (this.night) this.buildPools(g)
    // the game disposes geometries when a job ends; textures and batch data go with them
    const tex = [pr.pal, this.trees.pal, this.people.pal, this.people.data, this.veh.pal, this.veh.data, this.pigeons.data]
    for (const m of [pr.mesh, this.trees.mesh, this.people.mesh, this.veh.mesh]) tex.push(m._matricesTexture, m._indirectTexture)
    pr.mesh.geometry.addEventListener('dispose', () => tex.forEach((x) => x.dispose()))
  }

  // ------------------------------------------------------------------ layout
  layout(pr, trees, r, p) {
    const { solid } = this, out = [], blocks = new Map(), PI = Math.PI, tint = [0x3a7a6a, 0x4a5a72, 0xc8553d, 0x5a8a4a]
    const lamp = (x, z, a, f) => { pr.add(f ? 'lampF' : 'lamp', x, z, a); this.lamps.push([x + Math.cos(a) * 1.25, z - Math.sin(a) * 1.25]) }
    // ---- trees handed over by the city: street ones go to the kerb, parks get a centre piece
    for (const [x, z, s] of trees) {
      const rz = near(z, GRID.rz, GRID.pz), dz = z - rz, cx = Math.round(x / GRID.px), cz = Math.round((z + 21) / GRID.pz)
      if (Math.abs(dz) > 6 && Math.abs(dz) < 10) { if (rz === GRID.rz && Math.abs(x) < SX) continue; out.push([x, rz + Math.sign(dz) * 7.15, s]); if (Math.hypot(x, z) < 130) pr.add('grate', x, rz + Math.sign(dz) * 7.15, 0, { lod: 40 }) } else { const k = cx + ',' + cz; if (!blocks.has(k)) blocks.set(k, []); blocks.get(k).push([x, z, s]) }
    }
    for (const [k, l] of blocks) {
      const [i, j] = k.split(',').map(Number), cx = i * GRID.px, cz = -21 + j * GRID.pz, park = l.length >= 20
      for (const t of l) if (!park || Math.hypot(t[0] - cx, t[1] - cz) > 6.5) out.push(t)
      if (!park || Math.hypot(cx, cz) > 240) continue
      pr.add((i + j) & 1 ? 'monument' : 'fountain', cx, cz, r() * TAU, { s: 1.15 }); solid(cx, cz, 2.2, 2.2, 2.5)
      for (let q = 0; q < 4; q++) { const a = q * PI / 2 + PI / 4; pr.add('bed', cx + Math.cos(a) * 5.4, cz + Math.sin(a) * 5.4, 0, { s: 1.1 }); const b = q * PI / 2; pr.add('bench', cx + Math.sin(b) * 5.2, cz + Math.cos(b) * 5.2, b + PI) }
      for (let q = -3; q <= 3; q++) for (const s of [-1, 1]) if (q) { pr.add('hedge', cx + q * 8.4, cz + s * 22, 0); if (Math.abs(q) < 3) pr.add('hedge', cx + s * 29, cz + q * 7.5, PI / 2) }
    }
    // ---- repeated furniture, block by block
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const cx = i * GRID.px, cz = -21 + j * GRID.pz, dist = Math.hypot(cx, cz)
      for (const s of [-1, 1]) {
        const home = i === 0 && ((j === 0 && s === 1) || (j === 1 && s === -1)), z = cz + s * 26.3, a = -s * PI / 2
        for (const k of [-24, 24]) lamp(cx + k, z, a, home || (dist < 100 && r.chance(0.5)))
        for (const k of [-12, 12]) lamp(cx + s * 33.4, cz + k, s > 0 ? 0 : PI, dist < 90 && r.chance(0.4))
        for (const k of [-18, -6, 6, 18]) if (dist < 170) { const x = cx + s * 32.85, zz = cz + k + r.range(-0.6, 0.6); if (r.chance(0.8)) { out.push([x, zz, r.range(0.75, 1.0)]); if (dist < 90) { pr.add('grate', x, zz, 0, { lod: 40 }); solid(x, zz, 0.2, 0.2, 2.4) } } }
        if (home) continue
        const face = s > 0 ? PI : 0, zk = cz + s * 25.9
        if (r.chance(0.8)) pr.add('bench', cx + r.pick([-13.5, 13.5]) + r.range(-0.6, 0.6), zk, face); if (r.chance(0.7)) pr.add('bin', cx + r.pick([-15.4, 15.4, 4]), zk, r() * 6, { c: r.pick(tint) })
        if (dist < 180) { for (const k of [-22.5, -4.5, 4.5, 22.5]) if (r.chance(0.45)) pr.add(r.pick(['planter', 'planter', 'bikes', 'planter']), cx + k, zk, face); for (const k of [-24, -16, -5, 5, 16, 24]) if (r.chance(0.5)) pr.add(r.chance(0.75) ? 'hedge' : 'potTree', cx + k + r.range(-0.8, 0.8), cz + s * 22.35, 0) }
        if (dist < 130) { if (r.chance(0.35)) pr.add('kiosk', cx + r.pick([-9.5, 9.5]), cz + s * 25.4, face); if (r.chance(0.35)) pr.add('column', cx - s * 28.8, cz + s * 25.4, r() * 6); if (r.chance(0.4)) pr.add('post', cx + 28.4, cz + s * 25.9, face); if (r.chance(0.3)) pr.add('booth', cx - 27, zk, face); if (r.chance(0.5)) pr.add('hydrant', cx + 11, cz + s * 26.4, face) }
      }
    }
    // ---- crossings: one signal per approach
    for (let i = -2; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = GRID.rx + i * GRID.px, z = GRID.rz + j * GRID.pz, d = 6.75; pr.add('sigX', x - d, z + d, -PI / 2); pr.add('sigX', x + d, z - d, PI / 2); pr.add('sigZ', x - d, z - d, PI); pr.add('sigZ', x + d, z + d, 0); if (!j && Math.abs(x) < 50) for (const s of [-1, 1]) for (const q of [-1, 1]) solid(x + s * d, z + q * d, 0.12, 0.12, 3.4) }

    // ================================================================ the street you land on
    const put = (n, x, z, a = 0, o = {}) => { pr.add(n, x, z, a, o); if (o.h) solid(x, z, o.hx, o.hz, o.h) }, tree = (x, z, s, sp, c) => { out.push([x, z, s, sp, c]); pr.add('grate', x, z, 0); solid(x, z, 0.2, 0.2, 2.6) }
    const [l0, l1, l2 = l0] = p.leaves, pink = this.night ? 0xc8583a : 0xf2a4bb
    // home side, kerb line z ~ 4.9; people pass between it and the houses
    tree(-28.2, 4.85, 1.0, 'linden', l1); tree(-18.3, 4.85, 0.98, 'plane', pink); tree(18.6, 4.85, 1.02, 'plane', l0); tree(28.4, 4.85, 0.95, 'birch', l1)
    put('stop', -13.9, 5.1, 0, { h: 2.4, hx: 0.01, hz: 0.01 }); solid(-14.2, 4.6, 0.95, 0.2, 0.48); solid(-12.25, 5.05, 0.1, 0.55, 2.2)
    put('bench', -21.6, 4.85, PI, { h: 0.47, hx: 0.85, hz: 0.25 }); put('bin', -23.0, 4.95, 0.4, { c: 0x3a7a6a, h: 0.9, hx: 0.24, hz: 0.24 }); put('post', -25.4, 4.9, PI, { h: 1.6, hx: 0.28, hz: 0.24 }); put('hydrant', 11.0, 5.35, -0.3, { h: 0.8, hx: 0.18, hz: 0.18 }); put('falling', -10.6, 5.45, PI / 2 + 0.15)
    put('kiosk', 14.2, 4.75, PI, { h: 2.6, hx: 1.2, hz: 0.8 }); put('bikes', 21.7, 4.9, 0.05, { h: 0.7, hx: 1.2, hz: 0.5 }); put('planter', 25.8, 4.8, 0, { h: 0.6, hx: 0.85, hz: 0.26 }); put('column', 31.0, 3.6, 2.2, { h: 3.4, hx: 0.75, hz: 0.75 }); put('booth', -31.2, 3.4, PI / 2, { h: 2.6, hx: 0.5, hz: 0.5 }); put('hopscotch', 22.6, 3.0, PI / 2 + 0.06)
    for (const x of [-26, -22, -14.6, 14.8, 21.4, 25.4]) put('hedge', x, 1.45, 0, { h: 0.72, hx: 1.5, hz: 0.27 }); for (const x of [-18.3, 18.2, -11.6]) put('potTree', x, 1.45, 0, { h: 1.5, hx: 0.3, hz: 0.3 })
    // far side, kerb line z ~ 19.1
    tree(-29.2, 19.15, 1.02, 'plane', l0); tree(-18.8, 19.15, 1.05, 'birch', l1); tree(-9.4, 19.15, 1.0, 'linden', l0); tree(17.3, 19.15, 1.0, 'plane', pink); tree(29.0, 19.15, 1.04, 'linden', l2); tree(0.2, 19.15, 0.92, 'birch', l1)
    for (let i = 0; i < 4; i++) { const x = -13.2 + i * 2.9; put('cafe', x, 22.85, (i % 2) * 0.2 - 0.1, { c: i % 2 ? 0x3f9f8f : 0xe8604a, h: 0.75, hx: 0.38, hz: 0.38 }); if (i % 2 === 0) put('parasol', x + 1.45, 23.0, i, { c: 0xe8604a }) }
    put('aframe', -15.2, 22.1, 0.35); put('planter', -16.8, 22.9, 0); put('planter', -2.4, 23.0, 0); put('stall', 4.9, 22.75, PI, { h: 2.2, hx: 1.1, hz: 0.6 }); put('clock', -23.8, 19.3, 0, { h: 3.8, hx: 0.24, hz: 0.24 }); put('bench', -13.9, 19.1, 0, { h: 0.47, hx: 0.85, hz: 0.25 }); put('bench', 4.4, 19.0, 0, { h: 0.47, hx: 0.85, hz: 0.25 }); put('bin', 6.1, 19.1, 0, { c: 0xc8553d, h: 0.9, hx: 0.24, hz: 0.24 }); put('bin', -7.4, 19.2, 1, { c: 0x4a5a72 })
    put('busk', 13.2, 22.6, PI); put('plinth', 21.4, 22.4, PI, { h: 0.6, hx: 0.4, hz: 0.4 }); put('bikes', -4.8, 19.15, 0.03, { h: 0.7, hx: 1.2, hz: 0.5 }); put('planter', 17.0, 23.1, 0); put('parkS', 13.6, 18.7, 0); put('noentry', 34.6, 18.6, -PI / 2); put('column', 31.2, 21.6, 0.6, { h: 3.4, hx: 0.75, hz: 0.75 }); put('booth', -31.4, 21.2, 0, { h: 2.6, hx: 0.5, hz: 0.5 }); put('post', -26.6, 19.1, 0, { h: 1.6, hx: 0.28, hz: 0.24 }); put('shopTrolley', 26.6, 19.4, 0.8)
    // roadworks in the parking lane: one digs, three supervise
    put('dig', 23.2, 16.75, 0); for (const x of [20.8, 26.6]) put('barrier', x, 16.9, PI / 2, { h: 1, hx: 0.1, hz: 0.85 }); for (let i = 0; i < 6; i++) put('cone', 20.9 + i * 1.15, 15.72 + (i % 2) * 0.07, i * 1.3, i === 3 ? { s: 0.98 } : {})
    for (const [x, z] of [[-16.5, 11.2], [27, 12.9], [-3.4, 13.1], [40.4, 26], [-40, -8], [6, 10.6]]) put('manhole', x, z, x)
    return out
  }

  // ------------------------------------------------------------------ traffic
  buildTraffic(g, r, city) {
    const V = this.veh = new Cars(g, 190); this.drive = []; this.lanes = new Map()
    const lane = (alongX, road, dir) => { const k = `${alongX}${road}${dir}`; if (!this.lanes.has(k)) this.lanes.set(k, { alongX, road, dir, L: alongX ? LX : LZ, cars: [] }); return this.lanes.get(k) }
    const pickType = () => { const q = r(); return q < 0.2 ? 'mini' : q < 0.45 ? 'sedan' : q < 0.58 ? 'taxi' : q < 0.72 ? 'wagon' : q < 0.76 ? 'moving' : q < 0.85 ? 'van' : q < 0.9 ? 'truck' : q < 0.94 ? 'bus' : 'scooter' }
    const add = (l, type) => l.cars.push({ type, v0: type === 'bus' || type === 'truck' ? r.range(6, 7.5) : r.range(7.5, 11) })
    for (const t of ['taxi', 'bus', 'mini', 'scooter', 'sedan']) add(lane(true, GRID.rz, -1), t); for (const t of ['moving', 'van', 'mini', 'wagon', 'truck', 'sedan']) add(lane(true, GRID.rz, 1), t)
    for (let k = 0; k < 52; k++) { const ax = r.chance(0.5), d = r.chance(0.5) ? 1 : -1; add(ax ? lane(true, GRID.rz + Math.round(r.range(-2.4, 2.4)) * GRID.pz, d) : lane(false, GRID.rx + Math.round(r.range(-2.9, 1.9)) * GRID.px, d), pickType()) }
    this.riders = []
    for (const l of this.lanes.values()) l.cars.forEach((c, i) => {
      Object.assign(c, { l, s: ((i + r.range(0.1, 0.7)) / l.cars.length - 0.5) * l.L, v: c.v0, len: 2, stop: 0 })
      if (c.type === 'scooter') this.riders.push(c); else { c.m = V.add(c.type, r, { run: 1 }); c.len = c.m.len }
      this.drive.push(c)
    })
    // hit boxes the game reads; long vehicles own two, standing ones get out of the way (they have colliders instead)
    this.cars = []; for (const c of this.drive) for (const o of c.len > 5 ? [c.len / 2 - 2.05, 2.05 - c.len / 2] : [0]) this.cars.push({ alongX: c.l.alongX, lane: c.l.dir, road: c.l.road, s: 0, v: 0, of: c, off: o })
    this.blocks = Array.from({ length: 8 }, () => ({ min: [0, -90, 0], max: [0, -89, 0] })); city.colliders.push(...this.blocks)
    // ---- parked
    const park = (type, x, z, yaw, o = {}) => { const c = V.add(type, r, { x, z, yaw, ...o }), L = c.len / 2, ax = Math.abs(Math.sin(yaw)) > 0.7; V.write(c, 0, 0); if (Math.hypot(x, z) < 90) this.solid(x, z, ax ? L : 0.85, ax ? 0.85 : L, type === 'ice' ? 2.2 : 1.45); this.parked.push(c); return c }
    this.parked = []; const PI2 = Math.PI / 2
    for (const [t, x, o] of [['mini', -30.4, { paint: 0xf0b23a }], ['wagon', -24.6, { paint: 0x4a8a9a }], ['ice', -17.6], ['sedan', -5.4, { paint: 0xe88aa6 }], ['mini', 1.2, { paint: 0x7fb0a0 }], ['van', 8.6], ['taxi', 15.6]]) park(t, x, 16.98 + r.range(-0.05, 0.05), PI2 + r.range(-0.012, 0.012), o)
    this.parked.at(-1).blink = 1                     // hazards on, "just two minutes"
    const free = ['mini', 'sedan', 'wagon', 'sedan', 'mini', 'wagon', 'taxi', 'van']
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const s of [-1, 1]) for (let k = -4; k <= 4; k++) {
      if (this.parked.length > 96) break
      const cx = i * GRID.px, cz = -21 + j * GRID.pz, z = cz + s * 28, x = cx + k * 5.6
      if (Math.hypot(x, z) < 165 && !(near(z, GRID.rz, GRID.pz) === GRID.rz && i === 0) && Math.abs(k * 5.6) < 25 && r.chance(0.34)) park(r.pick(free), x + r.range(-0.4, 0.4), z, s > 0 ? -PI2 : PI2)
      if (Math.abs(k) < 3 && Math.hypot(cx + s * 35, cz) < 130 && r.chance(0.42)) park(r.pick(free), cx + s * 35, cz + k * 5.8 + r.range(-0.4, 0.4), s > 0 ? Math.PI : 0)
    }
    V.flush()
  }

  driveAll(dt, t, player) {
    const V = this.veh, a = 3.2, b = 6.5
    for (const l of this.lanes.values()) {
      const n = l.cars.length, [col, left] = light(t, l.alongX), P = l.alongX ? GRID.px : GRID.pz, o = l.alongX ? GRID.rx : GRID.rz
      for (let i = 0; i < n; i++) {
        const c = l.cars[i], lead = l.cars[(i + 1) % n], half = c.len / 2; let vmax = c.v0
        const gap = n > 1 ? wrap(lead.s - c.s, l.L) - half - lead.len / 2 : 1e3; if (gap < 60) vmax = Math.min(vmax, Math.sqrt(2 * 4 * Math.max(0, gap - 1.6)))
        // next stop line along the way: junction centre - 11
        const w = c.s * l.dir, e = wrap(l.dir * (o - w), P), d = e - 11.2 - half
        if (d > -0.4 && d < 45) { const cant = c.v * c.v / (2 * b) > d; if ((col === 0) || (col === 1 && !cant) || (gap < 20 + half && lead.v < 2.5 && d < 12)) vmax = Math.min(vmax, Math.sqrt(2 * 3.4 * Math.max(0, d))) }
        if (c.type === 'bus' && l.road === GRID.rz && l.alongX && l.dir < 0) { const q = -9.6 - w, dd = -q; if (c.stop > 0) { c.stop -= dt; vmax = 0 } else if (dd > 0 && dd < 30 && !c.done) { vmax = Math.min(vmax, Math.sqrt(2 * 2 * Math.max(0, dd - 0.1))); if (dd < 0.45) { c.stop = 7; c.done = true } } if (dd < -40) c.done = false }
        const v = c.v; c.v += clamp(vmax - c.v, -b * dt * (c.v > vmax + 2 ? 1.6 : 1), a * dt); if (c.v < 0.03 && vmax < 0.05) c.v = 0
        c.s += c.v * dt; if (c.s > l.L / 2) c.s -= l.L
        c.acc = damp(c.acc ?? 0, dt ? (c.v - v) / dt : 0, 8, dt); c.braking = damp(c.braking ?? 0, c.acc < -0.6 || c.v < 0.15 ? 1 : 0, 12, dt)
        const s = c.s * l.dir, off = l.dir * 3, x = l.alongX ? s : l.road - off, z = l.alongX ? l.road + off : s, yaw = l.alongX ? l.dir * Math.PI / 2 : l.dir > 0 ? 0 : Math.PI, sc = clamp((l.L / 2 - Math.abs(c.s)) / 5, 0.01, 1)
        c.x = x; c.z = z; c.yaw = yaw
        const m = c.m; if (m) { m.x = x; m.z = z; m.yaw = yaw; m.vel = c.v; m.acc = c.acc; m.brake = c.braking; m.blink = c.stop > 0 ? 1 : 0; m.sc = sc; m.roll = damp(m.roll, c.stop > 0 ? -0.028 : 0, 3, dt); V.write(m, dt, t) } else if (c.q) { c.q.x = x; c.q.z = z; c.q.yaw = yaw; c.q.vel = c.v; c.q.sc = sc }
      }
    }
    for (const h of this.cars) { const c = h.of; h.v = c.v; h.s = c.v > 0.7 ? c.s + h.off : 1e6 }
    // standing traffic is solid
    let k = 0; if (player && player.y < 4) for (const c of this.drive) if (k < 8 && c.v <= 0.7 && Math.abs(c.x - player.x) < 9 && Math.abs(c.z - player.z) < 9 && (Math.abs(c.x - player.x) > 1.2 || Math.abs(c.z - player.z) > 1.2)) { const q = this.blocks[k++], hx = c.l.alongX ? c.len / 2 : 0.85, hz = c.l.alongX ? 0.85 : c.len / 2; q.min[0] = c.x - hx; q.min[1] = 0; q.min[2] = c.z - hz; q.max[0] = c.x + hx; q.max[1] = 1.45; q.max[2] = c.z + hz }
    for (; k < 8; k++) { this.blocks[k].min[1] = -90; this.blocks[k].max[1] = -89 }
    for (const c of this.parked) if (c.blink) V.write(c, 0, t)
    V.flush()
  }

  // ------------------------------------------------------------------ people
  buildPeople(g, r) {
    const W = this.people = new People(g, 200), PI = Math.PI, crowd = KINDS.flatMap((k) => Array(CAST[k].w).fill(k)); this.walkers = []; this.lines = []
    const line = (ax, at, n, half) => { const l = { ax, at, half, list: [] }; this.lines.push(l); for (let k = 0; k < n; k++) { const dir = r.chance(0.5) ? 1 : -1, d = dir * Math.sign(at.side) > 0 ? r.range(8.05, 8.6) : r.range(8.85, 9.5), kind = r.pick(crowd), q = W.add(kind, r, { dir, d, lat: d, s1: ((k + r.range(0.1, 0.9)) / n * 2 - 1) * half, line: l, patience: r.range(25, 70), cool: 0 }); l.list.push(q); this.walkers.push(q) } }
    line(true, { road: GRID.rz, side: -1 }, 27, 100); line(true, { road: GRID.rz, side: 1 }, 26, 100)
    line(false, { road: 40, side: -1 }, 12, 78); line(false, { road: 40, side: 1 }, 8, 78); line(false, { road: -40, side: 1 }, 12, 78); line(false, { road: -40, side: -1 }, 8, 78)
    line(true, { road: GRID.rz - GRID.pz, side: 1 }, 6, 100); line(true, { road: GRID.rz + GRID.pz, side: -1 }, 7, 100)
    // ---- people with a place to be
    const add = (kind, x, z, yaw, act = 'stand', o = {}) => { const q = W.add(kind, r, { x, z, yaw, home: yaw, act, still: 1, ...o }); return q }
    const seats = (i, side) => { const x = -13.2 + i * 2.9, a = (i % 2) * 0.2 - 0.1; return [x + side * 0.62 * Math.cos(a), 22.85 - side * 0.62 * Math.sin(a) * 0 + (side > 0 ? 0.02 : 0), -side * PI / 2] }
    let q = seats(0, -1); add('hipster', q[0], q[1], q[2], 'sit', { poseL: 'drink', talk: 1, cross: 1 }); q = seats(0, 1); add('coat', q[0], q[1], q[2], 'sit', { poseL: 'knee', poseR: 'knee' })
    q = seats(2, -1); add('reader', q[0], q[1], q[2], 'sit', { cross: 1 }); q = seats(3, 1); add('scroller', q[0], q[1], q[2], 'sit', { cross: 1 }); q = seats(3, -1); add('afro', q[0], q[1], q[2], 'sit', { poseL: 'knee', poseR: 'knee', talk: 1 })
    add('waiter', -11.8, 21.9, 2.6, 'stand')
    add('busker', 13.2, 22.45, PI, 'stand', { nod: 6.3, talk: 1, step: 1 }); for (const [k, x, z, o] of [['girl', 12.2, 20.6, { nod: 6.3 }], ['tourist', 13.9, 20.15, { poseL: 'clap', poseR: 'clap' }], ['round', 15.0, 20.7, { nod: 6.3 }]]) add(k, x, z, Math.atan2(13.2 - x, 22.5 - z), 'stand', o)
    this.statue = add('boss', 21.4, 22.4, PI, 'stand', { y: 0.6, poseR: 'shade', statue: 1 }); W.gild(this.statue, 0xe0a840); add('kid', 20.7, 20.9, 0.45, 'stand'); add('mum', 22.6, 20.7, -0.55, 'stand')
    add('digger', 23.0, 16.6, 0.9, 'stand', { y: -0.52, still: 2 }); add('worker', 24.6, 17.35, -1.9, 'stand', { still: 2 }); add('worker', 21.7, 17.3, 1.7, 'stand', { still: 2, poseL: 'hips', poseR: 'hips', hideCup: 1 }); add('worker', 22.8, 17.75, PI, 'stand', { still: 2, poseR: 'scratch', talk: 1 })
    add('granny', -21.9, 4.72, PI + 0.0, 'sit', { poseL: 'knee', poseR: 'cup', still: 1, lone: 1 }); add('coat', -13.6, 4.82, 0, 'sit', { poseL: 'knee', poseR: 'knee' }); add('scroller', -15.7, 5.2, 0.3); add('grandpa', -12.7, 5.6, -0.4)
    add('dogman', 12.1, 4.35, -0.75); add('thin', 13.6, 3.55, 0.05); add('thin', 14.3, 19.1, PI, 'sit', { hidden: 1 }); add('parasol', 4.9, 21.5, 0.1, 'stand', {}); add('chef', -17.4, 18.75, PI, 'stand', { poseL: 'hips', poseR: 'wave' })
    add('girl', -16.6, 18.9, PI + 0.4); add('kid', -18.6, 19.0, PI - 0.3); add('tourist', 4.1, 18.93, PI * 0 + 0, 'sit', { hidden: 1 }); add('afro', -13.5, 19.0, 0, 'sit', { poseL: 'bench', poseR: 'bench', cross: 1 })
    // ---- on wheels
    for (const c of this.riders) c.q = add('rider', 0, 0, 0, 'ride', { wheels: 1 })
    this.cyclists = [['courier', -1, 7.35, 0], ['lady', -1, 7.35, 60], ['courier', -1, 7.35, -95]].map(([k, dir, z, x]) => add(k, x, z, dir * PI / 2, 'ride', { wheels: 1, dir, cy: 1 }))
    for (const s of W.list) if (s.hidden) { W.mesh.setVisibleAt(s.id, false) }
  }

  walkAll(dt, t, player) {
    const W = this.people, up = player && player.y > 2, tg = this.tg ??= { x: 0, y: 0, z: 0 }; if (player) { tg.x = player.x; tg.y = player.y; tg.z = player.z }
    const [cx, lx, kx] = light(t, true), [cz, lz, kz] = light(t, false)
    for (const l of this.lines) for (const q of l.list) {
      const ax = l.ax, side = l.at.side, road = l.at.road, P = ax ? GRID.px : GRID.pz, o = ax ? GRID.rx : GRID.rz, col = ax ? cx : cz, k = ax ? kx : kz, left = ax ? lx : lz
      let v = q.v, s = q.s1, lat = q.d
      // ---- kerb: wait for green, then hurry if it is getting late
      const c = near(s + q.dir * 7, o, P), into = (s - c) * q.dir          // < 0 before the middle of the road
      q.wait = 0
      if (into > -7.6 - q.seed * 1.8 && into < -6.5) { if (!(col === 2 && k < 7)) { v = 0; q.wait = 1 } } else if (Math.abs(into) < 6.6) v = Math.max(v * 1.25, col === 2 ? Math.min(2.6, (6.6 - into) / Math.max(left + 1.2, 0.5)) : 2.6)
      // ---- look up: people near the climber stop and stare for a while
      const px = q.x - (player?.x ?? 0), pz = q.z - (player?.z ?? 0), here = Math.abs(ax ? px : pz) < (q.staring ? 9 : 0.6 + q.seed * (ax && side < 0 ? 5.6 : 7)) && pz > -1 && Math.abs(px) < 9 && pz < 24
      if (q.cool > 0) q.cool -= dt
      let stare = up && here && q.react > 0.12 && q.cool <= 0 && !q.wait && Math.abs(into) > 7
      if (stare && !q.staring) for (const e of l.list) if (e !== q && e.staring && Math.abs(e.s1 - s) < 1.15 && Math.abs(e.lat - q.lat) < 0.8) { stare = false; break }
      if (stare) { q.staring = (q.staring || 0) + dt; if (q.staring > q.patience) { q.staring = 0; q.cool = 12 + q.seed * 25; stare = false } } else q.staring = 0
      if (stare || (q.look > 0.5 && up)) v = 0
      // ---- keep out of furniture in front of the job and of each other
      if (ax && road === GRID.rz && side < 0) { const w1 = smooth(-13, -10.6, s) * smooth(-4.8, -7.1, s), w2 = smooth(5.4, 7.7, s) * smooth(14, 11.8, s); lat = lerp(lat, Math.max(lat, 8.95), w1); lat = lerp(lat, Math.min(lat, 7.95) - 0.05 + (q.seed - 0.5) * 0.12, w2) }
      if (ax && road === GRID.rz && side > 0) { const w = smooth(10, 11.4, s) * smooth(17, 15.6, s); lat = lerp(lat, 7.35 + q.seed * 0.4, w * (q.seed > 0.4 ? 1 : 1)); const w3 = smooth(18.8, 20, s) * smooth(24.5, 23.4, s); lat = lerp(lat, 7.5 + q.seed * 0.5, w3) }
      if (v > 0) for (const e of l.list) if (e !== q) { const ds = (e.s1 - s) * q.dir; if (ds > -0.2 && ds < 1.6 && Math.abs(e.lat - q.lat) < 0.55) { const away = q.lat >= e.lat ? 1 : -1; lat += away * 0.55 * (1 - ds / 1.8); if (ds > 0.12 && ds < 0.7 && e.dir === q.dir && e.vel < v) v = Math.min(v, Math.max(e.vel * 0.95, v * 0.55)) } }
      if (player && player.y < 2.6 && Math.abs(px) < 1.3 && Math.abs(pz) < 1.3) { const dl = ax ? pz * side : px * side; lat += (dl >= 0 ? 1 : -1) * 0.7; if (Math.hypot(px, pz) < 0.75) v = Math.min(v, 0.3) }
      q.lat += clamp(lat - q.lat, -0.9 * dt, 0.9 * dt); q.vel = damp(q.vel, v, 7, dt)
      s += q.vel * q.dir * dt; if (Math.abs(s) > l.half) s -= Math.sign(s) * l.half * 2; q.s1 = s
      const fx = clamp((l.half - Math.abs(s)) / 1.5, 0.01, 1)
      if (ax) { q.x = s; q.z = road + side * q.lat } else { q.x = road + side * q.lat; q.z = s }
      const chat = player && !up && Math.hypot(px, pz) < 4.5, lk = stare ? 1 : chat ? 0.8 : 0; q.look = damp(q.look, lk, 5, dt); if (q.look < 0.002) q.look = 0
      const go = ax ? q.dir * Math.PI / 2 : q.dir > 0 ? 0 : Math.PI, face = Math.atan2(-px, -pz)
      if (q.vel < 0.25 && (stare || chat)) q.yaw = dampAngle(q.yaw, face, 5, dt); else q.yaw = dampAngle(q.yaw, go, q.vel > 0.1 || q.wait ? 7 : 1, dt)
      W.pose(q, dt, t, tg); W.place(q, null, fx)
    }
    for (const q of W.list) if (q.still || q.wheels) {
      if (q.hidden) continue
      if (q.cy) {
        const pd = player && player.y < 2.5 && Math.abs(player.z - q.z) < 1.1 && (player.x - q.x) * q.dir > 0 && (player.x - q.x) * q.dir < 5, e = wrap(q.dir * (GRID.rx - q.x), GRID.px) - 11.4, bus = this.drive.some((c) => c.type === 'bus' && c.stop > 0 && 0), hold = pd || (e > 0 && e < 6 && cx !== 2)
        q.vel = damp(q.vel, hold ? 0 : q.v, 2.2, dt); q.x += q.vel * q.dir * dt; if (Math.abs(q.x) > 120) q.x -= Math.sign(q.x) * 240; W.pose(q, dt, t, tg); W.place(q, null, clamp((120 - Math.abs(q.x)) / 3, 0.01, 1)); continue
      }
      if (q.wheels) { W.pose(q, dt, t, tg); W.place(q, null, q.sc ?? 1); continue }
      const d = player ? Math.hypot(q.x - player.x, q.z - player.z) : 99, can = q.still === 1 && !q.statue, want = (up && Math.abs(q.x - player.x) < 16 && d < 30 && can && wrap(t * 0.045 + q.seed, 1) < 0.5 && q.act !== 'sit') || (!up && d < 5 && can) ? 1 : 0
      q.look = damp(q.look, q.statue ? (d < 9 && !up ? 0.7 : 0) : want, 3, dt); if (q.look < 0.002) q.look = 0
      if (q.act === 'stand' && !q.statue) q.yaw = dampAngle(q.yaw, q.look > 0.3 ? Math.atan2(player.x - q.x, player.z - q.z) : q.home, 3, dt)
      W.pose(q, dt, t, tg); W.place(q)
    }
    W.flush()
  }

  // ------------------------------------------------------------------ light pools of the evening
  buildPools(g) {
    const n = this.lamps.length, im = this.pool = pools(g, n + this.drive.length), M = new THREE.Matrix4()
    this.lamps.forEach(([x, z], k) => { M.makeScale(9.5, 1, 9.5).setPosition(x, 0.05, z); im.setMatrixAt(k, M) }); this.poolN = n
  }
  beams() {
    const a = this.pool.instanceMatrix.array; let o = this.poolN * 16
    for (const c of this.drive) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), L = 7.5, W = 4.6, d = c.len / 2 + L / 2 - 0.25; a.fill(0, o, o + 16); a[o] = k * W; a[o + 2] = -s * W; a[o + 5] = 2; a[o + 8] = -s * L; a[o + 10] = -k * L; a[o + 12] = c.x + s * d; a[o + 13] = 0.055; a[o + 14] = c.z + k * d; a[o + 15] = 1; o += 16 }
    this.pool.instanceMatrix.needsUpdate = true
  }

  tick(dt, t, player) {
    U.uNight.value = this.night ? 1 : 0; U.uWind.value = this.night ? 1 : 0.65
    const s = U.uSig.value; for (const [i, x] of [[0, true], [3, false]]) { const [c] = light(t, x), k = wrap(t + (x ? 0 : CYC / 2), CYC); s[i] = c === 0 ? 1 : 0; s[i + 1] = c === 1 || k > CYC - 1.2 ? 1 : 0; s[i + 2] = c === 2 ? 1 : 0 }
    this.driveAll(dt, t, player); this.walkAll(dt, t, player); this.pigeons.tick(dt, t, player)
    if (this.pool) this.beams()
  }
}
