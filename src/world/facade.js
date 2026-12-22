import * as THREE from 'three'
import { patch } from './materials.js'
import { canvas } from './textures.js'
import { MURAL, muralTextures } from './mural.js'
import { roomAtlas, grimeAtlas, ITEM, SCALE, ATLAS, GRIME } from './facade-rooms.js'
import { concreteTile, CONC_GLSL } from './facade-wall.js'
import { GLSL_TRI } from './facade-kit.js'

export function maskTexture(m) {
  const t = new THREE.DataTexture(m.data, m.W, m.H, THREE.RGBAFormat)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
let blank
/** No mask: a window nobody has to clean (stairwells, shops). */
const noMask = () => (blank ??= Object.assign(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1), { needsUpdate: true }))
const maskUniforms = (m, tex) => ({ uMask: { value: tex || noMask() }, uMaskRect: { value: m ? new THREE.Vector4(m.x0, m.y0, 1 / m.w, 1 / m.h) : new THREE.Vector4(0, 0, 0, 0) } })

// Whipped soap: thickness from the mask, bubbles from noise, slow slide, drips under the edge. Shared by glass and sashes.
const FOAM_GLSL = `
  uniform sampler2D uMask; uniform vec4 uMaskRect; float gFw = .01;
  vec4 maskAt(vec2 p){ return textureLod(uMask, (p - uMaskRect.xy) * uMaskRect.zw, 0.); }
  vec4 nz(vec2 p, float s){ return textureLod(uNoise, p * s, clamp(log2(gFw * s * 512.), 0., 9.)); }
  float foamM(vec2 p){ float n = textureLod(uNoise, vec2(p.x * .8, .31), 3.6).r, l = smoothstep(.40, .72, n) * .20; return max(maskAt(p).g, maskAt(p + vec2(0., l)).g * .85); }
  float foamH(vec2 p, float m){ vec2 q = p + vec2(sin(p.y * 7.) * .006, uTime * .010);
    float b1 = nz(q, .38).g, b2 = nz(q + .3, 1.15).g, b3 = nz(q, 3.4).g, big = nz(q, .16).r;
    float body = smoothstep(.05, .75, m + (b1 - .5) * .3 + (big - .5) * .3 * step(.02, m));
    return body * (.030 + .060 * smoothstep(.25, .8, big) + .062 * sqrt(b1) + .012 * sqrt(b2) + .0022 * b3); }
  /** rgb: soap colour, a: cover. n: normal gradient. */
  vec4 foam(vec2 p, out vec2 grad){ grad = vec2(0.); float m = foamM(p); if (m < .02) return vec4(0.);
    float e = max(.006, gFw * 1.2), h = foamH(p, m), hx = foamH(p + vec2(e, 0.), foamM(p + vec2(e, 0.))), hy = foamH(p + vec2(0., e), foamM(p + vec2(0., e)));
    grad = vec2(hx - h, hy - h) / e; float a = smoothstep(.006, .030, h);
    float crease = smoothstep(.030, .125, h), rim = nz(p + vec2(0., uTime * .010), .38).g;
    vec3 c = mix(vec3(.42, .50, .58), vec3(.63, .64, .64), crease);
    c += .035 * cos(6.283 * (rim * 2.2 + vec3(0., .33, .66))) * smoothstep(.25, .5, rim) * smoothstep(.85, .6, rim);   // oily shimmer around the bubbles
    return vec4(c, a); }`

