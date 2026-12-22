import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { rng, clamp } from '../core/util.js'
import { Street } from './street.js'
import { Kit, kitMaterial } from './skyline-kit.js'
import { houses } from './skyline-houses.js'
import { resetJokes } from './skyline-roofs.js'
import { RIVER, car, courtyard, crane, cypress, ferris, funfair, landmarks, park, pine, river, square, tree } from './skyline-places.js'
import { LOT, TOWN, groundMaterial, hillHeight, lotTexture, terrain, waterMesh } from './skyline-ground.js'
import { Air } from './skyline-air.js'

// Street grid. The job building always stands at the origin with its working facade on z = 0, looking at +z.
export const GRID = { px: 80, pz: 66, roadW: 12, walk: 4, rx: 40, rz: 12 }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), HALF = Math.PI / 2

/** Bake a flat colour into a geometry so many parts can share one draw call. */
export function tint(geo, color, dark = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo
  g.deleteAttribute('uv')
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3)
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  for (let i = 0; i < n; i++) {
    const t = dark ? 1 - dark * (1 - clamp((g.attributes.position.getY(i) - min.y) / (max.y - min.y || 1))) : 1
    a[i * 3] = c.r * t; a[i * 3 + 1] = c.g * t; a[i * 3 + 2] = c.b * t
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
export const box = (w, h, d, x = 0, y = 0, z = 0, color = 0xffffff, dark = 0) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, dark)
export const rbox = (w, h, d, x = 0, y = 0, z = 0, color = 0xffffff, r = 0.06, dark = 0) => tint(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z), color, dark)
export const cyl = (r1, r2, h, x = 0, y = 0, z = 0, color = 0xffffff, seg = 14, dark = 0) => tint(new THREE.CylinderGeometry(r1, r2, h, seg).translate(x, y, z), color, dark)
export const merge = (list) => mergeGeometries(list)

/** How wide each kind of house likes to be. */
const WIDTH = { merchant: [7, 9.5], longroof: [11, 17], mansard: [12, 18], loft: [10, 15], bays: [9, 14], slab: [13, 19], office: [13, 18], deco: [14, 17], works: [20, 28], tower: [14, 18] }

