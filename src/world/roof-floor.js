import * as THREE from 'three'
import { patch } from './materials.js'
import { canvasTex } from './textures.js'
import { rng } from '../core/util.js'
import { LIGHTS, GLSL_LIGHT, K, m } from './roof-kit.js'

/** Painted markings: R off-white, G yellow, B ink. Chalk and puddles: R puddle depth, G stains, B chalk. */
function maps(L) {
  const { W, D } = L, w = 2048, h = Math.round(w * D / W), s = w / W, X = (x) => (x + W / 2) * s, Z = (z) => h + z * s, F = L.floor, r = rng(L.seed + 5)
  const mark = canvasTex(w, h, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'
    const Wt = '#ff0000', Ye = '#00ff00', In = '#0000ff'
    const sub = (fn) => { c.globalCompositeOperation = 'source-over'; fn(); c.globalCompositeOperation = 'lighter' }
    // hazard band along the edge: a hand-taped run of diagonal blocks between two lines
    const y0 = Z(-1.18), bh = 0.2 * s
    c.fillStyle = Ye; c.fillRect(X(-W / 2 + 0.45), y0, (W - 0.9) * s, bh)
    sub(() => { c.fillStyle = '#000'; for (let x = -W / 2; x < W / 2; x += 0.52) { c.beginPath(); c.moveTo(X(x), y0 + bh + 2); c.lineTo(X(x + 0.2), y0 + bh + 2); c.lineTo(X(x + 0.4), y0 - 2); c.lineTo(X(x + 0.2), y0 - 2); c.fill() } })
    // strip marks: ink disc, off-white ring, stencilled number read from the lift side
    L.strips.forEach((x, i) => {
      const cx = X(x), cy = Z(-2.3)
      c.fillStyle = In; c.beginPath(); c.arc(cx, cy, 0.62 * s, 0, 7); c.fill()
      c.strokeStyle = Wt; c.lineWidth = 0.075 * s; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(cx, cy, 0.7 * s, k * Math.PI / 2 + 0.07 + 0.78, (k + 1) * Math.PI / 2 - 0.07 + 0.78); c.stroke() }
      c.fillStyle = Wt; c.font = `900 ${0.98 * s}px "Unbounded Variable", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(cx, cy); c.rotate(Math.PI); c.fillText(i + 1, 0, 0.05 * s)
      sub(() => { c.fillStyle = In; if (i === 0) c.fillRect(-0.03 * s, -0.5 * s, 0.045 * s, s); else { c.fillRect(-0.025 * s, -0.5 * s, 0.045 * s, 0.32 * s); c.fillRect(-0.025 * s, 0.16 * s, 0.045 * s, 0.32 * s) } }); c.restore()
      // two chevrons and a pair of boot prints pointing over the edge
      for (const q of [0, 1]) { c.fillStyle = q ? Wt : Ye; const yy = Z(-0.98 + q * 0.23); c.beginPath(); c.moveTo(cx - 0.34 * s, yy); c.lineTo(cx, yy + 0.19 * s); c.lineTo(cx + 0.34 * s, yy); c.lineTo(cx + 0.34 * s, yy + 0.12 * s); c.lineTo(cx, yy + 0.31 * s); c.lineTo(cx - 0.34 * s, yy + 0.12 * s); c.fill() }
      c.fillStyle = Wt; for (const q of [-1, 1]) { c.save(); c.translate(cx + q * 0.15 * s, Z(-1.42) + (q > 0 ? -6 : 0)); c.rotate(-q * 0.12); c.beginPath(); c.ellipse(0, 0.03 * s, 0.062 * s, 0.1 * s, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, -0.125 * s, 0.05 * s, 0.05 * s, 0, 0, 7); c.fill(); c.restore() }
    })
    // parking bay for the crate, dashed route from the lift
    c.strokeStyle = Ye; c.lineWidth = 0.07 * s; const [bx, bz] = L.crate; for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(X(bx + ax * 0.55), Z(bz + az * 0.72)); c.lineTo(X(bx + ax * 1.0), Z(bz + az * 0.72)); c.lineTo(X(bx + ax * 1.0), Z(bz + az * 0.4)); c.stroke() }
    if (F.heli) { const [x, z, q] = F.heli; c.strokeStyle = Wt; c.lineWidth = 0.09 * s; c.beginPath(); c.arc(X(x), Z(z), q * s, 0, 7); c.stroke(); c.fillStyle = Wt; c.font = `900 ${q * 1.1 * s}px "Unbounded Variable", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(X(x), Z(z)); c.rotate(Math.PI); c.fillText('H', 0, 0); c.restore() }
    // a hair of blur gives the threshold in the shader a smooth edge to cut
    c.globalCompositeOperation = 'copy'; c.filter = 'blur(1.6px)'; c.drawImage(c.canvas, 0, 0); c.filter = 'none'
  }, { srgb: false, repeat: false })
  const wet = canvasTex(1024, Math.round(1024 * D / W), (c, w2, h2) => {
    const k = w2 / w; c.fillStyle = '#000'; c.fillRect(0, 0, w2, h2); c.globalCompositeOperation = 'lighter'; c.scale(k, k)
    for (const [x, z, a, b, rot = 0] of F.puddles) { c.save(); c.translate(X(x), Z(z)); c.rotate(rot); c.scale(1, b / a); const g = c.createRadialGradient(0, 0, a * s * 0.15, 0, 0, a * s * 1.25); g.addColorStop(0, 'rgba(255,0,0,1)'); g.addColorStop(0.75, 'rgba(255,0,0,.5)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, a * s * 1.25, 0, 7); c.fill(); c.restore() }
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = r.range(50, 190), g = c.createRadialGradient(x, y, q * 0.4, x, y, q); g.addColorStop(0, `rgba(0,${r.range(40, 120) | 0},0,1)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2) }
    // chalk: hopscotch towards the edge, noughts and crosses, tally, the outline of a colleague
    c.strokeStyle = '#0000ff'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'
    const [hx, hz] = F.hop, u = 0.42 * s; c.save(); c.translate(X(hx), Z(hz)); c.rotate(0.06); const sq = (x, y) => c.strokeRect(x * u, y * u, u, u); sq(0, 0); sq(0, 1); sq(-0.5, 2); sq(0.5, 2); sq(0, 3); sq(-0.5, 4); sq(0.5, 4); c.beginPath(); c.arc(0.5 * u, 5 * u, u * 0.8, 0, Math.PI); c.stroke(); c.restore()
    const [ox, oz, oa] = F.outline; c.save(); c.translate(X(ox), Z(oz)); c.rotate(oa); c.scale(s, s); c.lineWidth = 0.035; c.beginPath(); c.arc(0, -0.68, 0.2, 2.1, 7.35); const o = [[0.2, -0.42], [0.55, -0.62], [0.78, -0.42], [0.72, -0.3], [0.5, -0.4], [0.26, -0.14], [0.26, 0.2], [0.5, 0.5], [0.34, 0.92], [0.16, 0.88], [0.26, 0.54], [0.0, 0.28], [-0.22, 0.6], [-0.3, 0.96], [-0.5, 0.92], [-0.42, 0.5], [-0.26, 0.12], [-0.3, -0.2], [-0.62, 0.05], [-0.76, -0.06], [-0.4, -0.44], [-0.12, -0.5]]; o.forEach((a, i) => (i ? c.quadraticCurveTo(o[i - 1][0], o[i - 1][1], (o[i - 1][0] + a[0]) / 2, (o[i - 1][1] + a[1]) / 2) : c.lineTo(...a))); c.stroke(); c.restore()
    const [tx, tz] = F.tally; c.save(); c.translate(X(tx), Z(tz)); c.rotate(Math.PI - 0.1); for (let j = 0; j < 3; j++) { for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(j * 74 + i * 13, 0); c.lineTo(j * 74 + i * 13 + 3, 38); c.stroke() } c.beginPath(); c.moveTo(j * 74 - 8, 30); c.lineTo(j * 74 + 50, 6); c.stroke() } c.restore()
  }, { srgb: false, repeat: false })
  return { mark, wet }
}

/** What the neon sign looks like in a puddle: a soft picture of it, sampled along the mirrored view ray. */
function floorMaterial(L, H, sign) {
  const { mark, wet } = maps(L), { W, D } = L, G = [...L.floor.gravel], f = (v) => v.toFixed(3)
  const mt = patch(new THREE.MeshStandardMaterial({ color: 0xffffff }), {
    key: 'rooffloor' + L.id,
    uniforms: { ...LIGHTS, uMark: { value: mark }, uWet: { value: wet }, uSign: { value: sign?.tex ?? wet }, uSignR: { value: new THREE.Vector4(...(sign?.rect ?? [0, 0, 1, 1])) }, uSignZ: { value: sign?.z ?? 0 }, uSignA: { value: sign ? 1 : 0 }, cBase: { value: new THREE.Color(L.roofColor) }, cInk: { value: new THREE.Color(L.roofInk) } },
    fragHead: `uniform sampler2D uMark, uWet, uSign; uniform vec4 uSignR; uniform float uSignZ, uSignA; uniform vec3 cBase, cInk; ${GLSL_LIGHT}
      float fH(float x){ return fract(sin(x * 127.1) * 43758.5453); } float gRo, gWa, gHt, gMe; vec2 gRip;
      // sheet layout: x = distance to the lap edge (m), y = id hash, z = distance to the cross lap, w = inside step
      vec4 sheet(vec2 p, float w1, float w2){ float x = p.x / 1.04 + (w1 - .5) * .035 + (w2 - .5) * .012, id = floor(x), fx = (x - id) * 1.04, y = (p.y + fH(id) * 5.) / 4.3 + (w1 - .5) * .02, iy = floor(y), fy = (y - iy) * 4.3; return vec4(fx, fH(id * 3.1 + iy * 7.7), fy, id); }`,
    color: `
    {
      vec2 p = vW.xz; float px = max(length(fwidth(p)), 1e-5), near = 1. - smoothstep(.004, .02, px);
      vec4 n0 = texture2D(uNoise, p * .057 + .3), n1 = texture2D(uNoise, p * .21), n2 = texture2D(uNoise, p * .93 + .2), n3 = texture2D(uNoise, p * 4.1), n4 = texture2D(uNoise, p * 13.);
      vec2 uv = vec2(p.x / ${f(W)} + .5, -p.y / ${f(D)}), wob = ((n3.rg - .5) * .006 + (n2.rg - .5) * .014) / vec2(${f(W)}, ${f(D)});
      vec4 mk = texture2D(uMark, uv + wob), wt = texture2D(uWet, uv + wob);
      vec4 sh = sheet(p, n1.r, n2.r); float aa = px * 1.4;
      // mineral felt: every sheet from a slightly different batch
      vec3 c = cBase * (.60 + .30 * sh.y); c = mix(c, c * vec3(1.16, 1.02, .80), fH(sh.y * 9.) * .8); c = mix(c, c * vec3(.90, 1.0, 1.10), smoothstep(.5, .7, n0.b) * .5); c *= .78 + .44 * n1.r; c *= .92 + .16 * n2.r;
      float gr = (n4.r - .5) * .55 + (n4.a - .5) * .9; c *= 1. + gr * .55 * near; c = mix(c, vec3(.52, .50, .47), step(.86, n4.g) * .22 * near);
      gRo = .93; gMe = 0.; gHt = n4.r * .0022 * near + n3.r * .0016;
      // laps: raised overlap, shadow line, squeezed-out tar
      float lapx = sh.x, lapz = sh.z, e1 = smoothstep(0., .03 + aa * 2., lapx) * near, sho = 1. - smoothstep(.0, .05, 1.04 - lapx), dz = min(lapz, 4.3 - lapz);
      float tarW = .012 + .03 * smoothstep(.4, .75, n2.r + (n3.r - .5) * .3), tar = smoothstep(tarW + aa, tarW * .4, min(lapx, 1.04 - lapx)); float tar2 = smoothstep(tarW * 1.3 + aa, tarW * .5, dz);
      c *= 1. - .22 * smoothstep(.12, .0, 1.04 - lapx); c = mix(c, c * 1.18, smoothstep(.10, .02, lapx) * .7);
      float t3 = clamp(tar + tar2, 0., 1.); c = mix(c, vec3(.030, .029, .034), t3 * .88); gRo = mix(gRo, .56 + .25 * n3.r, t3); gHt += e1 * .004 + t3 * .003 * n2.g;
      // blisters and foot-polished dust
      c = mix(c, c * 1.22 + vec3(.02, .018, .012), smoothstep(.50, .74, n0.r + (n2.r - .5) * .25) * .55); c = mix(c, c * .62, wt.g * (.5 + n2.r * .7));
      c = mix(c, c * .74, smoothstep(.70, .92, texture2D(uNoise, vec2(p.x * .7, p.y * .16)).b) * .5);
      // paint: sits on the granules, worn where people walk
      float wear = (n2.r - .5) * .55 + (n3.r - .5) * .75 + (n4.r - .5) * .35 * near + (n1.r - .5) * .5, pa = .05 + aa * 1.2;
      float ink = smoothstep(.5 - pa, .5 + pa, mk.b * 1.12 + min(wear + .16, 0.) * .9), yel = smoothstep(.5 - pa, .5 + pa, mk.g * 1.12 + min(wear + .10, 0.) * 1.1), wh = smoothstep(.5 - pa, .5 + pa, mk.r * 1.12 + min(wear + .15, 0.) * .95);
      vec3 pg = vec3(1.) * (.86 + .22 * n2.r) * (1. + gr * .16 * near);
      c = mix(c, cInk * .9 * pg, ink * .96); c = mix(c, vec3(.60, .35, .045) * pg, yel * .95); c = mix(c, vec3(.56, .54, .49) * pg, wh * .96); float pt = max(max(ink, yel), wh); gRo = mix(gRo, .66, pt); gHt += pt * .0014;
      float ck = smoothstep(.22, .62, wt.b * (.55 + n3.r * .9) + (n4.r - .5) * .4 * near) * (1. - pt); c = mix(c, vec3(.50, .49, .46), ck * .55);
      // gravel beds: packed stones, real ones are scattered on top
      float gv = 0.; ${G.map(([x0, z0, x1, z1]) => `gv = max(gv, step(${f(x0)}, p.x) * step(p.x, ${f(x1)}) * step(${f(z0)}, p.y) * step(p.y, ${f(z1)}));`).join(' ')}
      if (gv > .5) { float s1 = texture2D(uNoise, p * 1.35).g, s2 = texture2D(uNoise, p * 2.3 + .4).g, id2 = texture2D(uNoise, p * .9 + .7).r; float st = max(s1, s2 * .9); c = mix(vec3(.10, .09, .085), mix(vec3(.46, .42, .37), vec3(.30, .29, .31), smoothstep(.35, .6, id2)), smoothstep(.08, .5, st)) * (.7 + .6 * n3.r); gHt = st * .022; gRo = .9; }
      // wall edges: grime, moss, wind-blown dirt
      float ed = min(min(p.x + ${f(W / 2 - 0.4)}, ${f(W / 2 - 0.4)} - p.x), min(p.y + ${f(D - 0.4)}, -.38 - p.y)); c *= 1. - .42 * smoothstep(.55, 0., ed + (n2.r - .5) * .4);
      float ms = smoothstep(.0, .10, .34 - ed + (n1.r - .5) * 1.1 + (n2.r - .5) * .7 + (n3.r - .5) * .25) + smoothstep(.60, .72, n1.g * .4 + n2.r * .6) * smoothstep(.05, .0, min(lapx, 1.04 - lapx)) * smoothstep(.50, .62, n0.r + (n1.r - .5) * .3) * .9; ms = clamp(ms, 0., 1.) * (1. - pt);
      c = mix(c, mix(vec3(.075, .105, .028), vec3(.20, .23, .06), n3.r * .6 + n4.r * .5), ms * .92); gHt += ms * (.010 + n3.g * .012); gRo = mix(gRo, .97, ms);
      // water
      float dp = wt.r + (n1.r - .5) * .34 + (n2.r - .5) * .14, rim = smoothstep(.24, .50, dp), wa = smoothstep(.49 - aa, .53 + aa, dp); gWa = wa;
      c *= mix(1., .46, rim); gRo = mix(gRo, .42, rim * .8); gHt *= 1. - smoothstep(.40, .50, dp);
      vec2 wv = vec2(texture2D(uNoise, p * .33 + uTime * vec2(.013, .009)).r + texture2D(uNoise, p * .8 - uTime * vec2(.02, .012)).r * .5, texture2D(uNoise, p * .33 + .5 - uTime * vec2(.011, .010)).r + texture2D(uNoise, p * .8 + .3 + uTime * vec2(.013, .02)).r * .5); gRip = (wv - .75) * .07 * wa;
      float hi = .6;
      if (wa > .01) { // dark tar seen through a mirror: diffuse part d, reflected part s
        float up = clamp(normalize(cameraPosition - vW).y, 0., 1.), s = .045 + .40 * pow(1. - up, 2.4); vec3 d = c * .5, w = d + s;
        c = mix(c, w, wa); gRo = mix(gRo, .03, wa); gMe = wa * s / (s + dot(d, vec3(.33))); hi = mix(.6, .98, wa); }
      diffuseColor.rgb = clamp(c, vec3(.004), vec3(hi));
    }`,
    rough: 'roughnessFactor = gRo;',
    emissive: `metalnessFactor = gMe; normal = bumpN(normal, gHt, vViewPosition); normal = normalize(normal + mat3(viewMatrix) * vec3(gRip.x, 0., gRip.y));
      totalEmissiveRadiance += diffuseColor.rgb * roofLights(vW, vec3(0., 1., 0.)) * (1. - gWa);
      if (uSignA > .5 && gWa + (1. - gRo) * .4 > .05) { vec3 rd = reflect(normalize(vW - cameraPosition), normalize(vec3(gRip.x * 1.6, 1., gRip.y * 1.6))); float t = (uSignZ - vW.z) / rd.z; vec3 h = vW + rd * t; vec2 s = (h.xy - uSignR.xy) / uSignR.zw; float fr = (.25 + .6 * pow(1. - rd.y, 2.)) * mix(.15, 1., gWa);
        if (t > 0.) { if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1.) totalEmissiveRadiance += textureLod(uSign, s, 1.5).rgb * fr; vec2 o = max(max(uSignR.xy - h.xy, h.xy - uSignR.xy - uSignR.zw), 0.); totalEmissiveRadiance += uNeonC * exp(-dot(o, vec2(1.6, .75))) * .8 * fr; } }`,
  })
  return mt
}

export function buildFloor(L, H, group, sign) {
  const { W, D } = L, fg = new THREE.PlaneGeometry(W - 0.3, D - 0.3).rotateX(-Math.PI / 2).translate(0, H + 0.005, -D / 2), o = new THREE.Mesh(fg, floorMaterial(L, H, sign))
  o.receiveShadow = true; group.add(o)
  // loose stones and leaves: two instanced draws
  const r = rng(L.seed + 77), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color()
  const sg = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.62), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), k = 1 + 0.14 * Math.sin(x * 4 + y * 3) + 0.1 * Math.cos(z * 5 - x * 2); sp.setXYZ(i, x * k, y * k * 0.62, z * k) } sg.computeVertexNormals(); { const n = sg.attributes.normal; for (let i = 0; i < sp.count; i++) { P.fromBufferAttribute(sp, i).normalize(); S.fromBufferAttribute(n, i).lerp(P, 0.6).normalize(); n.setXYZ(i, S.x, S.y, S.z) } }
  let area = 0; for (const [a, b, c, d] of L.floor.gravel) area += (c - a) * (d - b)
  const N = Math.min(1500, area * 95 | 0) + 70, st = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ roughness: 0.88 }), N), cs = [0x9c9284, 0x857f7a, 0xb0a48e, 0x77757c, 0xa58c74, 0x6f6a66]
  for (let i = 0; i < N; i++) {
    let x, z, q = r.range(0.018, 0.045); if (r.chance(0.07)) q *= 1.7
    if (i < 70) { x = r.range(-W / 2 + 0.6, W / 2 - 0.6); z = r.chance(0.5) ? r.range(-0.75, -0.5) : r.range(-D + 0.6, -0.8); q *= 0.55 } else { let k = r() * area, g = L.floor.gravel[0]; for (const e of L.floor.gravel) { const a = (e[2] - e[0]) * (e[3] - e[1]); if (k < a) { g = e; break } k -= a } x = r.range(g[0] + 0.05, g[2] - 0.05); z = r.range(g[1] + 0.05, g[3] - 0.05) }
    st.setMatrixAt(i, M.compose(P.set(x, H + 0.008 + q * 0.3, z), Q.setFromEuler(E.set(r.range(-0.4, 0.4), r() * 6, r.range(-0.4, 0.4))), S.set(q, q, q * r.range(0.8, 1.2)))); st.setColorAt(i, C.set(r.pick(cs)).offsetHSL(0, 0, r.range(-0.05, 0.05)))
  }
  st.castShadow = false; st.receiveShadow = true; group.add(st)
  const lg = new THREE.BufferGeometry(), lv = [], li = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 2; i++) { const v = j / 4, w = Math.sin(Math.PI * Math.pow(v, 0.8)) * 0.5 + 0.02; lv.push((i - 1) * w, Math.abs(i - 1) * w * 0.55 + v * v * 0.35, v * 2 - 1) } for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; li.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) } lg.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3)); lg.setIndex(li); lg.computeVertexNormals()
  const nl = 90, lf = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), nl), lc = L.floor.leaves
  for (let i = 0; i < nl; i++) { const ed = i % 3, x = ed === 0 ? r.range(-W / 2 + 0.5, -W / 2 + 1) * (r.chance(0.5) ? 1 : -1) : r.range(-W / 2 + 0.6, W / 2 - 0.6), z = ed === 1 ? -0.42 - r() * r() * 0.8 : ed === 2 ? -D + 0.5 + r() * r() * 1.6 : r.range(-D + 0.6, -0.6), q = r.range(0.03, 0.055); lf.setMatrixAt(i, M.compose(P.set(x, H + 0.012, z), Q.setFromEuler(E.set(r.range(-0.25, 0.25), r() * 6.28, r.range(-0.3, 0.3))), S.setScalar(q))); lf.setColorAt(i, C.set(r.pick(lc)).offsetHSL(r.range(-0.02, 0.02), 0, r.range(-0.06, 0.06))) }
  lf.receiveShadow = true; group.add(lf)
  return o
}

/** Patches, drains, gravel kerbs, cable runs, duckboards: everything flat that has real thickness. */
export function floorDetails(k, L, r) {
  const F = L.floor, felt = (c) => m(c, K.FELT, 0.9, 0, 0.3)
  for (const [x, z, w, d, rot, c, gloss] of F.patches) {
    const pts = [], q = 0.07, n = 4; for (const [a, b, t0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) { const jx = r.range(-0.03, 0.03), jy = r.range(-0.03, 0.03); for (let i = 0; i <= n; i++) { const t = (t0 + i / n) * Math.PI / 2; pts.push([a * (w / 2 - q) + jx + Math.cos(t) * q, b * (d / 2 - q) + jy + Math.sin(t) * q]) } }
    k.at(x, 0, z, [-Math.PI / 2, 0, rot], () => {
      k.plate(pts, 0.014, 0, 0, 0.012, felt(c), { b: 0.006 }); let j = 0; k.tube(pts.map(([a, b]) => [a, b, 0.003]), 0.019, m(0x2c2b32, K.PLASTIC, 0.38, 0, 0.3), { seg: 6, closed: true, smooth: 3, fn: () => 0.75 + 0.5 * Math.abs(Math.sin(j++ * 1.7)) })
      if (gloss) for (const e of [-1, 1]) k.box(w * 0.92, 0.05, 0.006, 0, e * d * 0.3, 0.019, felt(0xa9adb0), { b: 0.002, r: [0, 0, r.range(-0.02, 0.02)] })
    })
  }
  const zinc = m(0x8a9098, K.ZINC, 0.45, 0.7, 0.8), iron = m(0x4a4d55, K.PAINT, 0.6, 0.3, 0.9)
  for (const [x, z] of F.drains) k.at(x, 0.01, z, [0, r.range(-0.1, 0.1), 0], () => {
    k.lathe([[0.27, 0], [0.27, 0.016], [0.19, 0.022], [0.17, -0.004]], m(0x2b2b30, K.FELT, 0.5), { seg: 24, b: 0.004 }); k.lathe([[0, 0.002], [0.17, 0.002]], m(0x060608, K.PLASTIC, 0.9), { seg: 16, b: 0 })
    for (let i = -3; i <= 3; i++) { const l = Math.sqrt(0.028 - (i * 0.044) ** 2) * 2; k.box(0.018, 0.02, l, i * 0.044, 0.024, 0, iron, { b: 0.005 }) } k.box(0.32, 0.016, 0.022, 0, 0.026, 0, iron, { b: 0.005 }); k.ring(0.17, 0.014, 0, 0.026, 0, iron, { r: [Math.PI / 2, 0, 0], n: 24, seg: 6 })
  })
  for (const [x0, z0, x1, z1] of F.gravel) { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; k.box(w + 0.05, 0.075, 0.03, cx, 0.037, z0, zinc, { b: 0.006 }); k.box(w + 0.05, 0.075, 0.03, cx, 0.037, z1, zinc, { b: 0.006 }); k.box(0.03, 0.075, d, x0, 0.037, cz, zinc, { b: 0.006 }); k.box(0.03, 0.075, d, x1, 0.037, cz, zinc, { b: 0.006 }) }
  for (const [pts, c, rad = 0.016] of F.cables) {
    const P = []; pts.forEach((a, i) => { const b = pts[i + 1]; P.push([a[0], a[2] ?? rad, a[1]]); if (b) { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9)); for (let j = 1; j < n; j++) { const t = j / n; P.push([a[0] + (b[0] - a[0]) * t + r.range(-0.03, 0.03), (a[2] ?? rad) + ((b[2] ?? rad) - (a[2] ?? rad)) * t, a[1] + (b[1] - a[1]) * t + r.range(-0.03, 0.03)]) } } })
    k.tube(P, rad, plasticCable(c), { seg: 6, smooth: 3 }); P.forEach((a, i) => { if (i % 3 === 1 && a[1] < 0.05) k.box(0.07, 0.03, 0.05, a[0], 0.014, a[2], m(0x6d7078, K.STONE, 0.9), { b: 0.008 }) })
  }
  // duckboards: loose modules nobody ever aligned
  for (const [x, z, w, rot] of F.boards) k.at(x, 0, z, [0, rot + r.range(-0.025, 0.025), 0], () => {
    const n = 7, len = 1.12
    for (const s of [-0.34, 0, 0.34]) k.box(w * 0.97, 0.034, 0.055, 0, 0.018, s, m(0x6e543c, K.WOOD, 0.85, 0, 0.6), { flat: 1 })
    for (let i = 0; i < n; i++) { const c = [0xb08a5c, 0xa67f54, 0xba9a6e, 0x9c8264][Math.floor(r() * 4)], X = (i - (n - 1) / 2) * w / n; k.box(w / n - 0.026, 0.026, len * r.range(0.97, 1.0), X, 0.048 + r.range(-0.002, 0.003), r.range(-0.012, 0.012), m(c, K.WOOD, 0.8, 0, 0.75), { b: 0.006, r: [0, r.range(-0.008, 0.008), r.range(-0.012, 0.012)] }); for (const s of [-0.34, 0.34]) k.lathe([[0.011, 0], [0.008, 0.004], [0, 0.005]], m(0x5b5f66, K.ZINC, 0.4, 0.7), { x: X, y: 0.061, z: s, seg: 6, b: 0, soft: 1 }) }
  })
}
const plasticCable = (c) => m(c, K.PLASTIC, 0.55, 0, 0.3)
