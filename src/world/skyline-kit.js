import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { patch } from './materials.js'
import { signAtlas } from './skyline-signs.js'

// The whole city is a construction kit: a dozen unit shapes, instanced, one uber material. A part is a matrix, a colour, a surface type and a few numbers.

/** Surface types, see the shader below. */
export const MAT = { plain: 0, plaster: 1, brick: 2, stone: 3, glass: 4, roof: 5, tile: 6, metal: 7, sign: 8, leaf: 9, water: 10, wood: 11, lamp: 12, awning: 13, solar: 14, flag: 15, steam: 16, glazing: 17, fabric: 18 }
/** Flat roof finishes for MAT.roof (sty) and for the top face of a facade box. */
export const ROOF = { gravel: 0, tar: 1, green: 2, deck: 3, pavers: 4, court: 5, heli: 6 }
/** Window styles. */
export const WIN = { sash: 0, wide: 1, arch: 2, ribbon: 3, shutter: 4, factory: 5, tall: 6, round: 7 }
/** Blank margin at both ends of a wall; the shader has the same rule. */
export const pier = (len) => Math.min(0.9, len * 0.11)

const N = Math.PI / 2
function shapes() {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const flat = (pos) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.flat(2), 3)); g.computeVertexNormals(); return g }
  const quad = (a, b, c, d) => [a, b, c, a, c, d]
  const h = 0.5
  // ridge along z, apex at y = 1
  const prism = flat([quad([h, 0, h], [h, 0, -h], [0, 1, -h], [0, 1, h]), quad([-h, 0, -h], [-h, 0, h], [0, 1, h], [0, 1, -h]), [[-h, 0, h], [h, 0, h], [0, 1, h]], [[h, 0, -h], [-h, 0, -h], [0, 1, -h]], quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h])])
  // right-angle wedge: tall side at z = -0.5
  const wedge = flat([quad([-h, 0, h], [h, 0, h], [h, 1, -h], [-h, 1, -h]), quad([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]), [[-h, 0, -h], [-h, 0, h], [-h, 1, -h]], [[h, 0, h], [h, 0, -h], [h, 1, -h]], quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h])])
  const frustum = (t) => flat([[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, z]) => { const p = (s, y, r) => [x * r + z * s * r, y, z * r - x * s * r]; return quad(p(1, 0, h), p(-1, 0, h), p(-1, 1, h * t), p(1, 1, h * t)).reverse() }).concat(t > 0.01 ? [quad([-h * t, 1, h * t], [h * t, 1, h * t], [h * t, 1, -h * t], [-h * t, 1, -h * t])] : []))
  const cyl = (a, b, s, open) => new THREE.CylinderGeometry(a, b, 1, s, 1, open).translate(0, 0.5, 0)
  const blob = (d, seed) => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(0.5, d).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.13 * Math.sin(x * 9 + seed) * Math.sin(y * 10 + 1) + 0.08 * Math.cos(z * 13 + x * 7); p.setXYZ(i, x * n, y * n + 0.5, z * n) }
    g.computeVertexNormals(); return g
  }
  const rail = () => {
    const g = [], bars = 7, add = (w, hh, d, x, y) => { const b = new THREE.BoxGeometry(w, hh, d).translate(x, y, 0); g.push(b.toNonIndexed()) }
    add(1, 0.09, 1.3, 0, 0.955); add(1, 0.05, 0.8, 0, 0.1)
    for (let i = 0; i < bars; i++) { const b = new THREE.PlaneGeometry(0.03, 0.84).translate((i + 0.5) / bars - 0.5, 0.52, 0.3); g.push(b.toNonIndexed(), b.clone().rotateY(Math.PI).translate(((i + 0.5) / bars - 0.5) * 2, 0, 0).toNonIndexed()); for (const s of [-1, 1]) g.push(new THREE.PlaneGeometry(0.6, 0.84).rotateY(s * N).translate((i + 0.5) / bars - 0.5 + s * 0.015, 0.52, 0).toNonIndexed()) }
    const pos = [], nor = []; for (const b of g) { pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array) }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o
  }
  const s = {
    box, prism, wedge, hip: frustum(0.72), pyr: frustum(0), cyl: cyl(0.5, 0.5, 14), rod: cyl(0.5, 0.5, 5), cone: cyl(0.02, 0.5, 14), taper: cyl(0.32, 0.5, 12),
    dome: new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, N).scale(1, 2, 1), blob: blob(2, 1), puff: blob(1, 4), bit: blob(0, 4), fir: cyl(0.02, 0.5, 7, true), rail: rail(), flag: new THREE.PlaneGeometry(1, 1, 8, 1).translate(0.5, 0.5, 0),
  }
  for (const k in s) { const g = s[k]; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals() }
  return s
}
/** 0 box-like, 1 round, 2 pitched with upright ends, 3 organic, 4 thin, 5 tapering. */
const SHAPE = { box: 0, prism: 2, wedge: 2, hip: 5, pyr: 5, cyl: 1, rod: 1, cone: 1, taper: 1, dome: 1, blob: 3, puff: 3, bit: 3, fir: 3, rail: 4, flag: 4 }

export const HASH = `
  float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float band(float x, float a, float b, float w){ return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }`

