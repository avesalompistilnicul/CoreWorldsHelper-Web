// Small rendering helpers shared by all screens: escaping, click handlers, modals, CW components.
import { icon } from './icons.js';
import { ACTORS, BADGES, RULEBOOKS, configView } from './data/model.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { icon };

// Click handlers: act(fn) returns an attribute string; one delegated listener calls them.
let handlers = new Map(), seq = 0;
export function act(fn) { const id = 'a' + (++seq); handlers.set(id, fn); return `data-act="${id}"`; }
export function resetHandlers() { handlers = new Map(); }
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = handlers.get(el.dataset.act);
  if (fn) { e.preventDefault(); e.stopPropagation(); fn(e, el); }
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act][role="button"]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape') closeModal();
});

// Modals: a stack, so the rulebook can open on top of the action sheet.
const modals = [];
export function openModal({ title = '', body = '', foot = '', cls = '', onMount, left = '' }) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-head"><div class="side">${left}</div><div class="mt">${esc(title)}</div>
      <div class="side right"><button class="tb-btn" ${act(() => closeModal())}>Done</button></div></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
  back.addEventListener('click', (e) => { if (e.target === back) closeModal(); });
  document.body.appendChild(back);
  document.body.style.overflow = 'hidden';
  const m = { el: back, onClose: null };
  modals.push(m);
  onMount && onMount(back.querySelector('.modal'), m);
  return m;
}
export function closeModal() {
  const m = modals.pop();
  if (!m) return;
  m.onClose && m.onClose();
  m.el.remove();
  if (!modals.length) document.body.style.overflow = '';
}
export const closeAllModals = () => { while (modals.length) closeModal(); };

export function confirmDialog({ title, message, confirm, danger = true, onConfirm }) {
  openModal({
    title, cls: 'dialog',
    body: `<p style="margin-top:0">${esc(message)}</p>
      <div class="stack tight"><button class="bigbtn ${danger ? 'red' : ''}" ${act(() => { closeModal(); onConfirm(); })}><span class="bt">${esc(confirm)}</span></button>
      <button class="smallbtn" style="justify-content:center" ${act(() => closeModal())}>Cancel</button></div>`,
  });
}

export function toast(text) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

// Rulebook link (the ? button). Opens the viewer lazily to keep first load light.
export function helpBtn(ref, label = 'Show in rulebook') {
  if (!ref) return '';
  return `<button class="qbtn" title="${esc(label)}" aria-label="${esc(label)}" ${act(() => openRulebook(ref))}>?</button>`;
}
export async function openRulebook(ref) {
  const m = await import('./rulebook.js');
  m.showRulebook(ref);
}
export const bookTitle = (ref) => RULEBOOKS[ref.book]?.title || ref.book;
export function showInBookBtn(ref) {
  return `<button class="smallbtn" ${act(() => openRulebook(ref))}>${icon('book.fill')} Show in ${esc(bookTitle(ref))}, page ${ref.page}</button>`;
}

export function sectionHeader(title, subtitle, ref) {
  return `<div class="sechead"><div class="grow"><div class="t">${esc(title)}</div>${subtitle ? `<div class="s">${esc(subtitle)}</div>` : ''}</div>${helpBtn(ref)}</div>`;
}
export function groupHeader(title, gold = false) {
  return `<div class="grouphead ${gold ? 'gold' : ''}"><div class="t">${esc(title.toUpperCase())}</div><div class="line"></div></div>`;
}

export function configChips(config) {
  const c = configView(config).challenge;
  const chips = ['Core Worlds', config.galacticOrders && 'Galactic Orders', config.revolution && 'Revolution', config.nemesisPromos && 'Promos'].filter(Boolean);
  return `<div class="chips">${chips.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}
    <span class="chip" style="color:${c.color}">${esc(c.title)} · ${esc(c.colorName)}</span></div>`;
}

/// One checklist step: tap to check, ? opens the rulebook quote.
export function checklistRow({ actor, title, detail, ref, done, toggle, reminder = false, visual = null, accessory = '' }) {
  const a = ACTORS[actor] || ACTORS.table;
  const cls = actor === 'nemesis' ? 'nemesis-panel' : `panel ${actor === 'table' ? 't-white' : ''}`;
  const chk = reminder ? `<span class="chk reminder-tag">${icon('info.circle', 'lg')}</span>`
    : `<span class="chk">${icon(done ? 'checkmark.circle.fill' : 'circle', 'lg')}</span>`;
  const tap = !reminder && toggle ? `role="button" tabindex="0" ${act(toggle)}` : '';
  return `<div class="${cls} step ${done && !reminder ? 'done' : ''} ${tap ? 'tappable' : ''}">
    <div class="row top grow" ${tap} style="gap:12px">${chk}
      <div class="body"><div class="actor ${a.id}">${icon(a.icon)} ${esc(a.label)}${reminder ? ' · Note' : ''}</div>
        <div class="stitle">${esc(title)}</div>${detail ? `<div class="sdetail">${esc(detail)}</div>` : ''}
        ${visual ? stepVisual(visual) : ''}</div></div>
    ${helpBtn(ref)}
  </div>${accessory ? `<div class="step-acc">${accessory}</div>` : ''}`;
}

