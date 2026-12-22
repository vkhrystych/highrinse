import * as THREE from 'three'
import { patch } from './materials.js'
import { HASH } from './skyline-kit.js'
import { makeNoise, smooth, clamp } from '../core/util.js'
import { RIVER } from './skyline-places.js'

/** What fills a block between the pavements. */
export const LOT = { court: 0, square: 1, park: 2, river: 3, yard: 4, home: 5, field: 6 }
/** Edge of the built-up area. */
export const TOWN = { x: 432, z0: -376, z1: 334 }

export function lotTexture(lots) {
  const d = new Uint8Array(16 * 16 * 4).fill(0); for (let i = 0; i < 256; i++) d[i * 4] = LOT.field * 20
  for (const [i, j, k, s] of lots) { const o = ((j + 8) * 16 + i + 8) * 4; d[o] = k * 20; d[o + 1] = s * 255 }
  const t = new THREE.DataTexture(d, 16, 16); t.needsUpdate = true; return t
}

export function groundMaterial(p, G, lots) {
  const f = (x) => x.toFixed(1), C = (c) => ({ value: new THREE.Color(c) })
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'cityground',
    uniforms: { cRoad: C(p.road), cWalk: C(p.walk), cLot: C(p.lot), cGrass: C(p.grass), cPond: C(p.pond ?? 0x3f8f93), uLots: { value: lots } },
    fragHead: `uniform vec3 cRoad, cWalk, cLot, cGrass, cPond; uniform sampler2D uLots; float gR = .95; vec3 gW = vec3(0., 1., 0.); ${HASH}
      float aa(float e, float x, float w){ return smoothstep(e - w, e + w, x); }
      vec3 slabs(vec3 c, vec2 p, vec2 sz, float w, float j){ vec2 b = p / sz; b.x += .5 * mod(floor(b.y), 2.); vec2 id = floor(b), f = (.5 - abs(fract(b) - .5)) * sz; float k = 1. - smoothstep(.12, .5, w / min(sz.x, sz.y)); return c * mix(1., (.90 + .20 * h21(id)) * (1. - j * (1. - smoothstep(.02, .06, min(f.x, f.y)))), k); }`,
    color: `
      vec2 g = vW.xz; float w = max(fwidth(g.x), fwidth(g.y));
      float dx = abs(mod(g.x - ${f(G.rx)} + ${f(G.px / 2)}, ${f(G.px)}) - ${f(G.px / 2)}), dz = abs(mod(g.y - ${f(G.rz)} + ${f(G.pz / 2)}, ${f(G.pz)}) - ${f(G.pz / 2)}), d = min(dx, dz);
      vec2 cell = floor(vec2((g.x + ${f(G.px / 2)}) / ${f(G.px)}, (g.y - ${f(G.rz - G.pz)}) / ${f(G.pz)})); vec2 l = g - vec2(cell.x * ${f(G.px)}, cell.y * ${f(G.pz)} - 21.);
      vec4 lt = texelFetch(uLots, ivec2(clamp(cell + 8., 0., 15.)), 0); float kind = floor(lt.r * 12.75 + .5), sd = lt.g;
      vec4 n1 = texture2D(uNoise, g * .013), n2 = texture2D(uNoise, g * .11), n3 = texture2D(uNoise, g * .47); float close = 1. - smoothstep(.03, .14, w);
      float far = max(smoothstep(${f(TOWN.x)}, ${f(TOWN.x + 14)}, abs(g.x)), max(smoothstep(${f(TOWN.z1)}, ${f(TOWN.z1 + 10)}, g.y), smoothstep(${f(-TOWN.z0)}, ${f(-TOWN.z0 + 10)}, -g.y)));
      float rz = abs(g.y - ${f(RIVER.z)}); if (rz < ${f(RIVER.half)} && (dx > 9.9 || far > .5)) discard;
      vec3 lawn = cGrass * (.80 + .36 * n1.r) * (.88 + .24 * n2.r) * mix(1., .84 + .32 * n3.a, close);
      vec3 c;
      if (kind < .5) { // courtyard: slabs outside, a worn lawn with a crossing path inside
        c = slabs(mix(cLot, cLot * vec3(1.02, .88, .78), step(.5, sd)), g, vec2(.9, .9), w, .34) * (.84 + .28 * n1.r);
        vec2 q = abs(l) - vec2(24., 6.2); float e = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 1.5; float pth = min(abs(l.y + sin(l.x * .14 + sd * 6.) * 2.), abs(abs(l.x) - 9. - 3. * sd)); float m = smoothstep(w + .05, -w - .05, e + (n2.r - .5) * .5) * smoothstep(.7 - w, .8 + w, pth); c = mix(c, lawn, m);
      } else if (kind < 1.5) { // square: rings around the fountain, bands to the edges
        vec2 q = l - vec2(-9., -4.); float r = length(q), an = atan(q.y, q.x); c = slabs(cLot * 1.06, g, vec2(1.1, .55), w, .30);
        float ring = smoothstep(.42 + w, .42 - w, abs(mod(r, 4.2) - 2.1)) * step(r, 23.); float ray = smoothstep(.030 + w / max(r, 1.), .030 - w / max(r, 1.), abs(fract(an / .5236) - .5)) * step(6., r) * step(r, 23.); c = mix(c, cLot * vec3(.72, .52, .42), max(ring, ray) * .75);
        vec2 gr = abs(fract(l / 7.5) - .5) * 7.5; float bn = smoothstep(.26 + w, .26 - w, min(gr.x, gr.y)) * step(23., r); c = mix(c, cLot * vec3(.72, .52, .42), bn * .7); c *= .88 + .24 * n1.r;
      } else if (kind < 2.5) { // park: mown stripes, a loop path, a pond
        c = lawn * (1. + .07 * smoothstep(-.1, .1, sin(l.x * 1.1 + l.y * .5)));
        float el = abs(length(l / vec2(24., 16.5)) - 1.) * 18. + (n1.r - .5) * .8, cr = min(abs(l.x - l.y * 1.15 - 6.), abs(l.x + l.y * 1.3 + 2.)) * .72; vec2 pq = (l - vec2(-8., 3.)) / vec2(11., 7.2); float po = length(pq + .10 * sin(pq.yx * 3. + 1.)) - 1.; float path = min(el, max(cr, -(po * 7. - 1.6))) - 1.25;
        vec3 gravel = vec3(.62, .50, .35) * (.84 + .3 * mix(.5, n3.a, close)); c = mix(c, c * .72, smoothstep(.35, .0, abs(path - .1)) * .6); c = mix(c, gravel, smoothstep(w + .05, -w - .05, path));
        float wd = po * 8.; float rp = texture2D(uNoise, g * .06 + uTime * .006).r - texture2D(uNoise, g * .075 - uTime * .007).r; vec3 pc = mix(cPond * .62, cPond * 1.15, smoothstep(-6., 0., wd)); float lily = step(.80, h21(floor(l / 1.1))) * smoothstep(.42, .36, length(fract(l / 1.1) - .5)) * smoothstep(-3.2, -2.2, wd) * step(l.x, -9.); pc = mix(pc, vec3(.25, .42, .15), lily * close);
        float pm = smoothstep(w, -w, wd); c = mix(c, vec3(.40, .33, .24), smoothstep(.8, .0, wd) * (1. - pm)); c = mix(c, pc, pm); gR = mix(gR, .10, pm * (1. - lily)); gW = normalize(vec3(0., 1., 0.) + vec3(rp, 0., -rp) * .35 * pm);
      } else if (kind < 4.5 && kind > 3.5) { // yard: old asphalt with bays
        c = cRoad * 1.08 * (.84 + .3 * n1.r) * (.92 + .16 * n2.r); float b = smoothstep(.07 + w, .07 - w, abs(mod(l.x, 2.7) - 1.35)) * step(abs(abs(l.y) - 4.8), 2.4) * step(abs(l.x), 25.); b = max(b, smoothstep(.07 + w, .07 - w, abs(abs(l.y) - 7.2)) * step(abs(l.x), 25.)); c = mix(c, vec3(.72, .69, .62), b * smoothstep(.3, .5, n2.r) * .8);
      } else c = slabs(cLot, g, vec2(.9, .9), w, .3) * (.86 + .26 * n1.r);
      // pavement: big slabs, a darker band by the kerb, planted squares for the trees
      vec3 walk = slabs(cWalk * (.90 + .20 * n1.r), g, vec2(1.25, 1.25), w, .30); walk *= mix(1., .86, smoothstep(.55, .75, n2.r) * .6); walk = mix(walk, slabs(cWalk * vec3(.74, .70, .70), g, vec2(.5, .5), w, .3), aa(9.2, d, w) * .8 + (1. - aa(7.0, d, w)) * .5);
      vec2 tp = vec2(abs(mod(l.x + 4.5, 9.) - 4.5), abs(abs(l.y) - 25.2)); float pit = max(tp.x, tp.y); if (dz < dx || dx > 11.) { walk = mix(walk, vec3(.42, .37, .31), (1. - aa(.92, pit, w)) * step(abs(l.x), 28.)); walk = mix(walk, vec3(.20, .14, .09) * (.8 + .5 * n3.a), (1. - aa(.78, pit, w)) * step(abs(l.x), 28.)); }
      c = mix(walk, c, aa(10., d, w));
      c = mix(vec3(.70, .68, .64) * (.92 + .1 * n2.r), c, aa(6.35, d, w)); c *= 1. - .30 * smoothstep(.12 + w, .0, abs(d - 6.38)) * (1. - smoothstep(.15, .5, w));
      // asphalt: patches, tar lines, tracks, oil, manholes
      float along = dx < dz ? g.y : g.x, other = max(dx, dz), cross_ = 1. - step(other, 11.5); vec3 road = cRoad * (.86 + .26 * n1.r) * (.93 + .14 * n2.r) * mix(1., .86 + .28 * n3.a, close);
      vec2 pc_ = vec2(floor(along / 7.3), floor((dx < dz ? g.x : g.y) / 3.)), pf = vec2(fract(along / 7.3), fract((dx < dz ? g.x : g.y) / 3.)); float ph = h21(pc_ + 11.); vec2 pe = abs(pf - .5) - vec2(.18 + .28 * fract(ph * 7.), .40); float pat = step(.80, ph) * (1. - smoothstep(-w * .3, w * .3 + .01, max(pe.x * 3., pe.y))); road = mix(road, road * mix(.74, 1.22, fract(ph * 13.)), pat);
      float tar = abs(texture2D(uNoise, g * .021 + 3.1).r - .5); road *= 1. - .34 * smoothstep(.006, .002, tar) * smoothstep(.45, .6, n1.r) * (1. - smoothstep(.05, .25, w));
      road *= 1. - .10 * smoothstep(.75, .0, abs(abs(d - 3.0) - .9)); road *= 1. - .20 * smoothstep(.55, .0, abs(d - 3.0)) * smoothstep(.52, .7, n2.r); road *= mix(.82, 1., smoothstep(6., 5.2, d));
      vec2 mh = vec2(along - (floor(along / 33.) + .5) * 33. - 3. * (h11(floor(along / 33.)) - .5), d - 1.7); float mr = length(mh); road = mix(road, vec3(.30, .29, .29) * (.8 + .4 * step(.5, fract(mh.x * 3.5)) * step(.5, fract(mh.y * 3.5))), (1. - aa(.46, mr, w * .7)) * cross_); road *= 1. - .3 * smoothstep(.07, .0, abs(mr - .5)) * close * cross_;
      float wear = smoothstep(.18, .42, n2.r + n3.r * .25) * (.80 + .2 * n1.r);
      float dash = aa(.0, .22 - abs(fract(along / 5.) - .25), w * .2) * (1. - aa(.10, d, w * .7)) * cross_, edge = (1. - aa(.07, abs(d - 5.5), w * .7)) * cross_, zebra = band(other, 7.3, 10.3, w) * aa(.0, .27 - abs(fract(d / 1.15) - .5), w) * step(d, 5.5), stopl = band(other, 11.0, 11.5, w) * band(d, .25, 5.4, w) * step(0., (dx < dz ? -sign(g.x - floor((g.x + 0.) / 80. + .5) * 80. + 40.) : 1.));
      road = mix(road, vec3(.76, .73, .66), max(max(dash, edge * .55), zebra) * wear * .92);
      c = mix(road, c, aa(6., d, w));
      vec3 field = cGrass * vec3(1.02, .98, .86) * (.8 + .4 * n1.r); c = mix(c, field, far); gR = mix(gR, .95, far);
      if (d < 6.) gR = mix(.92, .55, smoothstep(.62, .75, n1.r));
      diffuseColor.rgb = clamp(c, .015, .80);`,
    rough: 'roughnessFactor = gR;',
    emissive: 'if (gW.y < .9999) normal = normalize(mat3(viewMatrix) * gW);',
  })
}

