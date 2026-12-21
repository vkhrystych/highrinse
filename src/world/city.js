import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { patch } from './materials.js'
import { rng, clamp } from '../core/util.js'

// Street grid. The job building always stands at the origin with its working facade on z = 0, looking at +z.
export const GRID = { px: 80, pz: 66, roadW: 12, walk: 4, rx: 40, rz: 12 }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0)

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

function groundMaterial(p) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'ground',
    uniforms: {
      cRoad: { value: new THREE.Color(p.road) }, cWalk: { value: new THREE.Color(p.walk) },
      cLot: { value: new THREE.Color(p.lot) }, cGrass: { value: new THREE.Color(p.grass) },
    },
    fragHead: `uniform vec3 cRoad, cWalk, cLot, cGrass;
      float aa(float e, float x){ float w = fwidth(x) + 1e-4; return smoothstep(e - w, e + w, x); }
      float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }`,
    color: `
      vec2 g = vW.xz;
      float dx = abs(mod(g.x - ${GRID.rx.toFixed(1)} + ${(GRID.px / 2).toFixed(1)}, ${GRID.px.toFixed(1)}) - ${(GRID.px / 2).toFixed(1)});
      float dz = abs(mod(g.y - ${GRID.rz.toFixed(1)} + ${(GRID.pz / 2).toFixed(1)}, ${GRID.pz.toFixed(1)}) - ${(GRID.pz / 2).toFixed(1)});
      float d = min(dx, dz);
      vec2 cell = floor(vec2((g.x + ${(GRID.px / 2).toFixed(1)}) / ${GRID.px.toFixed(1)}, (g.y - ${(GRID.rz - GRID.pz).toFixed(1)}) / ${GRID.pz.toFixed(1)}));
      float n1 = texture2D(uNoise, g * 0.013).r, n2 = texture2D(uNoise, g * 0.11).r;
      vec3 lot = mix(cLot, cGrass, step(0.52, hash2(cell + 3.7)));
      vec3 c = lot * (0.86 + 0.28 * n1) * (0.93 + 0.14 * n2);
      // pavement tiles
      vec2 t = abs(fract(g / 1.25) - 0.5);
      float tile = smoothstep(0.5, 0.47, max(t.x, t.y));
      float near = 1.0 - smoothstep(40., 110., length(vViewPosition));
      vec3 walk = cWalk * (0.9 + 0.18 * n2) * mix(1.0, 0.86 + 0.14 * tile, near) * (0.95 + 0.1 * hash2(floor(g / 1.25)));
      c = mix(walk, c, aa(10., d));
      c = mix(vec3(0.82,0.8,0.78) * 0.9, c, aa(6.35, d));          // kerb
      vec3 road = cRoad * (0.88 + 0.26 * n1) * (0.94 + 0.12 * n2);
      // tyre tracks
      road *= 1.0 - 0.07 * smoothstep(.7, .0, abs(abs(d - 3.0) - 0.9));
      float along = dx < dz ? g.y : g.x, other = max(dx, dz);
      float cross = 1.0 - step(other, 11.5);
      float dash = step(fract(along / 5.0), 0.5) * (1. - aa(0.11, d)) * cross;
      float edge = (1. - aa(0.09, abs(d - 5.55))) * cross;
      float zebra = step(7.2, other) * step(other, 10.4) * step(fract(d / 1.1), 0.52) * step(d, 5.6);
      road = mix(road, vec3(0.93, 0.9, 0.84), max(max(dash, edge * .8), zebra) * (0.82 + .18 * n2));
      c = mix(road, c, aa(6.0, d));
      float far = smoothstep(430., 560., max(abs(g.x), abs(g.y)));
      c = mix(c, cGrass * (0.8 + 0.4 * n1), far);
      diffuseColor.rgb = c;`,
  })
}