const FRAG = `
  flat varying vec4 vA, vB; flat varying vec3 vT, vH, vAx, vAz; varying vec3 vL, vN0;
  uniform vec3 uSun, cGlassA, cGlassB, uSkyC, uHorC; uniform float uLit; uniform sampler2D uAtlas;
  float gR = .85, gM = 0.; vec3 gE = vec3(0.), gN = vec3(0.);
  ${HASH}
  // a cheap city mirrored in the glass: jagged silhouette under a sky gradient
  vec3 mirror(vec3 R, float j){
    R.y = R.y * .55 + .24 - .16 * smoothstep(26., 0., vW.y);   // cheat upwards: glass should show sky even from above
    float az = atan(R.x, R.z) * 9. + j * 3.; float sil = .02 + .20 * h11(floor(az)) * (.5 + h11(floor(az * .23)));
    vec3 s = mix(uHorC, uSkyC, smoothstep(.0, .55, R.y));
    return mix(mix(cGlassA, cGlassB, .45), s, smoothstep(sil - .012, sil + .012, R.y));
  }
  float winSdf(vec2 f, vec2 hs, float arch){
    vec2 a = abs(f) - hs; float d = max(a.x, a.y);
    if (arch > .5) { vec2 c = f - vec2(0., hs.y - hs.x); if (c.y > 0.) d = length(c) - hs.x; }
    return d;
  }
  vec3 litCol(float r){ return r < .42 ? vec3(1., .66, .30) : r < .68 ? vec3(1., .78, .46) : r < .82 ? vec3(1., .54, .26) : r < .92 ? vec3(.95, .84, .66) : r < .97 ? vec3(.40, .74, .86) : vec3(1., .42, .40); }
  // what hides behind the glass: a small furnished box
  vec3 room(vec2 p, vec3 rd, vec2 cs, float r, float lit){
    vec3 inv = 1. / rd; vec2 t2 = (sign(rd.xy) * cs * .5 - p) * inv.xy; float D = 3.2, tz = D * inv.z, t = min(min(t2.x, t2.y), tz); vec3 h = vec3(p, 0.) + rd * t;
    vec3 wall = mix(vec3(.62, .50, .38), vec3(.36, .52, .50), step(.55, fract(r * 7.3))); wall = mix(wall, vec3(.66, .34, .28), step(.8, fract(r * 13.7)));
    vec3 c = wall;
    if (t == t2.y) c = rd.y > 0. ? vec3(.78, .72, .64) : vec3(.36, .22, .14);
    else if (t == tz) { vec2 q = h.xy - vec2((fract(r * 31.) - .5) * cs.x * .5, .15); c = mix(c, vec3(.85, .62, .3) * (.5 + fract(r * 5.)), step(max(abs(q.x) - .34, abs(q.y) - .26), 0.)); }
    else c *= .72;
    float sofa = step(h.y, -cs.y * .5 + .75 + .3 * step(.5, fract(h.x * .7 + r))) * step(D * .5, h.z); c = mix(c, vec3(.30, .16, .14), sofa * .7);
    vec3 lp = vec3((fract(r * 19.) - .5) * cs.x * .4, cs.y * .36, D * .5); float g = 1. / (1. + dot(h - lp, h - lp) * .35);
    return c * (.20 + 1.5 * g * lit);
  }
  void facade(inout vec3 col, vec2 p, vec2 fw, float hw, vec3 T, vec3 N, float n, float nf, float g, float fh, float sty, float seed, vec3 trim, vec3 V, float dist, float ns){
    float pr = min(.9, hw * .22), cw = 2. * (hw - pr) / n; vec2 q = vec2((p.x + hw - pr) / cw, (p.y - g) / fh), id = floor(q);
    if (q.x < 0. || q.x >= n || q.y < 0. || q.y >= nf) return;
    vec2 f = (q - id - .5) * vec2(cw, fh); float r = h21(id + floor(seed * 97.)), r2 = h21(id.yx + floor(seed * 311.) + 7.), r3 = h21(id * 1.7 + 3.1 + floor(seed * 53.));
    float arch = 0., mx = 1., my = 1., fr = .07; vec2 hs = vec2(min(cw * .27, .62), .86);
    if (sty == 1.) { hs = vec2(cw * .40, .84); mx = floor(cw * .8 + .5); my = 0.; }
    else if (sty == 2.) { hs = vec2(min(cw * .28, .7), 1.02); arch = 1.; }
    else if (sty == 3.) { hs = vec2(cw * .5 + .01, .80); mx = floor(cw / 1.5 + .5); my = 0.; }
    else if (sty == 4.) hs = vec2(min(cw * .19, .52), .84);
    else if (sty == 5.) { hs = vec2(cw * .39, 1.05); mx = floor(cw / .62); my = 3.; fr = .045; }
    else if (sty == 6.) { hs = vec2(min(cw * .25, .58), 1.18); my = 2.; }
    else if (sty == 7.) hs = vec2(min(cw * .30, .62));
    hs.y = min(hs.y, fh * .42);
    float aw = max(fw.x, fw.y) * .75 + .004, det = 1. - smoothstep(.10, .30, max(fw.x / cw, fw.y / fh));
    float cov = 4. * hs.x * hs.y / (cw * fh) * (arch > .5 ? .9 : 1.);
    float open = step(1. - uLit, r); vec3 lc = litCol(r2) * (.55 + .9 * r3);
    vec3 wall0 = col;
    // flat average for far away
    vec3 R0 = reflect(V, N), avgG = mix(mix(cGlassA, cGlassB, .35 + .3 * r2), mirror(R0, seed), .45);
    vec3 cAvg = mix(col, avgG, cov); vec3 eAvg = lc * open * cov; float mAvg = .35 * cov;
    if (det > .004) {
      float d = winSdf(f, hs, arch);
      if (sty == 4.) { // shutters
        float sx = abs(f.x) - hs.x - .32; float sd = max(abs(sx) - .27, abs(f.y) - hs.y - .03); float m = smoothstep(aw, -aw, sd);
        vec3 sc = trim * (.80 + .20 * mix(.5, smoothstep(.2, .8, fract(f.y / .13)), 1. - smoothstep(.3, .8, fw.y / .13))) * mix(.72, 1., smoothstep(-.27, -.20, -abs(sx)));
        float ds = smoothstep(.14, .0, sd) * step(0., sd) * step(sx + f.y * .3, .4); col *= 1. - .22 * ds; col = mix(col, sc, m);
      }
      vec3 fc = sty == 4. || sty == 5. ? mix(vec3(.80, .76, .68), trim, sty == 5. ? 1. : 0.) : trim;
      // moulded surround with a lit top edge and a dropped shadow
      float sw = sty == 3. ? .06 : sty == 4. ? .05 : .15;
      float sur = smoothstep(aw, -aw, d - sw); float lip = smoothstep(.0, .5, f.y / hs.y) * .10 - smoothstep(.0, -.7, f.y / hs.y) * .10;
      float drop = smoothstep(.34, .05, d) * smoothstep(.1, -.35, f.y + hs.y) * smoothstep(hs.x + .30, hs.x, abs(f.x)); col *= 1. - .24 * drop * (1. - sur);
      col = mix(col, fc * (.96 + lip), sur);
      float inside = smoothstep(aw, -aw, d);
      if (inside > 0.) {
        float vn = max(-dot(V, N), .06); vec2 off = vec2(dot(V, T), V.y) / vn; float D = sty == 3. ? .14 : .26; vec2 o1 = clamp(off * D, -vec2(1.4), vec2(1.4)); float near = 1. - smoothstep(90., 190., dist);
        vec2 p2 = f + o1 * near; float d2 = winSdf(p2, hs, arch);
        float sn = dot(uSun, N); vec2 so = sn > .05 ? vec2(dot(uSun, T), uSun.y) / sn : vec2(0.); so = clamp(so, -vec2(4.), vec2(4.));
        float shade = sn > .05 ? smoothstep(-.03, .05, winSdf(p2 + so * D, hs, arch)) : smoothstep(hs.y - .5, hs.y, p2.y) * .45;
        // reveal
        vec3 rev = wall0 * mix(.92, .42, smoothstep(-.1, .1, p2.y - hs.y)) * mix(1., .72, step(hs.x, abs(p2.x)));
        // frame and glass
        float w1 = 1e3; if (mx > .5) { float c = (p2.x / (2. * hs.x) + .5) * mx; w1 = abs(fract(c + (mx < 1.5 ? 0. : .5)) - .5) * 2. * hs.x / mx; if (mx < 1.5) w1 = abs(p2.x); }
        if (my > .5) { float c = (p2.y / (2. * hs.y) + .5) * (my + (my > 1.5 ? 0. : .0)); float w2 = my < 1.5 ? abs(p2.y - hs.y * .28) : abs(fract(c + .5) - .5) * 2. * hs.y / my; w1 = min(w1, w2); }
        float bar = max(smoothstep(aw, -aw, w1 - fr * .5), smoothstep(-fr - aw, -fr + aw, d2)); bar *= sty == 3. || sty == 1. ? .92 : 1.;
        vec3 fcol = (sty == 3. || sty == 1. ? mix(trim, vec3(.16, .18, .20), .75) : mix(fc, vec3(.80, .77, .70), .6));
        // behind the glass
        vec2 p4 = p2 + off * .22; float cur = 0.; vec3 cc = r3 < .5 ? vec3(.80, .74, .62) : r3 < .72 ? vec3(.68, .38, .28) : r3 < .86 ? vec3(.34, .50, .50) : vec3(.74, .60, .34);
        float gap = hs.x * mix(.35, 1.02, fract(r2 * 7.)); cur = smoothstep(gap - .02, gap + .02, abs(p4.x)) * step(fract(r3 * 9.), .8);
        float fold = .78 + .22 * sin(p4.x * 34. + sin(p4.y * 2. + r * 9.) * .7); cc *= mix(.88, fold, near);
        float bl = step(.74, fract(r * 23.)) * smoothstep(-.02, .02, p4.y - hs.y * (1. - 2. * fract(r2 * 3.))); cc = mix(cc, vec3(.76, .74, .68) * mix(.8, .62 + .38 * smoothstep(.1, .6, fract(p4.y / .12)), 1. - smoothstep(.3, .8, fw.y / .12)), bl); cur = max(cur, bl);
        vec3 rd = normalize(vec3(dot(V, T), V.y, vn)); vec3 in_ = near > .01 ? room(p2, rd, vec2(cw, fh) * .96, r2, max(open, .10)) : mix(cGlassA, vec3(.5, .42, .34), .4 + .5 * open);
        vec3 body = mix(in_, cc, cur); vec3 glow = body * lc * open * mix(1.5, 1.05, cur);
        // glass: every pane hangs a little crooked, so every reflection differs
        vec3 Ng = normalize(N + T * (r - .5) * .11 + vec3(0., (r2 - .5) * .09, 0.)), R = reflect(V, Ng); float fz = pow(1. - vn, 4.); float F = clamp(.40 + .60 * fz + .26 * (r3 - .5), 0., 1.) * (1. - open * .70);
        vec3 mr = mirror(R, seed) * (.93 + .07 * smoothstep(.45, .55, fract((p2.x + p2.y) * .55 + r)));
        float gl = 1. - bar; vec3 pane = mix(body * mix(cGlassB, vec3(1.), .4) * .62, mr * .82, F);
        vec3 w = mix(pane, fcol, bar) * (1. - shade * mix(.34, .50, bar));
        float rv = smoothstep(-aw, aw, d2); w = mix(w, rev, rv);
        col = mix(col, w, inside); gE += glow * inside * gl * (1. - rv) * det; gR = mix(gR, mix(.72, .10, gl * (1. - rv)), inside); gM = .45 * F * inside * gl * (1. - rv) * det;
      }
    }
    col = mix(cAvg, col, det); gE += eAvg * (1. - det); gM = mix(mAvg, gM, det); gR = mix(mix(gR, .4, cov), gR, det);
  }
  // ground floor shops: deep display windows, a painted fascia, something for sale
  void shops(inout vec3 col, vec2 p, vec2 fw, float hw, vec3 T, vec3 N, float g, float seed, vec3 V, float dist){
    float nb = max(1., floor(hw * 2. / 4.)), cw = (hw * 2. - .8) / nb, x = (p.x + hw - .4) / cw; if (x < 0. || x >= nb || p.y > g - .25) return;
    float id = floor(x), r = h21(vec2(id, floor(seed * 777.))), r2 = h11(r * 91. + 3.); float fx = (x - id - .5) * cw, aw = max(fw.x, fw.y) * .75 + .004;
    vec3 pal = r < .2 ? vec3(.12, .30, .28) : r < .4 ? vec3(.45, .13, .10) : r < .58 ? vec3(.13, .20, .32) : r < .76 ? vec3(.60, .40, .14) : r < .9 ? vec3(.20, .16, .15) : vec3(.55, .28, .30);
    float hh = cw * .5 - .12; float fas = band(p.y, g - 1.05, g - .32, aw) * smoothstep(aw, -aw, abs(fx) - hh);
    float sd = smoothstep(aw, -aw, abs(fx) - hh) * smoothstep(-aw, aw, p.y - .0) * smoothstep(aw, -aw, p.y - g + .3); col = mix(col, pal, sd);
    float letters = band(p.y, g - .84, g - .54, aw) * step(abs(fx), hh * .62) * step(.36, h11(floor(fx * 5.) + r * 50.)) * step(.2, fract(fx * 5.)); col = mix(col, vec3(.82, .76, .60), letters * fas * (1. - smoothstep(.05, .16, fw.x)));
    vec2 f = vec2(fx, p.y - (g - 1.12 + .55) * .5), hs = vec2(hh - .16, (g - 1.12 - .55) * .5); float d = max(abs(f.x) - hs.x, abs(f.y) - hs.y), ins = smoothstep(aw, -aw, d);
    if (ins > 0.) {
      float vn = max(-dot(V, N), .08); vec2 off = vec2(dot(V, T), V.y) / vn; vec2 q = f + clamp(off * .7, -vec2(2.), vec2(2.)); vec3 back = mix(vec3(.75, .52, .30), vec3(.42, .55, .50), step(.6, r2));
      float fq = r2 < .35 ? 1.3 : r2 < .7 ? 2.6 : 5.; float it = h11(floor(q.x * fq) + r * 77.); vec3 goods = .25 + .55 * vec3(h11(it * 9.), h11(it * 19. + 1.), h11(it * 29. + 2.)) ; back = mix(back * (.55 + .5 * smoothstep(-1., 1., q.y)), goods, step(q.y, -hs.y + .25 + it * .9) * step(.14, fract(q.x * fq)) * step(.18, h11(floor(q.x * fq) * 3.1 + r * 9.)));
      float door = step(abs(f.x - (r2 - .5) * hs.x), .48), F = .22 + .7 * pow(1. - vn, 4.); vec3 c = mix(back * .7, mirror(reflect(V, N), seed) * .8, F); float bar = max(smoothstep(-.09, -.06, d), smoothstep(.04, .02, abs(abs(f.x - (r2 - .5) * hs.x) - .5)));
      c = mix(c, pal * 1.3, bar); col = mix(col, c, ins); float li = .10 + uLit * 3.2 * step(.25, r2); gE += back * vec3(1., .74, .46) * li * ins * (1. - bar) * (1. - F); gR = mix(gR, .15, ins * (1. - bar));
    }
  }
  void arcade(inout vec3 col, vec2 p, vec2 fw, float hw, vec3 T, vec3 N, float g, vec3 V){
    float n = max(1., floor(hw * 2. / 3.2)), cw = hw * 2. / n, x = (p.x + hw) / cw, fx = (fract(x) - .5) * cw, aw = max(fw.x, fw.y) * .75 + .004; vec2 f = vec2(fx, p.y - (g - .7) * .5), hs = vec2(cw * .34, (g - .7) * .5); float d = winSdf(f, hs, 1.);
    col = mix(col, col * 1.14, smoothstep(aw, -aw, d - .24)); float ins = smoothstep(aw, -aw, d); vec2 off = vec2(dot(V, T), V.y) / max(-dot(V, N), .1); float d2 = winSdf(f + clamp(off * .9, -vec2(2.5), vec2(2.5)), hs, 1.);
    vec3 b = mix(vec3(.10, .085, .08), vec3(.50, .33, .18), smoothstep(-.2, -1.2, d2) * .4); col = mix(col, mix(b, col * .5, smoothstep(-aw, aw, d2)), ins); gE += vec3(1., .68, .36) * ins * smoothstep(0., -.9, d2) * (.05 + uLit * .9);
  }
  vec3 bricks(vec3 c, vec2 p, vec2 fw, float ns, out float k){
    vec2 b = p / vec2(.50, .19); float row = floor(b.y); b.x += .5 * mod(row, 2.); vec2 id = floor(b), f = fract(b); k = 1. - smoothstep(.12, .42, max(fw.x / .50, fw.y / .19));
    float r = h21(id); vec3 bc = c * (.80 + .34 * r) * mix(vec3(1.), vec3(1.10, .94, .86), step(.84, r)); float m = max(smoothstep(.10, .04, f.y), smoothstep(.05, .02, f.x)); vec3 mo = mix(c, vec3(.62, .52, .42), .34);
    bc = mix(bc, mo, m); bc *= 1. + .10 * smoothstep(.7, .95, f.y) * (1. - m); return mix(mix(c, mo, .13), bc, k);
  }
  vec3 stones(vec3 c, vec2 p, vec2 fw, float k0, vec2 sz){
    vec2 b = p / sz; b.x += .5 * mod(floor(b.y), 2.); vec2 id = floor(b), f = abs(fract(b) - .5) * sz; float k = 1. - smoothstep(.15, .6, max(fw.x / sz.x, fw.y / sz.y)); vec2 e = sz * .5 - f; float j = 1. - smoothstep(.015, .05, min(e.x, e.y));
    return c * mix(1., (.945 + .11 * h21(id)) * (1. - .22 * j * k0), k);
  }
  void roofTop(inout vec3 c, vec2 g, float edge, float sty, float seed, vec2 fw, vec4 n1, vec4 n2, vec3 V){
    float w = max(fw.x, fw.y); float k = 1. - smoothstep(.02, .10, w); vec2 rp = g + seed * 40.;
    if (sty < .5) { // ballast with a slab walkway
      c = seed < .3 ? vec3(.34, .30, .25) : seed < .55 ? vec3(.30, .305, .30) : seed < .8 ? vec3(.40, .34, .27) : vec3(.36, .27, .21); c *= .74 + .30 * mix(.5, h21(floor(rp * 5.)), k) + .30 * mix(.5, h21(floor(rp * 1.7)), 1. - smoothstep(.12, .5, w)); c *= .74 + .52 * n1.r;
      vec2 wk = vec2(abs(g.x - (fract(seed * 13.) - .5) * 5.), g.y); float ww = min(wk.x, abs(g.y - (fract(seed * 29.) - .5) * 5.)); vec3 sl = stones(vec3(.47, .43, .37), g, fw, 1.6, vec2(.86)); c = mix(c, sl, smoothstep(.62 + w, .62 - w, ww)); c *= 1. - .35 * smoothstep(.95, .62, ww) * step(.62, ww);
    }
    else if (sty < 1.5) { // torched felt: rolls, patches, tar seams
      c = seed < .35 ? vec3(.17, .175, .19) : seed < .6 ? vec3(.27, .20, .17) : seed < .8 ? vec3(.21, .27, .25) : vec3(.33, .31, .28); float s = fract(rp.x / 1.25), a = w / 1.25; float t = h21(floor(vec2(rp.x / 1.25, rp.y / 5.3 + .37 * floor(rp.x / 1.25)))); c *= .78 + .44 * t; c *= 1. - .45 * smoothstep(.07 + a, .02, s) * (1. - smoothstep(.3, .8, a)); c *= 1. + .22 * smoothstep(.10, .16, s) * smoothstep(.30, .16, s); c *= 1. - .3 * smoothstep(.05 + w * .3, .0, fract(rp.y / 5.3 + .37 * floor(rp.x / 1.25)));
      vec2 pp = floor(rp / 3.7), pf = abs(fract(rp / 3.7) - .5); c = mix(c, c * 1.7 + .03, step(.80, h21(pp)) * smoothstep(.30 + w * .3, .27, max(pf.x * 1.3, pf.y)) * .8); gR = .86; }
    else if (sty < 2.5) { vec3 a = vec3(.26, .36, .12), b = vec3(.42, .46, .17); c = mix(a, b, smoothstep(.35, .65, n1.r)); c = mix(c, vec3(.52, .33, .20), smoothstep(.66, .72, n2.r) * .7); c *= .82 + .30 * mix(.5, h21(floor(rp * 4.)), k); float bl = step(.965, h21(floor(rp * 2.5))) * k; c = mix(c, vec3(.78, .60, .24), bl); }
    else if (sty < 3.5) { float s = rp.x / .24, a = w / .24, j = smoothstep(.10 + a, .03, fract(s)) * (1. - smoothstep(.25, .7, a)); c = vec3(.50, .32, .19) * (.82 + .30 * mix(.5, h21(vec2(floor(s), floor(rp.y / 2.6 + h11(floor(s)) * 3.))), 1. - smoothstep(.3, .9, a))) * (1. - .45 * j); }
    else if (sty < 4.5) { c = stones(seed < .4 ? vec3(.46, .41, .34) : seed < .7 ? vec3(.44, .29, .21) : vec3(.38, .40, .38), rp, fw, 2., vec2(.8)) * mix(1., .80 + .34 * h21(floor(rp / .8) + 5.), 1. - smoothstep(.15, .6, w / .8)) * (.82 + .30 * n1.r); }
    else if (sty < 5.5) { c = vec3(.18, .38, .36); vec2 q = abs(g); }
    else { c = vec3(.30, .31, .33) * (.85 + .3 * n1.r); float r = length(g), a = w; vec3 y = vec3(.80, .62, .20); c = mix(c, y, band(r, 3.9, 4.25, a)); vec2 q = abs(g); c = mix(c, vec3(.80), max(step(abs(q.x - 1.2), .28) * step(q.y, 1.9), step(q.x, 1.2) * step(q.y, .28))); }
    // puddles, stains, darker rim
    float st = smoothstep(.50, .74, n1.r) * (sty < 1.5 || sty > 3.5 ? 1. : .4); c *= 1. - .24 * st; if (sty < 1.8) { float pu = smoothstep(.70, .73, n1.r + n2.r * .12); c = mix(c, c * .62, pu); gR = mix(gR, .42, pu); }
    c *= .52 + .48 * smoothstep(.0, 1.6, edge);
  }`