/** Glass with fake 3D rooms behind it, grime and foam on top. */
export function glassMaterial(mask, tex, sky) {
  const pre = Object.keys(ITEM).map((k) => (SCALE[k] ?? 1.8))
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0, envMapIntensity: 0.9 }), {
    key: 'glass',
    uniforms: { ...maskUniforms(mask, tex), uAtlas: { value: roomAtlas() }, uGrime: { value: grimeAtlas() }, uSize: { value: pre }, cSkyA: { value: new THREE.Color(sky.skyTop) }, cSkyB: { value: new THREE.Color(sky.skyHorizon) }, cSunC: { value: new THREE.Color(sky.sunColor) }, uSun: { value: new THREE.Vector3(...sky.sunDir).normalize() } },
    vertHead: 'attribute vec4 aWin, aSc, aOx, aDr, aCol; attribute vec2 aLocal; flat varying vec4 vWin, vSc, vOx, vDr, vCol; varying vec2 vLoc;',
    vert: 'vWin = aWin; vSc = aSc; vOx = aOx; vDr = aDr; vCol = aCol; vLoc = aLocal;',
    fragHead: `flat varying vec4 vWin, vSc, vOx, vDr, vCol; varying vec2 vLoc; uniform sampler2D uAtlas, uGrime; uniform vec3 cSkyA, cSkyB, cSunC, uSun; uniform float uSize[${pre.length}];
      float gCover = 0., gFoam = 0., gDirt = 0.; vec3 gRoom = vec3(0.), gSun = vec3(0., 0., 1.); vec2 gGrad = vec2(0.);
      ${FOAM_GLSL}
      float h11(float x){ return fract(sin(x * 91.7) * 47453.5); }
      vec3 pal(float t){ return .50 + .27 * cos(6.283 * (t + vec3(0., .30, .58))); }
      // daylight falling in through this very window, mullions included
      float sunIn(vec3 p, vec2 sz){ if (gSun.z < .05) return 0.; vec2 q = p.xy - gSun.xy / gSun.z * p.z; float s = .025 - p.z * .03; vec2 a = smoothstep(sz * .5, sz * .5 - s * 2., abs(q));
        return a.x * a.y * smoothstep(0., s, abs(abs(q.x) - vDr.z) - .035) * smoothstep(0., s, abs(q.y - vDr.w) - .035); }
      float bar(float x, float w, float f){ return smoothstep(w + f, w - f, abs(x)); }
      vec3 paper(vec2 p, vec3 c, float k, float f){
        float d = clamp(1. - f * 26., 0., 1.);
        if (k < .5) { float w = abs(fract(p.y * 5.) - .5); c *= 1. - .05 * d * smoothstep(.1, .5, w); }
        else if (k < 1.5) c *= mix(.95, 1. - .11 * smoothstep(.22 - f * 4., .22 + f * 4., abs(fract(p.x * 3.4) - .5)), d);
        else if (k < 2.5) { float y = p.y + .85; vec2 q = vec2(fract(p.x * 1.35) - .5, y * 1.35 + .38); float in_ = max(abs(q.x) - .37, abs(q.y) - .3); vec3 w = vec3(.80, .75, .66) * (1. - .16 * bar(in_, .018, f) ); if (y < 0.) c = w; c = mix(c, vec3(.88, .83, .74), bar(y, .03, f)); c *= 1. - .25 * bar(y + .045, .015, f); }
        else if (k < 3.5) { vec2 q = abs(fract(p * 4.2) - .5); float y = p.y - .35; vec3 t = mix(vec3(.80, .87, .86), c, .25 + .5 * step(.72, h11(dot(floor(p * 4.2), vec2(3.1, 7.7)))));  t *= 1. - .16 * d * smoothstep(.45, .48, max(q.x, q.y)); c = y < 0. ? t : c; c = mix(c, c * .6, bar(y, .025, f)); }
        else { vec2 q = p * 2.4; q.x += .5 * mod(floor(q.y), 2.); vec2 i = fract(q) - .5; float a = atan(i.y, i.x), l = length(i); float fl = smoothstep(.02, -.02, l - .17 - .07 * cos(a * 5.)); c = mix(c, mix(c * 1.22, vec3(1.), .25), fl * d * .8); c = mix(c, vec3(.95, .8, .4), smoothstep(.07, .05, l) * d); }
        return c; }
      vec4 card(float k, vec2 uv, float lod){ if (k < 0. || uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
        return textureLod(uAtlas, vec2((mod(k, ${ATLAS}.) + uv.x) / ${ATLAS}., 1. - (floor(k / ${ATLAS}. + .001) + 1. - uv.y) / ${ATLAS}.), lod); }
      vec3 room(vec3 ro, vec3 rd, float fp, float dist){
        vec2 sz = vWin.xy; float seed = vWin.z;
        vec3 lo = vec3(-sz.x * .5 - .55, -sz.y * .5 - .55, -3.7), hi = vec3(sz.x * .5 + .55, sz.y * .5 + .42, 0.);
        vec3 inv = 1. / rd, t = max((lo - ro) * inv, (hi - ro) * inv); t.z = (lo.z - ro.z) * inv.z;
        float tm = min(t.x, min(t.y, t.z)), f = fp * (1. + tm / dist); vec3 p = ro + rd * tm, wall = vCol.rgb, c;
        if (tm == t.z) { c = paper(p.xy, wall, vCol.w, f); c *= 1. - .35 * smoothstep(lo.y + .16, lo.y + .13, p.y) * step(vCol.w, 1.5); c *= .82 + .18 * smoothstep(0., .5, min(p.x - lo.x, hi.x - p.x)); }
        else if (tm == t.x) { c = paper(p.zy, wall, vCol.w, f) * .80; c *= .8 + .2 * smoothstep(3.7, 3.1, -p.z); }
        else if (rd.y < 0.) {
          float b = floor(p.x * 5.), o = h11(b + seed); c = mix(vec3(.36, .20, .11), vec3(.50, .31, .18), h11(b * 3.1 + floor(p.z * .9 + o * 5.)));
          c *= 1. - .3 * clamp(1. - f * 30., 0., 1.) * smoothstep(.44, .5, abs(fract(p.x * 5.) - .5));
          vec2 q = (p.xz - vec2(.3 * (o - .5), -1.75)) * vec2(.62, 1.05); float r = max(abs(q.x), abs(q.y)); vec3 rc = pal(h11(seed + 8.));
          if (r < .85) { c = rc; c = mix(c, vec3(.88, .82, .7), bar(r - .72, .05, f)); c = mix(c, rc * .55, bar(r - .55, .02, f)); vec2 g = abs(fract(q * 3.) - .5); c = mix(c, vec3(.9, .75, .5), step(r, .5) * smoothstep(.02, -.02, g.x + g.y - .22) * .7); } }
        else { c = vec3(.80, .77, .72); vec2 q = p.xz - vec2(0., -1.8); c = mix(c, vec3(.9), bar(length(q) - .32, .05, f)); }
        c *= mix(1., .52, clamp(-p.z / 3.7, 0., 1.)); c *= 1. + 1.15 * sunIn(p, sz) * cSunC;
        // four painted layers: on the wall, furniture, tenant, window sill
        for (int k = 0; k < 4; k++) {
          float kd = k == 0 ? vSc.x : k == 1 ? vSc.y : k == 2 ? vSc.z : vSc.w; if (kd < 0.) continue;
          float zk = k == 0 ? -3.62 : k == 1 ? -2.65 : k == 2 ? -1.45 : -.22, tk = (zk - ro.z) * inv.z; vec3 q = ro + rd * tk;
          float sc = uSize[int(kd + .5)], ox = k == 0 ? vOx.x : k == 1 ? vOx.y : k == 2 ? vOx.z : vOx.w, base = k == 3 ? -sz.y * .5 + .0 : k == 0 && (kd == 1. || kd == 2.) ? lo.y + .62 : lo.y;
          float an = 0.; if (k == 2) { an = kd == 14. ? .035 * sin(uTime * 6. + seed) * step(.0, sin(uTime * .7 + seed)) : kd == 19. ? .06 * sin(uTime * 7.) : .010 * sin(uTime * 1.6 + seed); }
          vec2 uv = vec2((q.x - ox) / sc + .5, (q.y - base) / sc); uv.x += an * uv.y; if (k == 2 && kd == 19.) uv.y -= .025 * abs(sin(uTime * 7.));
          float lod = clamp(log2(fp * (1. + tk / dist) * ${(2048 / ATLAS).toFixed(1)} / sc), 0., 6.);
          vec4 s = card(kd, uv, lod);
          // soft contact shadow under furniture
          if (k == 1 || k == 2) { float tf = (lo.y - ro.y) * inv.y; if (rd.y < 0. && tm == t.y) { vec2 g = (p.xz - vec2(ox, zk)) / vec2(sc * .42, .32); c *= 1. - .45 * smoothstep(1., .2, length(g)) * step(tk, tf + 9.); } }
          float li = mix(1.12, .60, clamp(-zk / 3.7, 0., 1.)) * (1. + .95 * sunIn(vec3(q.xy, zk), sz) * step(.5, s.a));
          c = c * (1. - s.a) + s.rgb * li;
        }
        // ceiling lamp
        { float tk = (-1.9 - ro.z) * inv.z; vec2 q = (ro + rd * tk).xy - vec2(.35 * (h11(seed + 3.) - .5), hi.y); float y = -q.y; float w = mix(.10, .24, clamp((y - .34) / .22, 0., 1.)); vec3 lc = pal(h11(seed + 4.));
          c = mix(c, vec3(.12), bar(q.x, .008, f) * step(y, .36)); if (y > .34 && y < .56) c = mix(c, mix(lc, vec3(1., .85, .55), .35 + .4 * (y - .34) / .22), bar(q.x, w, f)); c += vec3(1., .75, .4) * .16 * exp(-8. * length(q - vec2(0., -.6))); }
        // curtains hang right behind the glass
        { float tk = (-.10 - ro.z) * inv.z; vec2 q = (ro + rd * tk).xy; float st = vDr.x, op = vDr.y; vec3 cc = pal(h11(seed + 31.)); cc = mix(cc, vec3(dot(cc, vec3(.33))), .15);
          if (st > .5 && st < 2.5) { float e = sz.x * .5 - abs(q.x), tie = 1. - .38 * smoothstep(.75, .0, abs(q.y + .35)) * step(st, 1.5), w = op * tie * (1. + .05 * sin(q.y * 9. + seed)); float fold = sin((e / tie) * 46. + seed + sin(q.y * 2.) * .8); float a = smoothstep(w + .02, w, e);
            vec3 k1 = st < 1.5 ? cc * (.70 + .30 * fold) : vec3(.90, .88, .84) * (.86 + .14 * fold); if (st < 1.5) { k1 = mix(k1, k1 * .55, bar(fract(q.y * 1.6 + .2) - .5, .05, f * 1.6) * .6); k1 *= 1. - .3 * bar(q.y + .35, .035, f); }
            c = mix(c, k1, a * (st < 1.5 ? 1. : .66)); c = mix(c, vec3(.42, .27, .15), step(sz.y * .5 - .07, q.y)); }
          else if (st > 2.5) { float y = sz.y * .5 - q.y, l = op * 2.2; float s = fract(y * 14.); if (y < l) { float d = clamp(1. - f * 40., 0., 1.); c = mix(c, vec3(.82, .78, .70) * (.72 + .28 * s), mix(.62, smoothstep(.0, .12, s) * smoothstep(.72, .6, s), d)); } c = mix(c, vec3(.70, .66, .58), bar(y - l, .02, f)); c = mix(c, vec3(.75), (bar(abs(q.x) - 1.2, .006, f)) * step(y, l)); } }
        return c * vec3(1.03, 1., .94) * .92;
      }
      // the sky and the street across the road, in every pane slightly differently
      vec3 mirror(vec3 R, float seed){ float el = R.y, az = R.x / max(.2, R.z) * 5. + seed * .0; vec3 s = mix(cSkyB, cSkyA, smoothstep(-.05, .75, el)) * 1.05;
        float cl = smoothstep(.47, .72, texture2D(uNoise, vec2(az * .045 + uTime * .0012, el * .55 + .2)).r); s = mix(s, vec3(1.02, 1., .97), cl * .85);
        float id = floor(az * 1.3), h = .02 + .20 * h11(id + 5.), b = smoothstep(.006, -.006, el - h); vec3 bc = mix(pal(h11(id + 1.)), cSkyB, .45) * .75; vec2 w = fract(vec2(az * 1.3 * 5., el * 34.)); bc *= 1. - .3 * step(.3, w.x) * step(.35, w.y);
        return mix(s, bc, b); }`,
    color: `
      gFw = length(fwidth(vLoc)) * .7071;
      vec3 V = normalize(vW - cameraPosition), wn = normalize(vWN), rt = vec3(wn.z, 0., -wn.x); float dist = length(vW - cameraPosition);
      V = vec3(dot(V, rt), V.y, dot(V, wn)); gSun = vec3(dot(uSun, rt), uSun.y, dot(uSun, wn));      // window space: x right, z out
      vec4 mk = maskAt(vW.xy);
      vec2 guv = clamp(vLoc / vWin.xy + .5, .002, .998); float gi = vWin.w;
      vec4 gr = texture2D(uGrime, vec2((mod(gi, ${GRIME.cols}.) + guv.x) / ${GRIME.cols}., 1. - (floor(gi / ${GRIME.cols}. + .001) + 1. - guv.y) * ${(396 / 1980).toFixed(4)}));
      vec4 n0 = nz(vW.xy, .23), n1 = nz(vW.xy + .3, 1.1);
      if (mk.r > .004) {
        float film = gr.r + (n0.r - .5) * .16 + (n1.r - .5) * .07, on = smoothstep(.03, .5, mk.r + (n1.r - .5) * .3);
        gDirt = on * mix(.22, .955, smoothstep(.24, .66, film));
        float thick = smoothstep(.45, .95, film);
        vec3 dust = mix(vec3(.205, .185, .155), vec3(.34, .305, .25), thick) * (.88 + .24 * n1.r);
        dust = mix(dust, vec3(.075, .066, .058), clamp(gr.b * 1.2, 0., .72));
        dust = mix(dust, vec3(.15, .19, .07), smoothstep(.55, .75, n0.r) * smoothstep(-.55, -1.05, vLoc.y) * .55);
        float sp = smoothstep(.35, .55, gr.g) * smoothstep(.05, .3, mk.r); dust = mix(dust, mix(vec3(.26, .28, .23), vec3(.74, .73, .68), smoothstep(.55, .85, gr.g)), sp); gDirt = max(gDirt, sp);
        diffuseColor.rgb = dust;
      }
      vec2 fg; vec4 fo = foam(vW.xy, fg); gFoam = fo.a; diffuseColor.rgb = mix(diffuseColor.rgb, fo.rgb, gFoam); gGrad = fg * gFoam;
      gCover = max(gDirt, gFoam * .985);
      // fresh out of the squeegee: beads and running water
      vec2 rf = vec2(0.); float bead = 0.;
      float wet = mk.a * (1. - gCover);
      if (wet > .02) { vec2 q = vW.xy + vec2(0., uTime * .015 * step(.62, nz(vW.xy, .09).r)); float e = .004, a0 = nz(q, 1.15).g, a1 = nz(q + vec2(e, 0.), 1.15).g, a2 = nz(q + vec2(0., e), 1.15).g; bead = smoothstep(.66 - .12 * nz(vW.xy, .5).r, .72, a0) * smoothstep(.0, .2, wet - smoothstep(.35, .65, nz(vW.xy, .21).r) * .42); rf = vec2(a1 - a0, a2 - a0) / e * .02 * bead;
        float run = smoothstep(.70, .92, texture2D(uNoise, vec2(vW.x * .9, vW.y * .05 + uTime * .02)).b) * smoothstep(.05, .4, wet); rf.x += run * .10 * sin(vW.x * 300.); gGrad += rf * .8; }
      if (gCover < .985) {
        vec3 d2 = normalize(V + vec3(rf * .8, 0.));
        gRoom = room(vec3(vLoc, 0.), d2, gFw, dist);
        vec2 pn = vec2(step(vDr.z, vLoc.x) - step(vLoc.x, -vDr.z), step(vDr.w, vLoc.y)); float ps = h11(pn.x * 3. + pn.y * 7. + vWin.z);
        vec3 gn = normalize(vec3((ps - .5) * .035 + (nz(vW.xy, .16).r - .5) * .05 - rf.x, (h11(ps * 9.) - .5) * .035 + (nz(vW.xy + 7., .16).r - .5) * .04 - rf.y, 1.));
        vec3 Rf = reflect(V, gn); float fres = .11 + .85 * pow(1. - clamp(-dot(V, gn), 0., 1.), 3.2);
        gRoom = mix(gRoom, mirror(Rf, ps), min(fres, .8));
        // crisp studio glare that slides with the view
        float gl = vLoc.x * .62 + vLoc.y * .9 + V.x * 2.4 + V.y * 1.6 + vWin.z * .37 + ps * .12, x = fract(gl * .36), aa = gFw * .5 + .003;
        float band = smoothstep(.17 + aa, .17, abs(x - .40)) + .7 * smoothstep(.022 + aa, .022, abs(x - .62)); float fadeY = smoothstep(-1.2, .9, vLoc.y);
        gRoom += band * (.035 + .13 * fadeY) * vec3(1., .98, .93); gRoom += bead * .25 * smoothstep(.0, .5, rf.y);
      }
      diffuseColor.rgb *= gCover;`,
    rough: 'roughnessFactor = mix(mix(.05, .92, gCover), .34, gFoam);',
    emissive: `normal = normalize(normal - (viewMatrix * vec4(gGrad * .52, 0., 0.)).xyz);
      totalEmissiveRadiance += gRoom * (1. - gCover) * .95; totalEmissiveRadiance += vec3(.045, .055, .07) * gFoam;`,
  })
}

