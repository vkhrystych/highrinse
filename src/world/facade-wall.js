import * as THREE from 'three'
import { patch } from './materials.js'
import { canvas } from './textures.js'
import { bake, once } from './facade-kit.js'

// Brickwork: Flemish bond, 36 x 13 cm. The baked tile holds relief only; colour is decided per brick in the shader, so nothing repeats.
const PER = 0.54, RH = 0.132, LB = 0.36, TW = PER * 8, TH = RH * 32
export const BRICK = { PER, RH }
const brickTile = () => bake('brick', 2048, 2048, `
  const float PER = ${PER}, RH = ${RH}, LB = ${LB};
  vec2 cellOf(vec2 p, out vec2 q, out float hw){ float row = floor(p.y / RH), x = p.x / PER + .5 * mod(row, 2.), c = floor(x), f = fract(x) * PER; float hd = step(LB, f);
    hw = mix(LB, PER - LB, hd) * .5; q = vec2(f - mix(LB * .5, (LB + PER) * .5, hd), (fract(p.y / RH) - .5) * RH); return vec2(mod(c, 8.) * 2. + hd, mod(row, 32.)); }
  float H(vec2 uv, out float ao){ vec2 p = uv * vec2(${TW}, ${TH}), q; float hw; vec2 id = cellOf(p, q, hw), r = h2(id), r2 = h2(id + 40.);
    float a = vn(uv * 96., vec2(96.)), b = vn(uv * 340., vec2(340.)), c = fbm(uv, vec2(12.));
    q += (vec2(vn(uv * 60. , vec2(60.)), vn(uv * 60. + 9., vec2(60.))) - .5) * .009; q += (r2 - .5) * .004;
    vec2 d = abs(q) - vec2(hw, RH * .5) + .0085 + .011; float sd = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .011;
    vec2 cs = (step(.5, r) * 2. - 1.) * vec2(hw, RH * .5); if (r2.x > .72) sd = max(sd, .016 + .022 * a - length(q - cs));       // a knocked-off corner
    sd += smoothstep(.62, .85, a) * .0035;
    float body = smoothstep(.0035, -.0085, sd), m = .16 + .16 * b + .10 * a;                       // sandy joint
    float face = .84 + dot(q, r - .5) * 1.6 + (c - .5) * .20 + (b - .5) * .05;
    vec3 w = worley(uv, vec2(120.)); face -= smoothstep(.26, .10, w.x) * step(.80, w.z) * .30;       // pits
    face -= step(.88, r2.y) * smoothstep(.45, .7, c) * .28;                                        // spalled faces
    ao = smoothstep(.007, -.004, sd); return mix(m, face, body); }
  void main(){ vec2 uv = gl_FragCoord.xy / size; float ao, t; vec2 e = 1. / size; float h = H(uv, ao), hx = H(uv + vec2(e.x, 0.), t), hy = H(uv + vec2(0., e.y), t);
    vec2 g = vec2(hx - h, hy - h) * .013 / vec2(${TW / 2048}, ${TH / 2048}); vec3 n = normalize(vec3(-g, 1.));
    float grain = vn(uv * 512., vec2(512.)) * .5 + vn(uv * 180., vec2(180.)) * .5, sp = step(.93, vn(uv * 420. + 3., vec2(420.)));
    o = vec4(n.xy * .5 + .5, clamp(h, 0., 1.), clamp(.5 + (grain - .5) * .55 - sp * .16 + (h - .84) * .5 * ao, 0., 1.)); }`)

