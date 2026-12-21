// Real mouse on the rope: can the tool work equally far left, right, up and down without moving the body? Are the legs uncrossed?
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), out = []
await Promise.all([0, 1].map(async (l) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => out.push('ERR ' + e.message))
  await p.goto(`${process.env.BASE || 'http://localhost:5240'}/?manual&lang=ru&l=${l}`); await p.waitForFunction('window.ready'); await p.evaluate('app.start()'); await p.evaluate(() => { app.game.hang(1, 30); app.step(40) })
  const push = (dx, dy, n = 30) => p.evaluate(([dx, dy, n]) => { for (let i = 0; i < n; i++) { dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy })); app.step(1, 1 / 60, false) } app.step(8); const g = app.game, q = g.pl; return { ax: +(q.aim.x - q.pos.x).toFixed(2), ay: +(q.aim.y - q.pos.y - 0.45).toFixed(2), hand: q.ch.toolHand, feet: +(q.footW[0].x - q.footW[1].x).toFixed(2), legs: [q.ch.foot[0].x < 0, q.ch.foot[1].x > 0], cross: app.hud.cross.style.left } }, [dx, dy, n])
  await p.waitForTimeout(200); await p.evaluate('app.mouse.l=true')
  for (const [n, dx, dy] of [['right', 25, 0], ['left', -45, 0], ['up', 25, -45], ['down', 0, 45]]) { const r = await push(dx, dy); out.push(`l${l} ${n} ${JSON.stringify(r)}`); await p.screenshot({ path: `shots/aim${l}-${n}.png` }) }
  await p.evaluate('app.mouse.l=false'); await push(-40, 0, 60); out.push(`l${l} lookaway ${await p.evaluate('app.game.lookAway().toFixed(2)')}`)
}))
console.log(out.join('\n')); await b.close()
