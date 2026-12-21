// Injected into the page: plays with the same keys, mouse and minigame pointer a person has.
window.bot = (() => {
  const A = window.app, g = () => A.game, K = A.keys, tick = (n = 1) => A.step(n, 1 / 60, false), wait = () => new Promise((r) => setTimeout(r, 0))
  const hold = (...k) => { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) k.includes(c) ? K.add(c) : K.delete(c) }
  async function walkTo(x, z, r = 0.25) {
    let still = 0, side = 1; for (let i = 0; i < 2500; i++) { if (still > 15) { hold('KeyW', side > 0 ? 'KeyD' : 'KeyA'); g().cam.yaw = Math.atan2(x - g().pl.pos.x, z - g().pl.pos.z) - side * 0.9; tick(55); side = -side * 1; still = 0 } if (Math.hypot(g().pl.vel.x, g().pl.vel.z) < 0.6 || (i > 20 && Math.abs(g().pl.pos.x - (walkTo.px ?? 99)) + Math.abs(g().pl.pos.z - (walkTo.pz ?? 99)) < 0.012)) still++; else still = 0; walkTo.px = g().pl.pos.x; walkTo.pz = g().pl.pos.z; const p = g().pl.pos, dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < r) { hold(); tick(12); return true } g().cam.yaw = Math.atan2(dx, dz); hold('KeyW'); tick() }
    hold(); throw Error(`stuck walking to ${x},${z} at ${g().pl.pos.x.toFixed(1)},${g().pl.pos.z.toFixed(1)}`)
  }
  async function press(k) { const o = g().options().find((x) => x[0] === k); if (!o) throw Error('no option ' + k + ' at ' + g().pl.pos.toArray().map((v) => v.toFixed(1))); A.act(k); tick(2); await wait() }
  async function knot({ wobble = 0, pull = 0.78, turns = 1 } = {}) {
    const k = A.knot, m = k.mouse
    for (let i = 0; i < 4000 && k.phase === 'trace'; i++) { m.down = true; const p = k.px(Math.min(k.P.length - 1, k.i + 5), true); m.x = p[0] + Math.sin(i * 0.35) * wobble; m.y = p[1] + Math.cos(i * 0.3) * wobble; tick() }
    if (k.phase !== 'pull') throw Error('trace stuck at ' + k.i)
    m.down = true; for (let i = 0; i < 400 && k.pull < pull; i++) tick(); m.down = false; tick(40)
    if (k.phase !== 'lock') throw Error('pull stuck')
    let a = 0; m.down = true; for (let i = 0; i < 400 && k.phase === 'lock' && k.turn < Math.PI * 4 * turns; i++) { a += 0.2; m.x = 690 + Math.cos(a) * 190; m.y = 280 + Math.sin(a) * 190; tick() } m.down = false
    if (k.phase === 'lock') k.enough(); const r = k.result(); k.finish(); await wait(); tick(3); return r
  }
  const good = () => g().roof.anchors.filter((a) => a.strength > 0.9)
  async function tieAt(an, o) { const s = Math.sign(-an.tie.z) || 1; await walkTo(an.tie.x, an.tie.z + 1.05); await press('E'); return knot(o) }
  async function rig(strip, { anchors, knots = {}, pad = true, clip = true } = {}) {
    if (!g().hasRopes) { const c = g().roof.crate; await walkTo(c.x, c.z + 1.4); await press('E') }
    const x = g().b.strips[strip], as = anchors || good().sort((a, b) => Math.abs(a.tie.x - x) - Math.abs(b.tie.x - x)).slice(0, 2), q = []
    const r = g().rig; if (!r.main) for (const a of as) q.push(await tieAt(a, knots))
    await walkTo(x, -2.6, 0.4); await walkTo(x, -1.3); if (r.stage(strip) === 'elsewhere') await press('E'); if (r.stage(strip) === 'throw') await press('E'); if (r.stage(strip) === 'pad') await press(pad ? 'E' : 'F'); if (clip) { await press('E'); q.push(await knot(knots)) } else await press('F')
    await press('E'); tick(90); return q
  }
  function aim(x, y) { const G = g(), p = G.pl.pos, o = G.aimOff, ex = x - (p.x + o.x), ey = y - (p.y + 0.45 + o.y), cl = (v) => Math.max(-60, Math.min(60, v)); G.mouse(cl(ex / 0.0066), cl(-ey / 0.0066), 1, false); return Math.hypot(ex, ey) }
  /** Work one strip top to bottom, then ride to the ground. */
  async function strip(s) {
    const G = g(), cells = G.mask.cells.filter((c) => c.strip === s).sort((a, b) => b.y - a.y), k = G.L.kind === 'mural', R = k ? 1.25 : 0.8
    for (const c of cells) {
      for (let pass = 0; pass < 6 && !c.done; pass++) for (const btn of ['l', 'r']) {
        if (c.done || (btn === 'l' && k && c.washed)) continue
        const rows = []; for (let y = c.y + c.h / 2 - 0.25; y > c.y - c.h / 2 - 0.1; y -= R) rows.push(y)
        let dir = 1
        for (const y of rows) {
          for (let f = 0; f <= 1.001 && !c.done; f += (k ? 0.022 : 0.032)) {
            const x = c.x + dir * (c.w / 2 - 0.2) * (f * 2 - 1), p = G.pl.pos, wantY = y - 0.35, keys = []
            if (p.y > wantY + 0.55) keys.push('KeyS'); else if (p.y < wantY - 1.1) keys.push('KeyW')
            const tx = c.x + (x - c.x) * 0.5; if (tx > p.x + 0.25) keys.push('KeyD'); else if (tx < p.x - 0.25) keys.push('KeyA')
            if (G.pl.blocked && keys.includes('KeyS')) keys.push('Space')
            hold(...keys); const e = aim(x, y); A.mouse.l = btn === 'l'; A.mouse.r = btn === 'r'; if (e > 1.2 || Math.hypot(x - p.x, y - p.y - 0.45) > (k ? 3 : 2.2)) f -= (k ? 0.022 : 0.032); tick()
            if (++G.guard > 90000) throw Error('strip stuck ' + JSON.stringify({ s, y, py: p.y, px: p.x, mode: G.pl.mode, done: cells.filter((q) => q.done).length }))
            if (G.pl.mode !== 'rope') return G.pl.mode
          }
          dir *= -1
        }
        A.mouse.l = A.mouse.r = false
      }
      if (!c.done) throw Error('cell not done ' + c.i + ' ' + G.mask.progress(c))
      await wait()
    }
    return ride()
  }
  function ride() { A.mouse.l = A.mouse.r = false; const G = g(); for (let i = 0; i < 6000 && G.pl.mode === 'rope'; i++) { hold('KeyS', 'ShiftLeft', ...(G.pl.blocked ? ['Space'] : [])); tick() } hold(); tick(30); return G.pl.mode }
  async function lift() { await walkTo(g().b.door.x, 1.5, 0.6); await press('E'); await new Promise((r) => setTimeout(r, 700)); tick(10) }
  async function begin(l) { A.level = l; await A.start(); tick(20); g().guard = 0 }
  return { begin, rig, strip, ride, lift, walkTo, press, knot, tick, hold, aim, g }
})()
