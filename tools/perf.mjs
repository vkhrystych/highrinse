// Draw calls, triangles, startup and GPU-bound frame time of the hard views at 1080p high. node tools/perf.mjs
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const l of [0, 1]) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const t0 = Date.now()
  await p.goto(`${process.env.BASE || 'http://localhost:5240'}/?manual&l=${l}`); await p.waitForFunction('window.ready'); const boot = Date.now() - t0
  await p.evaluate('app.save.settings.gfx="high";app.applySettings();app.start()'); await p.waitForTimeout(900)
  const r = await p.evaluate(async () => {
    const out = {}, R = app.renderer, gl = R.getContext(), px = new Uint8Array(4), g = app.game
    const measure = (name) => { app.step(5); R.info.autoReset = false; R.info.reset(); app.step(1); const { calls, triangles } = R.info.render; const fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); fin(); const t = performance.now(); for (let i = 0; i < 40; i++) app.step(1); fin(); const ms = (performance.now() - t) / 40; const c = performance.now(); for (let i = 0; i < 60; i++) app.sim(1 / 60); out[name] = `${calls} calls, ${(triangles / 1e6).toFixed(2)}M tris, ${ms.toFixed(1)} ms/frame, cpu ${((performance.now() - c) / 60).toFixed(2)} ms` }
    measure('roof'); g.hang(1, g.b.H * 0.6); measure('wall'); g.free = true; app.keys.add('KeyC'); g.cam.yaw = 0.4; g.cam.pitch = -0.4; measure('city')
    return out
  })
  console.log(`level ${l}: boot ${boot} ms`, r); await p.close()
}
await b.close()
