// Plays both jobs start to finish with real inputs, then breaks the rig in every way we promise.
import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
let fail = 0
const run = async (name, js) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(280000); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto((process.env.BASE || 'http://localhost:5240') + '/?manual&lang=en'); await p.waitForFunction('window.ready'); await p.evaluate(readFileSync('tools/bot.js', 'utf8'))
  try { const r = await p.evaluate(`(async()=>{const B=bot,ok=(v,m)=>{if(!v)throw Error('expected '+m)};${js}})()`); if (errs.length) throw Error(errs.join('|')); console.log('PASS', name, JSON.stringify(r ?? '')) } catch (e) { fail++; console.log('FAIL', name, e.message.split('\n')[0]) }
  await p.evaluate('app.step(2)').catch(() => {}); await p.screenshot({ path: `shots/e2e-${name}.png` }); await p.close()
}
const only = process.argv[2], T = {
  level1: `await B.begin(0);const q=[];for(let s=0;s<3;s++){q.push(...await B.rig(s));const m=await B.strip(s);ok(m==='walk','on the ground, got '+m);if(s<2)await B.lift()}const G=B.g();ok(G.over,'job finished');return{...G.result,time:Math.round(G.result.time),minQ:Math.min(...q.map(x=>Math.min(x.knot,x.lock)))}`,
  level2: `await B.begin(1);for(let s=0;s<3;s++){await B.rig(s);const m=await B.strip(s);ok(m==='walk','on the ground, got '+m);if(s<2)await B.lift()}const G=B.g();ok(G.over,'job finished');return{...G.result,time:Math.round(G.result.time)}`,
  gnome: `await B.begin(0);const g=B.g(),gn=g.roof.anchors.find(a=>a.type==='gnome');await B.rig(1,{anchors:[gn]});ok(g.pl.mode==='rope','hanging');let n=0;while(g.pl.mode==='rope'&&n++<6000)B.tick();ok(g.pl.mode==='fall','fall');ok(g.pl.why==='anchor','anchor reason, got '+g.pl.why);while(g.pl.mode==='fall')B.tick();ok(g.pl.mode==='splat','splat');B.tick(300);ok(g.pl.mode==='walk','back on feet');await B.lift();ok(g.pl.pos.y>g.b.H,'on the roof');return{after:n/60}`,
  backup: `await B.begin(0);const g=B.g(),A=g.roof.anchors;await B.rig(1,{anchors:[A.find(a=>a.type==='gnome'),A[1]]});let n=0;while(g.rig.active==='main'&&n++<6000)B.tick();B.tick(240);ok(g.pl.mode==='rope','caught by backup');ok(B.ride()==='walk','rode down');return{y:g.pl.pos.y}`,
  sloppy: `await B.begin(0);const g=B.g();const q=await B.rig(0,{anchors:[g.roof.anchors[0]],knots:{wobble:34,pull:.4,turns:.3}});let n=0;while(g.pl.mode==='rope'&&n++<9000)B.tick();ok(g.pl.mode==='fall','fall');return{q:q[0],why:g.pl.why,after:n/60}`,
  noclip: `await B.begin(0);const g=B.g();await B.rig(1,{clip:false});B.tick(60);ok(g.pl.mode==='fall'&&g.pl.why==='noclip','fall without clip, got '+g.pl.mode);`,
  climbup: `await B.begin(1);const g=B.g();await B.rig(1);B.hold('KeyS');B.tick(240);B.hold('KeyW');let n=0;while(g.pl.mode==='rope'&&n++<2000)B.tick();B.hold();ok(g.pl.mode==='walk'&&g.pl.pos.y>g.b.H,'back on the roof');await B.press('E');B.tick(120);ok(g.pl.mode==='rope','over again')`,
}
// four pages at a time: independent scenarios, long ones first
const queue = Object.keys(T).filter((k) => !only || only.split(',').includes(k))
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const k = queue.shift(); await run(k, T[k]) } }))
await b.close(); process.exit(fail ? 1 : 0)