const COLOR = `
  int mt = int(vA.x + .5); float seed = vA.y, sty = floor(vA.z + .5), shp = vA.w; float dist = length(vViewPosition); vec3 V = normalize(vW - cameraPosition);
  vec3 N0 = vN0; vec3 base = diffuseColor.rgb, c = base; vec3 ay = cross(vAz, vAx); gN = normalize(vAx * vN0.x + ay * vN0.y + vAz * vN0.z);
  bool topF = N0.y > .7, side = abs(N0.y) < .45, zf = abs(N0.z) > abs(N0.x);
  vec2 uv = topF || N0.y < -.7 ? vL.xz : zf ? vec2(vL.x, vL.y) : vec2(vL.z, vL.y); float hw = zf ? vH.x * .5 : vH.z * .5; vec3 T = zf ? vAx : vAz;
  vec2 fw = fwidth(uv);
  if (shp == 1. && side) { float rr = vH.x * .5; uv = vec2(atan(vL.x, vL.z) * rr, vL.y); hw = 3.14159 * rr; T = normalize(cross(vec3(0., 1., 0.), gN)); fw = vec2(length(fwidth(vL.xz)), fwidth(vL.y)); }
  vec3 dwn = normalize(vec3(gN.x * gN.y, gN.y * gN.y - 1.0001, gN.z * gN.y)); vec2 sl = vec2(dot(vW, normalize(cross(gN, dwn))), dot(vW, dwn)); if (shp == 1.) sl = vec2(atan(vL.x, vL.z) * floor(vH.x * 2.6 + 1.) / 6.28318 * .84, -vL.y * 1.12); vec2 fsl = min(fwidth(sl), vec2(9.)); if (shp == 1.) fsl = vec2(length(fwidth(vL.xz)) * vH.x / max(2. * length(vL.xz), .3), fwidth(vL.y));
  vec4 n1 = texture2D(uNoise, (topF ? vW.xz : uv) * .035 + seed * 7.), n2 = texture2D(uNoise, (topF ? vW.xz : uv) * .17 + seed * 3.), n3 = texture2D(uNoise, vec2(uv.x * .021 + seed * 9., uv.y * .006 + seed));
  bool wallish = mt >= 1 && mt <= 4;
  if (wallish) {
    if (topF && shp < 2.) { // the roof of a facade box: finish is packed above the window style
      vec2 e2 = vH.xz * .5 - abs(vL.xz); float e = min(e2.x, e2.y); roofTop(c, vL.xz, e, floor(vB.y / 64.), seed, fw, n1, n2, V);
    } else if (side) {
      float nx = mod(vB.x, 64.), nz = floor(vB.x / 64.), nf = mod(vB.y, 64.), g = vB.z, fh = vB.w; float win = mod(sty, 8.), fl = floor(sty / 8.); float n = zf || shp == 1. ? nx : nz;
      bool front = shp == 1. || (zf && N0.z > 0.); if (mod(floor(fl / 2.), 2.) > .5 && !zf && N0.x < 0.) n = 0.; if (mod(floor(fl / 4.), 2.) > .5 && !zf && N0.x > 0.) n = 0.; if (mod(floor(fl / 8.), 2.) > .5 && zf && N0.z < 0.) n = 0.;
      float k = 0.;
      if (mt == 2) c = bricks(c, uv, fw, n1.r, k);
      else if (mt == 3) c = stones(c, uv, fw, 1., uv.y < g && g > 2.5 ? vec2(1.3, .62) : vec2(1.5, .8)) * (.93 + .14 * n2.r);
      else if (mt == 1) { c *= .90 + .20 * n1.r; c *= .96 + .08 * n2.r; float pe = smoothstep(.79, .80, n1.r * .8 + n2.r * .28) * step(.6, seed); float q; vec3 bb = bricks(vec3(.50, .22, .14), uv, fw, n1.r, q); c = mix(c * (1. - .25 * smoothstep(.755, .79, n1.r * .8 + n2.r * .28) * step(.6, seed)), bb, pe); }
      // blank party walls keep ghosts of the house that used to stand there
      if (n < .5 && !front) { c = mix(c, c * mix(vec3(.86, .80, .76), vec3(1.05), smoothstep(.45, .6, n1.r)), .6); }
      // weather: rain streaks from the top, soot at the bottom
      float topd = vH.y - uv.y; float stk = smoothstep(.50, .85, n3.b) * smoothstep(9., .0, topd); c *= 1. - .22 * stk; c *= 1. - .16 * smoothstep(1.4, .0, topd); c *= mix(vec3(.70, .66, .66), vec3(1.), smoothstep(-.5, 2.2, uv.y + n2.r * 1.6));
      if (mt == 4) { // curtain wall
        float cw = 1.55, fh2 = fh; vec2 q = vec2(uv.x / cw, (uv.y - g) / fh2); vec2 id = floor(q), f = fract(q); float r = h21(id + floor(seed * 91.)), r2 = h21(id.yx + 5.), rf = h21(vec2(floor(id.x / 4.), id.y) + 9. + floor(seed * 40.)); vec2 a = fw / vec2(cw, fh2); float det = 1. - smoothstep(.12, .45, max(a.x, a.y));
        vec3 Ng = normalize(gN + T * (r - .5) * .05 + vec3(0., (r2 - .5) * .04, 0.)); vec3 R = reflect(V, Ng); float vn = max(-dot(V, gN), .05), F = .66 + .34 * pow(1. - vn, 3.);
        vec3 mr = mirror(R, seed); vec3 tint_ = base; float span = 1. - smoothstep(.20 - a.y, .20 + a.y, f.y); float open = step(1. - uLit * .9, rf) * (1. - span); vec3 lc = litCol(r2 * .7) * (.35 + .5 * r);
        float bld = step(.78, r) * step(1. - fract(r2 * 7.) * .8, f.y); vec3 in_ = mix(cGlassA * .7, vec3(.50, .47, .42), bld);
        c = mix(in_, mr * mix(vec3(1.), tint_ * 1.7, .55), F * (1. - open * .5)); c = mix(c, tint_ * .55, span * .75 * det + span * .5 * (1. - det)); float bar = max(smoothstep(.05 + a.x, .05 - a.x, min(f.x, 1. - f.x)), smoothstep(.03 + a.y, .03 - a.y, f.y)) * det; c = mix(c, vT, bar);
        gE = lc * open * (1. - bar) * mix(.55, 1., det); gM = .55 * (1. - bar) * (1. - span * .5); gR = mix(.12, .6, bar);
      } else {
        if (g > 3.3 && uv.y < g && mod(fl, 2.) > .5) arcade(c, uv, fw, hw, T, gN, g, V); else if (g > 3.3 && uv.y < g && (front || (n > .5 && seed > .45))) shops(c, uv, fw, hw, T, gN, g, seed, V, dist); else if (g > 3.3 && uv.y < g && n > .5) facade(c, uv, fw, hw, T, gN, n, 1., .9, g - 1.1, win, seed + .3, vT, V, dist, n1.r);
        if (n > .5 && (uv.y >= g || g < 3.3)) facade(c, uv, fw, hw, T, gN, n, nf, g, fh, win, seed, vT, V, dist, n1.r);
      }
    } else c *= .5;
  } else if (mt == 5) { if (topF) { vec2 e2 = vH.xz * .5 - abs(vL.xz); roofTop(c, vL.xz, sty == 3. || sty == 5. ? 9. : min(e2.x, e2.y), sty, seed, fw, n1, n2, V); } else c = base * .7; }
  else if (mt == 6) {
    if (shp == 2. && side) { // gable end: plaster under a barge board
      c = vT * (.90 + .2 * n1.r); c *= .8 + .2 * smoothstep(1., .0, vL.y / vH.y);
      float d = length(vec2(uv.x, vL.y - vH.y * .36)) - min(vH.x * .075, .6), aw = max(fw.x, fw.y) * .7 + .005; if (vH.x > 3.) { c = mix(c, vec3(.74, .69, .60), smoothstep(aw, -aw, d - .16)); c = mix(c, mix(cGlassA, cGlassB, smoothstep(-.5, .5, uv.x + vL.y - vH.y * .36)), smoothstep(aw, -aw, d)); c = mix(c, vec3(.74, .69, .60), smoothstep(aw, -aw, min(abs(uv.x), abs(vL.y - vH.y * .36)) - .035) * step(d, 0.)); }
    } else {
      vec2 sz = sty > .5 ? vec2(.42, .34) : vec2(.40, .52); vec2 b = sl / sz; float row = floor(b.y); b.x += .5 * mod(row, 2.); vec2 id = floor(b), f = fract(b); vec2 a = fsl / sz; float k = 1. - smoothstep(.22, .70, max(a.x, a.y)), r = h21(id + 3.);
      float sc = f.y - (sty > .5 ? 0. : (1. - sqrt(max(0., 1. - pow(abs(f.x - .5) * 1.7, 2.)))) * -.30) ; float low = smoothstep(.72, .98, f.y + abs(f.x - .5) * .45), up = smoothstep(.24, .0, f.y - abs(f.x - .5) * .0);
      vec3 tc = c * (.78 + .44 * r) * mix(vec3(1.), vec3(1.10, .88, .78), step(.86, r)); tc *= 1. + .16 * smoothstep(.45, .74, f.y) * (1. - low); tc *= 1. - .48 * low; tc *= 1. - .26 * smoothstep(.09, .02, min(f.x, 1. - f.x)); c = mix(c * .91, tc, k);
      c *= .86 + .28 * n1.r; c = mix(c, vec3(.33, .37, .17), smoothstep(.60, .78, n2.r * .5 + n1.r * .62) * .42); gR = sty > .5 ? .55 : .74;
      gN = normalize(gN + dwn * (low * .5 - .10) * k * (1. - smoothstep(60., 140., dist)));
    }
  } else if (mt == 7) { vec2 s = topF ? vL.xz : shp == 2. ? sl : uv; float p = s.x / .5, a = fwidth(s.x) / .5, k = 1. - smoothstep(.2, .6, a); float t = abs(fract(p) - .5) * 2.; c *= mix(1., .84 + .24 * smoothstep(.0, .55, t), k) * (.9 + .2 * n1.r); c = mix(c, vec3(.45, .22, .10), smoothstep(.62, .80, n2.r + n3.b * .22) * .38); gR = .46; gM = .28; }
  else if (mt == 8) { if (zf && side && (N0.z > 0. || sty > .5)) { vec2 t = vec2(vL.x / vH.x * (N0.z > 0. ? 1. : -1.) + .5, vL.y / vH.y); if (sty > 1.5 && length(t - .5) > .488) discard; c = texture2D(uAtlas, vB.xy + t * vB.zw).rgb; c *= .92 + .14 * n1.r; gE = c * vT.r; gR = .6; } else { float p = uv.y / .45; c = vec3(.30, .25, .21) * (.8 + .4 * h11(floor(p) + seed * 9.)) * (1. - .4 * smoothstep(.10, .03, fract(p)) * (1. - smoothstep(.2, .6, fwidth(p)))); } }
  else if (mt == 9) { float k = 1. - smoothstep(.04, .22, max(fwidth(vW.x) + fwidth(vW.z), fwidth(vW.y))); vec3 aw3 = abs(gN) + .01; aw3 /= aw3.x + aw3.y + aw3.z; vec3 lq = vW * .115; float lf = texture2D(uNoise, lq.zy).g * aw3.x + texture2D(uNoise, lq.xz).g * aw3.y + texture2D(uNoise, lq.xy).g * aw3.z; c *= .82 + .36 * n1.r; c *= mix(1., .77 + .46 * smoothstep(.15, .75, lf), k); gN = normalize(gN + vec3(0., (lf - .45) * .7 * k, 0.)); c *= mix(.58, 1.12, smoothstep(.0, .85, vL.y / vH.y)); c = mix(c, c * vec3(1.25, 1.12, .7), smoothstep(.3, 1., dot(gN, uSun)) * .35); gR = .92; }
  else if (mt == 10) { vec2 w = vW.xz * .22; vec4 a1 = texture2D(uNoise, w * .7 + uTime * .012), a2 = texture2D(uNoise, w * .9 - uTime * .015); float ca = pow(1. - abs(a1.r - a2.r) * 2.4, 8.); c = base * (.8 + .3 * a1.r) + vec3(.25, .30, .28) * ca * .55; vec2 t = abs(fract(vL.xz / .55) - .5); c *= 1. - .10 * smoothstep(.44, .48, max(t.x, t.y)) * (1. - smoothstep(.1, .3, fw.x)); gN = normalize(gN + vec3(a1.r - .5, 0., a2.r - .5) * .22); gR = .08; }
  else if (mt == 11) { float p = (vH.y > vH.x && !topF ? uv.x : uv.y) / .22, a = fwidth(p); if (topF) { p = uv.y / .22; a = fwidth(p); } float k = 1. - smoothstep(.25, .7, a), r = h11(floor(p) + seed * 50.); c *= mix(1., (.78 + .36 * r) * (1. - .42 * smoothstep(.13, .04, fract(p))), k); c *= .88 + .24 * n2.b; }
  else if (mt == 12) { gE = base * vB.x; }
  else if (mt == 13) { float s = floor((zf || shp == 2. ? vL.x : vL.z) / .42 + 50.); c = mix(base, vT, mod(s, 2.)); c *= .92 + .12 * n1.r; float un = step(N0.y, -.3); c *= 1. - .4 * un; gR = .9; }
  else if (mt == 14) { if (N0.y > .2) { vec2 q = vL.xz * vec2(1., 1.) / vec2(.32); vec2 a = fwidth(q); vec2 f = abs(fract(q) - .5); float k = 1. - smoothstep(.2, .6, max(a.x, a.y)); c = vec3(.05, .09, .19); c = mix(c, vec3(.42, .46, .52), smoothstep(.44, .49, max(f.x, f.y)) * k * .8 + (1. - k) * .12); c = mix(c, mirror(reflect(V, gN), seed), .30); gR = .15; gM = .3; } else c = vec3(.55, .57, .6); }
  else if (mt == 15) { float s = sty; c = s < .5 ? base : s < 1.5 ? (vL.y / vH.y > .5 ? base : vT) : (abs(vL.x / vH.x - .5) < .17 ? vT : base); c *= .8 + .25 * sin(vL.x * 3. - uTime * 5. + seed * 9.); }
  else if (mt == 16) { gE = base * .34; gR = 1.; c = base * .8; gN = normalize(gN + vec3(0., 1.6, 0.)); }
  else if (mt == 17) { vec2 q = vL.xz / max(vB.x, .3); if (side) q = uv / max(vB.x, .3); if (shp == 2.) q = sl / max(vB.x, .3); vec2 a = fwidth(q), f = abs(fract(q) - .5); float k = 1. - smoothstep(.2, .6, max(a.x, a.y)); float bar = smoothstep(.44 - a.x, .44 + a.x, max(f.x, f.y)) * k; vec3 mr = mirror(reflect(V, gN), seed); c = mix(mix(base, mr, .58), vT, bar); gE = vec3(1., .72, .4) * uLit * vB.y * (1. - bar); gR = mix(.1, .6, bar); gM = .4 * (1. - bar); }
  else if (mt == 18) { c *= .86 + .2 * n2.r; float s = (vL.x + vL.z) * 2.1, a = fwidth(s) + .001; c = mix(c, vT, mix(smoothstep(.25 - a, .25 + a, abs(fract(s) - .5)), .5, smoothstep(.3, .7, a)) * step(.5, sty)); gR = .95; }
  else { c *= .90 + .18 * n1.r; c *= mix(.93 + .14 * n2.r, 1., smoothstep(40., 120., dist)); if (side) { c *= 1. - .10 * smoothstep(.55, .9, n3.b); } gR = .78; }
  // every box is a crafted object: worn, rounded edges
  if (shp == 0. && mt != 8 && mt != 10 && mt != 12) {
    vec3 e = vec3(vH.x * .5 - abs(vL.x), min(vL.y, vH.y - vL.y), vH.z * .5 - abs(vL.z)); vec3 sg = vec3(sign(vL.x), vL.y > vH.y * .5 ? 1. : -1., sign(vL.z)); vec3 an = abs(N0); float mn = min(min(vH.x, vH.y), vH.z), pw = length(fwidth(vW)) , bw = max(clamp(mn * .22, .015, .10), pw * 1.3), k = 1. - smoothstep(.12, .4, pw / max(mn, .01));
    vec3 b = (1. - step(.5, an)) * pow(1. - clamp(e / bw, 0., 1.), vec3(1.6)); vec3 wn = vAx * sg.x * b.x + ay * sg.y * b.y + vAz * sg.z * b.z; gN = normalize(gN + wn * .85 * k); float m = max(max(b.x, b.y), b.z); c *= 1. + m * k * (.10 + .22 * smoothstep(.4, .6, n2.r)) * (mt == 5 || mt == 14 ? 0. : 1.);
  }
  // streets are canyons: less sky down there
  c *= mix(vec3(.60, .60, .66), vec3(1.), smoothstep(-1., 13., vW.y + (shp == 3. ? 5. : 0.)));
  diffuseColor.rgb = clamp(c, 0.015, .86);`

