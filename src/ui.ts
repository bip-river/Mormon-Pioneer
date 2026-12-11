// HTML overlay for all text and controls. Text lives in the DOM (not the canvas)
// so it scales with the player's text size and works with screen readers.
import { G, condition, settings } from './state';

const root = () => document.getElementById('ui')!;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function clear() {
  root().querySelectorAll(':scope > :not(#captions)').forEach(n => n.remove());
  hudEl = null;
}

// ---------- HUD ----------
let hudEl: HTMLElement | null = null;
export function hud(place: string) {
  hudEl?.remove();
  hudEl = el('div', 'hud');
  hudEl.innerHTML = `<div class="place"><b>${esc(place)}</b><span id="date"></span></div><div class="meters" id="meters"></div>`;
  root().appendChild(hudEl);
  updateHud();
  measureHud();
}
/** Cards and toasts sit below the HUD, so they never cover it. */
function measureHud() {
  const h = hudEl ? hudEl.getBoundingClientRect().bottom : 16;
  document.documentElement.style.setProperty('--hudH', `${Math.round(h)}px`);
}
window.addEventListener('resize', () => setTimeout(measureHud, 50));
/** The trail progress line lives inside the HUD's place box. */
export function hudTrail(from: string, to: string) {
  const box = hudEl?.querySelector('.place');
  if (!box) return;
  box.insertAdjacentHTML('beforeend', `<div class="trail"><i><em id="prog"></em></i><span>${esc(from)}</span><span>${esc(to)}</span></div>`);
  measureHud();
}
export function updateHud() {
  if (!hudEl) return;
  hudEl.querySelector('#date')!.textContent = G.date;
  const m = (label: string, v: number, warn = 30) =>
    `<div class="m${v < warn ? ' low' : ''}"><span>${label}</span><i><em style="width:${v}%"></em></i></div>`;
  // The family, by name: health is shown in words, never as numbers.
  const fam = G.family.map(p => {
    const c = condition(p);
    return `<span class="p ${c.replace(' ', '-')}" title="${esc(p.name)}: ${c}">${esc(p.name)}${c === 'well' || c === 'tired' ? '' : ` <small>${c}</small>`}</span>`;
  }).join('');
  hudEl.querySelector('#meters')!.innerHTML =
    m('Food', G.food) + m('Spirits', G.morale) + m('Wagon', G.wagon) + (G.flags.onIce ? m('Ice', G.ice, 40) : '') +
    `<div class="famrow">${fam}</div>`;
}
export function hideHud() { hudEl?.remove(); hudEl = null; measureHud(); }

// ---------- Choice card ----------
export interface Choice { label: string; hint?: string; run: () => void }
let keyHandler: ((e: KeyboardEvent) => void) | null = null;

export function card(title: string, body: string, choices: Choice[], opts: { kicker?: string; side?: boolean } = {}): Promise<number> {
  return new Promise(resolve => {
    const c = el('div', 'card' + (opts.side ? ' side' : ''));
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-label', title);
    c.innerHTML = `${opts.kicker ? `<div class="kicker">${esc(opts.kicker)}</div>` : ''}<h2>${esc(title)}</h2><p>${body}</p><div class="choices"></div>`;
    const box = c.querySelector('.choices')!;
    const pick = (i: number) => {
      if (keyHandler) window.removeEventListener('keydown', keyHandler);
      keyHandler = null;
      c.classList.add('out');
      setTimeout(() => c.remove(), 250);
      choices[i].run();
      resolve(i);
    };
    choices.forEach((ch, i) => {
      const b = el('button', 'choice', `<span class="n">${i + 1}</span><span><b>${esc(ch.label)}</b>${ch.hint ? `<small>${esc(ch.hint)}</small>` : ''}</span>`);
      b.addEventListener('click', e => { e.stopPropagation(); pick(i); });
      box.appendChild(b);
    });
    keyHandler = (e: KeyboardEvent) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= choices.length) pick(n - 1); };
    window.addEventListener('keydown', keyHandler);
    document.getElementById('toasts')?.replaceChildren(); // stale news; the card has the floor
    root().appendChild(c);
    (box.querySelector('button') as HTMLButtonElement)?.focus({ preventScroll: true });
  });
}

// ---------- Toast ----------
export function toast(text: string, ms = 3200) {
  if (!text) return;
  let stack = document.getElementById('toasts');
  if (!stack) { stack = el('div'); stack.id = 'toasts'; root().appendChild(stack); }
  const t = el('div', 'toast');
  t.textContent = text;
  t.setAttribute('role', 'status');
  stack.appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

// ---------- Narration line (big, centered, fades) ----------
export function narrate(text: string, ms = 4200) {
  const n = el('div', 'narrate');
  n.textContent = text;
  root().appendChild(n);
  setTimeout(() => n.classList.add('out'), ms);
  setTimeout(() => n.remove(), ms + 900);
}

// ---------- Captions for sound ----------
const live = new Map<string, number>();
export function caption(key: string, text: string, ms = 3500) {
  if (!settings.captions) return;
  let box = document.getElementById('captions');
  if (!box) { box = el('div'); box.id = 'captions'; box.setAttribute('aria-live', 'polite'); root().appendChild(box); }
  let line = box.querySelector<HTMLElement>(`[data-k="${key}"]`);
  if (!line) { line = el('div'); line.dataset.k = key; box.appendChild(line); }
  line.textContent = `[${text}]`;
  clearTimeout(live.get(key));
  live.set(key, window.setTimeout(() => line!.remove(), ms));
}

// ---------- Journal page ----------
export function journalPage(title: string, closing: string, buttons: Choice[], note = 'The Pryor family is fictional. The places, dates, weather and the people they meet along the way are drawn from the record of 1846.') {
  clear();
  hideHud();
  const j = el('div', 'journal');
  const stats = G.family.map(p => `<li><b>${esc(p.name)}</b> ${p.alive ? condition(p) : `died ${esc((p.diedOn || '').replace(/^\w+, /, ''))}`}</li>`).join('');
  j.innerHTML = `<div class="page"><h1>${esc(title)}</h1>
    ${G.journal.map((e, i) => `<div class="entry">${i === 0 || G.journal[i - 1].date !== e.date ? `<div class="d">${esc(e.date)}</div>` : ''}<p>${esc(e.text)}</p></div>`).join('')}
    <p class="closing">${esc(closing)}</p>
    <ul class="fam">${stats}</ul>
    <div class="actions"></div>
    <p class="note">${esc(note)}</p></div>`;
  const a = j.querySelector('.actions')!;
  buttons.forEach((b, i) => {
    const btn = el('button', i === 0 ? 'btn' : 'btn ghost');
    btn.textContent = b.label;
    btn.addEventListener('click', b.run);
    a.appendChild(btn);
  });
  root().appendChild(j);
}

// ---------- Lyrics for the sing-along ----------
export function lyrics(): { show: (line: string, next?: string) => void; holding: (on: boolean) => void; remove: () => void } {
  const box = el('div', 'lyrics');
  box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<p class="now"></p><p class="next"></p>';
  root().appendChild(box);
  return {
    show: (line, next = '') => { box.querySelector('.now')!.textContent = line; box.querySelector('.next')!.textContent = next; },
    holding: on => box.classList.toggle('on', on),
    remove: () => { box.classList.add('out'); setTimeout(() => box.remove(), 700); },
  };
}