/** The river: slow ripples, glitter from the sun, darker by the walls. */
export function waterMesh(p) {
  const g = new THREE.PlaneGeometry(2400, RIVER.half * 2 + 160).rotateX(-Math.PI / 2).translate(0, RIVER.y, RIVER.z)
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.0 }), {
    key: 'cityriver' + (p.style || ''), uniforms: { cW: { value: new THREE.Color(p.river ?? 0x3f8a8f) }, uHorC: { value: new THREE.Color(p.skyHorizon) }, uSkyC: { value: new THREE.Color(p.skyMid) } }, fragHead: `uniform vec3 cW, uHorC, uSkyC; vec3 gNw; float gF; ${HASH}`,
    color: `vec2 g = vW.xz; float di = length(vViewPosition), k = 1. - smoothstep(120., 420., di);
      vec4 a = texture2D(uNoise, g * vec2(.030, .055) + vec2(uTime * .010, uTime * .004)), b = texture2D(uNoise, g * vec2(.021, .041) - vec2(uTime * .006, -uTime * .005)), e = texture2D(uNoise, g * vec2(.11, .19) + vec2(uTime * .02, 0.)), h = texture2D(uNoise, g * vec2(.008, .012) + uTime * .001);
      vec2 s = vec2(a.r - b.r, a.r + b.r - 1.) * .55 + vec2(e.r - .5, e.r - .45) * .22; gNw = normalize(vec3(s.x * .34 * mix(.3, 1., k), 1., s.y * .30 * mix(.3, 1., k)));
      vec3 V = normalize(vW - cameraPosition), R = reflect(V, gNw); float F = .10 + .90 * pow(1. - max(dot(-V, gNw), 0.), 4.);
      float bank = ${RIVER.half.toFixed(1)} - abs(g.y - ${RIVER.z.toFixed(1)}); vec3 c = cW * (.70 + .55 * h.r); c = mix(c, cW * vec3(.55, .62, .60), smoothstep(7., 0., bank)); 
      vec3 sky = mix(uHorC, uSkyC, smoothstep(.02, .6, R.y)); float bl = .5 * smoothstep(0., .4, R.y); sky = mix(mix(cW * .5, uHorC, .35), sky, smoothstep(.02, .55, R.y + (h.r - .5) * .2)); c = mix(c, sky, F * ${p.style === 'metro' ? '.40' : '.66'});
      float crest = smoothstep(.12, .26, s.x + (e.r - .5) * .16) * k; c = mix(c, ${p.style === 'metro' ? 'uHorC * .85' : 'vec3(.70, .78, .76)'}, crest * ${p.style === 'metro' ? '.16' : '.22'}); c = mix(c, vec3(.74, .78, .74), smoothstep(.7, .1, bank + (e.r - .5) * 1.4) * .5 * k); c = mix(c, vec3(.20, .22, .10), step(bank, 0.));   // the plane runs on under the banks: that part is earth
      diffuseColor.rgb = clamp(c, .01, .8);`,
    emissive: 'normal = normalize(mat3(viewMatrix) * gNw);',
  })
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.name = 'river'; return o
}