/** Painted joinery in front of the glass: takes the same grime and soap as the window behind it. aSurf = roughness, cell centre x, y, wear. */
export function sashMaterial(mask, tex) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), {
    key: 'sash', uniforms: maskUniforms(mask, tex),
    vertHead: 'attribute vec4 aSurf; varying vec4 vS;', vert: 'vS = aSurf;',
    fragHead: `varying vec4 vS; float gF = 0., gD = 0.; vec2 gG = vec2(0.); vec3 pN = vec3(0.); ${FOAM_GLSL} ${GLSL_TRI}`,
    color: `gFw = length(fwidth(vW)) * .7;
      vec3 wn = normalize(vWN); vec2 tq = triUV(vW, wn); vec4 n1 = nz(tq, 1.3), n2 = nz(tq * vec2(1., .16), 2.6);
      diffuseColor.rgb *= .88 + .26 * n1.r; float dist = length(vViewPosition);
      float cv = length(fwidth(vWN)) / (length(fwidth(vW)) + 1e-5), ed = smoothstep(18., 50., cv) * (1. - smoothstep(8., 22., dist));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .33, .21), ed * smoothstep(.80, .88, n1.r + n2.b * .2) * vS.w);   // chipped to the wood
      diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.35 + .03, vec3(.85)), ed * .5);
      vec2 c = clamp(vW.xy, vS.yz - vec2(1.78, 1.0), vS.yz + vec2(1.78, 1.0)); vec4 mk = maskAt(c);
      gD = smoothstep(.05, .5, mk.r + (n1.r - .5) * .3) * clamp(.42 + .22 * nz(tq, .3).r + .10 * n1.r + .35 * max(wn.y, 0.) + .30 * smoothstep(-.2, -1.1, vW.y - vS.z), 0., .92);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.235, .21, .17) * (.8 + .4 * n1.r), gD);
      if (abs(vW.x - vS.y) < 1.85 && abs(vW.y - vS.z) < 1.075 && wn.z > .3) { vec4 fo = foam(vW.xy, gG); gF = fo.a * .92; diffuseColor.rgb = mix(diffuseColor.rgb, fo.rgb, gF); gG *= gF; }`,
    rough: 'roughnessFactor = mix(mix(vS.x, .9, gD), .34, gF);',
    emissive: 'normal = normalize(normal - (viewMatrix * vec4(gG * .52, 0., 0.)).xyz); totalEmissiveRadiance += vec3(.045, .055, .07) * gF;',
  })
}

