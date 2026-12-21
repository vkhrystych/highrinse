// The safety system as pure data + rules. No rendering here: the host of a future co-op session runs this as is.
export const SAFE = 0.7

export class Rig {
  constructor(rand = Math.random) { this.rand = rand; this.reset() }
  reset() {
    this.main = null            // { anchor, strength, type, knot, lock }
    this.backup = null
    this.thrown = null          // strip index
    this.pad = false; this.padSkipped = false
    this.clip = null            // 0..1 how well the descender is threaded and locked
    this.clipSkipped = false
    this.life = null
    this.active = null
  }
  tie(slot, anchor, knot, lock) { this[slot] = { anchor: anchor.id, type: anchor.type, strength: anchor.strength, knot, lock } }
  nextSlot() { return !this.main ? 'main' : !this.backup ? 'backup' : null }
  slotAt(anchorId) { return this.main?.anchor === anchorId ? 'main' : this.backup?.anchor === anchorId ? 'backup' : null }
  untie(slot) { this[slot] = null; if (slot === 'main' && this.backup) { this.main = this.backup; this.backup = null } if (!this.main) { this.thrown = null; this.clip = null } }

  /** Off the ropes in one piece: knots, ropes and pad stay where they are, only the climber unclips. A main that snapped is gone. */
  release(unclip) {
    if (this.active === 'backup') { this.main = null; unclip = true }
    if (unclip) { this.clip = null; this.clipSkipped = this.padSkipped = false }
    this.life = this.active = null; this.creaked = false
  }
  /** Next thing to do at the edge of `strip`. */
  stage(strip) {
    if (!this.main) return 'none'
    if (this.thrown === null) return 'throw'
    if (this.thrown !== strip) return 'elsewhere'
    if (!this.pad && !this.padSkipped) return 'pad'
    if (this.clip === null && !this.clipSkipped) return 'clip'
    return 'go'
  }

  /** Weakest link of one rope and why. */
  quality(slot) {
    const r = this[slot]; if (!r) return { q: 0, why: 'none' }
    const parts = [['anchor', r.strength], ['knot', r.knot], ['lock', r.lock]]
    if (slot === 'main') parts.push(['clip', this.clip ?? 0])
    const [why, q] = parts.reduce((a, b) => (b[1] < a[1] ? b : a))
    return { q, why }
  }

  /** Called when the climber's weight comes onto the ropes. Decides the hidden fuse of every weak part. */
  start() {
    const fuse = (slot) => {
      if (!this[slot]) return { t: 0, why: 'none' }
      const { q, why } = this.quality(slot)
      let t = q >= SAFE ? Infinity : (7 + this.rand() * 45) * (0.3 + q), w = why
      if (!this.pad) { const e = 24 + this.rand() * 40; if (e < t) { t = e; w = 'edge' } }
      return { t, why: w, t0: t }
    }
    this.life = { main: fuse('main'), backup: fuse('backup') }
    this.active = 'main'; this.creaked = false
  }

  /** Advance under load. Returns null | {type:'creak'|'switch'|'fall', why}. */
  tick(dt, load = 1) {
    if (!this.life) return null
    const l = this.life[this.active]
    l.t -= dt * load
    if (l.t <= 0) {
      if (this.active === 'main' && this.backup) { this.active = 'backup'; this.creaked = false; return { type: 'switch', why: l.why } }
      const why = l.why; this.life = null
      return { type: 'fall', why }
    }
    if (l.t < 4.5 && !this.creaked) { this.creaked = true; return { type: 'creak', why: l.why } }
    return null
  }
  shock(s) { const l = this.life?.[this.active]; if (l) l.t -= s }
  safe() { return this.quality('main').q >= SAFE && this.pad }
}
