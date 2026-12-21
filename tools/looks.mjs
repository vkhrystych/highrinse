// Beauty shots of both jobs from fixed cameras: node tools/looks.mjs [prefix] [names,comma]  -> shots/<prefix>-<name>.png
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const [prefix = 'look', only] = process.argv.slice(2), base = process.env.BASE || 'http://localhost:5240'
const hang = (y, yaw, pitch, clean = '') => `const g=app.game;g.hang(1,${y});${clean}app.step(30);g.free=true;app.keys.add('KeyC');g.cam.yaw=${yaw};g.cam.pitch=${pitch};g.cam.snap=true;app.step(12)`
const cam = (p, t, fov = 50) => `const g=app.game;app.step(20);const u=g.cam.update.bind(g.cam);g.cam.update=()=>{const c=app.camera;c.position.set(${p});c.lookAt(${t});c.fov=${fov};c.updateProjectionMatrix();g.pl.ch.root.visible=true};app.step(3)`
const half = `for(const c of g.mask.cells)if(c.strip===0||c.y>g.pl.pos.y+2)g.mask.finishCell(c.i);`
const S = {
  roof: [0, `const g=app.game;g.cam.yaw=.5;g.cam.pitch=-.2;g.cam.snap=true;app.step(20)`], roofedge: [0, `const g=app.game;g.pl.place(1,g.b.H,-1.2,0);g.cam.yaw=.25;g.cam.pitch=-.5;g.cam.snap=true;app.step(30)`],
  wall: [0, hang(32, 'Math.PI-.1', '-.15', half)], down: [0, hang(38, '2.4', '-1.0', half)], out: [0, hang(38, '.5', '-.25')],
  street: [0, cam('9,2.2,15', '-3,7,0', 55)], hero: [0, cam('26,30,44', '0,24,0', 45)],
  face: [0, `const g=app.game;app.step(20);const q=g.pl.pos;` + cam('q.x+.9,q.y+.75,q.z+2.1', 'q.x,q.y+.35,q.z', 40).replace('const g=app.game;app.step(20);', '')],
  roof2: [1, `const g=app.game;g.cam.yaw=.5;g.cam.pitch=-.2;g.cam.snap=true;app.step(20)`], wall2: [1, hang(50, 'Math.PI-.1', '-.15', half)], down2: [1, hang(60, '2.4', '-1.0', half)], out2: [1, hang(60, '-.6', '-.2')],
  menu: [0, `app.toMenu();app.step(60)`], menu2: [1, `app.toMenu();app.step(60)`],
  people: [0, cam('-7,1.7,10.5', '-1,1.5,7.5', 45)], traffic: [0, cam('10,3.2,20', '-14,1,11', 50)],
  shop: [0, cam('0,2.4,8', '0,2.3,0', 55)], window: [0, `app.game.mask.cells.forEach((c,i)=>i%2&&app.game.mask.finishCell(c.i));` + cam('1.5,30,5', '-1,29.4,0', 55)], skyline: [0, cam('20,70,30', '-60,15,160', 50)],
  climber: [0, `const g=app.game;g.hang(1,30);app.step(30);const q=g.pl.pos;` + cam('q.x+1.6,q.y+.5,q.z+2.2', 'q.x,q.y+.1,q.z', 45).replace('const g=app.game;app.step(20);', '')],
  props: [0, cam('5,50.6,-1.5', '-3,48.8,-9', 60)], props2: [1, cam('6,76.6,-1.5', '-3,74.8,-10', 60)],
  hero2: [1, `app.game.mask.cells.forEach(c=>app.game.mask.finishCell(c.i));` + cam('34,40,62', '0,36,0', 48)], street2: [1, cam('-10,2.2,16', '4,8,0', 55)],
}
const names = Object.keys(S).filter((k) => !only || only.split(',').includes(k))
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
await Promise.all([0, 1, 2].map(async () => { while (names.length) {
  const n = names.shift(), [l, js] = S[n], p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => console.log(n, 'ERR', e.message)); p.on('console', (m) => (m.type() === 'error' || /THREE|shader/i.test(m.text())) && console.log(n, m.text().slice(0, 400)))
  await p.goto(`${base}/?manual&lang=en&l=${l}&q=1`); await p.waitForFunction('window.ready'); await p.evaluate('app.save.settings.gfx="high";app.applySettings();app.start()'); await p.waitForTimeout(700)
  await p.evaluate(`(()=>{${js}})()`).catch((e) => console.log(n, e.message.split('\n')[0])); await p.addStyleTag({ content: '#ui,.hud,.toasts{opacity:0!important}' }); await p.screenshot({ path: `shots/${prefix}-${n}.png` }); await p.close()
} }))
await b.close()
