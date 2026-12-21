import test from 'node:test'
import assert from 'node:assert/strict'
import { Rig } from '../src/rig/rig.js'
import { WorkMask } from '../src/world/workmask.js'

const good = { id: 1, type: 'beam', strength: 1 }, bad = { id: 2, type: 'gnome', strength: 0.03 }, good2 = { id: 3, type: 'ring', strength: 1 }
const run = (r, s) => { const ev = []; for (let t = 0; t < s; t += 0.1) { const e = r.tick(0.1); if (e) ev.push(e) } return ev }
const make = (a, b, { knot = 1, lock = 1, pad = true, clip = 1 } = {}) => { const r = new Rig(); r.tie('main', a, knot, lock); if (b) r.tie('backup', b, 1, 1); r.thrown = 0; r.pad = pad; r.clip = clip; r.start(); return r }

test('a properly built rig never fails', () => { for (let i = 0; i < 50; i++) assert.equal(run(make(good, good2), 900).length, 0) })
test('a gnome is not an anchor', () => { for (let i = 0; i < 50; i++) { const e = run(make(bad, null), 120); assert.equal(e.at(-1).type, 'fall'); assert.equal(e.at(-1).why, 'anchor') } })
test('good backup catches a bad working rope and holds', () => { const e = run(make(bad, good2), 900); assert.deepEqual(e.map((x) => x.type), ['creak', 'switch']) })
test('sloppy knot fails with the right reason', () => { const e = run(make(good, null, { knot: 0.3 }), 200); assert.equal(e.at(-1).why, 'knot') })
test('no edge pad saws through both ropes', () => { const e = run(make(good, good2, { pad: false }), 400); assert.deepEqual(e.map((x) => x.type), ['creak', 'switch', 'creak', 'fall']); assert.equal(e.at(-1).why, 'edge') })
test('failure time is random', () => { const t = () => { const r = make(good, null, { knot: 0.4 }); return r.life.main.t }; assert.notEqual(t(), t()) })

const mask = (mode) => new WorkMask({ x0: -5, y0: 0, w: 10, h: 10, ppm: 10, mode, cells: [{ x: 0, y: 5, w: 3, h: 2, strip: 0 }] })
const sweep = (m, tool) => { for (let y = 4; y <= 6; y += 0.4) { let px = -2; for (let x = -2; x <= 2; x += 0.1) { m.stroke(tool, px, y, x, y, 1 / 60); px = x } } }
test('squeegee alone does not finish a window, foam + squeegee does', () => {
  const m = mask('glass'); sweep(m, 'squeegee'); sweep(m, 'squeegee'); assert.equal(m.cells[0].done, false)
  for (let i = 0; i < 3; i++) sweep(m, 'sponge'); sweep(m, 'squeegee'); assert.equal(m.cells[0].done, true)
})
test('paint does not stick to a dirty wall', () => {
  const m = mask('mural'); sweep(m, 'roller'); assert.equal(m.cells[0].paint, 0)
  for (let i = 0; i < 4; i++) sweep(m, 'jet'); assert.equal(m.cells[0].washed, true)
  for (let i = 0; i < 40; i++) m.update(1 / 60); for (let i = 0; i < 4; i++) sweep(m, 'roller'); assert.equal(m.cells[0].done, true)
})

test('getting down safely keeps the rig, only the clip is undone', () => {
  const r = new Rig(() => 0.5), A = { id: 1, type: 'beam', strength: 1 }, C = { id: 2, type: 'ring', strength: 1 }
  r.tie('main', A, 1, 1); r.tie('backup', C, 1, 1); r.thrown = 2; r.pad = true; r.clip = 1; r.start(); r.release(true)
  assert.equal(r.stage(2), 'clip'); assert.equal(r.stage(0), 'elsewhere'); assert.ok(r.main && r.backup && !r.life)
  r.clip = 1; r.start(); r.active = 'backup'; r.release(true)
  assert.equal(r.main, null); assert.ok(r.backup); assert.equal(r.nextSlot(), 'main')
})
