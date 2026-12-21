// node tools/shot.mjs <page> <name> <js> [<name> <js> ...]   runs JS in the page, then saves shots/<name>.png
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const [page = '/', ...steps] = process.argv.slice(2)
mkdirSync('shots', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: +(process.env.VW || 1280), height: +(process.env.VH || 720) } })
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1500)) })
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.split('\n').slice(0, 4).join('\n')))
await p.goto((process.env.BASE || 'http://localhost:5240') + page)
await p.waitForFunction('window.ready', null, { timeout: 60000 })
for (let i = 0; i < steps.length; i += 2) {
  const r = await p.evaluate(steps[i + 1])
  if (r !== undefined) console.log(steps[i], JSON.stringify(r))
  await p.screenshot({ path: `shots/${steps[i]}.png` })
}
await b.close()