// ------------------------------------------------------------------ the country beyond the town
const n1 = makeNoise(31, 32), n2 = makeNoise(37, 32), n3 = makeNoise(41, 32)
export function hillHeight(x, z, p) {
  const out = Math.hypot(Math.max(Math.abs(x) - TOWN.x - 6, 0), Math.max(z - TOWN.z1 - 6, TOWN.z0 - 6 - z, 0)); if (out <= 0) return -0.4
  const u = x * 0.0042 + 9, v = z * 0.0042 + 9, f = n1(u, v) * 0.6 + n2(u * 2.1, v * 2.1) * 0.3 + n3(u * 4.7, v * 4.7) * 0.1, ridge = 1 - Math.abs(n2(u * 0.8 + 3, v * 0.8 + 5) * 2 - 1), valley = Math.max(smooth(30, 210, Math.abs(z - RIVER.z) + (Math.abs(x) < TOWN.x ? 999 : 0)), 0.4 * smooth(690, 900, Math.abs(x)))   // the river bends away behind a hill
  const near = smooth(0, 190, out), farK = smooth(150, 470, out), M = p.mount ?? 1
  return -0.4 + (near * (8 + 46 * f) * (0.12 + 0.88 * valley) + farK * M * (34 + 190 * Math.pow(ridge * 0.62 + f * 0.5, 2.1)) * (0.05 + 0.95 * valley))
}
export function terrain(p) {
  const S = 27, R = 960, N = Math.round(R * 2 / S), pos = [], id = new Int32Array((N + 1) * (N + 1)).fill(-1), idx = [], jit = makeNoise(51, 64)
  const inTown = (x, z) => Math.abs(x) < TOWN.x - 20 && z < TOWN.z1 - 20 && z > TOWN.z0 + 20, inRiver = (z) => Math.abs(z - RIVER.z) < RIVER.half + 1
  const at = (i, k) => { const o = k * (N + 1) + i; if (id[o] < 0) { let x = i * S - R, z = k * S - R; const e = Math.hypot(x, z) > 1000 ? 0 : 1; x += (jit(i * 0.9, k * 0.9) - 0.5) * 16 * e; if (Math.abs(z - RIVER.z) > S) z += (jit(k * 0.9 + 30, i * 0.9) - 0.5) * 16 * e; else z = z < RIVER.z ? RIVER.z - RIVER.half - 1.5 : RIVER.z + RIVER.half + 1.5; id[o] = pos.length / 3; pos.push(x, hillHeight(x, z, p), z) } return id[o] }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) * S - R, z = (k + 0.5) * S - R; if (inTown(x, z)) continue
    const z0 = k * S - R, z1 = z0 + S; if (z0 < RIVER.z && z1 >= RIVER.z && Math.abs(x) < 700) continue
    const a = at(i, k), b = at(i + 1, k), c = at(i, k + 1), d = at(i + 1, k + 1); if ((i + k) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  const C = (c) => ({ value: new THREE.Color(c) })
  const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    key: 'cityhills', uniforms: { cH: C(p.hills), cG: C(p.grass), cF: C(p.forest ?? 0x3f6b45), cR: C(p.rock ?? 0xa89a8c), cA: C(p.crop ?? 0xd8b860), cS: C(p.snow ?? 0xe8ecee) }, fragHead: `uniform vec3 cH, cG, cF, cR, cA, cS; ${HASH}`,
    color: `vec2 g = vW.xz; vec4 a = texture2D(uNoise, g * .0045), b = texture2D(uNoise, g * .021), e = texture2D(uNoise, g * .09); float sl = 1. - normalize(vWN).y, h = vW.y;
      vec2 fp = g * .017 + (a.rb - .5) * .5; vec2 id = floor(fp), ff = fract(fp); float r = h21(id); vec3 fld = mix(cG, cA, step(.62, r) * .8); fld = mix(fld, cG * vec3(.8, .95, .75), step(r, .3)); fld *= .90 + .14 * step(.5, fract((r > .5 ? ff.x : ff.y) * 7.)); float hedge = smoothstep(.06, .03, min(min(ff.x, 1. - ff.x), min(ff.y, 1. - ff.y))); fld = mix(fld, cF, hedge * .8);
      float wood_ = smoothstep(.50, .56, a.r * .7 + b.r * .32 + h * .0022); vec3 fo = mix(cF, cH, smoothstep(40., 150., h) * .6) * (.62 + .75 * e.r) ; vec3 c = mix(mix(fld, cH, smoothstep(24., 90., h)), fo, wood_);
      c = mix(c, cR * (.8 + .4 * b.r), smoothstep(.30, .46, sl + (b.r - .5) * .25) * smoothstep(50., 110., h)); c = mix(c, cS, smoothstep(168., 196., h + (b.r - .5) * 60.) * smoothstep(.6, .35, sl)); diffuseColor.rgb = clamp(c, .015, .8);`,
  })); m.receiveShadow = false; m.name = 'hills'; return m
}
