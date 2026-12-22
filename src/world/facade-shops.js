import * as THREE from 'three'
import { SURF, cbox, geom, profile, cyl, ball, torus, caps, tube, lathe, once } from './facade-kit.js'
import { patch } from './materials.js'
import { canvas } from './textures.js'
import { blooms, ivy } from './facade-tenement.js'
import { rng, TAU } from '../core/util.js'

const { stone, paint, plastic, metal, rust, cloth, food, glaze, leaf, lamp, room } = SURF
const inside = (g = 0.32, r = 0.7) => [r, 0, g, 0.12], F = '"Unbounded Variable", sans-serif', FR = '"Rubik Variable", sans-serif'

// ------------------------------------------------------------------ everything printed, painted or chalked
const CELLS = {
  PIEROGI: [0, 0, 1024, 224], KAWA: [1024, 0, 1024, 224], KWIATY: [0, 224, 1024, 224], WINDA: [1024, 224, 512, 128], open: [1536, 224, 256, 160], no: [1792, 224, 256, 256], hotdog: [1024, 352, 512, 224], cena: [1536, 384, 256, 192],
  menuA: [0, 576, 420, 620], menuB: [420, 576, 420, 620], menuC: [840, 576, 420, 620], cat: [1260, 576, 380, 500], gig: [1640, 576, 400, 560], gold: [0, 1200, 900, 300], hours: [900, 1200, 300, 360], arrow: [1200, 1200, 260, 260], piez: [1460, 1140, 560, 300], sticker: [1480, 1460, 200, 200], HOTEL: [0, 1580, 1100, 300], keys: [1100, 1580, 420, 300], rules: [1530, 1680, 480, 340], paint: [1700, 1450, 330, 220],
}
function printTex() {
  return once('prints', () => {
    const t = new THREE.CanvasTexture(canvas(2048, 2048, (g) => {
      const put = (k, f) => { const [x, y, w, h] = CELLS[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore() }
      const tx = (s, x, y, z, c, f = `900 ${z}px ${F}`, al = 'center') => { g.font = f; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y) }
      for (const n of ['PIEROGI', 'KAWA', 'KWIATY']) put(n, (w, h) => { g.save(); g.translate(w / 2, h / 2 + 6); const z = n === 'KAWA' ? 176 : 150; g.font = `900 ${z}px ${F}`; const q = g.createLinearGradient(0, -80, 0, 80); q.addColorStop(0, '#fff0c4'); q.addColorStop(0.5, '#f3d79a'); q.addColorStop(1, '#d9a757'); tx(n, 0, 0, z, q); g.restore() })
      put('HOTEL', (w, h) => tx('HOTEL GUS', w / 2, h / 2 + 8, 146, '#ffe9c0'))
      put('WINDA', (w, h) => { g.fillStyle = '#f7ead0'; g.fillRect(0, 0, w, h); tx('WINDA', w / 2 - 44, h / 2 + 4, 74, '#263447'); g.fillStyle = '#e8503a'; g.beginPath(); g.moveTo(w - 100, 88); g.lineTo(w - 32, 88); g.lineTo(w - 66, 30); g.fill() })
      put('open', (w, h) => { g.fillStyle = '#fbf3e0'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 20); g.fill(); g.lineWidth = 7; g.strokeStyle = '#d8452f'; g.stroke(); tx('OTWARTE', w / 2, 62, 34, '#d8452f'); tx('(chyba)', w / 2, 114, 30, '#5b4a4a', `500 30px ${FR}`) })
      put('no', (w, h) => { g.fillStyle = '#22508c'; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 34); g.fill(); g.lineWidth = 8; g.strokeStyle = '#f6efe0'; g.beginPath(); g.roundRect(24, 24, w - 48, h - 48, 24); g.stroke(); tx('13', w / 2, 118, 116, '#f6efe0'); tx('ul. Pochyła', w / 2, 198, 26, '#f6efe0', `600 26px ${FR}`) })
      put('hotdog', (w, h) => { g.fillStyle = '#c93f2c'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 28); g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffe2a0'; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 20); g.stroke(); tx('HOT DOG', w / 2, 90, 74, '#fff0cc'); tx('pies nie wchodzi w skład', w / 2, 160, 28, '#ffe2a0', `500 29px ${FR}`) })
      put('cena', (w, h) => { g.fillStyle = '#ffd23d'; g.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r = i % 2 ? 78 : 94; g.lineTo(w / 2 + Math.cos(a) * r * 1.25, h / 2 + Math.sin(a) * r) } g.fill(); tx('7 zł', w / 2, h / 2 + 4, 58, '#b5301f') })
      const board = (k, head, rows, foot, dr) => put(k, (w, h) => { g.fillStyle = '#9a6a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3331'; g.fillRect(22, 22, w - 44, h - 44); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,.03)'; g.beginPath(); g.ellipse(40 + (i * 97) % (w - 80), 40 + (i * 53) % (h - 80), 60, 14, i, 0, TAU); g.fill() } tx(head, w / 2, 76, 46, '#ffe2a0', `800 46px ${FR}`); g.strokeStyle = '#ffe2a0'; g.lineWidth = 4; g.beginPath(); g.moveTo(60, 112); g.quadraticCurveTo(w / 2, 124, w - 60, 110); g.stroke(); rows.forEach(([a, b], i) => { tx(a, 46, 160 + i * 52, 33, '#f6f2e6', `500 33px ${FR}`, 'left'); tx(b, w - 46, 160 + i * 52, 33, '#9fe0c8', `700 33px ${FR}`, 'right') }); tx(foot, w / 2, h - 62, 28, '#ff9f8a', `600 28px ${FR}`); g.save(); g.translate(w / 2, h - 168); g.strokeStyle = '#f6f2e6'; g.fillStyle = '#f6f2e6'; g.lineWidth = 5; g.lineCap = 'round'; dr(); g.restore() })
      board('menuA', 'DZIŚ', [['ruskie', '18'], ['z mięsem', '22'], ['z kapustą', '19'], ['bez niczego', '21'], ['ostatni', '50']], 'lepione z miłością', () => { g.beginPath(); g.arc(0, 20, 62, Math.PI, 0); g.closePath(); g.stroke(); for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 13, 20); g.lineTo(i * 13, 32); g.stroke() } g.beginPath(); g.arc(-18, -8, 4, 0, TAU); g.arc(18, -8, 4, 0, TAU); g.fill(); g.beginPath(); g.arc(0, -4, 12, 0.3, 2.8); g.stroke() })
      board('menuB', 'KAWA', [['mała', '9'], ['duża', '12'], ['za duża', '19'], ['z mlekiem', '13'], ['bez kawy', '8']], 'nie budzić baristy', () => { g.strokeRect(-46, -26, 80, 62); g.beginPath(); g.arc(38, 2, 18, -1.5, 1.5); g.stroke(); for (const x of [-26, -4, 18]) { g.beginPath(); g.moveTo(x, -40); g.quadraticCurveTo(x + 10, -54, x, -66); g.stroke() } })
      board('menuC', 'KWIATY', [['dla niej', '30'], ['dla niego', '30'], ['przepraszam', '60'], ['bardzo', ''], ['przepraszam', '140']], 'kaktusy: na własne ryzyko', () => { for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(Math.cos(i * 1.047) * 24, -20 + Math.sin(i * 1.047) * 24, 15, 10, i * 1.047, 0, TAU); g.stroke() } g.beginPath(); g.moveTo(0, 6); g.lineTo(0, 48); g.stroke() })
      put('cat', (w, h) => { g.fillStyle = '#f7f1e2'; g.fillRect(0, 0, w, h); tx('ZNALEZIONO', w / 2, 52, 44, '#b5301f', `800 50px ${FR}`); tx('KOTA', w / 2, 100, 44, '#b5301f', `800 50px ${FR}`); g.fillStyle = '#cfe0e6'; g.fillRect(50, 136, w - 100, 220); g.fillStyle = '#3a3550'; g.beginPath(); g.ellipse(w / 2, 330, 90, 80, 0, Math.PI, 0); g.fill(); g.beginPath(); g.arc(w / 2, 240, 54, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2 + s * 52, 230); g.lineTo(w / 2 + s * 46, 166); g.lineTo(w / 2 + s * 8, 200); g.fill() } g.fillStyle = '#ffe36b'; for (const s of [-22, 22]) { g.beginPath(); g.ellipse(w / 2 + s, 238, 12, 14, 0, 0, TAU); g.fill() } tx('Proszę go zabrać.', w / 2, 398, 32, '#33384a', `600 32px ${FR}`); tx('PROSZĘ.', w / 2, 446, 32, '#33384a', `800 34px ${FR}`) })
      put('gig', (w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#f2843a'); q.addColorStop(1, '#b52f5a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe2a0'; for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, 250); g.rotate(i * TAU / 12); g.beginPath(); g.moveTo(-8, 0); g.lineTo(-34, -320); g.lineTo(34, -320); g.lineTo(8, 0); g.globalAlpha = 0.35; g.fill(); g.restore() } g.fillStyle = '#2a2140'; g.beginPath(); g.ellipse(w / 2, 290, 84, 100, 0, 0, TAU); g.fill(); g.fillRect(w / 2 - 14, 90, 28, 200); g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(w / 2, 280, 28, 0, TAU); g.fill(); tx('LINA', w / 2, 430, 64, '#fff6da'); tx('i dwa węzły', w / 2, 488, 32, '#fff6da', `600 34px ${FR}`); tx('koncert na dachu', w / 2, 526, 24, '#ffe2a0', `500 25px ${FR}`) })
      put('gold', (w, h) => { tx('kawiarnia', w / 2, 90, 100, '#ffe2a0', `300 96px ${FR}`); tx('„U PORANKA”', w / 2, 200, 84, '#ffe2a0', `900 84px ${F}`) })
      put('hours', (w, h) => { g.fillStyle = 'rgba(255,248,228,.94)'; g.fillRect(0, 0, w, h); tx('pn–pt', 30, 60, 30, '#33384a', `600 34px ${FR}`, 'left'); tx('10–18', w - 30, 60, 30, '#33384a', `600 34px ${FR}`, 'right'); tx('sobota', 30, 130, 30, '#33384a', `600 34px ${FR}`, 'left'); tx('różnie', w - 30, 130, 30, '#33384a', `600 34px ${FR}`, 'right'); tx('niedziela', 30, 200, 30, '#33384a', `600 34px ${FR}`, 'left'); tx('nie', w - 30, 200, 30, '#33384a', `600 34px ${FR}`, 'right'); tx('zaraz wracam', w / 2, 296, 30, '#d8452f', `700 36px ${FR}`) })
      put('arrow', (w, h) => { g.fillStyle = '#ffc53d'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2f3a'; g.beginPath(); g.moveTo(130, 24); g.lineTo(226, 130); g.lineTo(166, 130); g.lineTo(166, 232); g.lineTo(94, 232); g.lineTo(94, 130); g.lineTo(34, 130); g.fill() })
      put('piez', (w, h) => { g.fillStyle = '#ffc53d'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, 34); g.rect(0, h - 34, w, 34); g.clip(); g.fillStyle = '#2b2f3a'; for (let x = -h; x < w; x += 56) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 28, h); g.lineTo(x + 28 + h, 0); g.lineTo(x + h, 0); g.fill() } g.restore(); tx('UWAGA!', w / 2, 96, 66, '#2b2f3a'); tx('SPADAJĄ KOLEDZY', w / 2, 172, 46, '#2b2f3a', `800 50px ${FR}`); tx('(czasem)', w / 2, 226, 30, '#2b2f3a', `500 32px ${FR}`) })
      put('sticker', (w, h) => { g.fillStyle = '#35b39a'; g.beginPath(); g.arc(100, 100, 92, 0, TAU); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff6e0'; g.beginPath(); g.arc(100, 100, 80, 0, TAU); g.stroke(); tx('HIGH', 100, 78, 40, '#fff6e0'); tx('RINSE', 100, 120, 38, '#fff6e0') })
      put('keys', (w, h) => { g.fillStyle = '#5a3524'; g.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { g.fillStyle = '#3a2016'; g.fillRect(12 + i * 50, 12 + j * 70, 42, 60); if ((i * 5 + j * 3) % 4) { g.fillStyle = '#f0c25a'; g.beginPath(); g.arc(33 + i * 50, 32 + j * 70, 7, 0, TAU); g.fill(); g.fillRect(31 + i * 50, 36 + j * 70, 5, 26); g.fillStyle = ['#e8503a', '#35b39a', '#3f8fd0'][(i + j) % 3]; g.fillRect(24 + i * 50, 54 + j * 70, 18, 12) } } })
      put('rules', (w, h) => { g.fillStyle = '#f7f1e2'; g.fillRect(0, 0, w, h); tx('REGULAMIN WINDY', w / 2, 44, 40, '#263447', `800 42px ${FR}`); ['1. Nie skakać.', '2. Nie płakać.', '3. Śliniaki zostawić w holu.', '4. Żyrafy: tylko schodami.'].forEach((s, i) => tx(s, 34, 112 + i * 56, 32, '#33384a', `500 34px ${FR}`, 'left')) })
      put('paint', (w, h) => { g.fillStyle = '#f7f1e2'; g.fillRect(0, 0, w, h); tx('ŚWIEŻO', w / 2, 76, 60, '#d8452f', `800 66px ${FR}`); tx('MALOWANE', w / 2, 148, 50, '#d8452f', `800 56px ${FR}`) })
    }))
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  })
}
let printMat
/** Collects printed quads: signs, posters, chalkboards. depth > 0 stacks layers into solid letters. */
export class Prints {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.m = new THREE.Matrix4(); this.v = new THREE.Vector3() }
  add(cell, w, h, x, y, z, { ry = 0, rx = 0, rz = 0, depth = 0, side = '#5a2a20', c = '#ffffff', glow = 1 } = {}) {
    const [cx, cy, cw, ch] = CELLS[cell], u0 = (cx + 1) / 2048, u1 = (cx + cw - 1) / 2048, v1 = 1 - (cy + 1) / 2048, v0 = 1 - (cy + ch - 1) / 2048, n = depth ? Math.ceil(depth / 0.008) : 0, C = new THREE.Color()
    this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
    for (let k = 0; k <= n; k++) {
      const o = this.pos.length / 3; C.set(k === n ? c : side); if (k < n) C.multiplyScalar(0.35 + 0.5 * k / n)
      for (const [a, b, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { this.v.set(a * w / 2, b * h / 2, n ? depth * k / n : 0).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z); this.v.set(0, 0, 1).transformDirection(this.m); this.nor.push(this.v.x, this.v.y, this.v.z); this.uv.push(u, v); this.col.push(C.r, C.g, C.b, k === n ? glow : 0) }
      this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
  }
  build(parent) {
    if (!this.idx.length) return
    printMat ??= patch(new THREE.MeshStandardMaterial({ map: printTex(), vertexColors: true, alphaTest: 0.5, roughness: 0.55, side: THREE.DoubleSide }), { key: 'prints', color: 'float sg = vColor.a; diffuseColor.rgb *= .62; if (sg == 0.) diffuseColor.rgb = vColor.rgb * .62; diffuseColor.rgb *= .88 + .2 * texture2D(uNoise, vW.xy * 1.3).r;', emissive: 'totalEmissiveRadiance += diffuseColor.rgb * max(0., sg - 1.);' })
    const g = geom(this.pos, this.nor, this.idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 4))
    const m = new THREE.Mesh(g, printMat); m.castShadow = true; m.receiveShadow = true; parent.add(m)
  }
}

