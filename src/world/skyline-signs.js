import * as THREE from 'three'

// One 2048 atlas with every painted sign, billboard and mural in town. All brands are invented.
const S = 2048
const F = (w, px, fam = '"Unbounded Variable", "Arial Black", sans-serif') => `${w} ${px}px ${fam}`

const BIG = [ // 512 x 256 billboards
  ['#e8c86a', (g) => { txt(g, 'NOODLE', 330, 92, 66, '#8c2f22'); txt(g, '& SONS', 330, 160, 54, '#8c2f22'); txt(g, 'since lunch', 330, 212, 26, '#5a3a28'); disc(g, 110, 150, 78, '#b8452f'); disc(g, 110, 138, 66, '#f3dfa8'); g.strokeStyle = '#d99a3a'; g.lineWidth = 7; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(80 + i * 10, 132, 24 + i * 3, i, i + 4); g.stroke() } stick(g, 90, 110, 200, 10, '#5a3022'); stick(g, 104, 116, 222, 26, '#5a3022') }],
  ['#2f6f74', (g) => { txt(g, 'GRAVI-TEA', 316, 100, 52, '#f4e6c4'); txt(g, 'keeps you grounded', 316, 160, 28, '#e7b45c'); cup(g, 92, 140) }],
  ['#d8623e', (g) => { txt(g, 'TALL ORDER', 256, 88, 60, '#fbeccb'); txt(g, 'BURGERS', 160, 170, 48, '#fbeccb'); burger(g, 400, 170) }],
  ['#f0e2c4', (g) => { txt(g, 'OOPS!', 170, 100, 78, '#c23f35'); txt(g, 'INSURANCE', 170, 168, 38, '#2d3c55'); txt(g, 'we saw it coming', 170, 214, 25, '#2d3c55'); g.save(); g.translate(410, 140); g.rotate(0.5); g.fillStyle = '#e2a93d'; g.fillRect(-52, -14, 104, 28); g.fillStyle = '#2d3c55'; g.fillRect(-52, -4, 104, 8); g.restore(); banana(g, 410, 190) }],
  ['#27405e', (g) => { txt(g, 'CLOUD NEIN', 256, 110, 56, '#f2ead6'); txt(g, 'umbrellas for optimists', 256, 176, 28, '#e8b85a'); umbrella(g, 446, 60, 40, '#d8623e'); umbrella(g, 64, 64, 34, '#e8b85a') }],
  ['#e9b7a0', (g) => { txt(g, 'SOCK', 170, 104, 74, '#5c2b45'); txt(g, 'OPERA', 170, 178, 66, '#5c2b45'); sock(g, 380, 60, '#3f7f7c'); sock(g, 440, 80, '#c8473a') }],
  ['#f4d9a0', (g) => { duck(g, 116, 150, 1.25); txt(g, 'BUBBLA', 340, 110, 62, '#23606e'); txt(g, 'soap with opinions', 340, 172, 27, '#23606e') }],
  ['#3b3a40', (g) => { txt(g, 'YOUR AD', 256, 96, 64, '#f2ead6'); txt(g, '40 m HIGH', 256, 166, 52, '#e8b85a'); txt(g, '(bring a rope)', 256, 220, 26, '#a9a294') }],
  ['#7fae9c', (g) => { txt(g, 'PIGEON AIR', 300, 104, 48, '#fbf0d6'); txt(g, 'always lands on something', 300, 162, 24, '#24433e'); pigeon(g, 76, 150) }],
  ['#b43f36', (g) => { txt(g, 'KNOT TODAY', 256, 98, 56, '#fbeccb'); txt(g, 'rope supplies', 256, 158, 34, '#f0c070'); g.strokeStyle = '#f0c070'; g.lineWidth = 9; g.beginPath(); for (let x = 20; x < 492; x += 4) g.lineTo(x, 212 + Math.sin(x * 0.05) * 12); g.stroke() }],
  ['#e6ddc8', (g) => { txt(g, 'OPEN WIDE', 320, 104, 50, '#2b5d73'); txt(g, 'dentist, 4th floor', 320, 164, 28, '#2b5d73'); g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(50, 80); g.bezierCurveTo(60, 40, 90, 60, 100, 66); g.bezierCurveTo(120, 50, 150, 50, 152, 90); g.bezierCurveTo(150, 150, 136, 210, 124, 210); g.bezierCurveTo(112, 206, 110, 160, 100, 160); g.bezierCurveTo(90, 160, 90, 206, 78, 210); g.bezierCurveTo(60, 206, 50, 140, 50, 80); g.fill(); g.strokeStyle = '#2b5d73'; g.lineWidth = 6; g.stroke() }],
  ['#47586b', (g) => { txt(g, 'MOSTLY', 170, 90, 52, '#f2ead6'); txt(g, 'FRESH FISH', 200, 156, 46, '#f2ead6'); fish(g, 420, 150, '#e39a55'); txt(g, 'ask about mostly', 190, 212, 24, '#e39a55') }],
  ['#d9c9a4', (g) => { txt(g, 'SEND SNACKS', 256, 140, 60, '#a83a2c') }],
  ['#4c7a52', (g) => { txt(g, 'LOST:', 256, 80, 50, '#f4e6c4'); txt(g, 'ONE SQUEEGEE', 256, 148, 46, '#f4e6c4'); txt(g, 'answers to Steve', 256, 206, 28, '#e9c06a') }],
  ['#f2efe4', (g) => { g.fillStyle = '#c23f35'; g.fillRect(0, 0, 512, 34); g.fillRect(0, 222, 512, 34); txt(g, 'YOU MISSED A SPOT', 256, 134, 41, '#23344e') }],
  ['#cf8f3c', (g) => { txt(g, 'SOFA SO GOOD', 256, 84, 46, '#3a2620'); g.fillStyle = '#3f7f7c'; rr(g, 120, 130, 272, 74, 22); rr(g, 96, 150, 50, 66, 16); rr(g, 366, 150, 50, 66, 16) }],
]
const SMALL = [ // 512 x 128 shop signs
  ['BAKERY', '#8a4a2c', '#f6e3b8'], ['KEYS & CHEESE', '#d9a441', '#3a2c24'], ['BOOKS', '#244a4c', '#ecd9a8'], ['CAFÉ GRAVITY', '#e9dcc0', '#7a3326'], ['HARDLY WARE', '#b5472f', '#f4e6c8'], ['WOOL & CO', '#7d9a86', '#fbf0d8'],
  ['THE BARBER', '#23344e', '#f1e2c2'], ['FLORIST', '#d8958a', '#54262c'], ['VINYL', '#2c2a2e', '#e8a94c'], ['PASTA LA VISTA', '#dcc489', '#9c3426'], ['TAILOR', '#4b3448', '#edd9b2'], ['LAUNDRY', '#cfe0dc', '#2b5d73'],
  ['HOTEL ALTITUDE', '#7c2c2a', '#f2cf87'], ['CINEMA', '#a8322c', '#fbe6b4'], ['GRAND CAFÉ', '#1f3b36', '#e9c98a'], ['CLOCKS (LATE)', '#e4d6b6', '#39322e'],
]
function txt(g, s, x, y, px, col, w = 800) { g.font = F(w, px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; const m = g.measureText(s).width, max = 2 * Math.min(x, 512 - x) - 24; g.save(); g.translate(x, y); if (m > max) g.scale(max / m, max / m); g.fillText(s, 0, 0); g.restore() }
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
const stick = (g, x, y, X, Y, c) => { g.strokeStyle = c; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke() }
const cup = (g, x, y) => { g.fillStyle = '#f4e6c4'; rr(g, x - 46, y - 20, 92, 76, 20); g.strokeStyle = '#f4e6c4'; g.lineWidth = 11; g.beginPath(); g.arc(x + 50, y + 12, 20, -1.5, 1.5); g.stroke(); g.lineWidth = 6; for (const d of [-20, 4, 28]) { g.beginPath(); g.moveTo(x + d, y - 34); g.bezierCurveTo(x + d - 16, y - 54, x + d + 16, y - 66, x + d, y - 88); g.stroke() } }
const burger = (g, x, y) => { g.fillStyle = '#e8a94c'; g.beginPath(); g.arc(x, y - 34, 62, Math.PI, 0); g.fill(); g.fillStyle = '#6d9a4a'; rr(g, x - 68, y - 34, 136, 14, 7); g.fillStyle = '#5a2f20'; rr(g, x - 62, y - 20, 124, 24, 9); g.fillStyle = '#f0c95a'; rr(g, x - 66, y - 24, 132, 8, 3); g.fillStyle = '#e8a94c'; rr(g, x - 62, y + 5, 124, 24, 10) }
const banana = (g, x, y) => { g.fillStyle = '#f0c437'; g.beginPath(); g.moveTo(x - 60, y - 6); g.quadraticCurveTo(x, y + 40, x + 60, y - 10); g.quadraticCurveTo(x, y + 14, x - 60, y - 6); g.fill() }
const umbrella = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); g.strokeStyle = '#f2ead6'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + r); g.arc(x + 7, y + r, 7, Math.PI, 0, true); g.stroke() }
const sock = (g, x, y, c) => { g.fillStyle = c; rr(g, x - 20, y, 40, 90, 10); rr(g, x - 20, y + 66, 74, 40, 20); g.fillStyle = '#fff3d6'; g.fillRect(x - 20, y + 6, 40, 12) }
const duck = (g, x, y, s) => { disc(g, x, y + 10, 52 * s, '#eeb52e'); disc(g, x + 30 * s, y - 50 * s, 32 * s, '#eeb52e'); g.fillStyle = '#e2702c'; rr(g, x + 54 * s, y - 52 * s, 30 * s, 14 * s, 6); disc(g, x + 38 * s, y - 58 * s, 5 * s, '#2a2024') }
const pigeon = (g, x, y) => { g.fillStyle = '#5b6b80'; g.beginPath(); g.ellipse(x, y, 56, 34, -0.2, 0, 7); g.fill(); disc(g, x + 46, y - 34, 20, '#4f7a72'); g.fillStyle = '#e2a93d'; rr(g, x + 62, y - 38, 20, 8, 4); disc(g, x + 51, y - 38, 4, '#221c22'); g.fillStyle = '#c23f35'; rr(g, x + 24, y - 60, 42, 9, 4); rr(g, x + 34, y - 76, 24, 18, 5) }
const fish = (g, x, y, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 62, 32, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 50, y); g.lineTo(x + 86, y - 30); g.lineTo(x + 86, y + 30); g.fill(); disc(g, x - 34, y - 8, 6, '#221c22') }