export function stepVisual(v) {
  if (!v) return '';
  switch (v.type) {
    case 'symbol':
      return `<div class="vis vis-symbol"><img src="img/${esc(v.image)}.png" alt=""><div><div class="small" style="font-weight:700">${esc(v.name)}</div><div class="small muted">${esc(v.caption)}</div></div></div>`;
    case 'challengeBadges': {
      const mode = v.value.id;
      const keep = BADGES.filter((b) => b.modes.includes(mode)), rem = BADGES.filter((b) => !b.modes.includes(mode));
      const row = (label, bg, list, cls) => `<div class="row"><span class="tiny" style="width:64px;text-align:center;font-weight:900;letter-spacing:.08em;padding:4px 0;border-radius:6px;background:${bg};color:#fff">${label}</span>
        <div class="badges ${cls}">${list.map((b) => `<img src="img/${b.image}.png" alt="${b.image}">`).join('')}</div></div>`;
      return `<div class="vis stack tight">${row('KEEP', '#2F6B3A', keep, '')}${row('REMOVE', '#7D2228', rem, 'remove')}
        <div class="small" style="color:#3A5A2A;font-weight:700">${icon('checkmark')} Check: 40 cards remain</div></div>`;
    }
    case 'factionTokens': {
      const counts = [3, 2, 2, 1, 1], num = ['I', 'II', 'III', 'IV', 'V'];
      return `<div class="vis" style="background:rgba(236,203,120,.35);border-radius:10px;padding:8px">
        <div class="tokchart">${counts.map((c, i) => `<div class="${i === v.sector - 1 ? 'cur' : ''}"><div class="tiny">${num[i]}</div><div style="font-weight:800">${c}</div></div>`).join('')}</div>
        <div class="tiny" style="margin-top:6px">Sector ${num[Math.max(0, Math.min(4, v.sector - 1))]} now. Always check the chart on the card itself.</div></div>`;
    }
    case 'nemesisCard': return `<div class="vis">${nemesisCardResolve()}</div>`;
    default: return '';
  }
}

export function nemesisCardResolve() {
  const steps = ['Draw the top card.', 'Try the top Command.', 'Done: the turn ends. Not possible: try the next one down.', 'No Command possible: no action this turn.'];
  return `<div class="resolve" style="background:rgba(236,203,120,.35);border-radius:10px;padding:8px;color:var(--ink)">
    <img src="img/NemesisCardSample.jpg" alt="A Nemesis card" style="border:1px solid var(--bronze)">
    <ol>${steps.map((s) => `<li style="margin-bottom:6px">${esc(s)}</li>`).join('')}</ol></div>`;
}

export function filterBar(current, set) {
  const opts = [[null, 'All'], ['player', 'You'], ['nemesis', 'Nemesis'], ['table', 'Table']];
  return `<div class="seg" role="group" aria-label="Filter">${opts.map(([v, l]) => `<button class="${current === v ? 'on' : ''}" ${act(() => set(v))}>${l}</button>`).join('')}</div>`;
}
export function checkAllBtn(allDone, onCheck, onUncheck) {
  return `<button class="checkall" title="${allDone ? 'Uncheck all' : 'Check all'}" aria-label="${allDone ? 'Uncheck all' : 'Check all'}" ${act(allDone ? onUncheck : onCheck)}>${icon(allDone ? 'checkmark.circle.badge.xmark' : 'checklist.checked', 'lg')}</button>`;
}

export function proceedBtn({ title, note, iconName, onClick, cls = '' }) {
  return `<button class="bigbtn ${cls}" ${act(onClick)}>${icon(iconName, 'lg')}<div class="grow"><div class="bt">${esc(title)}</div>${note ? `<div class="bs">${esc(note)}</div>` : ''}</div>${icon('chevron.right')}</button>`;
}
export function stepsToCheck(left, note) {
  return `<div class="panel t-light row grow">${icon('checklist', 'lg')}<div class="grow"><div class="title t-s">${left} STEP${left === 1 ? '' : 'S'} TO CHECK</div><div class="small muted">${esc(note)}</div></div></div>`;
}
export function backChevron(onClick, label = 'Back') {
  return `<button class="panel" style="padding:14px" aria-label="${label}" ${act(onClick)}>${icon('chevron.left', 'lg')}</button>`;
}