/** Real transparent panes: reflections and glare only. */
let paneMat
export function paneGlass(rects, parent) {
  paneMat ??= patch(new THREE.MeshStandardMaterial({ color: 0x6f9aa6, roughness: 0.05, transparent: true, depthWrite: false, envMapIntensity: 2.2 }), { key: 'pane',
    color: `vec3 Vp = normalize(vW - cameraPosition); float fp = pow(1. - abs(dot(Vp, normalize(vWN))), 3.); float gl = vW.x * .7 + vW.y * .9 + Vp.x * 2.6 + Vp.y * 1.5, xg = fract(gl * .30), aw = fwidth(gl) * .3 + .002; float bd = smoothstep(.13 + aw, .13, abs(xg - .4)) + .6 * smoothstep(.02 + aw, .02, abs(xg - .58));
      float ds = texture2D(uNoise, vW.xy * .4).r; diffuseColor.a = clamp(.05 + .60 * fp + bd * .085 + smoothstep(.55, .9, ds) * .025, 0., .85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8), bd * .5);`,
    emissive: 'totalEmissiveRadiance += vec3(.45, .62, .78) * (.35 + bd * .8);' })
  const p = [], n = [], i = []
  for (const [x0, x1, y0, y1, z] of rects) { const o = p.length / 3; p.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); for (let k = 0; k < 4; k++) n.push(0, 0, 1); i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const m = new THREE.Mesh(geom(p, n, i), paneMat); m.receiveShadow = false; m.renderOrder = 2; parent.add(m)
}