export const CELL = { big: BIG.length, small: SMALL.length }
/** uv rectangles [x, y, w, h] in the atlas, y up */
const rect = (x, y, w, h) => [(x + 2) / S, 1 - (y + h - 2) / S, (w - 4) / S, (h - 4) / S]
export const bigUV = (i) => rect((i % 4) * 512, Math.floor(i / 4) * 256, 512, 256)
export const smallUV = (i) => rect((i % 4) * 512, 1024 + Math.floor(i / 4) * 128, 512, 128)
export const artUV = (i) => rect(i * 256, 1536, 256, 512)     // tall murals and ghost signs
export const clockUV = rect(1792, 1536, 256, 256)
export const CHESS = rect(1792, 1792, 256, 256)
export const ARTS = 7

const TALL = [
  (g) => { bg(g, '#2f6f74'); for (let i = 0; i < 6; i++) disc(g, 128, 430 - i * 62, 60 - i * 6, i % 2 ? '#e8b85a' : '#d8623e'); disc(g, 128, 84, 26, '#f4e6c4') },
  (g) => { bg(g, '#dca35a'); g.fillStyle = '#b1452f'; for (let i = 0; i < 9; i++) { g.save(); g.translate(128, 300); g.rotate(i * 0.7); g.beginPath(); g.ellipse(0, -90, 26, 86, 0, 0, 7); g.fill(); g.restore() } disc(g, 128, 300, 36, '#f6e3b8'); g.fillStyle = '#3c6a4a'; g.fillRect(120, 380, 16, 132) },
  (g) => { bg(g, '#e7d3ad'); g.fillStyle = '#7a3528'; g.save(); g.translate(128, 256); g.rotate(-Math.PI / 2); g.font = F(800, 78); g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(0.86, 1); g.fillText('LADDERS', 0, -34); g.font = F(700, 34); g.fillText('up to a point', 0, 40); g.restore() },
  (g) => { bg(g, '#34526b'); g.fillStyle = '#e9d8b4'; g.beginPath(); g.ellipse(128, 330, 70, 120, 0, 0, 7); g.fill(); disc(g, 128, 180, 62, '#e9d8b4'); g.beginPath(); g.moveTo(72, 160); g.lineTo(78, 84); g.lineTo(116, 126); g.fill(); g.beginPath(); g.moveTo(184, 160); g.lineTo(178, 84); g.lineTo(140, 126); g.fill(); disc(g, 106, 176, 9, '#2a2433'); disc(g, 150, 176, 9, '#2a2433'); g.fillStyle = '#d8623e'; disc(g, 128, 200, 8, '#d8623e'); g.strokeStyle = '#e9d8b4'; g.lineWidth = 20; g.beginPath(); g.moveTo(190, 420); g.bezierCurveTo(260, 380, 180, 300, 232, 260); g.stroke() },
  (g) => { bg(g, '#b9563c'); g.fillStyle = 'rgba(245,228,190,.85)'; g.font = F(800, 54); g.textAlign = 'center'; ['MILK', 'MILK', 'MILK', 'more', 'MILK'].forEach((s, i) => g.fillText(s, 128, 100 + i * 84)) },
  (g) => { bg(g, '#e3b7a2'); for (let i = 0; i < 26; i++) { const a = (i * 97) % 256, b = (i * 173) % 512; g.fillStyle = ['#2f6f74', '#d8623e', '#e8b85a', '#fbf0d8'][i % 4]; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 60, b + 26); g.lineTo(a + 12, b + 70); g.fill() } },
  (g) => { bg(g, '#23344e'); g.fillStyle = '#f2cf87'; g.font = F(800, 74); g.textAlign = 'center'; [...'HOTEL'].forEach((s, i) => g.fillText(s, 128, 108 + i * 88)) },
]
const bg = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, 256, 512); g.globalAlpha = 0.12; for (let i = 0; i < 40; i++) disc(g, (i * 71) % 256, (i * 137) % 512, 20 + (i * 13) % 40, i % 2 ? '#fff' : '#201828'); g.globalAlpha = 1 }