/** Procedural facades for the whole skyline: one material, style picked per instance. */
function buildingMaterial(p) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.85 }), {
    key: 'citybld',
    uniforms: { cGlassA: { value: new THREE.Color(p.glassA) }, cGlassB: { value: new THREE.Color(p.glassB) }, cLit: { value: new THREE.Color(0xffd48a) }, uLit: { value: p.litWindows ?? 0.05 } },
    vertHead: 'varying vec3 vL; varying vec3 vH; varying float vSeed; varying vec3 vN0;',
    vert: `vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vL = position * sc; vH = sc; vN0 = normal; vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 4375.5);`,
    fragHead: `varying vec3 vL; varying vec3 vH; varying float vSeed; varying vec3 vN0; uniform vec3 cGlassA, cGlassB, cLit; uniform float uLit; float gGlass = 0.; float gLit = 0.;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }`,
    color: `
      if (abs(vN0.y) < 0.5) {
        float u = abs(vN0.x) > 0.5 ? vL.z : vL.x, hw = abs(vN0.x) > 0.5 ? vH.z * .5 : vH.x * .5;
        float v = vL.y;
        float st = floor(vSeed * 4.0);
        float cw = st < 1. ? 2.6 : st < 2. ? 3.4 : st < 3. ? 1.9 : 4.2, ch = 3.2;
        float n = max(1., floor(hw * 2. * .9 / cw)); cw = hw * 1.8 / n;
        vec2 q = vec2((u + hw * .9) / cw, (v - 4.2) / ch);
        vec2 id = floor(q), f = fract(q) - .5;
        vec2 half_ = st < 1. ? vec2(.27,.3) : st < 2. ? vec2(.4,.27) : st < 3. ? vec2(.3,.42) : vec2(.46,.32);
        vec2 w = fwidth(q) + 1e-4;
        float inside = step(abs(u), hw * .9) * step(4.2, v) * step(id.y, floor((vH.y - 5.4) / ch) - 1.);
        vec2 e = smoothstep(half_ + w, half_ - w, abs(f));
        float win = e.x * e.y * inside;
        float detail = 1. - smoothstep(.35, .9, max(w.x, w.y));
        float avg = 4. * half_.x * half_.y * inside;
        win = mix(avg, win, detail);
        float sill = smoothstep(.06, .04, abs(f.y + half_.y + .05)) * smoothstep(half_.x + .08, half_.x + .05, abs(f.x)) * inside * detail;
        float r = h21(id + floor(vSeed * 91.));
        vec3 gl = mix(cGlassA, cGlassB, clamp(.5 + f.y * .9 + (r - .5) * .7, 0., 1.));
        float mull = smoothstep(.03 + w.x, .03, abs(f.x)) * detail; gl = mix(gl, diffuseColor.rgb * .8, mull * .7);
        gLit = step(1. - uLit, r) * win; 
        diffuseColor.rgb *= .92 + .16 * texture2D(uNoise, vec2(u, v) * .03).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25, sill);
        diffuseColor.rgb = mix(diffuseColor.rgb, gl, win);
        gGlass = win;
        // shop floor
        float shop = step(v, 3.6) * step(.5, v) * step(abs(u), hw * .92) * step(.06, abs(fract(u / 3.6) - .5));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(cGlassA, vec3(1.,.85,.6), .3 + .4 * h21(vec2(floor(u / 3.6), vSeed))), shop * .85); gGlass = max(gGlass, shop);
        diffuseColor.rgb *= mix(.62, 1., smoothstep(0., 14., v));
      }`,
    rough: 'roughnessFactor = mix(roughnessFactor, .18, gGlass);',
    emissive: 'totalEmissiveRadiance += cLit * gLit * .9;',
  })
}