/** Attributes for a pane of glassMaterial. sc: [[item, x] x 4], curtain: [style, open], mull: [x, y], col: colour + pattern. */
export function glassGeometry(list) {
  const pos = [], nor = [], loc = [], A = { aWin: [], aSc: [], aOx: [], aDr: [], aCol: [] }, idx = [], C = new THREE.Color()
  list.forEach((p, i) => {
    C.set(p.col)
    for (const [u, v] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const x = u * p.w / 2, y = v * p.h / 2, q = p.rot || 0
      pos.push(p.x + x * Math.cos(q), p.y + y, p.z - x * Math.sin(q)); nor.push(Math.sin(q), 0, Math.cos(q)); loc.push(x, y)
      A.aWin.push(p.w, p.h, p.seed, p.grime ?? 0); A.aSc.push(...p.sc.map((s) => (s && s[0] ? ITEM[s[0]] : -1))); A.aOx.push(...p.sc.map((s) => (s ? s[1] : 0))); A.aDr.push(p.curtain[0], p.curtain[1], p.mull[0], p.mull[1]); A.aCol.push(C.r, C.g, C.b, p.pat)
    }
    idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1)
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aLocal', new THREE.Float32BufferAttribute(loc, 2)); for (const k in A) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], 4)); g.setIndex(idx)
  return g
}

/** Blank gable wall: grime -> clean primer with a chalk sketch -> mural. */
export function muralWallMaterial(mask, tex) {
  const m = muralTextures()
  const out = patch(new THREE.MeshStandardMaterial({ roughness: 0.9 }), {
    key: 'mural',
    uniforms: { ...maskUniforms(mask, tex), uM0: { value: m.color[0] }, uM1: { value: m.color[1] }, uSketch: { value: m.sketch }, uConc: { value: concreteTile() } },
    fragHead: `uniform sampler2D uMask, uM0, uM1, uSketch, uConc; uniform vec4 uMaskRect; float gW = 0., gP = 0., gGl = 0.; vec3 gN = vec3(0.); ${CONC_GLSL}
      vec4 mAt(vec2 u){ vec2 h = .55 / vec2(textureSize(uMask, 0)); return .25 * (texture2D(uMask, u + h) + texture2D(uMask, u - h) + texture2D(uMask, u + vec2(h.x, -h.y)) + texture2D(uMask, u + vec2(-h.x, h.y))); }`,
    color: `
      vec2 muv = clamp((vW.xy - uMaskRect.xy) * uMaskRect.zw, 0., 1.); float dist = length(vViewPosition), near = 1. - smoothstep(12., 38., dist);
      vec4 mk = mAt(muv), n0 = texture2D(uNoise, vW.xy * .11), n1 = texture2D(uNoise, vW.xy * .7), n2 = texture2D(uNoise, vW.xy * 2.6);
      vec4 k = texture2D(uConc, vW.xy / 5.); vec2 kn = k.rg * 2. - 1.;
      float dn = (n0.r - .5) * .35 + (n1.r - .5) * .35;
      float dirtA = smoothstep(.08, .55, mk.r + dn * .6 * step(.02, mk.r));
      // clean primer with the foreman's chalk
      vec3 prim = vec3(.60, .625, .64) * (.93 + .12 * k.a) * (.95 + .1 * n0.r) * (1. - .20 * smoothstep(.55, .0, k.b));
      float sk = 1. - texture2D(uSketch, muv).r, dust = n2.r * .7 + k.a * .5; prim = mix(prim, vec3(.05, .16, .50), clamp(sk * smoothstep(.25, .75, dust) * 1.15, 0., .9)); prim = mix(prim, vec3(.25, .36, .62), (1. - textureLod(uSketch, muv, 3.5).r) * .16);
      // paint: thick rolled coat, lap marks, orange peel, a lip where the coat ends
      vec2 e = vec2(1.6, 0.) * uMaskRect.zw * .03, wob = (vec2(n1.r, n2.r) - .5) * vec2(.10, .08);
      float pa = mk.b + wob.x * 3.5 * step(mk.b, .985), pA = smoothstep(.34, .50, pa); gP = pA * (1. - dirtA);
      vec2 pg = vec2(mAt(muv + vec2(e.x, 0.)).b - mAt(muv - vec2(e.x, 0.)).b, mAt(muv + vec2(0., .05 * uMaskRect.w)).b - mAt(muv - vec2(0., .05 * uMaskRect.w)).b);
      vec2 w = vec2(n2.r - .5, n1.g - .5) * .010 * near; vec2 cuv = muv + w * uMaskRect.zw;       // hand-cut edges
      vec3 pc = cuv.y < .5 ? texture2D(uM0, vec2(cuv.x, cuv.y * 2.)).rgb : texture2D(uM1, vec2(cuv.x, cuv.y * 2. - 1.)).rgb;
      float lap = texture2D(uNoise, vec2(vW.x * .42, vW.y * .018 + floor(vW.y * .4) * .31)).b, peel = n2.r;
      pc *= .93 + .12 * lap * near + .05 * (n1.r - .5) * 2.; pc *= mix(1., .90 + .13 * k.a, .8); pc *= 1. - .10 * smoothstep(.45, 0., k.b) * near;
      // grime over board-marked concrete: soot, moss, rust and rain
      float runs = texture2D(uNoise, vec2(vW.x * .085, vW.y * .010)).b * .65 + texture2D(uNoise, vec2(vW.x * .21 + .3, vW.y * .02)).r * .4, fine = texture2D(uNoise, vec2(vW.x * .30, vW.y * .018 + .4)).b;
      float mott = texture2D(uNoise, vW.xy * .27 + .6).r; vec3 gr = mix(vec3(.050, .062, .075), vec3(.225, .245, .245), clamp(n0.r * .75 + mott * .5 - .12 + (k.a - .5) * .16 + (n1.r - .5) * .35, 0., 1.));
      gr *= .50 + .80 * smoothstep(.2, .8, runs); gr = mix(gr, vec3(.36, .355, .32), smoothstep(.66, .9, fine) * smoothstep(.45, .7, n0.r) * .38);       // lime tears
      gr *= 1. - .42 * smoothstep(.5, .0, k.b);
      vec4 n3 = texture2D(uNoise, vW.xy * .23 + .4); float ms = smoothstep(.60, .74, texture2D(uNoise, vW.xy * vec2(.055, .035) + .2).r * .62 + n3.r * .28 + n1.r * .22), mossT = ms * smoothstep(.18, .5, n2.r * .7 + n1.g * .5);
      gr = mix(gr, mix(vec3(.018, .050, .022), vec3(.085, .165, .045), clamp(n2.r * 1.1 + n2.g * .8 - .45, 0., 1.)) * (.7 + .6 * n1.r), mossT * .92);
      vec2 tc = vec2(floor(vW.x / 2.5 + .25), floor((vW.y - .6) / 2.5)); float tr = texture2D(uNoise, tc * .137).r; vec2 th = vec2((fract(vW.x / 2.5 + .25) - .5) * 1., 1. - fract((vW.y - .6) / 2.5)); float rr = smoothstep(.030 + .02 * n1.r, .004, abs(th.x + (n1.r - .5) * .05 * th.y)) * smoothstep(.0, .05, th.y - .10 * abs(n2.r - .5) - 3. * abs(th.x)) * smoothstep(.35 + tr * .6, .05, th.y) * step(.46, tr);
      rr = max(rr, .8 * smoothstep(.030, .012, length(vec2(th.x, th.y - .012))) * step(.46, tr)); gr = mix(gr, vec3(.115, .055, .034), rr * (.4 + .4 * n2.r));
      vec3 c = mix(prim, pc, pA); c = mix(c, gr, dirtA * .97);
      float kr = mix(.8, .45, pA), dk = 1. - .35 * smoothstep(.45, 0., k.b) * (1. - gP); c *= dk;
      vec2 mg = vec2(n2.r - texture2D(uNoise, vW.xy * 2.6 + vec2(.004, 0.)).r, n2.r - texture2D(uNoise, vW.xy * 2.6 + vec2(0., .004)).r);
      gN = vec3(kn * kr * .62 * near + mg * (1.6 * gP + mossT * dirtA * 9.) * near - pg * 1.1 * near * (1. - dirtA) , 0.);
      gW = smoothstep(.02, .5, mk.a) * (1. - dirtA * .3);
      vec2 rv = vec2(texture2D(uNoise, vec2(vW.x * 1.3, vW.y * .07 + uTime * .045)).b, 0.); float run = smoothstep(.62, .85, rv.x) * gW; gN.x += (rv.x - texture2D(uNoise, vec2(vW.x * 1.3 + .006, vW.y * .07 + uTime * .045)).b) * 2.5 * run * near;
      c *= mix(1., .56, gW * (1. - gP * .8)); c += run * .02;
      diffuseColor.rgb = c;`,
    rough: 'roughnessFactor = mix(mix(.92, .46 + .2 * n2.r, gP), .13, gW * .9);',
    emissive: 'normal = normalize(normal + (viewMatrix * vec4(gN, 0.)).xyz);',
  })
  /** Mural colour at facade uv, for paint drops. */
  const { data, w, h } = m.small
  out.userData.pick = (u, v) => { const o = (Math.min(h - 1, Math.max(0, Math.floor((1 - v) * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 4; return `rgb(${data[o]},${data[o + 1]},${data[o + 2]})` }
  return out
}
export { MURAL }
