import { t, getLang, setLang, langs } from '../core/i18n.js'
import { clamp } from '../core/util.js'

const h = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e }
export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const stars = (n) => `<span class="stars">${[1, 2, 3].map((i) => `<s class="${i <= n ? 'y' : ''}"></s>`).join('')}</span>`

export class Hud {
  constructor(root) {
    this.root = root
    const e = this.el = h('div', 'hud')
    e.innerHTML = '<div class="cross"></div><div class="mark" hidden><span></span></div><div class="job pill"><b></b><span class="cash"></span><div class="bar"><i></i></div><ul class="todo"></ul></div><div class="map"><canvas width="150" height="840" style="width:75px;height:420px"></canvas></div><div class="alt"></div><div class="prompts"></div><div class="keys"></div><div class="toasts"></div><div class="pops"></div><div class="grab pill" hidden></div>'
    root.append(e); e.hidden = true
    this.fadeEl = h('div', 'fade'); root.append(this.fadeEl)
    const q = (s) => e.querySelector(s)
    Object.assign(this, { cross: q('.cross'), mark: q('.mark'), job: q('.job'), todo: q('.todo'), alt: q('.alt'), prompts: q('.prompts'), keys: q('.keys'), toasts: q('.toasts'), pops: q('.pops'), grab: q('.grab'), cv: q('.map canvas') })
    this.sig = {}
  }
  once(k, v, f) { const s = JSON.stringify(v); if (this.sig[k] !== s) { this.sig[k] = s; f() } }
  show(v) { this.el.hidden = !v; this.sig = {} }
  title(name) { this.job.querySelector('b').textContent = name }
  stats(cash, p) { this.once('s', [cash, Math.round(p * 200)], () => { this.job.querySelector('.cash').textContent = `$${cash}`; this.job.querySelector('.bar i').style.width = `${p * 100}%` }) }
  list(items) { this.once('l', items, () => { this.todo.innerHTML = items.map(([txt, st]) => `<li class="${st}">${txt}</li>`).join('') }) }
  prompt(list) { this.once('p', list, () => { this.prompts.innerHTML = list.map(([k, s], i) => `<div class="pr pill ${i ? 'alt2' : ''}"><kbd>${k}</kbd>${s}</div>`).join('') }) }
  help(list) { this.once('k', list, () => { this.keys.innerHTML = list.map(([k, s]) => `<span>${k === 'LMB' ? '<i class="m l"></i>' : k === 'RMB' ? '<i class="m r"></i>' : k.split(' ').map((x) => `<kbd>${x}</kbd>`).join('')}${s}</span>`).join('') }) }
  toast(s, cls = '', ms = 2600) { const e = h('div', `toast pill ${cls}`); e.textContent = s; this.toasts.append(e); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); setTimeout(() => e.remove(), ms) }
  hint(s) { const n = performance.now(); if (n - (this.hintT || -9e9) < 3200) return; this.hintT = n; this.toast(s, 'small', 2200) }
  pop(s) { const e = h('div', 'popn'); e.textContent = s; e.style.left = `${(Math.random() - 0.5) * 90}px`; this.pops.append(e); setTimeout(() => e.remove(), 1300) }
  marker(p, label) { this.mark.hidden = !p; if (p) { this.mark.style.left = `${p[0]}px`; this.mark.style.top = `${p[1]}px`; this.mark.firstChild.textContent = label } }
  fallCard(title, why) { this.card?.remove(); this.card = h('div', 'fallcard pill', `<h3></h3><p><em></em></p><p>${t('nohurt')}</p>`); this.card.querySelector('h3').textContent = title; this.card.querySelector('em').textContent = why; this.el.append(this.card) }
  clearCard() { this.card?.remove(); this.card = null }
  async fade(fn) { this.fadeEl.classList.add('on'); await new Promise((r) => setTimeout(r, 300)); await fn(); await new Promise((r) => setTimeout(r, 90)); this.fadeEl.classList.remove('on') }

  /** The facade as a mini map: one column per strip. */
  map(mask, H, pl, strips) {
    const c = this.cv.getContext('2d'), W = 150, HH = 840, pad = 12, Y = (y) => HH - pad - (y / (H + 2)) * (HH - pad * 2), rows = mask.cells.length / 3
    c.clearRect(0, 0, W, HH); c.fillStyle = '#2a1838'; c.beginPath(); c.roundRect(14, Y(H) - 9, 122, Y(0) - Y(H) + 18, 16); c.fill(); c.fillStyle = '#f3dfc0'; c.beginPath(); c.roundRect(20, Y(H) - 3, 110, Y(0) - Y(H) + 6, 11); c.fill()
    for (const q of mask.cells) {
      const x = 27 + q.strip * 34, y0 = Y(q.y + q.h / 2), hh = Math.max(4, Y(q.y - q.h / 2) - y0 - 2), p = mask.progress(q)
      c.fillStyle = '#a8957a'; c.beginPath(); c.roundRect(x, y0, 28, hh, 4); c.fill()
      if (p > 0.02) { c.fillStyle = q.done ? '#2fb573' : '#7fd0f0'; c.beginPath(); c.roundRect(x, y0, q.done ? 28 : 28 * p, hh, 4); c.fill() }
    }
    const px = clamp(75 + pl.x / (strips[2] - strips[1]) * 34, 14, 136), py = Y(clamp(pl.y, 0, H + 1.5)); c.fillStyle = '#2a1838'; c.beginPath(); c.arc(px, py, 13, 0, 7); c.fill(); c.fillStyle = '#ff7a2e'; c.beginPath(); c.arc(px, py, 8.5, 0, 7); c.fill()
    const r = this.cv.getBoundingClientRect(); const m = Math.max(0, Math.round(pl.y - 0.88))
    this.alt.style.top = `${r.top + py / HH * r.height}px`; this.once('a', m, () => { this.alt.innerHTML = `${m}<small> ${t('m')}</small>` })
  }
}