export class City {
  constructor(scene, p) {
    this.group = new THREE.Group()
    scene.add(this.group)
    this.scene = scene; this.p = p
    this.colliders = []; this.trees = []
    const r = this.r = rng(p.seed); resetJokes(p.seed)
    this.add = (geo, m, n, cast = true) => {
      const im = new THREE.InstancedMesh(geo, m, n)
      im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false
      this.group.add(im); return im
    }
    this.vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
    this.kitMat = kitMaterial(p); this.kit = new Kit(r); this.metro = p.style === 'metro'
    const lots = []
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) lots.push([i, j, this.block(i, j), r()])
    river(this, this.kit, p, this.metro)

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), groundMaterial(p, GRID, lotTexture(lots)))
    ground.receiveShadow = true
    this.group.add(ground, waterMesh(p), terrain(p)); this.countryside()
    this.kit.build(this.group, this.kitMat, (k, shape) => k[0] !== 'f' && k !== 'h' && shape !== 'flag')
    this.street = new Street(this, p, r, this.trees); this.cars = this.street.cars
    this.air = new Air(this, p, r, this.metro)
    this.tick(0, 0)
  }

  /** Register a box under frame F as solid. */
  solid(F, w, d, h, x = 0, z = 0) {
    const c = Math.abs(F.c) > 0.5, X = F.x + x * F.c + z * F.s, Z = F.z - x * F.s + z * F.c, a = (c ? w : d) / 2, b = (c ? d : w) / 2
    this.colliders.push({ min: [X - a, 0, Z - b], max: [X + a, h, Z + b] })
  }
  chunk(i, j) { const n = Math.max(Math.abs(i), Math.abs(j)); if (n <= 1) return j >= 0 ? 'nf' : 'nb'; const a = Math.abs(i) * 1.2 > Math.abs(j) ? (i > 0 ? 'r' : 'l') : j > 0 ? 'f' : 'b'; return (n <= 2 || (j === 3 && Math.abs(i) < 3) ? 'm' : 'f') + a }
  spec(o) { return { r: this.r, P: this.p.palette, leaves: this.p.leaves, L: false, R: false, B: true, trim: this.r.pick(this.p.palette.trim), theme: this.theme(), ...o } }
  theme() { const t = this.themes ??= []; if (!t.length) t.push(...['terrace', 'tech', 'garden', 'tank', 'solar', 'joke', 'pool', 'laundry', 'sign', 'terrace', 'garden', 'hoop', 'tank', 'joke', 'tech'].sort(() => this.r() - 0.5)); return t.pop() }

  /** A row of houses sharing walls. F sits on the street line in the middle of the row, +z is the street. */
  row(F, len, depth, o) {
    const r = this.r, list = []; let sum = 0
    while (sum < len - 6) { let k = r.pick(o.kinds); if (list.length && list[list.length - 1].k === k && r() < 0.6) k = r.pick(o.kinds); let w = r.range(...WIDTH[k]); if (len - sum < w + 5) { w = len - sum; if (w > 19) w /= 2 } list.push({ k, w }); sum += w }
    for (const b of list) { b.w *= len / sum; b.h = o.height(b.k) }
    let x = -len / 2
    list.forEach((b, n) => {
      const c = x + b.w / 2, d = depth + r.range(-0.7, 0.7), set = r.range(0, 0.5) + (n % 2) * 0.12, G = F.sub(c, 0, -set - d / 2), dist = Math.hypot(G.x, G.z), left = list[n - 1], right = list[n + 1]
      const S = this.spec({ w: b.w - 0.03, d, h: b.h, lod: dist < 118 ? 0 : dist < 235 ? 1 : 2, L: !left && o.L !== false, R: !right && o.R !== false, low: Math.min(left?.h ?? 99, right?.h ?? 99) + 4.5, shop: r() < (o.shop ?? 0.6), corner: !left && o.L !== false && r() < 0.6 ? -1 : !right && o.R !== false && r() < 0.6 ? 1 : 0, shark: o.shark && !this.jaws && b.k === 'longroof' && (this.jaws = true) })
      const h = houses[b.k](G, S); this.solid(G, b.w, d, h); x += b.w
    })
  }

  /** Lay out one block, returns what its ground looks like. */
  block(i, j) {
    const { p, r, kit, metro } = this, cx = i * GRID.px, cz = -21 + j * GRID.pz, ring = Math.max(Math.abs(i), Math.abs(j)), F = kit.use(this.chunk(i, j)).at(cx, 0, cz), key = `${i},${j}`, mark = p.marks?.[key]
    if (j === 2) return LOT.river
    this.kerbTrees(i, j, cx, cz, ring)
    const S = () => this.spec({ L: true, R: true, lod: ring < 2 ? 0 : ring < 4 ? 1 : 2 })
    if (mark === 'square') { square(this, F, S()); return LOT.square }
    if (mark === 'park' || (!mark && ring > 1 && r.chance(0.07))) { park(this, F, S(), ring <= 1); return LOT.park }
    if (mark === 'fair') { this.wheel = ferris(this, F.sub(4, 0, -4), p.wheelR); funfair(this, F, r); return LOT.square }
    if (mark?.startsWith('crane')) { const h = +mark.slice(5); landmarks.site(this, F.sub(-8, 0, 2), S(), h - 16); kit.use(this.chunk(i, j)); (this.cranes ??= []).push(crane(this, F.sub(14, 0, -6), h)); return LOT.yard }
    if (mark) { landmarks[mark](this, F.sub(0, 0, 0, j > 0 ? Math.PI : 0), S(), p.towerMax); for (let k = 0; k < 14; k++) tree(F.sub((k % 2 ? 1 : -1) * r.range(24, 28), 0, r.range(-20, 20)), r, p.leaves, r.range(0.9, 1.4), 1); return LOT.square }

    const home = ring === 0, dist = Math.hypot(cx, cz), facing = j === 1   // rows that stand between the player and the river stay low
    const height = (k) => { let h = r.range(p.hMin, p.hMax) * (r.chance(0.22) ? 1.3 : 1); if (dist < 120) h = Math.min(h, p.nearMax * r.range(0.55, 1)); if (facing) h = Math.min(h, p.nearMax * r.range(0.45, 0.72)); return k === 'merchant' ? Math.min(h, 17) : k === 'longroof' ? Math.min(h, 19) : h }
    const kinds = ring <= 1 ? p.kinds.near : ring <= 3 ? p.kinds.mid : p.kinds.far
    if (home) {
      const w = 30 - 11.8, dep = Math.min(p.depth, 14); for (const s of [-1, 1]) this.row(F.sub(s * (11.8 + w / 2), 0, 20.6), w, dep, { kinds, height, shop: 1, L: true, R: true }); this.row(F.sub(0, 0, -23, Math.PI), 60, 13, { kinds, height }); courtyard(this, F.sub(0, 0, -4.5), r, p.leaves, 0, 54, 9); return LOT.court
    }
    // glass and stone: towers on their own plots
    if (ring > 1 && r.chance(p.towers) || (ring > 2 && r.chance(p.towers))) {
      const n = r.chance(0.5) ? 2 : 3; for (let k = 0; k < n; k++) { const S1 = this.spec({ L: true, R: true, w: r.range(15, 19), d: r.range(16, 21), lod: ring < 3 ? 1 : 2, h: dist > 200 ? r.range(p.towerMin, p.towerMax) : r.range(p.hMax, p.towerMin) }), G = F.sub((k - (n - 1) / 2) * (n > 2 ? 21 : 30), 0, r.range(-10, 10), r.chance(0.5) ? 0 : Math.PI), kind = r.pick(p.kinds.tall); this.solid(G, S1.w, S1.d, houses[kind](G, S1)) }
      for (let k = 0; k < 8; k++) tree(F.sub(r.range(-28, 28), 0, (k % 2 ? 1 : -1) * r.range(18, 21)), r, p.leaves, r.range(0.9, 1.4), ring > 2 ? 2 : 1); return LOT.square
    }
    const dep = r.range(12.5, 14.5), o = { kinds, height, shop: ring < 2 ? 0.75 : 0.5, shark: i === 1 && j === 1 }
    this.row(F.sub(0, 0, 23), 60, dep, { ...o, shark: false }); this.row(F.sub(0, 0, -23, Math.PI), 60, dep, o)
    for (const s of [-1, 1]) if (r.chance(0.45)) this.row(F.sub(s * 30, 0, 0, s * HALF), 46 - dep * 2 - 1.6, 10, { ...o, L: false, R: false })
    if (ring < 4) courtyard(this, F, r, p.leaves, ring < 2 ? 0 : ring < 3 ? 1 : 2, 38, 46 - dep * 2 - 3)
    if (r.chance(0.2) && ring) { for (let k = 0; k < 14; k++) if (r.chance(0.65)) car(F.sub(-24.3 + Math.floor(k / 2) * 2.7 * 2.6, 0, k % 2 ? 4.7 : -4.7, k % 2 ? 0 : Math.PI), r); return LOT.yard }
    return LOT.court
  }
  kerbTrees(i, j, cx, cz, ring) {
    const r = this.r; for (let k = -3; k <= 3; k++) {
      if (i === 0 && j === 0 && Math.abs(k * 9) < 14) continue
      for (const s of [-1, 1]) { if (ring > 3 && (k + s) % 2) continue; const x = cx + k * 9, z = cz + s * 25.2, q = r.range(0.75, 1.1); if (Math.hypot(x, z - 10) < 96) this.trees.push([x, z, q]); else tree(this.kit.at(x, 0, z), r, this.p.leaves, q * 1.15, ring > 2 ? 2 : 1) }
    }
  }
  /** Woods, farms and a castle on the hills. */
  countryside() {
    const { r, p, kit } = this; kit.use('h'); let n = 0
    for (let k = 0; k < 4200 && n < 950; k++) {
      const a = r() * Math.PI * 2, d = r.range(440, 730), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x) < TOWN.x + 8 && z < TOWN.z1 + 8 && z > TOWN.z0 - 8 || Math.abs(z - RIVER.z) < 40) continue
      if (Math.sin(x * 0.019 + 2) * Math.cos(z * 0.023) + Math.sin(x * 0.051 + z * 0.04) * 0.5 < 0.15 && r() < 0.93) continue; if (hillHeight(x, z, p) > 85) continue; n++
      const G = kit.at(x, hillHeight(x, z, p) - 0.6, z), s = r.range(1.6, 2.9); if (r() < 0.35) pine(G, r, s * 1.1, p.forest); else G.put('puff', 0, 0, 0, 3.8 * s, 4.2 * s, 3.8 * s, r.pick(p.leaves), 9)
    }
    for (let k = 0; k < 40; k++) { const a = r() * 6.3, d = r.range(455, 640), x = Math.sin(a) * d * 1.05, z = Math.cos(a) * d; if (Math.abs(x) < TOWN.x + 14 && z < TOWN.z1 + 14 && z > TOWN.z0 - 14 || Math.abs(z - RIVER.z) < 40) continue; const G = kit.at(x, hillHeight(x, z, p) - 0.7, z, r() * 3), w = r.range(9, 14); G.box(0, 0, 0, w, 6, 8, r.pick(p.palette.plaster)).put('prism', 0, 6, 0, 9.4, 4.4, w + 1, r.pick(p.palette.tile), 6, { ry: HALF, trim: 0xe9dcc0 }) }
    const [cx, cz] = p.castle ?? [150, 520], C = kit.at(cx, hillHeight(cx, cz, p) - 4, cz, 0.35), w = 0xd9c9aa, t = p.palette.tile[0]
    C.box(0, 0, 0, 46, 14, 30, w, 3, { b: [0, 0, 0, 3] }).box(4, 12, -4, 20, 16, 14, w, 3, { b: [0, 0, 0, 3] }).put('prism', 4, 28, -4, 14.6, 8, 21, t, 6, { ry: HALF, trim: w }); for (const [x, z, R, h] of [[-23, 15, 4.4, 24], [23, 15, 4.4, 22], [-23, -15, 4.4, 26], [23, -15, 4, 22], [-8, -8, 5.2, 44], [15, 2, 3, 38]]) C.cyl(x, 0, z, R, h, w, 3, { b: [0, 0, 0, 3] }).cyl(x, h, z, R + 0.7, 1.4, w).put('cone', x, h + 1.4, z, R * 2.5, R * 3.1, R * 2.5, t, 6, { sty: 1 }).put('flag', x, h + 1.4 + R * 3.1, z, 4, 2, 1, 0xd8523c, 15); for (let i = 0; i < 12; i++) C.box(-19 + i * 3.5, 14, 15, 1.8, 1.8, 1, w)
  }

  tick(dt, t, player) {
    this.street.tick(dt, t, player); this.air.tick(dt, t, this.balloons)
    if (this.wheel) this.wheel.spin.rotation.z = -t * 0.06
    this.cranes?.forEach((c, i) => { c.rotation.y = i * 2.1 + 0.6 + Math.sin(t * 0.045 + i * 1.7) * 1.1 })
    if (this.wheel) this.cabins(t)
  }
  cabins() {
    const { g, spin, R, n } = this.wheel
    if (!this.cab) { this.cab = new THREE.InstancedMesh(merge([rbox(2.5, 1.5, 2, 0, -2.6, 0, 0xffffff, 0.35), box(2.3, 0.9, 1.8, 0, -1.5, 0, 0x4a6470), rbox(2.7, 0.3, 2.2, 0, -0.95, 0, 0xffffff, 0.14), box(0.14, 0.95, 0.14, 0, -0.45, 0, 0x4a4540)]), this.vc, n); this.cab.frustumCulled = false; g.add(this.cab); const c = new THREE.Color(); for (let i = 0; i < n; i++) this.cab.setColorAt(i, c.set([0xc9503a, 0xe2ae45, 0x3f8f8a, 0xe8dcc4][i % 4])) }
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - spin.rotation.z; this.cab.setMatrixAt(i, M.compose(P.set(Math.sin(a) * R, Math.cos(a) * R, 0), Q.setFromAxisAngle(UP, 0), S.setScalar(1.15))) } this.cab.instanceMatrix.needsUpdate = true
  }

  dispose() { this.scene.remove(this.group) }
}