function treeGeo(leaf, r) {
  const parts = [cyl(0.13, 0.22, 2.4, 0, 1.2, 0, 0x7a5236, 8, 0.3)]
  for (const [x, y, z, s] of [[0, 3.5, 0, 1.55], [0.8, 2.9, 0.4, 1.05], [-0.75, 3.0, -0.3, 1.1], [0.1, 4.5, -0.1, 1.05], [-0.1, 2.8, 0.85, 0.9]]) {
    const g = new THREE.IcosahedronGeometry(s, 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i)
      const n = 1 + 0.1 * Math.sin(X * 5 + r * 9) * Math.sin(Y * 6) * Math.cos(Z * 5)
      pos.setXYZ(i, X * n, Y * n * 0.92, Z * n)
    }
    g.computeVertexNormals()
    // point normals away from the crown centre: soft, puffy shading
    const nr = g.attributes.normal
    for (let i = 0; i < pos.count; i++) { P.set(pos.getX(i) + x * 0.9, pos.getY(i) + (y - 3.2) * 0.9, pos.getZ(i) + z * 0.9).normalize(); nr.setXYZ(i, P.x, P.y, P.z) }
    parts.push(tint(g.translate(x, y, z), leaf, 0.35))
  }
  return merge(parts)
}

function carGeos() {
  const body = merge([
    rbox(1.8, 0.62, 4.1, 0, 0.62, 0, 0xffffff, 0.24),
    rbox(1.55, 0.62, 2.1, 0, 1.16, -0.15, 0xffffff, 0.26),
  ])
  const parts = [rbox(1.6, 0.4, 1.7, 0, 1.15, -0.15, 0x27384d, 0.12), rbox(1.36, 0.42, 2.16, 0, 1.15, -0.15, 0x27384d, 0.12), box(1.3, 0.12, 0.08, 0, 0.66, 2.05, 0xfff4d0), box(1.4, 0.12, 0.08, 0, 0.7, -2.05, 0xd8322c)]
  for (const x of [-0.82, 0.82]) for (const z of [-1.25, 1.25]) {
    const w = tint(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14).rotateZ(Math.PI / 2).translate(x, 0.36, z), 0x22222b)
    parts.push(w, tint(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10).rotateZ(Math.PI / 2).translate(x, 0.36, z), 0xc9ccd4))
  }
  return [body, merge(parts)]
}

function pedGeos() {
  const legs = merge([
    tint(new THREE.CapsuleGeometry(0.1, 0.55, 3, 8).translate(-0.12, 0.42, 0), 0x35405c),
    tint(new THREE.CapsuleGeometry(0.1, 0.55, 3, 8).translate(0.12, 0.42, 0), 0x35405c),
    tint(new THREE.SphereGeometry(0.21, 14, 12).scale(1, 1.05, 1).translate(0, 1.62, 0), 0xf2c49e),
    tint(new THREE.SphereGeometry(0.225, 14, 10, 0, 7, 0, 1.6).translate(0, 1.67, -0.03), 0x4a3126),
  ])
  const body = merge([
    tint(new THREE.CapsuleGeometry(0.24, 0.42, 4, 12).translate(0, 1.08, 0), 0xffffff, 0.2),
    tint(new THREE.CapsuleGeometry(0.075, 0.45, 3, 8).rotateZ(0.16).translate(-0.31, 1.04, 0), 0xffffff, 0.2),
    tint(new THREE.CapsuleGeometry(0.075, 0.45, 3, 8).rotateZ(-0.16).translate(0.31, 1.04, 0), 0xffffff, 0.2),
  ])
  return [body, legs]
}