export class Menus {
  constructor(root, app) { this.root = root; this.app = app; this.el = null }
  close() { this.el?.remove(); this.el = null; this.kind = null }
  put(e, kind) { this.close(); this.el = e; this.kind = kind; this.root.append(e) }
  main(levels, save, sel) {
    const e = h('div', 'menu'); e.innerHTML = `<div><div class="logo"><span>High</span><span>Rinse</span></div><p class="tag">${t('tag')}</p></div><div><div class="jobs">${levels.map((l, i) => { const b = save.best[l.id]; return `<button class="jobc ${i === sel ? 'sel' : ''}" data-i="${i}"><b>${t('lv_' + l.id)}</b>${t(`lv_${l.id}_d`)}<i>${stars(b?.stars || 0)}<span>${b ? fmt(b.time) : ''}</span></i></button>` }).join('')}</div><div class="mrow" style="margin-top:26px"><button class="go">${t('play')}</button><button class="ghost st">${t('settings')}</button><small>${t('coop')}</small></div></div>`
    e.querySelectorAll('.jobc').forEach((b) => { b.onclick = () => this.app.pickLevel(+b.dataset.i); b.ondblclick = () => this.app.start() }); e.querySelector('.go').onclick = () => this.app.start(); e.querySelector('.st').onclick = () => this.settings(() => this.app.toMenu(true))
    this.put(e, 'main')
  }
  pause() {
    const e = h('div', 'veil', `<div class="card"><h2>${t('paused')}</h2><div class="col"><button class="a">${t('cont')}</button><button class="ghost b">${t('settings')}</button><button class="ghost c">${t('restart')}</button><button class="ghost d">${t('quit')}</button></div></div>`), q = (s) => e.querySelector(s)
    q('.a').onclick = () => this.app.resume(); q('.b').onclick = () => this.settings(() => this.pause()); q('.c').onclick = () => this.app.start(); q('.d').onclick = () => this.app.toMenu(); this.put(e, 'pause')
  }
  settings(back) {
    const s = this.app.save.settings, seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${s[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`
    const e = h('div', 'veil', `<div class="card"><h2>${t('settings')}</h2><div class="col"><label class="set">${t('sens')}<input type="range" min=".3" max="2.5" step=".05" data-k="sens" value="${s.sens}"></label><label class="set">${t('vol')}<input type="range" min="0" max="1" step=".05" data-k="vol" value="${s.vol}"></label><label class="set">${t('music')}<input type="range" min="0" max="1" step=".05" data-k="music" value="${s.music}"></label><div class="set">${t('gfx')}${seg('gfx', [['low', t('low')], ['mid', t('mid')], ['high', t('high')]])}</div><div class="set">${t('lang')}${seg('lang', langs.map((l) => [l, { en: 'English', ru: 'Русский' }[l]]))}</div><button class="a" style="margin-top:8px">OK</button></div></div>`)
    e.querySelectorAll('input').forEach((i) => { i.oninput = () => { s[i.dataset.k] = +i.value; this.app.applySettings() } })
    e.querySelectorAll('.seg button').forEach((b) => { b.onclick = () => { s[b.parentNode.dataset.k] = b.dataset.v; setLang(s.lang || getLang()); this.app.applySettings(); this.settings(back) } })
    e.querySelector('.a').onclick = () => back(); this.put(e, 'settings')
  }
  result(r, hasNext) {
    const e = h('div', 'veil corner', `<div class="card res"><h2>${t('r_title')}</h2>${stars(r.stars)}<dl><dt>${t('r_pay')}</dt><dd>$${r.cash}</dd><dt>${t('r_time')}</dt><dd>${fmt(r.time)}</dd><dt>${t('r_falls')}</dt><dd>${r.falls}</dd></dl><div class="col">${hasNext ? `<button class="n">${t('r_next')}</button>` : ''}<button class="${hasNext ? 'ghost ' : ''}m">${t('r_menu')}</button></div></div>`)
    const n = e.querySelector('.n'); if (n) n.onclick = () => this.app.next(); e.querySelector('.m').onclick = () => this.app.toMenu(); this.put(e, 'result')
  }
}