export function signAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')
  const paint = () => {
    const at = (x, y, w, h, f) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore() }
    BIG.forEach(([b, d], i) => at((i % 4) * 512, Math.floor(i / 4) * 256, 512, 256, () => { g.fillStyle = b; g.fillRect(0, 0, 512, 256); d(g); g.strokeStyle = 'rgba(40,25,30,.35)'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246) }))
    SMALL.forEach(([s, b, f], i) => at((i % 4) * 512, 1024 + Math.floor(i / 4) * 128, 512, 128, () => { g.fillStyle = b; g.fillRect(0, 0, 512, 128); g.strokeStyle = f; g.lineWidth = 4; g.strokeRect(12, 12, 488, 104); txt(g, s, 256, 68, 58, f) }))
    TALL.forEach((d, i) => at(i * 256, 1536, 256, 512, () => d(g)))
    at(1792, 1536, 256, 256, () => { g.fillStyle = '#efe4c8'; g.fillRect(0, 0, 256, 256); disc(g, 128, 128, 122, '#3a3230'); disc(g, 128, 128, 112, '#f4ebd2'); g.fillStyle = '#3a3230'; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillRect(-5, -104, 10, i % 3 ? 16 : 28); g.restore() } g.lineCap = 'round'; g.strokeStyle = '#3a3230'; g.lineWidth = 13; g.beginPath(); g.moveTo(128, 128); g.lineTo(84, 92); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(172, 54); g.stroke(); disc(g, 128, 128, 11, '#b8452f') })
    at(1792, 1792, 256, 256, () => { for (let i = 0; i < 64; i++) { g.fillStyle = (i + (i >> 3)) % 2 ? '#4a3a34' : '#e6d8b8'; g.fillRect((i % 8) * 32, (i >> 3) * 32, 32, 32) } })
  }
  paint()
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  // web font may arrive later than the first frame
  document.fonts?.load?.(F(800, 50)).then(() => { paint(); tex.needsUpdate = true }).catch(() => {})
  return { tex }
}