export class City {
  constructor(scene, p) {
    this.group = new THREE.Group()
    scene.add(this.group)
    this.scene = scene
    this.colliders = []
    const r = rng(p.seed)
    const add = (geo, m, n, cast = true) => {
      const im = new THREE.InstancedMesh(geo, m, n)
      im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false
      this.group.add(im); return im
    }
    const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), groundMaterial(p))
    ground.receiveShadow = true
    this.group.add(ground)

    // ---- buildings
    const blds = [], roofs = [], huts = [], gables = [], trees = []
    const R = 5
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const cx = i * GRID.px, cz = -21 + j * GRID.pz
      const home = i === 0 && j === 0
      const park = !home && (r.chance(0.13) || (i === p.park?.[0] && j === p.park?.[1]))
      if (park) {
        for (let k = 0; k < 26; k++) trees.push([cx + r.range(-28, 28), cz + r.range(-21, 21), r.range(0.9, 1.7)])
        continue
      }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b += 2) {
        if (home && a === 0 && b === 1) continue
        const x = cx + a * 20, z = cz + b * 11.5
        if (home && a === 0 && p.depth > 13) continue
        const dist = Math.hypot(x, z)
        if (!home && r.chance(0.08)) { for (let k = 0; k < 5; k++) trees.push([x + r.range(-7, 7), z + r.range(-7, 7), r.range(0.8, 1.4)]); continue }
        let h = r.range(p.hMin, p.hMax) * (r.chance(0.25) ? 1.35 : 1)
        if (dist < 75) h = Math.min(h, p.nearMax * r.range(0.6, 1))
        if (dist > 200 && r.chance(p.towers)) h = r.range(p.towerMin, p.towerMax)
        const w = r.range(13.5, 16.5), d = r.range(15, 19.5)
        const col = r.pick(p.palette)
        blds.push([x, z, w, h, d, col])
        this.colliders.push({ min: [x - w / 2, 0, z - d / 2], max: [x + w / 2, h, z + d / 2] })
        if (h < 15 && r.chance(0.6)) gables.push([x, h, z, w + 0.8, d + 0.8, r.pick(p.roofs)])
        else {
          roofs.push([x, h, z, w + 0.5, d + 0.5, col])
          const n = 1 + Math.floor(r() * 3)
          for (let k = 0; k < n; k++) huts.push([x + r.range(-w / 3, w / 3), h, z + r.range(-d / 3, d / 3), r.range(1.6, 5), r.range(1.2, 3.2), r.range(1.6, 5)])
        }
      }
      // street trees
      for (let k = -3; k <= 3; k++) {
        if (home && Math.abs(k * 9) < 14) continue
        trees.push([cx + k * 9 + r.range(-1, 1), cz + 25.2, r.range(0.75, 1.1)], [cx + k * 9 + r.range(-1, 1), cz - 25.2, r.range(0.75, 1.1)])
      }
    }
    const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const bm = add(unit, buildingMaterial(p), blds.length)
    blds.forEach(([x, z, w, h, d, c], k) => { bm.setMatrixAt(k, M.compose(P.set(x, 0, z), Q.identity(), S.set(w, h, d))); bm.setColorAt(k, C.set(c)) })
    const plain = new THREE.MeshStandardMaterial({ roughness: 0.9 })
    const rm = add(unit, plain, roofs.length * 4)
    let q = 0
    for (const [x, h, z, w, d, c] of roofs) {
      C.set(c).multiplyScalar(0.86)
      for (const [ox, oz, sx, sz] of [[0, d / 2 - 0.25, w, 0.5], [0, -d / 2 + 0.25, w, 0.5], [w / 2 - 0.25, 0, 0.5, d], [-w / 2 + 0.25, 0, 0.5, d]]) {
        rm.setMatrixAt(q, M.compose(P.set(x + ox, h - 0.5, z + oz), Q.identity(), S.set(sx, 1.3, sz))); rm.setColorAt(q++, C)
      }
    }
    const hm = add(unit, plain, huts.length)
    huts.forEach(([x, y, z, w, h, d], k) => { hm.setMatrixAt(k, M.compose(P.set(x, y, z), Q.identity(), S.set(w, h, d))); hm.setColorAt(k, C.set(r.pick([0xd8d2cc, 0xb9bcc6, 0xc9a58c, 0x9fa9b5]))) })
    const prism = new THREE.CylinderGeometry(0.5774, 0.5774, 1, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI)
    prism.computeBoundingBox(); prism.translate(0, -prism.boundingBox.min.y, 0)
    prism.computeBoundingBox(); prism.scale(1 / (prism.boundingBox.max.x * 2), 0.42 / prism.boundingBox.max.y, 1)
    const gm = add(prism, plain, Math.max(1, gables.length))
    gables.forEach(([x, h, z, w, d, c], k) => { gm.setMatrixAt(k, M.compose(P.set(x, h, z), Q.identity(), S.set(w, w * 0.9, d))); gm.setColorAt(k, C.set(c)) })

    // ---- trees
    const kinds = p.leaves.map((c, i) => treeGeo(c, i + 1))
    kinds.forEach((g, ki) => {
      const mine = trees.filter((_, i) => i % kinds.length === ki)
      const im = add(g, vc, mine.length)
      mine.forEach(([x, z, s], k) => im.setMatrixAt(k, M.compose(P.set(x, 0, z), Q.setFromAxisAngle(UP, r() * 6), S.set(s, s * r.range(0.9, 1.25), s))))
    })

    // ---- lamps
    const lampGeo = merge([cyl(0.07, 0.11, 6, 0, 3, 0, 0x3a4150, 8), box(1.5, 0.1, 0.12, 0.6, 6, 0, 0x3a4150), rbox(0.6, 0.14, 0.26, 1.2, 5.93, 0, 0xfff0c8, 0.05)])
    const lamps = []
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of [-24, 24]) {
      const cx = i * GRID.px, cz = -21 + j * GRID.pz
      lamps.push([cx + k, cz + 26.3, -Math.PI / 2], [cx + k, cz - 26.3, Math.PI / 2])
    }
    const lm = add(lampGeo, vc, lamps.length)
    lamps.forEach(([x, z, a], k) => lm.setMatrixAt(k, M.compose(P.set(x, 0, z), Q.setFromAxisAngle(UP, a), S.set(1, 1, 1))))

    // ---- traffic
    const [cb, cp] = carGeos()
    this.cars = []
    const cc = [0xe8503a, 0xf2b632, 0x3f8fd0, 0xf4f0e6, 0x35b39a, 0x7a5bc4, 0xf08bb0, 0x2f3b52]
    for (let k = 0; k < 70; k++) {
      const alongX = r.chance(0.55), lane = r.chance(0.5) ? 1 : -1
      const road = alongX ? GRID.rz + Math.round(r.range(-2.4, 2.4)) * GRID.pz : GRID.rx + Math.round(r.range(-2.9, 1.9)) * GRID.px
      this.cars.push({ alongX, lane, road, s: r.range(-280, 280), v: r.range(6, 11), c: r.pick(cc) })
    }
    // the street right under the player always has traffic
    for (let k = 0; k < 8; k++) Object.assign(this.cars[k], { alongX: true, road: GRID.rz, s: -260 + k * 66 })
    this.carBody = add(cb, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1 }), this.cars.length)
    this.carParts = add(cp, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), this.cars.length)
    this.cars.forEach((c, k) => this.carBody.setColorAt(k, C.set(c.c)))

    // ---- people
    const [pb, pl] = pedGeos()
    this.peds = []
    for (let k = 0; k < 90; k++) {
      const j = k < 26 ? 0 : Math.round(r.range(-1.4, 1.4)), side = r.chance(0.5) ? 1 : -1
      this.peds.push({ z: GRID.rz + j * GRID.pz + side * r.range(7.2, 9.2), x: r.range(-110, 110), v: r.range(0.9, 1.7) * (r.chance(0.5) ? 1 : -1), ph: r() * 6, s: r.range(0.88, 1.08), look: 0 })
    }
    this.pedBody = add(pb, vc, this.peds.length)
    this.pedLegs = add(pl, vc, this.peds.length)
    this.peds.forEach((_, k) => this.pedBody.setColorAt(k, C.set(r.pick([0xe86a4a, 0x4aa3c8, 0xf0c04a, 0x6fbf73, 0xc86aa8, 0xf4efe4, 0x5a6bb0]))))

    // ---- hills on the horizon
    const hg = []
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * Math.PI * 2 + r() * 0.1, d = r.range(700, 880), s = r.range(90, 190)
      hg.push(new THREE.SphereGeometry(1, 20, 10, 0, 7, 0, Math.PI / 2).scale(s * 1.5, s * r.range(0.35, 0.75), s).rotateY(r() * 3).translate(Math.cos(a) * d, -4, Math.sin(a) * d))
    }
    const hills = new THREE.Mesh(merge(hg), new THREE.MeshStandardMaterial({ color: p.hills, roughness: 1 }))
    this.group.add(hills)

    // ---- hot-air balloons, for scale and fun
    this.balloons = []
    const cols = [[0xf2543d, 0xfff0d8], [0x3aa6a0, 0xffd766], [0x7a5bc4, 0xffc1a0]]
    cols.forEach(([a, b], k) => {
      const parts = []
      for (let s = 0; s < 12; s++) parts.push(tint(new THREE.SphereGeometry(6, 4, 18, (s / 12) * Math.PI * 2, Math.PI / 6).scale(1, 1.12, 1), s % 2 ? a : b))
      parts.push(tint(new THREE.CylinderGeometry(2.9, 0.9, 3.6, 14, 1, true).translate(0, -7, 0), a), rbox(1.7, 1.2, 1.7, 0, -11, 0, 0xa8703f, 0.2))
      for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) parts.push(box(0.05, 2.4, 0.05, sx, -9.6, sz, 0x5a4030))
      const m = new THREE.Mesh(merge(parts), vc)
      m.position.set([-70, 95, -30][k], p.H + [18, 34, 6][k], [110, 150, 230][k])
      m.userData = { y: m.position.y, k }
      this.group.add(m); this.balloons.push(m)
    })
    this.tick(0, 0)
  }

  tick(dt, t, player) {
    const one = S.set(1, 1, 1)
    this.cars.forEach((c, k) => {
      c.s += c.v * dt
      if (c.s > 300) c.s -= 600
      const off = c.lane * 3, s = c.s * c.lane
      if (c.alongX) M.compose(P.set(s, 0, c.road + off), Q.setFromAxisAngle(UP, c.lane * Math.PI / 2), one)
      else M.compose(P.set(c.road - off, 0, s), Q.setFromAxisAngle(UP, c.lane > 0 ? 0 : Math.PI), one)
      this.carBody.setMatrixAt(k, M); this.carParts.setMatrixAt(k, M)
    })
    this.carBody.instanceMatrix.needsUpdate = this.carParts.instanceMatrix.needsUpdate = true
    this.peds.forEach((p, k) => {
      // people under the job stop and stare
      const stare = player && Math.abs(p.x - player.x) < 7 && p.z < GRID.rz && player.y > 2 && p.ph % 1 > 0.35
      p.look += ((stare ? 1 : 0) - p.look) * Math.min(1, dt * 4)
      p.x += p.v * dt * (1 - p.look)
      if (p.x > 120) p.x = -120; if (p.x < -120) p.x = 120
      const w = t * 7 * Math.abs(p.v) + p.ph
      Q.setFromEuler(E.set(0, (p.v > 0 ? Math.PI / 2 : -Math.PI / 2) * (1 - p.look) + Math.PI * p.look, Math.sin(w) * 0.06 * (1 - p.look)))
      M.compose(P.set(p.x, Math.abs(Math.sin(w)) * 0.07 * (1 - p.look), p.z), Q, S.setScalar(p.s))
      this.pedBody.setMatrixAt(k, M); this.pedLegs.setMatrixAt(k, M)
    })
    this.pedBody.instanceMatrix.needsUpdate = this.pedLegs.instanceMatrix.needsUpdate = true
    for (const b of this.balloons) { b.position.y = b.userData.y + Math.sin(t * 0.25 + b.userData.k * 2) * 3; b.position.x += dt * 0.5; b.rotation.y = t * 0.05 }
  }

  dispose() { this.scene.remove(this.group) }
}
const E = new THREE.Euler()