/** Board-marked concrete, 5 x 5 m: rg normal, b height, a tone. */
export const concreteTile = () => bake('concrete', 2048, 2048, `
  float H(vec2 uv, out float tone){ vec2 p = uv * 5.; float bw = 5. / 36., b = floor(p.x / bw), q = fract(p.x / bw), id = h1(vec2(mod(b, 36.), 3.));
    float gr = vn(vec2(uv.x * 700. + id * 60., uv.y * 9.), vec2(700., 9.)) * .55 + vn(vec2(uv.x * 260. + fbm(uv, vec2(6.)) * 9., uv.y * 6. + id * 6.), vec2(260., 6.)) * .45;
    float kn = 0.; { vec2 c = vec2(b, floor(uv.y * 5.)), r = h2(mod(c, vec2(36., 5.)) + 7.); vec2 d = vec2(q - .3 - r.x * .4, (fract(uv.y * 5.) - .3 - r.y * .4) * 1. / bw * .55); float l = length(d); kn = step(.72, r.x) * smoothstep(.34, .05, l) * (.6 + .4 * sin(l * 52.)); }
    float h = .62 + (id - .5) * .22 + (gr - .5) * .20 + kn * .12; h -= smoothstep(.035, .0, min(q, 1. - q)) * .28; h += (fbm(uv, vec2(14.)) - .5) * .14;
    vec3 w = worley(uv, vec2(70.)); h -= smoothstep(.22, .10, w.x) * step(.72, w.z) * .45;          // air bubbles
    vec2 j = abs(fract(p / 2.5 + .5) - .5) * 2.5; float jd = min(j.x, abs(fract(p.y / 2.5) - .0) < .5 ? fract(p.y / 2.5) * 2.5 : (1. - fract(p.y / 2.5)) * 2.5); h = mix(h, .10, smoothstep(.016, .008, jd));   // pour joints
    vec2 t = vec2(j.x, abs(fract(p.y / 2.5) - .24) * 2.5); vec2 t2 = vec2(abs(fract(p.x / 2.5) - .5) * 2.5, 0.); vec2 tq = vec2(abs(fract(p.x / 1.25 + .5) - .5) * 1.25 - .0, min(abs(fract(p.y / 2.5) - .24), abs(fract(p.y / 2.5) - .76)) * 2.5); float tl = length(vec2(abs(tq.x - .0), tq.y)); tl = length(vec2(abs(abs(fract(p.x / 1.25) - .5) * 1.25), tq.y));
    h = mix(h, .02, smoothstep(.030, .024, tl)); h += smoothstep(.050, .040, tl) * smoothstep(.026, .034, tl) * .12;          // tie holes
    tone = .5 + (id - .5) * .34 + (gr - .5) * .42 + kn * -.35 + (fbm(uv + .3, vec2(5.)) - .5) * .5; return clamp(h, 0., 1.); }
  void main(){ vec2 uv = gl_FragCoord.xy / size; float t, z; vec2 e = 1. / size; float h = H(uv, t), hx = H(uv + vec2(e.x, 0.), z), hy = H(uv + vec2(0., e.y), z);
    vec3 n = normalize(vec3(-vec2(hx - h, hy - h) * .0095 * 2048. / 5., 1.)); o = vec4(n.xy * .5 + .5, h, clamp(t, 0., 1.)); }`)
export const CONC_GLSL = ''

const c3 = (s) => ({ value: new THREE.Color(s) })

