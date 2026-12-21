export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const lerp = (a, b, t) => a + (b - a) * t
/** Frame-rate independent exponential approach. */
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt)
export const dampAngle = (a, b, k, dt) => {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * (1 - Math.exp(-k * dt))
}
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const TAU = Math.PI * 2

export function rng(seed) {
  let a = seed >>> 0
  const f = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.range = (lo, hi) => lo + (hi - lo) * f()
  f.pick = (arr) => arr[Math.floor(f() * arr.length)]
  f.chance = (p) => f() < p
  return f
}

/** Tileable value noise, period p (integer). */
export function makeNoise(seed, p) {
  const r = rng(seed), g = new Float32Array(p * p)
  for (let i = 0; i < g.length; i++) g[i] = r()
  const s = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = s(x - xi), fy = s(y - yi)
    const a = ((xi % p) + p) % p, b = (a + 1) % p, c = ((yi % p) + p) % p, d = (c + 1) % p
    return lerp(lerp(g[c * p + a], g[c * p + b], fx), lerp(g[d * p + a], g[d * p + b], fx), fy)
  }
}
