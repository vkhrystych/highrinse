import * as THREE from 'three'
import { patch } from './materials.js'
import { canvas } from './textures.js'
import { MURAL, muralTextures } from './mural.js'
import { TAU } from '../core/util.js'

export function maskTexture(m) {
  const t = new THREE.DataTexture(m.data, m.W, m.H, THREE.RGBAFormat)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
const maskUniforms = (m, tex) => ({
  uMask: { value: tex }, uMaskRect: { value: new THREE.Vector4(m.x0, m.y0, 1 / m.w, 1 / m.h) },
  cFoam: { value: new THREE.Color(0xf6fbff) },
})

// ---- who lives behind the windows: 4x2 atlas of flat cartoon cut-outs
function interiorAtlas() {
  const S = 384
  const c = canvas(S * 4, S * 2, (g) => {
    const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * S, Math.floor(i / 4) * S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S); g.scale(S / 100, S / 100); f(); g.restore() }
    const R = (c, x, y, w, h, r = 3) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
    const O = (c, x, y, rx, ry = rx, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill() }
    const L = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke() }
    const face = (x, y, r, skin, smile = 1) => { O(skin, x, y, r); O('#2a2140', x - r * 0.36, y - r * 0.05, r * 0.11, r * 0.17); O('#2a2140', x + r * 0.36, y - r * 0.05, r * 0.11, r * 0.17); O('#f08a7a', x - r * 0.6, y + r * 0.28, r * 0.18, r * 0.12); O('#f08a7a', x + r * 0.6, y + r * 0.28, r * 0.18, r * 0.12); g.strokeStyle = '#2a2140'; g.lineWidth = r * 0.1; g.beginPath(); smile ? g.arc(x, y + r * 0.15, r * 0.38, 0.3, Math.PI - 0.3) : g.arc(x, y + r * 0.7, r * 0.3, Math.PI + 0.4, -0.4); g.stroke() }
    cell(0, () => { // waving
      R('#3f79c9', -17, -50, 34, 50, 12); L('#3f79c9', 9, 15, -42, 28, -56, 25, -72); O('#f2bf97', 25, -76, 5.5); L('#3f79c9', 9, -14, -42, -21, -22); face(0, -64, 14, '#f2bf97'); g.fillStyle = '#5b3422'; g.beginPath(); g.arc(0, -67, 14.6, Math.PI, 0); g.fill(); O('#5b3422', -12, -66, 4, 8); O('#5b3422', 12, -66, 4, 8) })
    cell(1, () => { // cat on an armchair
      R('#d9583f', -33, -46, 66, 40, 13); R('#e8705a', -26, -28, 52, 20, 7); R('#d9583f', -38, -34, 14, 32, 7); R('#d9583f', 24, -34, 14, 32, 7); O('#33304a', 0, -36, 13, 11); O('#33304a', 0, -52, 9.5, 8.5); g.fillStyle = '#33304a'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 9, -54); g.lineTo(s * 8, -66); g.lineTo(s * 1, -59); g.fill() } O('#ffe36b', -4, -53, 2.2, 2.6); O('#ffe36b', 4, -53, 2.2, 2.6); O('#111', -4, -53, 0.8, 2.2); O('#111', 4, -53, 0.8, 2.2); L('#33304a', 4, 12, -30, 24, -34, 22, -46) })
    cell(2, () => { // monstera
      R('#e9e3d5', -12, -20, 24, 20, 4); for (const [a, l] of [[-1.1, 34], [-0.6, 46], [-0.1, 54], [0.45, 48], [1, 36], [-0.35, 34], [0.25, 32]]) { const x = Math.sin(a) * l, y = -20 - Math.cos(a) * l; L('#2f7d4f', 2, 0, -20, x, y); O('#3da866', x, y, 11, 7.5, a - 1.2); O('#2f8d55', x + 1, y + 1.5, 7, 3.5, a - 1.2) } })
    cell(3, () => { // granny with tea
      R('#8f5bb5', -18, -44, 36, 44, 14); L('#8f5bb5', 9, 13, -34, 6, -24); L('#8f5bb5', 9, -13, -34, -8, -26); R('#fff', -8, -32, 14, 10, 3); face(0, -58, 14, '#f0c8a6'); O('#e4e4ee', 0, -71, 14, 6.5); O('#e4e4ee', 0, -79, 6, 5); g.strokeStyle = '#444'; g.lineWidth = 1.3; for (const s of [-5, 5]) { g.beginPath(); g.arc(s, -59, 4.4, 0, TAU); g.stroke() } L('#ffffffaa', 1.6, -2, -36, 0, -41, -3, -46) })
    cell(4, () => { // lamp + telly
      R('#7a4d33', -34, -18, 50, 16, 3); R('#22253a', -30, -48, 42, 28, 4); R('#6fd3e8', -27, -45, 36, 22, 3); O('#ffde59', -9, -34, 7); L('#c9a36a', 2.4, 30, 0, 30, -58); g.fillStyle = '#ffdf8f'; g.beginPath(); g.moveTo(20, -56); g.lineTo(40, -56); g.lineTo(35, -76); g.lineTo(25, -76); g.fill() })
    cell(5, () => { // flexing guy in a towel
      R('#e8a97e', -16, -58, 32, 40, 12); R('#f7f3ea', -17, -28, 34, 28, 5); L('#e8a97e', 9, -15, -50, -30, -50, -27, -66); L('#e8a97e', 9, 15, -50, 30, -50, 27, -66); face(0, -68, 13, '#e8a97e'); R('#f08bb0', -15, -88, 30, 13, 6) })
    cell(6, () => { // bookshelf
      R('#8a5a3a', -30, -80, 60, 80, 3); const cs = ['#e8503a', '#f2b632', '#3f8fd0', '#35b39a', '#f4f0e6', '#7a5bc4']; for (let j = 0; j < 4; j++) { R('#5d3a24', -26, -76 + j * 19, 52, 15, 1); for (let i = 0; i < 9; i++) if ((i * 7 + j * 3) % 8) R(cs[(i * 5 + j * 2) % 6], -25 + i * 5.6, -74 + j * 19 + ((i + j) % 3), 4.6, 13 - ((i + j) % 3), 0.6) } })
    cell(7, () => { // dog, shocked
      O('#d79a55', 0, -20, 17, 20); R('#d79a55', -13, -12, 9, 12, 4); R('#d79a55', 4, -12, 9, 12, 4); O('#d79a55', 0, -48, 15, 14); O('#8a5a30', -15, -46, 5, 11, 0.25); O('#8a5a30', 15, -46, 5, 11, -0.25); O('#f7e4c8', 0, -42, 8.5, 7); O('#2a2140', 0, -45, 3.4, 2.4); O('#fff', -6, -53, 4); O('#fff', 6, -53, 4); O('#2a2140', -6, -53, 1.9); O('#2a2140', 6, -53, 1.9); O('#7a2c3a', 0, -37, 2.6, 3.4) })
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** Glass with fake 3D rooms behind it, grime and foam on top. */
export function glassMaterial(mask, tex, sky) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0, envMapIntensity: 1.6 }), {
    key: 'glass',
    uniforms: { ...maskUniforms(mask, tex), uAtlas: { value: interiorAtlas() }, cSkyA: { value: new THREE.Color(sky.skyTop) }, cSkyB: { value: new THREE.Color(sky.skyHorizon) }, uSun: { value: new THREE.Vector3(...sky.sunDir).normalize() } },
    vertHead: 'attribute vec4 aWin; attribute vec2 aLocal; varying vec4 vWin; varying vec2 vLoc;',
    vert: 'vWin = aWin; vLoc = aLocal;',
    fragHead: `varying vec4 vWin; varying vec2 vLoc; uniform sampler2D uMask, uAtlas; uniform vec4 uMaskRect; uniform vec3 cFoam, cSkyA, cSkyB, uSun;
      float gCover = 0.; vec3 gRoom = vec3(0.); float gWet = 0.;
      float h11(float x){ return fract(sin(x * 91.7) * 47453.5); }
      vec3 pal(float t){ return .56 + .3 * cos(6.283 * (t + vec3(0., .28, .55))); }
      vec3 room(vec3 ro, vec3 rd, vec2 sz, float seed){
        vec3 lo = vec3(-sz.x * .5 - .5, -sz.y * .5 - .8, -3.6), hi = vec3(sz.x * .5 + .5, sz.y * .5 + .3, .0);
        vec3 inv = 1. / rd, t = max((lo - ro) * inv, (hi - ro) * inv); t.z = (lo.z - ro.z) * inv.z;
        float tm = min(t.x, min(t.y, t.z)); vec3 p = ro + rd * tm;
        vec3 wall = pal(h11(seed)) * 1.05, c;
        if (tm == t.z) { c = wall; vec2 q = p.xy - vec2(.9 * (h11(seed + 2.) - .5), .25); float fr = max(abs(q.x) - .62, abs(q.y) - .44); c = mix(c, vec3(.98,.95,.88), step(fr, .06)); c = mix(c, pal(h11(seed + 5.) + q.y * .3), step(fr, 0.)); c *= .92; c = mix(c, wall * .75, step(p.y, lo.y + .14)); }
        else if (tm == t.x) { c = wall * .8; c *= .92 + .08 * step(.5, fract(p.z * 1.7)); }
        else if (rd.y < 0.) { c = vec3(.62,.42,.28) * (.85 + .2 * h11(floor(p.x * 4.) + floor(p.z * 1.3 + h11(floor(p.x * 4.)) * 3.))); float rug = length((p.xz - vec2(0., -1.9)) * vec2(.8, 1.3)); c = mix(c, pal(h11(seed + 8.)), step(rug, .95)); c = mix(c, vec3(.96,.92,.84), step(abs(rug - .8), .06)); }
        else c = vec3(.93,.9,.85);
        // furniture / tenants on two cut-out planes
        for (int k = 0; k < 2; k++) {
          float zk = k == 0 ? -2.7 : -1.25, tk = (zk - ro.z) * inv.z; vec3 q = ro + rd * tk; if (tk > tm) continue;
          float kind = k == 0 ? floor(h11(seed + 11.) * 3.) * 2. + 2. : floor(h11(seed + 17.) * 8.);
          if (k == 1 && kind == 6.) kind = 0.;
          float sc = k == 0 ? 2.3 : (kind == 7. ? 1.35 : 1.95);
          float ox = (k == 0 ? -1. : 1.) * (h11(seed + 23.) > .5 ? 1. : -1.) * (.35 + .5 * h11(seed + 29.));
          float bob = (k == 1 && (kind == 0. || kind == 5.)) ? .03 * sin(uTime * 5. + seed) : 0.;
          vec2 uv = vec2((q.x - ox) / sc + .5, (q.y - lo.y - bob) / sc); if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) continue;
          vec4 s = texture2D(uAtlas, vec2((mod(kind, 4.) + uv.x) * .25, 1. - (floor(kind / 4.) + 1. - uv.y) * .5));
          c = mix(c, s.rgb, s.a);
        }
        return c * mix(1.1, .62, clamp(-p.z / 3.6, 0., 1.)) * vec3(1.06, 1., .92);
      }`,
    color: `
      vec4 mk = texture2D(uMask, (vW.xy - uMaskRect.xy) * uMaskRect.zw);
      vec4 n0 = texture2D(uNoise, vW.xy * .23), n1 = texture2D(uNoise, vW.xy * .9 + .3);
      float dn = (n0.r - .5) * .5 + (n1.r - .5) * .3;
      float dirtA = smoothstep(.06, .5, mk.r + dn * .5 * step(.02, mk.r));
      float foamA = smoothstep(.12, .6, mk.g + (n1.g - .5) * .45);
      vec3 V = normalize(vW - cameraPosition);
      gRoom = room(vec3(vLoc, 0.), V, vWin.xy, vWin.z);
      // stylised reflection: sky gradient + diagonal glare that slides with the view
      vec3 Rf = reflect(V, vec3(0., 0., 1.)); float fres = .16 + .7 * pow(1. - abs(V.z), 3.);
      vec3 skyC = mix(cSkyB, cSkyA, smoothstep(-.1, .7, Rf.y));
      gRoom = mix(gRoom * .92, skyC, fres);
      float gl = vLoc.x * .55 + vLoc.y + V.x * 2.2 + V.y * 1.4 + vWin.z; float band = smoothstep(.06, .0, abs(fract(gl * .42) - .5) - .07) * .9 + smoothstep(.02, .0, abs(fract(gl * .42) - .72) - .015);
      gRoom += band * .13 * vec3(1., .97, .9);
      vec3 grime = mix(vec3(.30,.25,.19), vec3(.56,.49,.38), n0.r * .7 + n0.b * .5) * (.85 + .3 * n1.r);
      grime = mix(grime, vec3(.86,.84,.78), smoothstep(.78, .95, n1.g * n0.g * 1.5) * .55);      // pigeon compliments
      vec3 foamC = cFoam * mix(.80, 1.04, smoothstep(.0, .7, n1.g)) ; foamC += smoothstep(.75, .95, n1.g) * .12;
      float dv = dirtA * (.86 + .1 * n0.b);
      gCover = max(dv, foamA * .96);
      diffuseColor.rgb = mix(grime, foamC, foamA);
      gWet = mk.a;
      diffuseColor.rgb *= mix(1., .0, 1. - gCover);`,
    rough: 'roughnessFactor = mix(.05, .85, gCover);',
    emissive: 'totalEmissiveRadiance += gRoom * (1. - gCover) * .95;',
  })
}

