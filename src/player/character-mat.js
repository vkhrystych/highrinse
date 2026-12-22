import * as THREE from 'three'
import { G } from '../world/materials.js'
import { rng } from '../core/util.js'

// ---------------------------------------------------------------- decal sheet: prints, stickers, tape, name tags
const N = 1024
const CELL = {
  back0: [0, 0, 300, 260], back1: [304, 0, 300, 260], back2: [608, 0, 300, 260], back3: [0, 264, 300, 260],
  tag0: [304, 264, 256, 84], tag1: [564, 264, 256, 84], tag2: [304, 352, 256, 84], tag3: [564, 352, 256, 84],
  tape: [304, 440, 256, 90], dots: [564, 440, 180, 180], pigeon: [824, 264, 190, 190], smile: [824, 458, 160, 160], banana: [0, 528, 150, 150], star: [154, 528, 146, 146],
  hazard: [304, 534, 256, 60], watch: [564, 624, 128, 128], fragile: [696, 624, 150, 190], check: [304, 598, 180, 180], label: [0, 682, 220, 120],
}
export const uvOf = (n) => { const [x, y, w, h] = CELL[n]; return [(x + 1) / N, 1 - (y + h - 1) / N, (x + w - 1) / N, 1 - (y + 1) / N] }

function sheet() {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(77)
  const on = (n, fn) => { const [x, y, w, h] = CELL[n]; g.save(); g.beginPath(); g.rect(x + 2, y + 2, w - 4, h - 4); g.clip(); g.translate(x, y); g.lineCap = g.lineJoin = 'round'; fn(w, h); g.restore() }
  const worn = (w, h, k = 60, s = 5) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < k; i++) { g.globalAlpha = 0.25 + r() * 0.6; g.beginPath(); g.ellipse(r() * w, r() * h, r() * s, r() * s * 0.5, r() * 3, 0, 7); g.fill() } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
  const ink = '#e9dfc4'
  // "this way up, fragile, keep dry": the shipping marks, on a man who hangs on a rope and washes windows
  on('back0', (w, h) => {
    g.strokeStyle = g.fillStyle = ink; g.lineWidth = 13
    g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 22); g.stroke()
    for (const x of [58, 122]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 34, 88); g.lineTo(x + 14, 88); g.lineTo(x + 14, 188); g.lineTo(x - 14, 188); g.lineTo(x - 14, 88); g.lineTo(x - 34, 88); g.closePath(); g.fill() }
    g.fillRect(26, 204, 128, 16)
    g.beginPath(); g.moveTo(184, 44); g.lineTo(272, 44); g.quadraticCurveTo(268, 122, 236, 130); g.lineTo(236, 200); g.lineTo(264, 220); g.lineTo(192, 220); g.lineTo(220, 200); g.lineTo(220, 130); g.quadraticCurveTo(188, 122, 184, 44); g.fill()
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 7; g.beginPath(); g.moveTo(232, 40); g.lineTo(222, 66); g.lineTo(238, 82); g.lineTo(226, 108); g.stroke(); g.globalCompositeOperation = 'source-over'
    worn(w, h)
  })
  // days without a fall
  on('back1', (w, h) => {
    g.strokeStyle = g.fillStyle = ink; g.lineWidth = 12; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 22); g.stroke()
    g.lineWidth = 19; g.beginPath(); g.arc(98, 62, 17, 0, 7); g.fill(); g.beginPath(); g.moveTo(92, 98); g.lineTo(76, 150); g.lineTo(112, 186); g.moveTo(76, 150); g.lineTo(40, 192); g.moveTo(92, 100); g.lineTo(44, 78); g.moveTo(92, 100); g.lineTo(128, 126); g.stroke()
    g.lineWidth = 8; for (const x of [34, 62, 128]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 54); g.stroke() }
    g.save(); g.translate(208, 134); g.rotate(-0.09); g.fillStyle = '#b9bcc0'; g.fillRect(-62, -78, 124, 156); g.fillStyle = 'rgba(0,0,0,.1)'; for (let i = -78; i < 78; i += 9) g.fillRect(-62, i, 124, 3)
    g.fillStyle = '#23202b'; g.font = '900 150px "Unbounded Variable", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', 0, 8); g.restore()
  })
  // a bolt and a heart: she runs on both
  on('back2', (w, h) => {
    g.fillStyle = ink; g.beginPath(); g.moveTo(150, 236); g.bezierCurveTo(-60, 100, 50, -20, 150, 66); g.bezierCurveTo(250, -20, 360, 100, 150, 236); g.fill()
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(170, 50); g.lineTo(104, 138); g.lineTo(144, 142); g.lineTo(124, 206); g.lineTo(198, 114); g.lineTo(156, 110); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; worn(w, h)
  })
  const bird = (x, y, s, col) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.ellipse(0, 10, 44, 26, -0.25, 0, 7); g.fill(); g.beginPath(); g.arc(36, -26, 17, 0, 7); g.fill(); g.beginPath(); g.moveTo(20, -26); g.lineTo(52, -22); g.lineTo(40, 14); g.lineTo(10, 4); g.fill(); g.beginPath(); g.moveTo(51, -30); g.lineTo(68, -24); g.lineTo(51, -18); g.fill(); g.beginPath(); g.moveTo(-30, 8); g.lineTo(-74, 30); g.lineTo(-62, 44); g.lineTo(-20, 32); g.fill(); g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(-4, 30); g.lineTo(-4, 54); g.moveTo(12, 30); g.lineTo(12, 54); g.stroke(); g.restore() }
  on('back3', (w, h) => { bird(140, 120, 1.55, ink); g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.arc(150, 130, 112, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(150 + Math.cos(a) * 84, 130 + Math.sin(a) * 84); g.lineTo(150 + Math.cos(a) * 126, 130 + Math.sin(a) * 126); g.stroke() } worn(w, h) })
  // names, written with a marker on tape
  for (const [k, s] of ['BORIS', 'OLAF', 'ZOYA', 'KOFI'].entries()) on('tag' + k, (w, h) => {
    g.fillStyle = '#d8cba4'; g.beginPath(); g.moveTo(6, 8); for (let x = 6; x <= w - 6; x += 10) g.lineTo(x, 7 + r() * 2); for (let y = 8; y < h - 6; y += 9) g.lineTo(w - 6 - r() * 6, y); g.lineTo(w - 6, h - 7); g.lineTo(8, h - 7); for (let y = h - 8; y > 8; y -= 9) g.lineTo(6 + r() * 6, y); g.fill()
    g.fillStyle = 'rgba(120,90,40,.16)'; for (let i = 0; i < 24; i++) g.fillRect(8 + r() * (w - 16), 8, 1.5, h - 16)
    g.fillStyle = '#2b2440'; g.font = '800 50px "Unbounded Variable", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(w / 2, h / 2 + 3); g.rotate(-0.03); let x = -(s.length - 1) * 21; for (const ch of s) { g.save(); g.translate(x, (r() - 0.5) * 8); g.rotate((r() - 0.5) * 0.2); g.fillText(ch, 0, 0); g.restore(); x += 42 }
  })
  on('tape', (w, h) => { g.fillStyle = '#9da1a8'; g.beginPath(); g.moveTo(4, 6); g.lineTo(w - 4, 6); for (let y = 6; y < h - 6; y += 6) g.lineTo(w - 4 - r() * 9, y); g.lineTo(w - 4, h - 6); g.lineTo(4, h - 6); for (let y = h - 6; y > 6; y -= 6) g.lineTo(4 + r() * 9, y); g.fill(); g.globalAlpha = 0.16; g.fillStyle = '#fff'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h); g.fillStyle = '#000'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); g.globalAlpha = 0.3; g.strokeStyle = '#5c6068'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(r() * w, 6); g.lineTo(r() * w, h - 6); g.stroke() } })
  on('dots', (w, h) => { g.fillStyle = '#b8322f'; g.fillRect(0, 0, w, h); g.fillStyle = '#eadfc6'; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { g.beginPath(); g.arc(x * 32 + (y % 2) * 16, y * 29 + 6, 8.5, 0, 7); g.fill() } })
  on('check', (w, h) => { g.fillStyle = '#e3d8bd'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(38,82,110,.62)'; for (let i = 0; i < 6; i++) { g.fillRect(i * 32, 0, 16, h); g.fillRect(0, i * 32, w, 16) } })
  on('pigeon', (w) => { g.fillStyle = '#eee6d2'; g.beginPath(); g.arc(95, 95, 88, 0, 7); g.fill(); bird(90, 92, 0.95, '#4a4f63'); g.strokeStyle = '#c8322e'; g.lineWidth = 15; g.beginPath(); g.arc(95, 95, 78, 0, 7); g.moveTo(40, 40); g.lineTo(150, 150); g.stroke() })
  on('smile', () => { g.fillStyle = '#efb512'; g.beginPath(); g.arc(80, 80, 72, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#2a2230'; g.lineWidth = 9; g.beginPath(); g.arc(80, 82, 42, 0.35, 2.8); g.stroke(); g.beginPath(); g.ellipse(57, 62, 8, 14, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(92, 52); g.lineTo(116, 72); g.moveTo(116, 52); g.lineTo(92, 72); g.stroke() })
  on('banana', () => { g.fillStyle = '#2866b5'; g.beginPath(); g.ellipse(75, 75, 68, 54, 0, 0, 7); g.fill(); g.strokeStyle = '#efc21c'; g.lineWidth = 20; g.beginPath(); g.arc(75, 44, 42, 0.3, 2.7); g.stroke(); g.fillStyle = '#eee6d2'; g.font = '800 22px "Unbounded Variable", Arial'; g.textAlign = 'center'; g.fillText('100%', 75, 48) })
  on('star', () => { g.fillStyle = '#c9412f'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, q = i % 2 ? 30 : 66; g.lineTo(73 + Math.sin(a) * q, 75 - Math.cos(a) * q) } g.closePath(); g.fill(); g.strokeStyle = '#eee6d2'; g.lineWidth = 6; g.stroke() })
  on('hazard', (w, h) => { g.fillStyle = '#e0a80f'; g.fillRect(0, 0, w, h); g.fillStyle = '#26222c'; for (let x = -h; x < w; x += 52) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 26, 0); g.lineTo(x + 26, h); g.fill() } })
  on('watch', () => { g.fillStyle = '#e8e2d0'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#23202b'; g.lineWidth = 7; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; g.beginPath(); g.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); g.stroke() } g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.moveTo(64, 64); g.lineTo(90, 74); g.stroke() })
  on('fragile', (w, h) => { g.fillStyle = '#d9cfb6'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#b8322f'; g.beginPath(); g.moveTo(40, 24); g.lineTo(110, 24); g.quadraticCurveTo(108, 92, 82, 98); g.lineTo(82, 150); g.lineTo(104, 168); g.lineTo(46, 168); g.lineTo(68, 150); g.lineTo(68, 98); g.quadraticCurveTo(42, 92, 40, 24); g.fill() })
  on('label', (w, h) => { g.fillStyle = '#e6dec8'; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = '#23405e'; g.font = '900 34px "Unbounded Variable", Arial'; g.textAlign = 'center'; g.fillText('HIGH', w / 2, 52); g.fillStyle = '#c9412f'; g.fillText('RINSE', w / 2, 90) })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.premultiplyAlpha = true
  return t
}

// ---------------------------------------------------------------- the one material
const VERT_HEAD = `attribute vec3 mrf; varying vec3 vMrf, vRp, vRn; varying vec2 vHu;`
const FRAG_HEAD = `varying vec3 vMrf, vRp, vRn; varying vec2 vHu; uniform sampler2D uAtlas, uNoise;
  float hN(vec3 p, vec3 w){ return texture2D(uNoise, p.yz).r * w.x + texture2D(uNoise, p.zx).r * w.y + texture2D(uNoise, p.xy).r * w.z; }`
// colour: decals, then woven patterns that follow the strip coordinates
const COLOR = `
  float hCloth = max(vMrf.z, 0.), hSkin = max(-vMrf.z, 0.), hH = 0., hRough = vMrf.x;
  vec3 hW = pow(abs(normalize(vRn)), vec3(4.)); hW /= hW.x + hW.y + hW.z;
  { vec4 t = texture2D(uAtlas, clamp(vHu, 0., 1.)); float on = step(vHu.x, 1.5); diffuseColor.rgb = diffuseColor.rgb * (1. - t.a * on) + t.rgb * on; }
  float hBig = hN(vRp * 2.3 + .37, hW), hMid = hN(vRp * 9. + .11, hW);
  if (vHu.x > 5.) {
    float md = floor(vHu.x / 100.), s = vHu.x - md * 100. - 10., v = vHu.y, fs = fwidth(s), fv = fwidth(v), av = abs(v);
    if (md < .5) {                                    // webbing: herringbone ribs, two rows of stitches
      float k = 1. - smoothstep(.002, .005, fs); hH += k * .0006 * sin((s + av * .006) * 900.);
      diffuseColor.rgb *= mix(1., .82 + .3 * smoothstep(-.4, .6, sin((s + av * .006) * 900.)), k * .7);
      float st = smoothstep(.07 + fv, .03, abs(av - .74)) * smoothstep(-.1, .3, sin(s * 420.)) * (1. - smoothstep(.004, .009, fs));
      diffuseColor.rgb = mix(diffuseColor.rgb, vMrf.z < .4 ? diffuseColor.rgb * 2.4 + .03 : vec3(.62, .55, .42), st * .85); hH += st * .0012;
    } else if (md < 1.5) {                            // reflective tape: glass-bead lattice, sewn edges
      vec2 q = vec2(s * 90., v * 2.4); float l = min(abs(fract(q.x + q.y) - .5), abs(fract(q.x - q.y) - .5)), k = 1. - smoothstep(.003, .008, fs);
      diffuseColor.rgb *= 1. - .22 * k * smoothstep(.12, .02, l); diffuseColor.rgb *= 1. - .3 * smoothstep(.80, .86, av);
      float st = smoothstep(.05 + fv, .02, abs(av - .9)) * smoothstep(-.1, .3, sin(s * 400.)) * (1. - smoothstep(.004, .009, fs)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.7), st);
    } else if (md < 2.5) {                            // zipper
      float k = 1. - smoothstep(.002, .006, fs), c = smoothstep(.42 + fv, .36, av), z = smoothstep(-.3, .3, sin(s * 620. + step(0., v) * 3.14159));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .5, .25) * mix(.8, .35 + z, k), c); hRough = mix(hRough, .3, c); hH += c * k * z * .002; hCloth *= 1. - c;
    } else {                                          // knit: little V stitches
      float k = 1. - smoothstep(.003, .009, fs), a = sin(s * 520. + abs(fract(v * 5.) - .5) * 7.); hH += k * .0022 * a - .002 * k * smoothstep(.1, .0, abs(fract(v * 5.) - .5)); diffuseColor.rgb *= mix(1., .84 + .2 * smoothstep(-1., 1., a), k);
    }
  }
  float hNear = 1. - smoothstep(.0006, .0016, length(fwidth(vRp)));
  diffuseColor.rgb *= 1. + hCloth * ((hBig - .5) * .30 + (hMid - .5) * .12);                                      // washed-out and grimy areas
  hH += hCloth * ((hMid - .5) * .0016 + (hBig - .5) * .010);                                                        // soft crumple
  hH += smoothstep(.75, 1., hCloth) * hNear * .00022 * (sin(vRp.x * 1500.) * hW.z + sin(vRp.z * 1500.) * hW.x + sin(vRp.y * 1500.));   // weave
  { float hard = (1. - hCloth) * (1. - hSkin), sc = hN(vRp * vec3(3., 21., 3.) + .7, hW); hRough += hard * (hMid - .45) * .16 + hard * smoothstep(.66, .8, sc) * .2; diffuseColor.rgb *= 1. - hard * smoothstep(.62, .85, hBig) * .12; }
  hH += hSkin * (hN(vRp * 30., hW) - .5) * .00022; diffuseColor.rgb *= 1. + hSkin * (hMid - .5) * .1;`
const NORMAL = `
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
    vec3 gd = sign(dt) * (dFdx(hH) * r1 + dFdy(hH) * r2); if (length(vViewPosition) < 14.) normal = normalize(abs(dt) * normal - gd); }`
const OUT = `
  { float nv = 1. - saturate(dot(normal, normalize(vViewPosition))); vec3 li = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * .45;
    outgoingLight += li * hCloth * pow(nv, 2.2) * .75;                       // fuzz catches the light at grazing angles
    outgoingLight += li * hSkin * vec3(.42, .10, .05) * (.25 + pow(nv, 1.6)); }   // light bleeding through skin
`
let atlas
function make() {
  atlas ||= sheet()
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uAtlas: { value: atlas }, uNoise: G.uNoise })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMrf = mrf; vRp = position; vRn = normal; vHu = uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(hRough, .12, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMrf.y;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL).replace('#include <opaque_fragment>', OUT + '#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'climber'
  return m
}
let mats
/** skin: for the skinned body, solid: for tools and other rigid bits (kept apart so three does not flip programs every frame). */
export const materials = () => (mats ||= { skin: make(), solid: make() })
