// Real-time check through genuine DOM events: menu click, pointer lock, keys, pause, knot by mouse, fps.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto((process.env.BASE || 'http://localhost:5240') + '/?lang=ru'); await p.waitForFunction('window.ready'); await p.waitForTimeout(800)
await p.click('.go'); await p.waitForFunction('app.state==="play"'); await p.waitForTimeout(700)
const S = () => p.evaluate(() => ({ st: app.state, lock: app.locked, x: +app.game.pl.pos.x.toFixed(2), z: +app.game.pl.pos.z.toFixed(2), yaw: +app.game.cam.yaw.toFixed(2), audio: app.audio.ctx.state }))
console.log('start', await S())
await p.mouse.move(700, 400); await p.mouse.move(760, 410); await p.keyboard.down('KeyW'); await p.waitForTimeout(500); await p.keyboard.up('KeyW'); console.log('walked', await S())
await p.evaluate(() => { const g = app.game; g.hasRopes = true; g.pl.place(-6.6, g.b.H, -5.3, 3); }); await p.waitForTimeout(200); await p.keyboard.press('KeyE'); await p.waitForTimeout(400); console.log('knot', await S())
const box = await p.locator('.knot canvas').boundingBox(), at = async (i) => { const [x, y] = await p.evaluate((i) => app.knot.px(Math.min(app.knot.P.length - 1, i), true), i); return [box.x + x / 900 * box.width, box.y + y / 560 * box.height] }
await p.mouse.move(...await at(6)); await p.mouse.down(); for (let i = 8; i < 424; i += 4) { await p.mouse.move(...await at(i)); await p.waitForTimeout(17) } await p.mouse.up(); await p.waitForTimeout(150)
console.log('phase', await p.evaluate('[app.knot.phase,app.knot.i,app.knot.traceQ()]'))
await p.mouse.down(); await p.waitForFunction('app.knot.pull>.76'); await p.mouse.up(); await p.waitForTimeout(700)
const c = [box.x + 690 / 900 * box.width, box.y + box.height / 2], R = 190 / 900 * box.width; await p.mouse.move(c[0] + R, c[1]); await p.mouse.down(); for (let a = 0; a < 13.2; a += 0.3) { await p.mouse.move(c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R); await p.waitForTimeout(12) } await p.mouse.up(); await p.waitForTimeout(200)
console.log('result', await p.evaluate('[app.knot.phase,app.knot.result()]')); await p.click('.kdone'); await p.waitForTimeout(400); console.log('tied', await S(), await p.evaluate('app.game.rig.main'))
await p.keyboard.press('KeyP'); await p.waitForTimeout(300); console.log('pause', await S()); await p.screenshot({ path: 'shots/real-pause.png' }); await p.click('.veil .a'); await p.waitForTimeout(400); console.log('resume', await S())
for (const q of ['mid', 'high']) { await p.evaluate((q) => { app.save.settings.gfx = q; app.applySettings(); app.game.hang(1, 30) }, q); await p.waitForTimeout(600); console.log(q, await p.evaluate(() => new Promise((r) => { let n = 0, t = performance.now(); const f = () => { if (++n < 150) requestAnimationFrame(f); else r({ fps: Math.round(n * 1000 / (performance.now() - t)) }) }; requestAnimationFrame(f) }))) }
console.log('errors', errs); await b.close()