let shared = null
export function kitMaterial(p) {
  const C = (x) => new THREE.Color(x), s = shared ??= { geo: shapes(), atlas: signAtlas() }
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 0.85 }), {
    key: 'citykit',
    uniforms: {
      cGlassA: { value: C(p.glassA) }, cGlassB: { value: C(p.glassB) }, uLit: { value: p.litWindows ?? 0.05 }, uAtlas: { value: s.atlas.tex },
      uSun: { value: new THREE.Vector3(...p.sunDir).normalize() }, uSkyC: { value: C(p.skyMid) }, uHorC: { value: C(p.skyHorizon) },
    },
    vertHead: `attribute vec4 iA, iB; attribute vec3 iT; flat varying vec4 vA, vB; flat varying vec3 vT, vH, vAx, vAz; varying vec3 vL, vN0;`,
    vert: `
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vL = position * sc; vH = sc; vN0 = normalize(normal / sc); vA = iA; vB = iB; vT = iT; vAx = instanceMatrix[0].xyz / sc.x; vAz = instanceMatrix[2].xyz / sc.z;
      if (iA.x > 14.5 && iA.x < 16.5) {
        if (iA.x < 15.5) { float a = position.x; transformed.z += sin(a * 7. - uTime * 5. + iA.y * 20.) * a * .16 / sc.z * sc.x; transformed.y -= a * a * .12; }
        else { float f = fract(uTime * iB.x + iA.y), z = sin(min(f * 5., 1.) * 1.57) * (1. - smoothstep(.55, 1., f)); transformed = (position - vec3(0., .5, 0.)) * (.35 + f * 1.3) * z + vec3(iB.z * f * f + .3 * sin(f * 9. + iA.y * 30.), f * iB.y, iB.w * f * f) / sc; }
        vW = (wm_ * vec4(transformed, 1.0)).xyz;
      }`,
    fragHead: FRAG, color: COLOR,
    rough: 'roughnessFactor = gR;',
    emissive: 'metalnessFactor = gM; totalEmissiveRadiance += gE; normal = normalize(mat3(viewMatrix) * gN); if (dot(normal, vViewPosition) < 0.) normal = -normal;',
  })
  const old = m.onBeforeCompile
  m.onBeforeCompile = (sh, r) => { old(sh, r); sh.vertexShader = sh.vertexShader.replace('varying vec3 vW;', 'uniform float uTime; varying vec3 vW;') }
  return m
}