/** A soap advert from 1926 that nobody dared to paint over. */
function ghostSign() {
  return once('ghost', () => {
    const t = new THREE.CanvasTexture(canvas(1024, 1408, (g, w, h) => {
      const F = '"Unbounded Variable", sans-serif', tx = (s, x, y, z, c, f = 900) => { g.fillStyle = c; g.font = `${f} ${z}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y) }
      g.fillStyle = '#1e5a66'; g.fillRect(16, 16, w - 32, h - 32); g.lineWidth = 14; g.strokeStyle = '#f3e2b8'; g.strokeRect(50, 50, w - 100, h - 100); g.lineWidth = 4; g.strokeRect(70, 70, w - 140, h - 140)
      tx('MYDŁO', w / 2, 200, 150, '#f3e2b8'); g.save(); g.translate(w / 2, 385); g.rotate(-0.05); g.fillStyle = '#d8452f'; g.beginPath(); g.roundRect(-430, -92, 860, 184, 34); g.fill(); tx('BĄBEL', 0, 8, 165, '#fff2cf'); g.restore()
      // the bubble gentleman
      const cx = w / 2, cy = 850; g.fillStyle = '#f3e2b8'; g.beginPath(); g.arc(cx, cy, 250, 0, 7); g.fill(); g.fillStyle = '#7fc0c4'; g.beginPath(); g.arc(cx, cy, 226, 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,230,.85)'; g.beginPath(); g.ellipse(cx - 105, cy - 115, 62, 34, -0.8, 0, 7); g.fill()
      g.fillStyle = '#1b2a3a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 68, cy - 20, 20, 32, 0, 0, 7); g.fill() } g.lineWidth = 15; g.lineCap = 'round'; g.strokeStyle = '#1b2a3a'; g.beginPath(); g.arc(cx, cy + 50, 95, 0.35, Math.PI - 0.35); g.stroke(); g.beginPath(); g.moveTo(cx - 110, cy + 52); g.quadraticCurveTo(cx - 60, cy + 8, cx, cy + 46); g.quadraticCurveTo(cx + 60, cy + 8, cx + 110, cy + 52); g.lineWidth = 24; g.stroke()
      g.fillRect(cx - 150, cy - 262, 300, 26); g.fillRect(cx - 98, cy - 380, 196, 130); g.fillStyle = '#d8452f'; g.fillRect(cx - 98, cy - 290, 196, 26)
      for (const [x, y, r] of [[190, 700, 56], [840, 690, 72], [866, 960, 44], [170, 980, 66], [250, 1090, 30], [800, 1080, 34]]) { g.strokeStyle = '#f3e2b8'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, r * 0.62, 3.5, 4.4); g.stroke() }
      tx('CZYŚCI WSZYSTKO', w / 2, 1190, 66, '#f3e2b8'); tx('OD 1926', w / 2, 1280, 52, '#f2b45a')
    }))
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
  })
}

/** L: level. wins: true draws rain marks that follow the window grid of the front. */
export function brickMaterial(L) {
  const st = L.strips.map((x) => x.toFixed(3))
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.88 }), {
    key: 'brick' + st.join(),
    uniforms: { uTile: { value: brickTile() }, uGhost: { value: ghostSign() }, cB: c3(L.brick), cM: c3(L.mortar), uF: { value: new THREE.Vector4(L.base, L.floorH, L.W / 2, L.H) } },
    fragHead: `uniform sampler2D uTile, uGhost; uniform vec3 cB, cM; uniform vec4 uF; vec3 bN = vec3(0.); float bR = 0.;
      float bh(vec2 p){ p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 7.13 + p.y); }`,
    color: `
      { vec3 wn = normalize(vWN), a = abs(wn); bool fr = a.z > .5, flat_ = a.y > .5; vec2 P = flat_ ? vW.xz : fr ? vW.xy : vec2(vW.z, vW.y);
        float dist = length(vViewPosition); vec2 dx = dFdx(P) / vec2(${TW}, ${TH}), dy = dFdy(P) / vec2(${TW}, ${TH});
        P.y -= uF.x; float fy = mod(P.y, uF.y), wy = P.y;
        // soldier course closing every floor
        bool so = fy > uF.y - 2. * ${RH} && wy > 0. && !flat_; if (so) { float t = (fy - uF.y + 2. * ${RH}) / (2. * ${RH}); P = vec2(t * ${LB}, P.x); P.x -= .5 * ${PER} * mod(floor(P.y / ${RH}), 2.); vec2 sw = dx; dx = dx.yx; dy = dy.yx; }
        vec3 V = normalize(vW - cameraPosition); vec2 vt = flat_ ? vec2(0.) : fr ? V.xy : V.zy; float vn_ = max(fr ? a.z * abs(V.z) : abs(V.x), .16); if (so) vt = vt.yx;
        vec2 T = vec2(${TW}, ${TH}); float near = 1. - smoothstep(10., 26., dist);
        vec4 k = textureGrad(uTile, P / T, dx, dy); P += clamp(vt / vn_, -2.5, 2.5) * (.86 - k.b) * .016 * near; k = textureGrad(uTile, P / T, dx, dy);
        float row = floor(P.y / ${RH}), x = P.x / ${PER} + .5 * mod(row, 2.), c = floor(x), hd = step(${(LB / PER).toFixed(5)}, fract(x)); vec2 id = vec2(c * 2. + hd, row) + (so ? 500. : 0.) + (fr ? 0. : 211.);
        float fd = 1. - smoothstep(.30, .95, length(fwidth(vW)) / ${RH}), r1 = bh(id + 300.), r2 = bh(id.yx + 77.), r3 = bh(id + 911.);
        vec4 n0 = texture2D(uNoise, vW.xy * .045 + vW.z * .06), n1 = texture2D(uNoise, (fr ? vW.xy : vW.zy) * .31), n2 = texture2D(uNoise, (fr ? vW.xy : vW.zy) * 1.3);
        // the brick itself: fired clay in a handful of moods
        vec3 b = cB * .56, m = mix(vec3(1.), vec3(1.42, 1.62, 1.55), step(.70, r1)); m = mix(m, vec3(.60, .52, .74), step(.84, r2)); m = mix(m, vec3(1.55, 2.25, 2.6), step(.965, r3)); m *= .80 + .42 * bh(id + 13.); m = mix(m, vec3(.74, .66, .78), hd * step(.35, r3) * .55);
        b *= mix(vec3(1.03, 1.06, 1.08), m, fd); b = mix(b, vec3(dot(b, vec3(.3, .5, .2))), .13); b *= .62 + .76 * k.a; b *= .84 + .34 * n0.r; b = mix(b, b * vec3(1.12, 1.25, 1.2), smoothstep(.55, .8, n1.r) * .5);
        vec3 mo = cM * .40 * (.72 + .5 * n1.r) * (.8 + .4 * k.a); float fc = smoothstep(.34, .60, k.b);
        vec3 col = mix(mo, b, mix(.82, fc, clamp(1. - length(fwidth(vW)) * 9., 0., 1.)));
        col *= mix(1., .62, (1. - fc) * near * .8);
        // relief: sun side of each brick lights up, plus a faint painted highlight on the upper arris
        vec2 nn = (k.rg * 2. - 1.) * near; if (so) nn = nn.yx; bN = flat_ ? vec3(0.) : fr ? vec3(nn, 0.) : vec3(0., nn.y, nn.x); col *= 1. + .20 * nn.y * fc;
        // remains of an old plaster coat, mostly on the gable ends
        float pl = texture2D(uNoise, (fr ? vW.xy : vW.zy) * vec2(.050, .034) + (fr ? .13 : .52)).r + (n1.r - .5) * .16 + (n2.r - .5) * .06, th = fr ? .80 : .635, ps = smoothstep(th, th + .012, pl);
        if (!flat_ && ps + pl > th - .03) { float e = smoothstep(th + .05, th + .01, pl) * ps; vec3 pc = vec3(.56, .43, .27) * (.80 + .34 * n1.r) * (.94 + .12 * n2.r); pc = mix(pc, vec3(.62, .55, .44), e * .8);
          float ed = smoothstep(th - .022, th, pl) * (1. - ps); col *= 1. - .38 * ed; col = mix(col, pc, ps); float g1 = texture2D(uNoise, (fr ? vW.xy : vW.zy) * 1.3 + vec2(0., .005)).r - n2.r; bN = mix(bN, vec3(0., -g1 * 2. * near, 0.), ps); fc = mix(fc, 1., ps); }
        // the ghost sign on the sunny gable
        if (!fr && !flat_ && wn.x > 0.) { vec2 g = vec2((-1.6 - vW.z) / 8.2, (vW.y - 22.6) / 11.3); if (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) { vec3 gs = texture2D(uGhost, g).rgb; float wr = smoothstep(.22, .62, n1.r * .7 + n2.r * .35 + fc * .16 - .10) * mix(.35, 1., fc) * (1. - ps * .7); vec2 ge = min(g, 1. - g); col = mix(col, gs * .78 * (.7 + .6 * k.a), wr * .74 * smoothstep(0., .012, min(ge.x, ge.y))); } }
        // weather: soot under ledges, tears below the sills, salt, damp base
        float s1 = texture2D(uNoise, vec2((vW.x + vW.z) * .19, vW.y * .02)).b * .55 + texture2D(uNoise, vec2((vW.x + vW.z) * .45, vW.y * .03)).r * .5;
        if (!flat_ && wy > 0.) { float un = exp(-(uF.y - fy) * 2.6) * .55 + exp(-(uF.y - fy) * .55) * .35; col *= 1. - un * smoothstep(.25, .85, s1) * .62;
          if (fr) { float dxs = min(abs(vW.x - (${st[0]})), min(abs(vW.x - (${st[1]})), abs(vW.x - (${st[2]})))); float ed = exp(-pow((dxs - 2.02) * 5.5, 2.)); float d = fy < .62 ? .62 - fy : fy > .64 ? uF.y - fy + .62 : 0.; col *= 1. - .55 * ed * smoothstep(.2, .7, s1 + .1) * exp(-d * .85); } 
          col = mix(col, vec3(.50, .45, .40), smoothstep(.62, .82, n0.r * .6 + n1.r * .45) * .22); }
        col *= mix(1., .80 + .2 * n1.r, smoothstep(6., -2., wy));
        bR = -.10 * fc * (1. - k.a); diffuseColor.rgb = col; }`,
    rough: 'roughnessFactor = clamp(roughnessFactor + bR, .3, 1.);',
    emissive: 'normal = normalize(normal + (viewMatrix * vec4(bN, 0.)).xyz);',
  })
}

/** Board-marked concrete for everything on the second building that is not the mural. */
export function concreteMaterial(tone = '#b9ab98') {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.9 }), {
    key: 'conc', uniforms: { uConc: { value: concreteTile() }, cC: c3(tone) },
    fragHead: 'uniform sampler2D uConc; uniform vec3 cC; vec3 bN = vec3(0.);',
    color: `
      { vec3 wn = normalize(vWN), a = abs(wn); vec2 P = a.y > .5 ? vW.xz : a.z > .5 ? vW.xy : vW.zy; float dist = length(vViewPosition), near = 1. - smoothstep(14., 40., dist);
        vec4 k = texture2D(uConc, P / 5.), n0 = texture2D(uNoise, P * .06), n1 = texture2D(uNoise, P * .5); vec2 pid = floor(vec2(P.x / 2.5 + .5, P.y / 2.5)); float pr = fract(sin(dot(pid, vec2(12.7, 78.2))) * 4375.5);
        float mo = texture2D(uNoise, P * .21 + .6).r; vec3 c = cC * (.68 + .24 * k.a + .34 * (mo - .3)) * (.82 + .20 * pr) * (.80 + .4 * n0.r); c *= 1. - .45 * smoothstep(.42, .0, k.b);
        float s = texture2D(uNoise, vec2((vW.x + vW.z) * .075, vW.y * .009)).b, f = texture2D(uNoise, vec2((vW.x + vW.z) * .22, vW.y * .02)).r; c *= 1. - .50 * smoothstep(.45, .95, s) * (.5 + .5 * f);
        vec2 q = vec2(fract(P.x / 2.5 + .5) - .5, fract(P.y / 2.5)); float r = smoothstep(.030, 0., abs(q.x + (n1.r - .5) * .03)) * smoothstep(1., .2, 1. - q.y) * step(.72, pr); c = mix(c, vec3(.17, .085, .05), r * .32);
        c = mix(c, vec3(.13, .17, .06), smoothstep(.62, .8, n0.r * .7 + n1.r * .4) * smoothstep(16., 0., vW.y) * .7);
        vec2 n = (k.rg * 2. - 1.) * near * .9; bN = a.y > .5 ? vec3(n.x, 0., n.y) : a.z > .5 ? vec3(n, 0.) : vec3(0., n.y, n.x); diffuseColor.rgb = c; }`,
    emissive: 'normal = normalize(normal + (viewMatrix * vec4(bN, 0.)).xyz);',
  })
}