// ------------------------------------------------------------------ goods
const jar = (P, x, y, z, c, lid = 0xc9a24a, s = 1, g = 0.3) => { P.add(lathe([[0, 0], [0.055, 0], [0.062, 0.012], [0.062, 0.105], [0.045, 0.125], [0.045, 0.135]], 14), c, [0.15, 0, g, 0.03], [x, y, z, 0, 0, 0, s]); P.add(cyl(0.05, 0.05, 0.025, 14), lid, plastic, [x, y + 0.145 * s, z, 0, 0, 0, s]) }
const cup = (P, x, y, z, c = 0xe9e0cc, s = 1, g = 0.25) => { P.add(lathe([[0, 0], [0.03, 0], [0.034, 0.008], [0.05, 0.065], [0.046, 0.065], [0.04, 0.05], [0, 0.05]], 14), c, [0.25, 0, g, 0], [x, y, z, 0, 0, 0, s]); P.add(cyl(0.04, 0.04, 0.004, 12), 0x3a2015, food, [x, y + 0.055 * s, z, 0, 0, 0, s]); P.add(torus(0.02, 0.006, 5, 10, Math.PI), c, [0.25, 0, g, 0], [x + 0.045 * s, y + 0.035 * s, z, 0, 0, -Math.PI / 2, s]) }
const pierog = (P, x, y, z, ry, s = 1, g = 0.3, c = 0xe8cf9c) => { P.add(ball(0.05, 10, 8), c, [0.42, 0, g, 0.1], [x, y + 0.018 * s, z, 0, ry, 0, [s, 0.62 * s, 0.6 * s]]); P.add(torus(0.05, 0.010, 5, 14, Math.PI), 0xdcbc80, [0.42, 0, g, 0.1], [x, y + 0.014 * s, z, -Math.PI / 2, ry, 0, [s, 0.85 * s, s * 0.8]]) }
const loaf = (P, x, y, z, ry, c = 0xb9753a, s = 1) => { P.add(caps(0.055, 0.14, 4, 10), c, inside(0.25), [x, y + 0.05 * s, z, 0, ry, Math.PI / 2, s]); for (const k of [-0.05, 0, 0.05]) P.add(cbox(0.012, 0.02, 0.07, 0.005), 0xe8c48a, inside(0.25), [x + k * s * Math.cos(ry), y + 0.102 * s, z - k * s * Math.sin(ry), 0, ry + 0.5, 0, s]) }
const tray = (P, x, y, z, w, d, c = 0x9a6a3c) => { P.add(cbox(w, 0.025, d, 0.008), c, inside(0.2), [x, y, z]); for (const s of [-1, 1]) { P.add(cbox(w, 0.05, 0.018, 0.006), c, inside(0.2), [x, y + 0.02, z + s * d / 2]); P.add(cbox(0.018, 0.05, d, 0.006), c, inside(0.2), [x + s * w / 2, y + 0.02, z]) } }
export function pottedPlant(P, r, x, y, z, s = 1, pot = 0xb5623f, kind = 0, surf = stone) {
  P.add(lathe([[0, 0], [0.085, 0], [0.12, 0.17], [0.135, 0.17], [0.135, 0.215], [0.115, 0.215], [0.105, 0.19], [0, 0.185]], 16), pot, surf, [x, y, z, 0, 0, 0, s])
  if (kind === 0) blooms(P, r, x, y + 0.2 * s, z, 0.13 * s, 0.13 * s, 12, 6, undefined, s * 0.95)
  else if (kind === 1) { P.add(caps(0.07, 0.2, 5, 12), 0x4d8f4a, leaf, [x, y + 0.36 * s, z, 0, 0, 0, s]); for (const k of [-1, 1]) P.add(tube([[k * 0.06, 0.3, 0], [k * 0.13, 0.31, 0], [k * 0.13, 0.42, 0]], 0.03, 8, 8), 0x4d8f4a, leaf, [x, y, z, 0, 0.3, 0, s]); P.add(ball(0.035, 8, 6), 0xe0557a, cloth, [x, y + 0.54 * s, z, 0, 0, 0, s]) }
  else for (let i = 0; i < 9; i++) { const a = i * 2.4, l = 0.32 + 0.12 * ((i * 7) % 5) / 5; P.add(new THREE.SphereGeometry(0.05, 8, 5), i % 2 ? 0x3f8a4c : 0x5fa658, leaf, [x + Math.cos(a) * 0.12 * s, y + (0.2 + l * 0.6) * s, z + Math.sin(a) * 0.12 * s, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5, [s * 0.8, l * 4.2 * s, s * 0.25]]) }
}
export function bucket(P, r, x, y, z, c, pal, s = 1) {
  P.add(lathe([[0, 0], [0.10, 0], [0.135, 0.28], [0.145, 0.285], [0.145, 0.30], [0.125, 0.30], [0.12, 0.24], [0, 0.24]], 18), 0x9aa3a6, [0.4, 0.5, 0, 0.6], [x, y, z, 0, 0, 0, s]); P.add(torus(0.128, 0.008, 5, 20), 0x7d8689, metal, [x, y + 0.2 * s, z, Math.PI / 2, 0, 0, s])
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.10 * Math.sqrt(i / 9) * 1.5, X = x + Math.cos(a) * q * s, Z = z + Math.sin(a) * q * s, Y = y + (0.46 + 0.10 * ((i * 5) % 4) / 4) * s, col = r.pick(pal); P.add(cyl(0.006, 0.006, 0.26, 4), 0x4a8a3f, leaf, [X, Y - 0.12 * s, Z, 0, 0, 0, s])
    if (c === 'tulip') P.add(lathe([[0, 0], [0.03, 0.01], [0.042, 0.045], [0.03, 0.085], [0.012, 0.09]], 7), col, cloth, [X, Y, Z, 0.2 * Math.sin(a), 0, -0.2 * Math.cos(a), s]); else if (c === 'sun') { for (let k = 0; k < 9; k++) P.add(new THREE.SphereGeometry(0.03, 5, 4), col, cloth, [X + Math.cos(k * 0.698) * 0.05 * s, Y + 0.03 + Math.sin(k * 0.698) * 0.05 * s, Z + 0.01, 0, 0, k * 0.698, [1.3 * s, 0.6 * s, 0.4 * s]]); P.add(new THREE.SphereGeometry(0.034, 9, 6), 0x4a2c18, cloth, [X, Y + 0.03, Z + 0.018, 0, 0, 0, [s, s, 0.5 * s]]) } else { P.add(new THREE.IcosahedronGeometry(0.045, 1), col, cloth, [X, Y + 0.02, Z, a, a, 0, s]); P.add(new THREE.IcosahedronGeometry(0.03, 0), col, cloth, [X, Y + 0.05 * s, Z + 0.01, a, 1, 0, s]) }
    if (i % 2) P.add(new THREE.SphereGeometry(0.03, 6, 4), 0x5fa04a, leaf, [X + 0.03, Y - 0.05 * s, Z + 0.02, 0.5, a, 0.6, [0.5 * s, 2 * s, 0.25 * s]]) }
}
/** Cat: sit | loaf. */
export function cat3d(P, x, y, z, ry = 0, c = 0x3a3646, s = 1, sit = true, base = null) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)), a = (g, col, t, sf = cloth) => { const q = P.base; P.base = m; P.add(g, col, sf, t); P.base = q }
  if (sit) { a(ball(0.11, 14, 10), c, [0, 0.11, -0.02, 0, 0, 0, [0.95, 1.15, 1.05]]); a(ball(0.085, 12, 10), c, [0, 0.22, 0.03, 0, 0, 0, [0.9, 1.2, 0.85]]); for (const k of [-1, 1]) a(caps(0.026, 0.12, 4, 8), c, [k * 0.042, 0.08, 0.10]); a(tube([[0.08, 0.03, -0.08], [0.17, 0.03, -0.02], [0.15, 0.03, 0.1], [0.07, 0.03, 0.14]], 0.022, 14, 7), c) } else { a(ball(0.13, 14, 10), c, [0, 0.085, -0.03, 0, 0, 0, [0.95, 0.72, 1.35]]); a(tube([[0.05, 0.05, -0.18], [0.15, 0.04, -0.12], [0.14, 0.035, 0.03]], 0.022, 12, 7), c) }
  const hy = sit ? 0.35 : 0.17, hz = sit ? 0.06 : 0.15; a(ball(0.078, 14, 10), c, [0, hy, hz, 0, 0, 0, [1.12, 0.95, 0.95]]); for (const k of [-1, 1]) { a(new THREE.ConeGeometry(0.032, 0.06, 4), c, [k * 0.05, hy + 0.08, hz - 0.01, 0, 0.785, -k * 0.2]); a(ball(0.017, 8, 6), 0xe8c83a, [k * 0.032, hy + 0.012, hz + 0.066], glaze); a(ball(0.009, 6, 5), 0x14121a, [k * 0.032, hy + 0.012, hz + 0.079, 0, 0, 0, [0.5, 1.2, 0.5]], glaze) } a(ball(0.022, 8, 6), 0xd8cfc4, [0, hy - 0.022, hz + 0.068, 0, 0, 0, [1.3, 0.8, 0.8]]); a(ball(0.008, 6, 5), 0xd9808a, [0, hy - 0.010, hz + 0.087], food)
}