/** Blank gable wall: grime -> clean primer with a chalk sketch -> mural. */
export function muralWallMaterial(mask, tex, map) {
  const m = muralTextures()
  const small = canvas(78, 300, (g) => g.drawImage(m.color.image, 0, 0, 78, 300)).getContext('2d').getImageData(0, 0, 78, 300).data
  const out = patch(new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), {
    key: 'mural',
    uniforms: { ...maskUniforms(mask, tex), uMural: { value: m.color }, uSketch: { value: m.sketch } },
    fragHead: 'uniform sampler2D uMask, uMural, uSketch; uniform vec4 uMaskRect; uniform vec3 cFoam; float gW = 0.;',
    color: `
      vec2 muv = (vW.xy - uMaskRect.xy) * uMaskRect.zw;
      if (muv.x > 0. && muv.x < 1. && muv.y > 0. && muv.y < 1. && vWN.z > .5) {
        vec4 mk = texture2D(uMask, muv);
        vec4 n0 = texture2D(uNoise, vW.xy * .11), n1 = texture2D(uNoise, vW.xy * .7);
        float dn = (n0.r - .5) * .35 + (n1.r - .5) * .35;
        float dirtA = smoothstep(.08, .55, mk.r + dn * .6 * step(.02, mk.r));
        float paintA = smoothstep(.35, .55, mk.b + (n1.r - .5) * .4 * step(mk.b, .98));
        vec3 plaster = diffuseColor.rgb * (.94 + .12 * n1.r);
        float sk = 1. - texture2D(uSketch, muv).r;
        vec3 clean = mix(plaster, vec3(.36,.46,.72), sk * .62 * (.65 + .5 * n1.r));
        vec3 grime = mix(vec3(.17,.16,.13), vec3(.36,.33,.24), n0.r * .8 + n1.b * .35);
        grime = mix(grime, vec3(.22,.30,.14), smoothstep(.55, .8, n0.g * .4 + n0.r * .7) * .8);       // moss
        grime *= .82 + .36 * texture2D(uNoise, vec2(vW.x * .5, vW.y * .035)).b;                        // rain streaks
        vec3 pc = texture2D(uMural, muv).rgb * (.95 + .1 * n1.r);
        vec3 c = mix(clean, pc, paintA);
        c = mix(c, grime, dirtA * .93);
        gW = mk.a * (1. - paintA * .5);
        c *= mix(1., .72, gW);
        diffuseColor.rgb = c;
      }`,
    rough: 'roughnessFactor = mix(roughnessFactor, .22, gW);',
  })
  /** Mural colour at facade uv, for paint drops. */
  out.userData.pick = (u, v) => { const o = (Math.min(299, Math.max(0, Math.floor((1 - v) * 300))) * 78 + Math.min(77, Math.max(0, Math.floor(u * 78)))) * 4; return `rgb(${small[o]},${small[o + 1]},${small[o + 2]})` }
  return out
}
export { MURAL }