const cache = new Map()
/** hex -> linear rgb, cached */
export const lin = (c) => { if (Array.isArray(c)) return c; let v = cache.get(c); if (!v) { const k = new THREE.Color(c); cache.set(c, v = [k.r, k.g, k.b]) } return v }
export const mul = (c, k) => { const a = lin(c); return [Math.min(0.85, a[0] * k), Math.min(0.85, a[1] * k), Math.min(0.85, a[2] * k)] }
export const mix3 = (a, b, t) => { a = lin(a); b = lin(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }

const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler(), VP = new THREE.Vector3(), VS = new THREE.Vector3(), WHITE = [0.72, 0.68, 0.6]

/** Collects parts per chunk and shape, then turns them into instanced meshes. */
export class Kit {
  constructor(r) { this.r = r; this.chunks = {}; this.n = 0; this.use('n') }
  use(k) { this.cur = this.chunks[k] ??= {}; this.key = k; return this }
  put(shape, x, y, z, w, h, d, ry, color, mat, o) {
    const b = this.cur[shape] ??= { m: [], c: [], a: [], b: [], t: [] }, c = lin(color), t = o?.trim ? lin(o.trim) : WHITE, p = o?.b
    if (o?.rx || o?.rz) { M4.compose(VP.set(x, y, z), QQ.setFromEuler(EE.set(o.rx || 0, ry, o.rz || 0, 'YXZ')), VS.set(w, h, d)); for (let i = 0; i < 16; i++) b.m.push(M4.elements[i]) }
    else { const cs = Math.cos(ry), sn = Math.sin(ry); b.m.push(cs * w, 0, -sn * w, 0, 0, h, 0, 0, sn * d, 0, cs * d, 0, x, y, z, 1) }
    b.c.push(c[0], c[1], c[2]); b.t.push(t[0], t[1], t[2]); b.a.push(mat, o?.seed ?? this.r(), o?.sty ?? 0, SHAPE[shape])
    if (p) b.b.push(p[0], p[1] ?? 0, p[2] ?? 0, p[3] ?? 0); else b.b.push(0, 0, 0, 0)
    this.n++
  }
  at(x, y, z, ry = 0) { return new Frame(this, x, y, z, ry) }
  build(group, material, casts) {
    const out = [], tris = (k) => { const g = shared.geo[k]; return (g.index ?? g.attributes.position).count / 3 }
    // a draw call is worth more than culling a handful of parts: pool the small batches
    for (const [k, ch] of Object.entries(this.chunks)) if (k !== 'rest') for (const [shape, b] of Object.entries(ch)) if (Object.keys(this.chunks).length > 1 && b.c.length / 3 * tris(shape) < 3000) { const q = (this.chunks.rest ??= {})[shape] ??= { m: [], c: [], a: [], b: [], t: [] }; for (const f in q) for (const v of b[f]) q[f].push(v); delete ch[shape] }
    for (const [k, ch] of Object.entries(this.chunks)) for (const [shape, b] of Object.entries(ch)) {
      const n = b.c.length / 3, src = shared.geo[shape], g = new THREE.BufferGeometry(); g.index = src.index; for (const a in src.attributes) g.setAttribute(a, src.attributes[a])
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(b.a), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(b.b), 4)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(b.t), 3))
      const im = new THREE.InstancedMesh(g, material, 0); im.count = n
      im.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(b.m), 16); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3)
      im.castShadow = casts(k, shape); im.receiveShadow = true; im.computeBoundingSphere(); im.name = `kit-${k}-${shape}`
      if (shape === 'flag') im.frustumCulled = false
      group.add(im); out.push(im)
    }
    return out
  }
}

/** A local coordinate frame (position + yaw): parts are placed by their bottom centre. */
export class Frame {
  constructor(kit, x, y, z, ry) { this.k = kit; this.x = x; this.y = y; this.z = z; this.ry = ry; this.c = Math.cos(ry); this.s = Math.sin(ry) }
  sub(x, y, z, ry = 0) { return new Frame(this.k, this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c, this.ry + ry) }
  put(shape, x, y, z, w, h, d, color, mat = 0, o) { this.k.put(shape, this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c, w, h, d, this.ry + (o?.ry || 0), color, mat, o); return this }
  box(x, y, z, w, h, d, color, mat, o) { return this.put('box', x, y, z, w, h, d, color, mat, o) }
  cyl(x, y, z, r, h, color, mat, o) { return this.put(r < 0.13 ? 'rod' : 'cyl', x, y, z, r * 2, h, r * 2, color, mat, o) }
  /** beam between two local points */
  beam(x0, y0, z0, x1, y1, z1, t, color, mat, o) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz), yaw = Math.atan2(dx, dz), pitch = Math.acos(dy / L)
    return this.put(o?.shape ?? 'box', x0, y0, z0, t, L, t, color, mat, { ...o, ry: yaw, rx: pitch })
  }
}