// ------------------------------------------------------------------ the parade of shops
export function shopFloor(B, P) {
  const { L, group } = B, { W, base, strips } = L, X = W / 2, r = rng(L.seed + 900), T = B.prints, glass = []
  const S = [
    { n: L.shops[0], x0: -8.3, x1: -3.35, c: 0x7c2f28, c2: 0xa8483a, wall: 0xd9a45a, aw: [0xb8402f, 0xe6d8bc], door: 1 },
    { n: L.shops[1], x0: -2.75, x1: 1.5, c: 0x1f4a50, c2: 0x33706f, wall: 0x9ec4bc, aw: [0x2f6f74, 0xe6d8bc], door: -1 },
    { n: L.shops[2], x0: 3.95, x1: 8.3, c: 0x5a2f52, c2: 0x86496f, wall: 0xe0b0a4, aw: [0x4f8f5a, 0xe6d8bc], door: 1 },
  ]
  // cornice over the ground floor, stone piers, plinth
  const CORN = [[-0.05, -0.4], [0.10, -0.4], [0.11, -0.3], [0.15, -0.27], [0.15, -0.12], [0.18, -0.08], [0.245, -0.02], [0.265, 0.0], [0.265, 0.07], [0.24, 0.1], [-0.05, 0.13]], ST = [0xb9a88c, 0xaf9e82, 0xc2b195]
  for (let i = 0, n = 9; i < n; i++) { const l = (W + 0.5) / n; P.add(profile(CORN, l - 0.012), r.pick(ST), stone, [-X - 0.25 + l * (i + 0.5), base - 0.0, 0]) }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const l = L.D / 6; P.add(profile(CORN, l - 0.012), r.pick(ST), stone, [s * X, base - 0.004, -l * (i + 0.5), 0, s * Math.PI / 2, 0]) }
  const pier = (a, b, z = 0.075) => { for (let k = 0; k < 9; k++) { const y = 0.45 + k * 0.46; P.add(cbox(b - a, 0.445, z + 0.3, 0.03), r.pick(ST), stone, [(a + b) / 2, y + 0.23, (z - 0.3) / 2]) } P.add(cbox(b - a + 0.06, 0.46, z + 0.36, 0.03), 0x7f7566, stone, [(a + b) / 2, 0.23, (z - 0.28) / 2]) }
  pier(-X - 0.06, -8.3); pier(-3.35, -2.75); pier(1.5, 1.66); pier(3.78, 3.95); pier(8.3, X + 0.06)
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) if (i === 0) P.add(cbox(0.13, 0.445, 0.7, 0.03), r.pick(ST), stone, [s * X, 0.45 + k * 0.46 + 0.23, -0.5])
  P.add(cbox(W - 0.1, 0.34, 1.75, 0.02), 0x6b5a48, stone, [0, 4.62, -0.88])          // keeps the sun out of the shops
  P.add(cbox(W - 0.1, 4.6, 0.1, 0.02), 0x3a2f2a, stone, [0, 2.3, -1.85])

  for (const s of S) {
    const { x0, x1 } = s, w = x1 - x0, cx = (x0 + x1) / 2, dw = 1.0, da = s.door > 0 ? x1 - 0.2 - dw : x0 + 0.2, db = da + dw, wa = s.door > 0 ? x0 + 0.2 : db + 0.14, wb = s.door > 0 ? da - 0.14 : x1 - 0.2, ww = wb - wa, wc = (wa + wb) / 2
    // room shell
    const RM = [0.8, 0, 0.30, 0.15], q = (a, b, c, d, n, col, sf = RM) => P.add(geom([...a, ...b, ...c, ...d], [...n, ...n, ...n, ...n], [0, 1, 2, 0, 2, 3]), col, sf), z1 = -1.75
    q([x0, 0, z1], [x1, 0, z1], [x1, 4.4, z1], [x0, 4.4, z1], [0, 0, 1], s.wall); q([x0, 0, 0], [x0, 0, z1], [x0, 4.4, z1], [x0, 4.4, 0], [1, 0, 0], s.wall); q([x1, 0, z1], [x1, 0, 0], [x1, 4.4, 0], [x1, 4.4, z1], [-1, 0, 0], s.wall); q([x0, 0.04, 0], [x1, 0.04, 0], [x1, 0.04, z1], [x0, 0.04, z1], [0, 1, 0], 0x7a5236); q([x0, 3.5, z1], [x1, 3.5, z1], [x1, 3.5, 0], [x0, 3.5, 0], [0, -1, 0], 0xe6d6b8)
    // painted timber front
    const t = (a, b, c, d, x, y, z, k = 0.02) => P.add(cbox(a, b, c, k), d, paint, [x, y, z])
    for (const e of [x0 + 0.1, x1 - 0.1]) { t(0.2, 3.2, 0.24, s.c, e, 1.9, 0.02, 0.03); t(0.12, 2.3, 0.03, s.c2, e, 1.95, 0.145, 0.012); t(0.26, 0.34, 0.32, s.c, e, 0.17, 0.02, 0.03); t(0.26, 0.12, 0.32, s.c2, e, 3.38, 0.03, 0.03) }
    t(0.14, 2.9, 0.18, s.c, s.door > 0 ? da - 0.07 : db + 0.07, 1.85, 0.0, 0.025)
    t(ww, 0.62, 0.16, s.c, wc, 0.36, 0.0); const np = Math.round(ww / 0.85); for (let i = 0; i < np; i++) { const l = ww / np; t(l - 0.14, 0.38, 0.05, s.c2, wa + l * (i + 0.5), 0.38, 0.085, 0.02); t(l - 0.26, 0.26, 0.04, s.c, wa + l * (i + 0.5), 0.38, 0.105, 0.015) }
    P.add(profile([[-0.5, -0.04], [0.12, -0.04], [0.15, -0.02], [0.15, 0.03], [-0.5, 0.05]], ww), s.c2, paint, [wc, 0.71, 0])
    for (const k of [1 / 3, 2 / 3]) t(0.055, 2.3, 0.08, s.c, wa + ww * k, 1.9, -0.06, 0.015); t(ww, 0.06, 0.08, s.c, wc, 2.62, -0.06, 0.015); t(ww, 0.1, 0.1, s.c, wc, 3.12, -0.05); t(ww, 0.05, 0.09, s.c, wc, 0.79, -0.05, 0.012)
    glass.push([wa, wb, 0.78, 3.1, -0.06], [da + 0.12, db - 0.12, 0.95, 2.3, -0.33], [da + 0.06, db - 0.06, 2.5, 3.05, -0.33])
    // fascia with solid letters, little brass lamps
    P.add(cbox(w - 0.02, 0.92, 0.16, 0.03), s.c, paint, [cx, 3.98, 0.03]); P.add(cbox(w - 0.22, 0.70, 0.03, 0.012), s.c2, paint, [cx, 3.98, 0.115]); P.add(cbox(w - 0.30, 0.62, 0.02, 0.008), s.c, paint, [cx, 3.98, 0.128]); P.add(profile([[0, -0.05], [0.14, -0.05], [0.18, 0], [0.2, 0.05], [0, 0.06]], w), s.c2, paint, [cx, 4.47, 0.02])
    T.add(s.n, 3.0, 3.0 * 224 / 1024, cx, 3.975, 0.14, { depth: 0.045, side: '#6a3a1c', glow: 1.12 })
    for (const k of [-0.36, 0, 0.36]) { const x = cx + k * w; P.add(tube([[x, 4.36, 0.14], [x, 4.50, 0.17], [x, 4.52, 0.235], [x, 4.46, 0.25]], 0.012, 12, 6), 0xb58a3f, metal); P.add(lathe([[0.012, 0.05], [0.03, 0.04], [0.07, -0.02], [0.074, -0.03]], 14), 0x2b3038, metal, [x, 4.42, 0.225, -0.35]); P.add(ball(0.03, 8, 6), 0xffdf9a, lamp, [x, 4.40, 0.23]) }
    // short awning: scalloped, sagging a little between the ribs
    const n = Math.round(w / 0.36), l = w / n
    for (let i = 0; i < n; i++) { const col = s.aw[i % 2], ax = x0 + l * (i + 0.5), sag_ = 0.012 * ((i * 7) % 3); P.add(geom([-l / 2, 0.16, -0.21, l / 2, 0.16, -0.21, l / 2, -0.10, 0.17, -l / 2, -0.10, 0.17, 0, -0.012 - sag_, 0.0], [0, 0.82, 0.57, 0, 0.82, 0.57, 0, 0.82, 0.57, 0, 0.82, 0.57, 0, 0.82, 0.57], [3, 2, 4, 2, 1, 4, 1, 0, 4, 0, 3, 4]), col, cloth, [ax, 3.36, 0.30]); P.add(geom([-l / 2, 0.155, -0.21, l / 2, 0.155, -0.21, l / 2, -0.105, 0.17, -l / 2, -0.105, 0.17], [0, -0.82, -0.57, 0, -0.82, -0.57, 0, -0.82, -0.57, 0, -0.82, -0.57], [0, 1, 2, 0, 2, 3]), col, cloth, [ax, 3.36, 0.30])
      const v = [], nn = [], id = []; for (let k = 0; k <= 8; k++) { const u = k / 8, xx = (u - 0.5) * l; v.push(xx, 0, 0, xx, -0.10 - 0.075 * Math.sin(u * Math.PI), 0.012); nn.push(0, 0, 1, 0, 0, 1); if (k) id.push(k * 2 - 2, k * 2 - 1, k * 2 + 1, k * 2 - 2, k * 2 + 1, k * 2) } P.add(geom(v, nn, id), col, cloth, [ax, 3.262, 0.472]); P.add(geom(v, nn.map((q) => -q), id.map((_, j) => id[j - (j % 3) + [0, 2, 1][j % 3]])), col, cloth, [ax, 3.262, 0.470]) }
    P.add(cyl(0.016, 0.016, w, 6), 0x8a8f96, metal, [cx, 3.262, 0.466, 0, 0, Math.PI / 2]); P.add(cbox(w, 0.09, 0.09, 0.02), s.c2, paint, [cx, 3.545, 0.09]); for (const e of [x0 + 0.03, x1 - 0.03]) P.add(cyl(0.012, 0.012, 0.5, 5), 0x8a8f96, metal, [e, 3.12, 0.28, 1.05])
    B.obstacle(cx, 4.05, w, 1.1, 0.24); B.obstacle(cx, 3.3, w, 0.4, 0.5)
    // door in its recess
    const dx = (da + db) / 2, dz = -0.34; P.add(cbox(0.04, 3.0, 0.36, 0.01), s.c, paint, [da - 0.01, 1.6, -0.17]); P.add(cbox(0.04, 3.0, 0.36, 0.01), s.c, paint, [db + 0.01, 1.6, -0.17]); P.add(cbox(dw, 0.06, 0.5, 0.01), 0x8f8472, stone, [dx, 0.06, -0.12])
    for (const e of [da + 0.07, db - 0.07]) t(0.13, 2.4, 0.07, s.c2, e, 1.26, dz); t(dw, 0.16, 0.07, s.c2, dx, 2.40, dz); t(dw, 0.8, 0.06, s.c2, dx, 0.52, dz); t(dw - 0.36, 0.5, 0.03, s.c, dx, 0.52, dz + 0.04); t(dw, 0.09, 0.09, s.c, dx, 2.48, dz); t(dw, 0.1, 0.1, s.c, dx, 3.1, dz)
    P.add(caps(0.018, 0.3, 4, 8), 0xc79a4a, metal, [dx - s.door * 0.36, 1.25, dz + 0.085]); for (const k of [-0.14, 0.14]) P.add(cyl(0.01, 0.01, 0.06, 6), 0xc79a4a, metal, [dx - s.door * 0.36, 1.25 + k, dz + 0.05, Math.PI / 2]); P.add(cbox(dw - 0.1, 0.02, 0.4, 0.008), 0x5a4a3a, cloth, [dx, 0.10, 0.22])
    T.add('open', 0.34, 0.21, dx + 0.02, 1.72, dz + 0.05, { rz: s.door * 0.05 }); T.add('hours', 0.24, 0.29, dx + s.door * 0.2, 1.28, dz + 0.04)
    s.wa = wa; s.wb = wb; s.ww = ww; s.wc = wc; s.dx = dx
  }

  goodsPierogi(P, T, S[0], r); goodsKawa(P, T, S[1], r); goodsKwiaty(P, T, S[2], r)

  // projecting signs between the shops: a cheerful dumpling, a tulip
  const br = (x, y, z) => { P.add(tube([[x, y, 0.08], [x, y, z + 0.32]], 0.018, 4, 6), 0x2b3038, metal); P.add(tube([[x, y - 0.42, 0.08], [x, y - 0.3, z * 0.5], [x, y - 0.02, z + 0.05]], 0.012, 12, 5), 0x2b3038, metal); P.add(torus(0.06, 0.01, 5, 14), 0x2b3038, metal, [x, y - 0.12, 0.2, 0, Math.PI / 2, 0]) }
  { const x = -3.05, y = 3.05, z = 0.62; br(x, y + 0.42, z); for (const d of [-0.18, 0.18]) P.add(cyl(0.008, 0.008, 0.16, 5), 0x2b3038, metal, [x, y + 0.33, z + d]); P.add(ball(0.3, 22, 16), 0xe2c892, [0.45, 0, 0, 0.25], [x, y + 0.03, z, 0, Math.PI / 2, 0, [1, 0.72, 0.42]]); for (let i = 0; i <= 16; i++) { const a = -0.12 + (Math.PI + 0.24) * i / 16; P.add(ball(0.05, 8, 6), 0xd4b276, [0.45, 0, 0, 0.25], [x, y - 0.02 - Math.sin(a) * 0.20, z + Math.cos(a) * 0.30, 0, 0, 0, [0.55, 1, 1]]) }
    for (const s of [-1, 1]) { for (const e of [-0.09, 0.09]) { P.add(ball(0.03, 10, 8), 0x2a2140, glaze, [x + s * 0.12, y + 0.08, z + e, 0, 0, 0, [0.5, 1.3, 1]]); P.add(ball(0.03, 8, 6), 0xd9806a, cloth, [x + s * 0.108, y + 0.0, z + e * 1.9, 0, 0, 0, [0.3, 0.7, 1]]) } P.add(torus(0.055, 0.011, 5, 12, Math.PI), 0x2a2140, glaze, [x + s * 0.122, y + 0.015, z, 0, Math.PI / 2, Math.PI]) } B.obstacle(x, y, 0.4, 0.9, 0.95) }
  { const x = 8.66, y = 3.15, z = 0.55; br(x, y + 0.42, z); P.add(cyl(0.02, 0.02, 0.5, 6), 0x4f8f4a, leaf, [x, y - 0.12, z]); P.add(lathe([[0, 0], [0.12, 0.03], [0.17, 0.17], [0.13, 0.33], [0.06, 0.36]], 8), 0xc8324f, cloth, [x, y + 0.02, z]); for (let i = 0; i < 6; i++) P.add(ball(0.1, 10, 8), i % 2 ? 0xd8405f : 0xb82c48, cloth, [x + Math.cos(i * 1.047) * 0.11, y + 0.2, z + Math.sin(i * 1.047) * 0.11, 0, -i * 1.047, 0, [0.5, 1.75, 0.9]]); for (const s of [-1, 1]) P.add(ball(0.08, 10, 8), 0x4f8f4a, leaf, [x, y - 0.16, z + s * 0.12, s * 0.75, 0, 0, [0.3, 2.2, 0.7]]) }
  // street number, bell board, posters, a leaning broom
  T.add('no', 0.42, 0.42, -8.66, 2.55, 0.09); T.add('cat', 0.38, 0.5, -3.06, 1.62, 0.09, { rz: 0.05 }); T.add('gig', 0.44, 0.62, 8.68, 1.75, 0.09, { rz: -0.03 }); T.add('sticker', 0.13, 0.13, -2.9, 1.28, 0.088, { rz: 0.3 })
  P.add(cbox(0.24, 0.5, 0.05, 0.015), 0xb8995a, metal, [-8.68, 1.5, 0.09]); for (let i = 0; i < 6; i++) { P.add(cyl(0.012, 0.012, 0.02, 8), 0xe9e0cc, plastic, [-8.61, 1.68 - i * 0.07, 0.12, Math.PI / 2]); P.add(cbox(0.12, 0.035, 0.008, 0.002), 0xe9e0cc, plastic, [-8.71, 1.68 - i * 0.07, 0.117]) }
  P.add(cyl(0.013, 0.013, 1.3, 6), 0xb98a52, paint, [-3.62, 0.85, 0.22, -0.12, 0, 0.05]); P.add(cbox(0.3, 0.2, 0.06, 0.02), 0xc9a24a, cloth, [-3.59, 0.14, 0.31, -0.12, 0, 0.05])
  paneGlass(glass, group)
}

function goodsPierogi(P, T, s, r) {
  const g = 0.3, W = s.ww, I = inside
  // marble counter with trays, a copper pot, sausage garland, jars on shelves, the lady herself
  P.add(cbox(W, 0.07, 0.62, 0.02), 0xd8cfbe, I(0.25), [s.wc, 0.84, -0.42]); P.add(cbox(W, 0.1, 0.5, 0.02), 0x8a5a34, I(0.2), [s.wc, 1.12, -1.2])
  for (let i = 0; i < 4; i++) { const x = s.wa + 0.45 + i * (W - 0.9) / 3.0; if (i === 2) continue; tray(P, x, 0.9, -0.36, 0.72, 0.4); for (let j = 0; j < 3; j++) for (let k = 0; k < 6; k++) pierog(P, x - 0.29 + k * 0.115 + r.range(-0.01, 0.01), 0.915, -0.47 + j * 0.115, r.range(-0.4, 0.4), 1.05, g, r.pick([0xe8cf9c, 0xe2c48a, 0xedd8ac])); for (let k = 0; k < 4; k++) pierog(P, x - 0.18 + k * 0.12, 0.96, -0.40 + r.range(-0.02, 0.02), r.range(-1, 1), 1.05, g) }
  { const x = s.wa + 0.45 + 2 * (W - 0.9) / 3; P.add(lathe([[0, 0], [0.2, 0], [0.22, 0.02], [0.22, 0.24], [0.235, 0.25], [0.21, 0.25], [0.2, 0.2], [0, 0.2]], 24), 0xb8653a, [0.3, 0.6, 0.12, 0.3], [x, 0.88, -0.38]); for (const k of [-1, 1]) P.add(torus(0.05, 0.012, 6, 12), 0x8a4a2a, metal, [x + k * 0.25, 1.05, -0.38, 0, 0, 0]); for (let i = 0; i < 9; i++) pierog(P, x + Math.cos(i * 2.4) * 0.12, 1.09 + (i % 3) * 0.015, -0.38 + Math.sin(i * 2.4) * 0.12, i, 1.2, g); P.add(cyl(0.012, 0.012, 0.36, 6), 0xc9ced4, metal, [x + 0.1, 1.24, -0.34, 0.2, 0, -0.5]) }
  for (const y of [1.75, 2.18]) { P.add(cbox(W + 1.0, 0.045, 0.24, 0.01), 0x8a5a34, I(0.2), [s.wc + 0.4, y, -1.58]); for (let i = 0; i < 14; i++) { const x = s.wa + 0.1 + i * (W + 0.7) / 14; (i * 3 + (y > 2 ? 1 : 0)) % 5 === 4 ? loaf(P, x, y + 0.02, -1.56, 0.2, 0xb9753a, 1.25) : jar(P, x, y + 0.022, -1.56, r.pick([0x8fa83a, 0xb8402f, 0xd98a2f, 0x9a2f4a, 0xc9b45a]), r.pick([0xc9a24a, 0xb8402f, 0xe6d8bc]), 1.7) } }
  P.add(tube([[s.wa, 3.02, -0.3], [s.wa + W * 0.25, 2.86, -0.3], [s.wa + W * 0.5, 2.98, -0.3], [s.wa + W * 0.75, 2.85, -0.3], [s.wb, 3.02, -0.3]], 0.008, 30, 5), 0xc9b08a, cloth); for (let i = 0; i < 15; i++) { const x = s.wa + 0.15 + i * (W - 0.3) / 14, y = 2.93 - 0.06 * Math.abs(Math.sin(i / 14 * Math.PI * 2)); if (i % 4 === 3) { for (let k = 0; k < 4; k++) P.add(ball(0.035, 8, 6), 0xe6dcc6, I(0.3), [x + (k % 2 ? 0.02 : -0.02), y - 0.07 - k * 0.045, -0.3]) } else P.add(caps(0.024, 0.17, 4, 8), i % 2 ? 0x9a3a28 : 0xb8553a, I(0.25, 0.4), [x, y - 0.13, -0.3, 0, 0, r.range(-0.12, 0.12)]) }
  vendor(P, s.wc - 0.25, 1.05, -1.0, { skin: 0xe6b48c, body: 0xd9d4c4, hair: 0x9a9aa8, scarf: 0xb8402f, apron: 0xb8402f }); lampS(P, s.wc - 0.9, 2.95, -0.85, 0xb8402f); lampS(P, s.wc + 0.9, 2.95, -0.85, 0xb8402f)
  T.add('menuA', 0.52, 0.77, s.x1 - 0.72, 2.05, -1.68, { glow: 1.25 })
}
function goodsKawa(P, T, s, r) {
  const W = s.ww, I = inside
  P.add(cbox(W, 0.07, 0.62, 0.02), 0x5a3a26, I(0.2), [s.wc, 0.84, -0.42])
  // cake stands with a dome, croissants, cups piled far too high
  const x1 = s.wa + 0.42; P.add(lathe([[0, 0], [0.1, 0], [0.11, 0.015], [0.02, 0.04], [0.02, 0.13], [0.2, 0.15], [0.21, 0.165], [0, 0.165]], 22), 0xe9e0cc, I(0.3, 0.3), [x1, 0.88, -0.38]); P.add(cyl(0.155, 0.16, 0.14, 26), 0x5a2f1e, I(0.25, 0.4), [x1, 1.115, -0.38]); P.add(cyl(0.16, 0.16, 0.035, 26), 0xe8a9b4, I(0.3, 0.4), [x1, 1.195, -0.38]); for (let i = 0; i < 9; i++) { P.add(ball(0.022, 8, 6), 0xc22f3a, I(0.3, 0.3), [x1 + Math.cos(i * 0.698) * 0.125, 1.225, -0.38 + Math.sin(i * 0.698) * 0.125]); P.add(ball(0.026, 7, 5), 0xf0dcd4, I(0.3), [x1 + Math.cos(i * 0.698 + 0.35) * 0.13, 1.215, -0.38 + Math.sin(i * 0.698 + 0.35) * 0.13, 0, 0, 0, [1, 0.6, 1]]) }
  const x2 = s.wc; tray(P, x2, 0.9, -0.36, 0.7, 0.4, 0xc9ced4); for (let i = 0; i < 8; i++) { const x = x2 - 0.25 + (i % 4) * 0.165, z = -0.45 + Math.floor(i / 4) * 0.17; for (let k = 0; k < 5; k++) { const a = -1.0 + k * 0.5; P.add(ball(0.034 - Math.abs(k - 2) * 0.007, 8, 6), k % 2 ? 0xc9813a : 0xb56a2a, I(0.3, 0.5), [x + Math.sin(a) * 0.06, 0.935, z + Math.cos(a) * 0.05, 0, a, 0, [0.95, 0.9, 1.3]]) } }
  const x3 = s.wb - 0.42; [[-0.15, 0], [0, 0], [0.15, 0], [-0.075, 1], [0.075, 1], [0, 2], [0.012, 3], [-0.008, 4], [0.02, 5]].forEach(([dx, k], i) => cup(P, x3 + dx, 0.88 + k * 0.098, -0.36, [0xe9e0cc, 0x3f8f8a, 0xe0a93a, 0xd0604a][i % 4], 1.5))
  // the machine, shelves of beans
  P.add(cbox(1.15, 0.5, 0.42, 0.06), 0xb23a2c, [0.25, 0.3, 0.2, 0.1], [s.wc + 0.1, 1.45, -1.32]); P.add(cbox(1.18, 0.06, 0.46, 0.02), 0xcfd4d8, [0.25, 0.7, 0.15, 0.1], [s.wc + 0.1, 1.72, -1.32]); P.add(cbox(1.0, 0.05, 0.3, 0.02), 0x9aa0a6, metal, [s.wc + 0.1, 1.21, -1.1]); for (const k of [-0.28, 0.28]) { P.add(cyl(0.05, 0.05, 0.07, 12), 0xcfd4d8, metal, [s.wc + 0.1 + k, 1.42, -1.07]); P.add(caps(0.014, 0.12, 3, 6), 0x2b2320, plastic, [s.wc + 0.1 + k, 1.41, -0.98, Math.PI / 2 - 0.2]); cup(P, s.wc + 0.1 + k, 1.235, -1.07, 0xe9e0cc, 1.2) } P.add(cyl(0.07, 0.07, 0.02, 16), 0xe9e0cc, I(0.3), [s.wc + 0.1, 1.56, -1.1, Math.PI / 2]); for (let i = 0; i < 6; i++) cup(P, s.wc - 0.38 + i * 0.18, 1.75, -1.32, 0xe9e0cc, 1.4); P.add(ball(0.09, 12, 8), 0xc79a4a, metal, [s.wc + 0.1, 1.8, -1.32]); P.add(cbox(W + 0.6, 1.0, 0.5, 0.02), 0x5a3a26, I(0.2), [s.wc, 0.68, -1.38])
  for (const y of [2.1, 2.5]) { P.add(cbox(W + 0.7, 0.045, 0.22, 0.01), 0x6a442a, I(0.2), [s.wc - 0.2, y, -1.6]); for (let i = 0; i < 12; i++) { const x = s.wa - 0.35 + i * (W + 0.5) / 12; if (i % 4 === 1) pottedPlant(P, r, x, y + 0.02, -1.58, 0.8, 0xe9e0cc, 2, I(0.3)); else { P.add(cbox(0.17, 0.26, 0.11, 0.02), r.pick([0x6a3a26, 0xb8402f, 0x2f6f74, 0xc9a24a]), I(0.3), [x, y + 0.155, -1.58, 0, r.range(-0.2, 0.2), 0]); P.add(cbox(0.1, 0.09, 0.012, 0.004), 0xe9e0cc, I(0.3), [x, y + 0.15, -1.52]) } } }
  T.add('gold', 0.84, 0.28, s.wc, 2.42, -0.05, { glow: 1.2 }); T.add('menuB', 0.48, 0.71, s.x0 + 0.62, 1.95, -1.68, { glow: 1.25 }); for (const k of [-0.75, 0, 0.75]) lampS(P, s.wc + k, 2.9, -0.7, 0x2f6f74)
  vendor(P, s.wa + 0.25, 1.0, -0.98, { skin: 0xb9794e, body: 0x2b3038, hair: 0x2a1c18, apron: 0x33706f, sleepy: true })
}
function goodsKwiaty(P, T, s, r) {
  const W = s.ww, I = inside
  for (let k = 0; k < 3; k++) { P.add(cbox(W, 0.05, 0.34, 0.012), 0x8f7a5a, I(0.2), [s.wc, 0.84 + k * 0.34, -0.3 - k * 0.36]); for (let i = 0; i < 7; i++) { const x = s.wa + 0.2 + i * (W - 0.4) / 6; (i + k) % 3 === 1 ? bucket(P, r, x, 0.86 + k * 0.34, -0.3 - k * 0.36, ['tulip', 'ball', 'sun'][(i + k * 2) % 3], [[0xd8324f, 0xe8607f, 0xe9d8c8], [0xe8a0b8, 0xc84a9a, 0xe9e0d0], [0xe8b02f]][(i + k * 2) % 3], 1.0) : pottedPlant(P, r, x, 0.86 + k * 0.34, -0.3 - k * 0.36, 1.05, r.pick([0xb5623f, 0xe9e0cc, 0x3f8f8a, 0xc9963a]), [0, 1, 2, 0][(i * 3 + k) % 4], I(0.25)) } }
  for (let i = 0; i < 4; i++) { const x = s.wa + 0.35 + i * (W - 0.7) / 3, y = 2.5 + (i % 2) * 0.15; for (const q of [-0.09, 0.09]) P.add(cyl(0.004, 0.004, 0.5, 4), 0x9a8a6a, cloth, [x + q * 0.6, y + 0.33, -0.45, 0, 0, -q * 1.8]); P.add(ball(0.12, 14, 8), 0xe9e0cc, I(0.25), [x, y, -0.45, 0, 0, 0, [1, 0.7, 1]]); blooms(P, r, x, y + 0.03, -0.45, 0.11, 0.11, 12, i % 2 ? 6 : 0); ivy(P, r, x, y + 0.03, -0.34, 0.12, 5, 0.5) }
  T.add('menuC', 0.5, 0.74, s.x1 - 0.72, 2.0, -1.68, { glow: 1.25 }); lampS(P, s.wc - 0.6, 3.0, -0.95, 0x4f8f5a); lampS(P, s.wc + 0.7, 3.0, -0.95, 0x4f8f5a)
  // buckets out on the pavement, against the wall
  for (let i = 0; i < 6; i++) bucket(P, r, s.wa + 0.15 + i * (W - 0.3) / 5, 0.0, 0.29, ['sun', 'tulip', 'ball', 'tulip', 'ball', 'sun'][i], [[0xe8b02f], [0xd8324f, 0xe8607f], [0xe9e0d0, 0xe8a0b8], [0xe8b02f, 0xe07a2f], [0x7a5bc4, 0xa88ae0], [0xe8b02f]][i], 1.12)
  for (const x of [s.wa - 0.02, s.wb + 0.05]) ivy(P, r, x, 3.1, 0.16, 0.1, 5, 1.7)
}
function lampS(P, x, y, z, c) { P.add(cyl(0.006, 0.006, 0.6, 5), 0x2b3038, metal, [x, y + 0.25, z]); P.add(lathe([[0.02, 0.1], [0.05, 0.09], [0.15, 0.0], [0.155, -0.015]], 18), c, [0.4, 0, 0.35, 0.1], [x, y - 0.06, z]); P.add(ball(0.055, 12, 8), 0xffdf9a, lamp, [x, y - 0.08, z]) }
/** Shopkeeper, waist up, big head. */
export function vendor(P, x, y, z, o) {
  const I = inside(0.28), a = (g, c, t) => P.add(g, c, I, t)
  a(caps(0.2, 0.34, 6, 16), o.body, [x, y + 0.12, z, 0, 0, 0, [1.1, 1, 0.85]]); a(cbox(0.3, 0.42, 0.05, 0.02), o.apron, [x, y + 0.08, z + 0.165]); a(ball(0.19, 20, 14), o.skin, [x, y + 0.62, z]); a(ball(0.2, 18, 12), o.hair, [x, y + 0.67, z - 0.035]); if (o.scarf) { a(new THREE.SphereGeometry(0.208, 20, 12, 0, 7, 0, 1.15), o.scarf, [x, y + 0.65, z - 0.02, -0.28]); a(ball(0.05, 8, 6), o.scarf, [x, y + 0.45, z + 0.14]) } else a(ball(0.09, 10, 8), o.hair, [x, y + 0.9, z - 0.05])
  for (const k of [-1, 1]) { a(caps(0.055, 0.3, 4, 10), o.body, [x + k * 0.24, y + 0.18, z + 0.1, -0.8, 0, k * 0.35]); a(ball(0.055, 10, 8), o.skin, [x + k * 0.2, y + 0.06, z + 0.26]); if (o.sleepy) a(caps(0.008, 0.045, 3, 6), 0x2a2140, [x + k * 0.07, y + 0.62, z + 0.182, 0, 0, Math.PI / 2]); else a(ball(0.021, 8, 6), 0x2a2140, [x + k * 0.07, y + 0.64, z + 0.178, 0, 0, 0, [0.9, 1.4, 0.5]]); a(ball(0.03, 8, 6), 0xd9806a, [x + k * 0.115, y + 0.57, z + 0.15, 0, 0, 0, [1, 0.6, 0.4]]) }
  a(ball(0.028, 8, 6), o.skin, [x, y + 0.6, z + 0.195]); a(torus(0.045, 0.009, 5, 10, Math.PI), 0x2a2140, [x, y + 0.555, z + 0.178, 0, 0, Math.PI])
}
