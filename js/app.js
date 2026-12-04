// Core Worlds Solo Helper (web). Screens ported from the iOS app; hash routing, no build step.
import { store, savedStatus, setupSummary, END_REASONS, OUTCOMES, LOOP_IDS, CARD, PASS } from './store.js';
import * as SetupData from './data/setup.js';
import * as TurnData from './data/turn.js';
import * as ScoringData from './data/scoring.js';
import * as HelpData from './data/help.js';
import { CHALLENGES, challengeBlurb, counts, configView } from './data/model.js';
import {
  esc, icon, act, resetHandlers, openModal, closeModal, closeAllModals, confirmDialog, helpBtn, showInBookBtn, sectionHeader, groupHeader,
  configChips, checklistRow, stepVisual, nemesisCardResolve, filterBar, checkAllBtn, proceedBtn, stepsToCheck, backChevron, bookTitle,
} from './ui.js';

const app = document.getElementById('app');
const ui = { filter: null, helpTab: 'cards', search: '', editingScores: false, tie: 'won' };

// MARK: - Routing
const go = (path) => { location.hash = '#/' + path; };
const route = () => (location.hash.replace(/^#\/?/, '') || '').split('/');
window.addEventListener('hashchange', () => { closeAllModals(); ui.filter = null; render(true); });
store.listeners.add(() => render(false));

function render(scrollTop) {
  resetHandlers();
  const [screen, a, b] = route();
  const view = ({
    '': mainMenu, play: () => playView(a === 'resume' ? 'resume' : 'new'), setup: setupView, turns: turnView,
    scoring: scoringView, games: gamesView, help: () => helpView(a, b),
  }[screen] || mainMenu)();
  const keepY = window.scrollY;
  app.innerHTML = view;
  if (scrollTop) window.scrollTo(0, 0); else window.scrollTo(0, keepY);
  const s = app.querySelector('#help-search');
  if (s) { s.addEventListener('input', () => { ui.search = s.value; render(false); const n = app.querySelector('#help-search'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }
  app.querySelectorAll('[data-score]').forEach((inp) => inp.addEventListener('input', () => { ui[inp.dataset.score] = inp.value; updateScoreForm(); }));
  if (app.querySelector('[data-score]')) updateScoreForm();
}

function topbar(title, { back = null, backLabel = 'Back', onBack = null, right = '' } = {}) {
  const backBtn = onBack || back !== null ? `<button class="tb-btn" ${act(onBack || (() => go(back)))}>${icon('chevron.left')} ${esc(backLabel)}</button>` : '';
  return `<header class="topbar"><div class="in"><div class="tb-side">${backBtn}</div><h1>${esc(title)}</h1><div class="tb-side right">${right}</div></div></header>`;
}
const helpTop = () => `<button class="tb-btn" ${act(() => go('help'))}>${icon('book.closed.fill')} Help</button>`;

// MARK: - Main menu
function mainMenu() {
  const games = store.games, won = games.filter((g) => g.outcome === 'won').length;
  const inProgress = store.hasPlayInProgress;
  const startNew = () => { store.startNewPlay(); go('play/new'); };
  return `<main class="wrap stack" style="padding-top:24px">
    <img class="logo" src="img/NemesisLogo.jpg" alt="Core Worlds Nemesis">
    <div class="subtitle-tag">SOLO HELPER</div>
    <div class="center"><button class="smallbtn" ${act(() => go('help'))}>${icon('book.closed.fill')} Help</button></div>
    <div class="menu-tiles stack">
      <button class="bigbtn" ${act(() => inProgress ? confirmDialog({
        title: 'Start a New Play?', message: `Your saved game (${savedStatus()}) will be cleared. Played games stay in the list.`,
        confirm: 'Start a New Play', onConfirm: startNew }) : startNew())}>
        ${icon('sparkles', 'xl')}<div class="grow"><div class="bt t-l">NEW PLAY</div><div class="bs">Expansions, setup instructions, turn tracker</div></div>${icon('chevron.right')}</button>
      ${inProgress ? `<button class="bigbtn red" ${act(() => go('play/resume'))}>${icon('play.circle.fill', 'xl')}
        <div class="grow"><div class="bt t-l">CONTINUE PLAY</div><div class="bs">${esc(savedStatus())}${store.setupDoneCount ? ` · Setup ${store.setupDoneCount} of ${store.activeSteps.length}` : ''}</div>
        <div style="margin-top:6px">${configChips(store.config)}</div></div>${icon('chevron.right')}</button>`
      : `<button class="bigbtn red" disabled>${icon('play.circle', 'xl')}<div class="grow"><div class="bt t-l">CONTINUE PLAY</div><div class="bs">No saved game. Start a New Play.</div></div></button>`}
      <button class="bigbtn dark span2" ${act(() => go('games'))}>${icon('list.bullet.rectangle.fill', 'xl')}
        <div class="grow"><div class="bt t-l" style="color:var(--gold)">PLAYED GAMES</div><div class="bs">${games.length ? `${games.length} game${games.length === 1 ? '' : 's'} · ${won} won` : 'Date, expansions, scores and who won'}</div></div>${icon('chevron.right')}</button>
    </div>
    <p class="footer-note">Unofficial, free fan-made helper for solo play of <i>Core Worlds</i> with the <i>Nemesis</i> add-on.<br>
      Core Worlds and its rulebooks and artwork belong to their publisher and designer; they are included here for reference only.<br>
      Your games are saved in this browser only.</p>
  </main>`;
}

// MARK: - New Play / Continue Play
function playView(mode) {
  const c = store.config;
  const toggle = (k) => () => store.set((s) => { s.config[k] = !s.config[k]; });
  const exp = (title, sub, img, key, ref) => {
    const on = key ? c[key] : true;
    return `<div class="panel expcard ${on ? 'on' : 'off'}" ${key ? `role="button" tabindex="0" ${act(toggle(key))}` : ''} style="cursor:${key ? 'pointer' : 'default'}">
      <img class="art" src="img/${img}.jpg" alt=""><div class="txt"><div style="font-weight:700">${esc(title)}</div><div class="small muted">${esc(sub)}</div></div>
      ${helpBtn(ref)}<span class="tog">${icon(!key ? 'checkmark.circle.fill' : on ? 'checkmark.circle.fill' : 'circle', 'lg')}</span></div>`;
  };
  const setupDone = store.setupDoneCount, total = store.activeSteps.length, t = store.turn;
  const header = `<div class="panel row">${icon(mode === 'new' ? 'sparkles' : 'play.circle.fill', 'xl')}<div class="grow">
    <div class="title t-xl">${mode === 'new' ? 'NEW PLAY' : 'CONTINUE PLAY'}</div>
    <div class="small muted">${mode === 'new' ? 'Pick expansions and Challenge Mode, then set up and play.' : esc(savedStatus())}</div></div></div>`;
  const choose = mode === 'new' ? `<div class="cols two">
    <section class="stack tight">${sectionHeader('Expansions', "Pick what's on the table. The Nemesis Deck and set up adapt.", SetupData.expansionsRef)}
      ${exp('Core Worlds', 'Base game · always included', 'BaseArt', null, SetupData.baseRef)}
      ${exp('Galactic Orders', 'Galactic Order Cards, Faction Tokens, Events', 'GalacticOrdersArt', 'galacticOrders', SetupData.galacticOrdersRef)}
      ${exp('Revolution', 'Advancements, Heroic Tactics, Dagda', 'RevolutionArt', 'revolution', SetupData.revolutionRef)}
      ${exp('Nemesis Promo Cards', '30 promos from the Nemesis box', 'CardArtHeroic', 'nemesisPromos', SetupData.promosRef)}</section>
    <section class="stack tight">${sectionHeader('Challenge Mode', 'Changes how the Nemesis behaves at key moments.', SetupData.challengeModeRef)}
      <div class="row" style="align-items:stretch">${Object.values(CHALLENGES).map((m) => `<button class="chal ${c.challenge === m.id ? 'sel' : ''}" ${act(() => store.set((s) => { s.config.challenge = m.id; }))}>
        <div class="tri" style="background:${m.color}">${icon('triangle.fill')}</div><div class="title t-s">${m.title}</div><div class="tiny muted">${m.colorName}</div></button>`).join('')}</div>
      <div class="small muted">${esc(challengeBlurb(configView(c).challenge))}</div></section></div>`
    : `<div class="panel t-gold stack tight"><div class="title t-s" style="color:var(--gold)">SAVED GAME</div>${configChips(c)}
      <div class="small muted">Expansions and Challenge Mode are fixed for this game. Start a New Play to change them.</div></div>`;
  return topbar(mode === 'new' ? 'New Play' : 'Continue Play', { back: '', backLabel: 'Menu', right: helpTop() })
    + `<main class="wrap stack">${header}${choose}
    ${sectionHeader(mode === 'new' ? 'Then play' : 'Pick up where you left off', 'Set up the table, then follow the turns.')}
    <div class="cols two">
      ${proceedBtn({ title: 'SETUP INSTRUCTIONS', iconName: 'list.bullet.clipboard.fill', onClick: () => go('setup'),
        note: setupDone === 0 ? `${total} steps for you, the Nemesis and the table` : `${setupDone} of ${total} steps checked` })}
      ${proceedBtn({ title: 'TURN TRACKER', iconName: 'flag.2.crossed.fill', cls: 'red', onClick: () => go(t.gameOver ? 'scoring' : 'turns'),
        note: t.gameOver ? 'Game over: scoring' : t.round === 1 && t.completed.length === 0 ? '10 Rounds, 6 phases, the Nemesis card guide' : `Continue: Round ${t.round} of 10` })}
    </div>
    <div class="row" style="justify-content:center;flex-wrap:wrap">
      <button class="smallbtn danger" ${act(() => confirmDialog({ title: 'Reset setup checkmarks?', message: 'All setup checkmarks cleared, back to the first setup step.', confirm: 'Reset setup', onConfirm: () => store.resetProgress() }))}>${icon('arrow.counterclockwise')} Reset setup</button>
      <button class="smallbtn danger" ${act(() => confirmDialog({ title: 'Reset the turn tracker?', message: 'Back to Round 1 with no turn checkmarks. Setup checkmarks stay.', confirm: 'Reset turns', onConfirm: () => store.newGame() }))}>${icon('arrow.counterclockwise')} Reset turns</button>
    </div></main>`;
}

// MARK: - Step-by-step setup
const SETUP_SHORT = {
  deck: ['Nemesis Deck', 'rectangle.stack.fill'], pool: ['Card Pool', 'square.stack.3d.up.fill'], table: ['Table', 'square.grid.3x3.fill'],
  home: ['Home Worlds', 'globe.europe.africa.fill'], you: ['Your Empire', 'person.fill'], nemesis: ['Nemesis', 'eye.fill'], draft: ['Draft', 'hand.draw.fill'],
};
function setupView() {
  const cfg = store.cfg, sections = store.setupSections;
  const index = Math.min(Math.max(store.setupIndex, 0), sections.length - 1);
  const sec = sections[index];
  const all = sec.stepsFor(cfg), steps = sec.stepsFor(cfg, ui.filter);
  const left = all.filter((s) => !store.completed.has(s.id)).length;
  const progress = store.activeSteps, doneN = store.setupDoneCount;
  const bar = `<nav class="phasebar">${sections.map((s, i) => {
    const [short, ic] = SETUP_SHORT[s.id] || [s.title, 'circle'];
    const ok = s.stepsFor(cfg).every((x) => store.completed.has(x.id));
    return `<button class="${i === index ? 'cur' : ok ? 'ok' : ''}" ${act(() => store.goToSetupSection(i))}>${icon(ok && i !== index ? 'checkmark.circle.fill' : ic)}<span>${esc(short)}</span></button>`;
  }).join('')}</nav>`;
  const rows = steps.map((st) => checklistRow({ actor: st.actor, title: st.title(cfg), detail: st.detail(cfg), ref: st.ref,
    done: store.completed.has(st.id), toggle: () => store.toggleSetup(st), visual: st.visual ? st.visual(cfg) : null })).join('');
  const isLast = index === sections.length - 1;
  let footer;
  if (left > 0) footer = stepsToCheck(left, ui.filter ? 'Check them all to move on. Some may be hidden by the filter: switch to All.' : 'Check them all to move on.');
  else if (!isLast) { const n = sections[index + 1]; footer = proceedBtn({ title: `ON TO ${(SETUP_SHORT[n.id]?.[0] || n.title).toUpperCase()}`, note: 'All steps done. Onward!', iconName: SETUP_SHORT[n.id]?.[1] || 'chevron.right', onClick: () => { store.goToSetupSection(index + 1); window.scrollTo(0, 0); } }); }
  else footer = proceedBtn({ title: 'SETUP COMPLETE: START ROUND 1', note: 'On to the turn tracker.', iconName: 'flag.2.crossed.fill', cls: 'red', onClick: () => go(store.turn.gameOver ? 'scoring' : 'turns') });
  return topbar('Setup', { back: 'play/resume', right: helpTop() }) + `<main class="wrap stack">
    ${bar}
    <div class="toolsrow">${filterBar(ui.filter, (v) => { ui.filter = v; render(false); })}<span class="small muted">Step ${index + 1} of ${sections.length} · ${doneN} of ${progress.length} checked</span>
      ${checkAllBtn(left === 0, () => store.checkAllSetup(all), () => store.uncheckAllSetup(all))}</div>
    ${sectionHeader(sec.title, sec.subtitle)}
    <div class="stack tight">${rows || `<div class="panel small muted">Nothing for ${ui.filter === 'player' ? 'you' : ui.filter} in this step. Switch to All.</div>`}</div>
    <div class="row">${index > 0 ? backChevron(() => { store.goToSetupSection(index - 1); window.scrollTo(0, 0); }) : ''}${footer}</div>
</main>`;
}

// MARK: - Turn tracker
function roundDots(round) {
  let h = '<div class="dots" aria-label="Round ' + round + ' of 10">';
  for (let s = 0; s < 5; s++) { h += '<span class="sec">'; for (let r = 1; r <= 2; r++) { const n = s * 2 + r; h += `<i class="${n < round ? 'past' : n === round ? 'cur' : ''}"></i>`; } h += '</span>'; }
  return h + '</div>';
}
function canReach(i) { return TurnData.phases.slice(0, i).every((p) => store.remaining(p) === 0); }

function turnView() {
  if (store.turn.gameOver) return gameOverView();
  const ctx = store.ctx, t = store.turn;
  const phase = store.currentPhase, pi = t.phaseIndex;
  const allSteps = TurnData.phases.flatMap((p) => p.stepsFor(ctx)).filter(counts);
  const doneN = allSteps.filter((s) => store.isDone(s)).length;
  const roundPanel = `<div class="panel stack tight">
    <div class="row"><div class="grow"><span class="title t-xl">ROUND ${ctx.round}</span> <span class="muted small">of 10 · Sector ${ctx.sectorNumeral}${ctx.round >= 9 ? ' · The Core Worlds' : ''}</span></div>${helpBtn(TurnData.roundsRef)}</div>
    ${roundDots(ctx.round)}
    <div class="small">Destiny Marker: <b>${ctx.youHaveDestiny ? 'you' : 'the Nemesis'}</b> act${ctx.youHaveDestiny ? '' : 's'} first</div>
    ${ctx.round === 1 ? `<div class="row" style="flex-wrap:wrap"><span class="small muted">Who starts with the Destiny Marker? (lowest Home World Number)</span>
      <div class="seg"><button class="${t.youStartWithDestiny ? 'on' : ''}" ${act(() => store.setDestinyStart(true))}>You</button><button class="${!t.youStartWithDestiny ? 'on' : ''}" ${act(() => store.setDestinyStart(false))}>Nemesis</button></div></div>` : ''}
    <div class="progress"><div style="width:${allSteps.length ? (100 * doneN / allSteps.length) : 0}%"></div></div>
    <div class="tiny muted">${doneN} of ${allSteps.length} steps done this Round</div></div>`;
  const bar = `<nav class="phasebar">${TurnData.phases.map((p, i) => {
    const ok = store.remaining(p) === 0, cur = i === pi;
    return `<button class="${cur ? 'cur' : ok ? 'ok' : ''}" ${canReach(i) || cur ? '' : 'disabled'} ${act(() => store.goToPhase(i))}>${icon(ok && !cur ? 'checkmark.circle.fill' : p.icon)}<span>${esc(p.title.replace(' Phase', ''))}</span></button>`;
  }).join('')}</nav>`;
  const phaseSteps = phase.stepsFor(ctx);
  const visible = phase.stepsFor(ctx, ui.filter).filter((s) => !LOOP_IDS.includes(s.id));
  const rows = visible.map((st) => checklistRow({ actor: st.actor, title: st.title(ctx), detail: st.detail(ctx), ref: st.ref,
    done: store.isDone(st), reminder: st.reminder, toggle: () => store.toggleTurn(st), visual: st.visual ? st.visual(ctx) : null })).join('');
  const isAction = phaseSteps.some((s) => LOOP_IDS.includes(s.id));
  const left = store.remaining(phase);
  const allDone = phaseSteps.filter((s) => !s.reminder).every((s) => store.isDone(s));
  return topbar('Turn Tracker', { back: 'play/resume', right: `${helpTop()}<button class="tb-btn" aria-label="More" ${act(turnMenu)}>${icon('ellipsis.circle')}</button>` })
    + `<main class="wrap stack"><div class="cols two">${roundPanel}<div class="stack tight">${configChips(store.config)}${bar}
      <div class="toolsrow">${filterBar(ui.filter, (v) => { ui.filter = v; render(false); })}${checkAllBtn(allDone, () => store.checkAllPhase(phase), () => store.uncheckAllPhase(phase))}</div></div></div>
    ${sectionHeader(`${phase.number} · ${phase.title}`, phase.subtitle, phase.ref)}
    <div class="stack tight">${rows || (isAction ? '' : `<div class="panel small muted">Nothing for ${ui.filter === 'player' ? 'you' : ui.filter} in this phase.</div>`)}</div>
    ${isAction ? actionLoop(ctx) : ''}
    <div class="row">${pi > 0 ? backChevron(() => store.goToPhase(pi - 1), 'Previous phase') : ''}${turnFooter(ctx, phase, left)}</div></main>`;
}

function turnFooter(ctx, phase, left) {
  const t = store.turn, pi = t.phaseIndex;
  const note = 'All steps done. Onward!';
  if (ctx.isLastRound && store.actionStage === 'done' && pi >= 3 && left === 0)
    return proceedBtn({ title: 'END THE GAME', note: 'Both passed in Round 10. On to scoring.', iconName: 'flag.checkered', cls: 'red', onClick: () => { store.endGame('round10'); go('scoring'); } });
  if (left > 0) return stepsToCheck(left, ui.filter ? 'Check them all to move on. Some may be hidden by the filter: switch to All.' : 'Check them all to move on.');
  if (pi < TurnData.phases.length - 1) { const n = TurnData.phases[pi + 1]; return proceedBtn({ title: `ON TO ${n.title.toUpperCase()}`, note, iconName: n.icon, onClick: () => { store.goToPhase(pi + 1); window.scrollTo(0, 0); } }); }
  if (ctx.isLastRound) return `<div class="center grow" style="color:var(--gold);font-weight:700;padding:14px">${icon('flag.checkered')} Last Round. The game ends when you have both passed.</div>`;
  return proceedBtn({ title: `START ROUND ${ctx.round + 1}`, note, iconName: 'arrow.forward.circle.fill', onClick: () => { store.nextRound(); window.scrollTo(0, 0); } });
}

function turnMenu() {
  openModal({ title: 'Turn tracker', cls: 'dialog', body: `<div class="stack tight">
    <button class="smallbtn" ${store.turn.round > 1 ? '' : 'disabled'} ${act(() => { closeModal(); store.previousRound(); })}>${icon('arrow.uturn.backward')} Previous Round</button>
    <button class="smallbtn danger" ${act(() => { closeModal(); confirmDialog({ title: 'Start a new game?', message: 'Back to Round 1 with no turn checkmarks. Setup checkmarks stay.', confirm: 'New game', onConfirm: () => store.newGame() }); })}>${icon('arrow.counterclockwise')} New game</button>
    <button class="smallbtn" ${act(() => { closeModal(); go(''); })}>${icon('house.fill')} Main menu</button></div>` });
}

function passRule(ic, text, ref) {
  return `<div class="passrule">${icon(ic)}<div class="grow">${esc(text)}</div>${helpBtn(ref)}</div>`;
}

function actionLoop(ctx) {
  const log = store.actionLog, stage = store.actionStage;
  const name = (x) => x.nemesis ? (x.action === PASS ? 'Pass' : 'Top card') : (TurnData.actions.find((a) => a.id === x.action)?.title || x.action);
  const ic = (x) => x.nemesis ? (x.action === PASS ? 'hand.raised.fill' : 'eye.fill') : (TurnData.actions.find((a) => a.id === x.action)?.icon || 'circle');
  const pending = stage === 'yourTurn' ? '<span class="tc pend">Your turn…</span>' : (stage === 'nemesisCard' || stage === 'nemesisPass') ? '<span class="tc pend">Nemesis…</span>' : '';
  const trail = `<div class="trail">${log.map((x) => `<span class="tc ${x.nemesis ? 'nem' : 'you'}">${icon(ic(x))} ${esc(name(x))}</span>`).join('')}${pending}
    ${log.length ? `<button class="smallbtn" style="padding:4px 8px" aria-label="Undo last turn" ${act(() => store.undoTurn())}>${icon('arrow.uturn.backward')} Undo</button>` : ''}</div>`;
  let body = '';
  if (stage === 'nemesisCard') {
    const st = TurnData.step('act.nemesis');
    const firstPass = store.youHaveDestiny && log.length === 1 && !log[0].nemesis && log[0].action === PASS;
    const acc = `${firstPass ? passRule('exclamationmark.circle.fill', 'You passed on your first turn, so the Nemesis performs one player turn before passing.', TurnData.firstTurnPassRef) : ''}
      <div class="row" style="flex-wrap:wrap;margin-top:8px">
        <button class="nemesis-panel row grow" style="padding:10px" ${act(openGuide)}>${icon('rectangle.portrait.on.rectangle.portrait.angled.fill', 'lg')}<div class="grow"><div class="command">Nemesis card</div><div class="tiny">How to resolve it</div></div>${icon('chevron.right')}</button>
      </div>
      <div class="row" style="margin-top:8px"><button class="smallbtn danger" ${act(() => confirmDialog({ title: 'End the game?', message: 'If the Nemesis Deck is empty at the start of a Nemesis turn, the game ends immediately.', confirm: 'End the game', onConfirm: () => { store.endGame('nemesisDeckEmpty'); go('scoring'); } }))}>${icon('rectangle.stack.badge.minus')} Nemesis Deck empty? End the game</button>${helpBtn(TurnData.deckEmptyRef)}</div>`;
    body = checklistRow({ actor: 'nemesis', title: st.title(ctx), detail: st.detail(ctx), ref: st.ref, done: false, toggle: () => store.logTurn(true, CARD), accessory: acc });
  } else if (stage === 'yourTurn') {
    const list = TurnData.actions.filter((a) => a.applies(ctx));
    body = `<div class="panel stack tight"><div class="title t-s" style="color:var(--chrome-l)">${icon('hand.tap.fill')} YOUR TURN · TAP AN OPTION</div>
      <div class="actiongrid">${list.map((a) => `<button class="actbtn ${a.id === 'pass' ? 'pass' : a.free ? 'free' : ''}" ${act(() => openAction(a, true))}>${icon(a.icon, 'lg')}<div class="grow"><div class="at">${esc(a.title)}</div><div class="ac">${esc(a.cost)}</div></div></button>`).join('')}</div></div>`;
  } else if (stage === 'nemesisPass') {
    const st = TurnData.step('act.nemesis.passed');
    const acc = passRule('bolt.circle.fill', 'Target World has an Energy Token on it? The Nemesis conquers that World immediately, then passes.', TurnData.passEnergyTokenRef)
      + (ctx.isLastRound ? passRule('globe.europe.africa.fill', 'Round 10: Target World is a Core World? The Nemesis conquers that Core World immediately, before the game ends.', TurnData.passCoreWorldRef)
        + passRule('flag.checkered', 'Round 10: once you have both passed, the game ends. Then go to scoring.', TurnData.gameEndsRef) : '');
    body = checklistRow({ actor: 'nemesis', title: st.title(ctx), detail: st.detail(ctx), ref: st.ref, done: false, toggle: () => store.logTurn(true, PASS), accessory: `<div class="panel t-gold">${acc}</div>` });
  } else {
    body = `<div class="panel row" style="--tint:var(--std)">${icon('checkmark.seal.fill', 'xl')}<div class="grow"><div class="title t-m">BOTH PASSED</div>
      <div class="small muted">${ctx.isLastRound ? 'That was Round 10: the game ends.' : 'Action Phase done. On to the Discard Phase.'}</div></div></div>`;
  }
  return `<section class="stack tight">${trail}${body}</section>`;
}

function openAction(a, canTake) {
  const ctx = store.ctx;
  const isPass = a.id === 'pass';
  openModal({
    title: a.title,
    body: `<div class="stack tight">
      <div class="row top">${icon(a.icon, 'xl')}<div class="grow"><div class="title t-l">${esc(a.title)}</div><div class="small muted">${esc(a.summary)}</div></div>${helpBtn(a.ref)}</div>
      <div class="chips"><span class="chip ${a.free ? 'gold' : ''}">${icon('bolt.fill')} ${esc(a.cost)}</span>${a.expansion ? `<span class="chip">${icon('puzzlepiece.extension.fill')} ${esc(a.expansion)}</span>` : ''}</div>
      <div class="panel stack tight">${a.points(ctx).map((p) => `<div class="row top">${icon('chevron.right.circle.fill')}<div class="grow small">${esc(p)}</div></div>`).join('')}</div>
      <div>${showInBookBtn(a.ref)}</div></div>`,
    foot: canTake ? `<button class="bigbtn ${isPass ? 'passbtn' : a.free ? 'bronze' : ''}" style="justify-content:center;flex-direction:column;gap:2px" ${act(() => { closeModal(); store.logTurn(false, a.id); })}>
      <div class="bt">${icon(a.icon)} ${esc(TurnData.verb(a).toUpperCase())}</div><div class="bs">${esc(TurnData.verbNote(a))}</div></button>` : '',
  });
}

function guideList(ctx) {
  return TurnData.guide.map((s) => {
    const items = s.items.filter((i) => i.applies(ctx));
    if (!items.length) return '';
    return `<section class="stack tight"><div class="title t-s" style="color:var(--gold)">${icon(s.icon)} ${esc(s.title.toUpperCase())}</div>${items.map((i) => guideRow(i, ctx)).join('')}</section>`;
  }).join('');
}
function guideRow(item, ctx) {
  const vis = item.visual ? item.visual(ctx) : null;
  return `<div class="nemesis-panel row top"><div class="grow"><div class="row" style="gap:6px"><b>${esc(item.title)}</b>${item.emphasis(ctx) ? '<span class="now">NOW</span>' : ''}</div>
    <div class="small" style="margin-top:4px;white-space:pre-line">${esc(item.text(ctx))}</div>${vis ? stepVisual(vis) : ''}</div>${helpBtn(item.ref)}</div>`;
}
function openGuide() {
  const ctx = store.ctx, mode = configView(store.config).challenge;
  openModal({ title: 'Nemesis Card', cls: 'wide', body: `<div class="stack">
    <div class="nemesis-panel stack tight"><div class="row"><div class="tri" style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:${mode.color};color:#fff">${icon('triangle.fill')}</div>
      <div class="grow"><div class="command">${esc(mode.title)} Challenge Mode</div><div class="small">Your deck holds only cards with the ${esc(mode.colorName.toLowerCase())} symbol.</div></div>${helpBtn(SetupData.challengeModeRef)}</div>
      <div class="small"><b>Round ${ctx.round} · Sector ${ctx.sectorNumeral}</b></div></div>
    <div class="cols two">${guideList(ctx)}</div></div>` });
}

// MARK: - Game over and scoring
function gameOverView() { go('scoring'); return ''; }

function scoringView() {
  const t = store.turn;
  if (!t.gameOver) { setTimeout(() => go('turns')); return ''; }
  const ctx = store.ctx;
  const idx = Math.min(Math.max(t.scorePhase, 0), ScoringData.phases.length - 1);
  const phase = ScoringData.phases[idx];
  const rem = (p) => p.stepsFor(ctx).filter((s) => counts(s) && !store.isDone(s)).length;
  const reach = (i) => ScoringData.phases.slice(0, i).every((p) => rem(p) === 0);
  const saved = store.savedGame;
  const header = `<div class="panel stack tight"><div class="row">${icon('flag.checkered', 'xl')}<div class="grow"><div class="title t-xl">GAME OVER</div>
    <div class="small muted">${esc(END_REASONS[t.gameOver])} · Round ${ctx.round}${saved ? ` · ${OUTCOMES[saved.outcome].title}: you ${saved.yourScore} · Nemesis ${saved.nemesisScore}` : ''}</div></div></div>
    ${configChips(store.config)}
    <div><button class="smallbtn" ${act(() => { store.resumeGame(); go('turns'); })}>${icon('arrow.uturn.backward')} Ended by mistake? Back to the game</button></div></div>`;
  const bar = `<nav class="phasebar">${ScoringData.phases.map((p, i) => { const cur = i === idx, ok = rem(p) === 0;
    return `<button class="${cur ? 'cur' : ok ? 'ok' : ''}" ${cur || reach(i) ? '' : 'disabled'} ${act(() => store.goToScorePhase(i))}>${icon(ok && !cur ? 'checkmark.circle.fill' : p.icon)}<span>${esc(p.title.replace(' Scoring', ''))}</span></button>`; }).join('')}</nav>`;
  const rows = phase.stepsFor(ctx).map((st) => checklistRow({ actor: st.actor, title: st.title(ctx), detail: st.detail(ctx), ref: st.ref, done: store.isDone(st), reminder: st.reminder, toggle: () => store.toggleTurn(st) })).join('');
  const left = rem(phase), isLast = idx === ScoringData.phases.length - 1;
  let footer = '';
  if (left > 0) footer = stepsToCheck(left, 'Check them all to move on.');
  else if (!isLast) { const n = ScoringData.phases[idx + 1]; footer = proceedBtn({ title: `ON TO ${n.title.toUpperCase()}`, note: 'All steps done. Onward!', iconName: n.icon, onClick: () => { store.goToScorePhase(idx + 1); window.scrollTo(0, 0); } }); }
  const allDone = phase.stepsFor(ctx).filter((s) => !s.reminder).every((s) => store.isDone(s));
  return topbar('Scoring', { back: 'play/resume', right: helpTop() }) + `<main class="wrap stack">${header}${bar}
    <div class="toolsrow"><span class="grow"></span>${checkAllBtn(allDone, () => store.checkAllPhase(phase), () => store.uncheckAllPhase(phase))}</div>
    ${sectionHeader(`${phase.number} · ${phase.title}`, phase.subtitle, phase.ref)}
    <div class="stack tight">${rows}</div>
    ${phase.id === 'score.result' ? scoreEntry() : ''}
    ${footer || idx > 0 ? `<div class="row">${idx > 0 ? backChevron(() => store.goToScorePhase(idx - 1)) : ''}${footer}</div>` : ''}</main>`;
}

function scoreEntry() {
  const saved = store.savedGame;
  if (saved && !ui.editingScores) {
    const o = OUTCOMES[saved.outcome];
    return `<div class="panel stack"><div class="row">${icon(o.icon, 'xl')}<div class="grow"><div class="title t-l">${o.title.toUpperCase()}</div>
      <div class="small">You ${saved.yourScore} · Nemesis ${saved.nemesisScore}</div><div class="tiny muted">Saved to Played Games</div></div></div>
      <div class="row" style="flex-wrap:wrap"><button class="smallbtn" ${act(() => { ui.editingScores = true; ui.you = String(saved.yourScore); ui.nem = String(saved.nemesisScore); ui.tie = saved.outcome; render(false); })}>${icon('pencil')} Edit scores</button>
      <button class="smallbtn" ${act(() => go('games'))}>${icon('list.bullet.rectangle')} Played games</button></div>
      ${proceedBtn({ title: 'START A NEW GAME', note: 'Back to the main menu for a New Play', iconName: 'sparkles', cls: 'red', onClick: () => confirmDialog({ title: 'Start a new game?', message: 'Round 1 and all checkmarks cleared. You can pick expansions again under New Play. This game stays in the game log.', confirm: 'Back to the main menu for a New Play', onConfirm: () => { store.startNewPlay(); go(''); } }) })}
      ${proceedBtn({ title: 'MAIN MENU', note: 'Keep this game as it is', iconName: 'house.fill', cls: 'dark', onClick: () => go('') })}</div>`;
  }
  return `<div class="panel stack tight"><div class="title t-s" style="color:var(--chrome-l)">FINAL SCORES</div>
    <div class="field"><label>${icon('person.fill')} You</label><input type="number" inputmode="numeric" placeholder="Empire Points" data-score="you" value="${esc(ui.you || '')}"></div>
    <div class="field"><label style="color:var(--gold)">${icon('eye.fill')} Nemesis</label><input type="number" inputmode="numeric" placeholder="Empire Points" data-score="nem" value="${esc(ui.nem || '')}"></div>
    <div id="tie" class="stack tight hidden"><div class="small">Tied. Who wins the tie-break (most Energy, then most Worlds)?</div>
      <div class="seg">${[['won', 'You'], ['lost', 'Nemesis'], ['shared', 'Shared']].map(([v, l]) => `<button class="${ui.tie === v ? 'on' : ''}" ${act(() => { ui.tie = v; render(false); })}>${l}</button>`).join('')}</div></div>
    <div id="outcome" class="title t-m"></div>
    <button id="savebtn" class="bigbtn" style="justify-content:center" ${act(() => {
      const o = outcomeFor(); if (!o) return;
      store.saveGame(parseInt(ui.you, 10), parseInt(ui.nem, 10), o); ui.editingScores = false; render(false);
    })}>${icon('square.and.arrow.down.fill')}<span class="bt">SAVE TO PLAYED GAMES</span></button>
    <div id="savehint" class="tiny muted">Enter both scores to save.</div></div>`;
}
function outcomeFor() {
  const y = parseInt(ui.you, 10), n = parseInt(ui.nem, 10);
  if (Number.isNaN(y) || Number.isNaN(n)) return null;
  return y > n ? 'won' : y < n ? 'lost' : ui.tie;
}
function updateScoreForm() {
  const o = outcomeFor(), y = parseInt(ui.you, 10), n = parseInt(ui.nem, 10);
  const tie = app.querySelector('#tie'); if (!tie) return;
  tie.classList.toggle('hidden', !(o && y === n));
  app.querySelector('#outcome').innerHTML = o ? `${icon(OUTCOMES[o].icon)} ${OUTCOMES[o].title}` : '';
  app.querySelector('#savebtn').disabled = !o;
  app.querySelector('#savehint').classList.toggle('hidden', !!o);
}

// MARK: - Played games
function gamesView() {
  const games = store.games;
  const fmt = (d) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const win = { won: 'You won', lost: 'The Nemesis won', shared: 'Shared victory' };
  const list = games.map((g) => `<div class="panel game-row stack tight" ${g.outcome === 'lost' ? 'style="--tint:var(--exp)"' : g.outcome === 'won' ? 'style="--tint:var(--std)"' : ''}>
    <div class="row">${icon(OUTCOMES[g.outcome].icon, 'lg')}<div class="grow"><b>${win[g.outcome]}</b> <span class="small muted">· ${fmt(g.date)}</span></div>
      <button class="smallbtn danger" style="padding:5px 8px" aria-label="Delete" ${act(() => confirmDialog({ title: 'Delete this game?', message: `${win[g.outcome]} · ${fmt(g.date)} · You ${g.yourScore}, Nemesis ${g.nemesisScore}`, confirm: 'Delete', onConfirm: () => store.deleteGame(g.id) }))}>${icon('trash')}</button></div>
    <div class="score">You ${g.yourScore} · Nemesis ${g.nemesisScore}</div>
    <div class="small muted">${esc(setupSummary(g.config))}${g.endReason === 'nemesisDeckEmpty' ? ` · ${END_REASONS.nemesisDeckEmpty} (Round ${g.round})` : ''}</div></div>`).join('');
  return topbar('Played Games', { back: '', backLabel: 'Menu' }) + `<main class="wrap stack">
    ${games.length ? `<div class="listcols stack tight">${list}</div>` : `<div class="panel center stack tight" style="padding:30px">${icon('list.bullet.rectangle', 'xl')}<div class="title t-m">No played games</div><div class="small muted">Finish a game and save the scores to see it here.</div></div>`}</main>`;
}

// MARK: - Help
const SUMMARIES = {
  world: 'Green · invaded, never drafted', unit: 'Yellow · deploy, then invade', tactic: 'Blue · play, then discard', prestige: 'Red · points only',
  homeWorld: 'Your first card · Destiny order', orderIcon: 'Places a Faction Token', advancement: 'Built on your Worlds', event: 'Purple · a special rule each Round',
  nemesis: 'Commands, Challenge Mode, Epoch', prime: 'Affiliation, Card Types, Prime Conditions',
};
const THUMBS = { world: 'ThumbWorld', unit: 'ThumbUnit', tactic: 'ThumbTactic', prestige: 'ThumbPrestige', homeWorld: 'ThumbHomeWorld', advancement: 'ThumbAdvancement', orderIcon: 'ThumbOrderCard', event: 'ThumbEvent', nemesis: 'NemesisCardSample', prime: 'ThumbPrime' };
const imgFile = (name) => `img/${name}.${/^(Badge|Symbol)/.test(name) ? 'png' : 'jpg'}`;
function hrow({ title, summary, thumb, wide = false, sym = null, gold = false, onClick }) {
  const th = thumb ? `<img class="thumb ${wide ? 'wide' : ''}" src="${imgFile(thumb)}" alt="">` : `<span class="thumb">${icon(sym || 'doc.text')}</span>`;
  return `<button class="panel hrow ${gold ? 't-gold gold' : ''}" ${act(onClick)}>${th}<div class="grow"><div class="ht">${esc(title)}</div><div class="hs">${esc(summary)}</div></div>${icon('chevron.right')}</button>`;
}
function helpView(kind, id) {
  if (kind === 'anatomy') return helpDetailAnatomy(id);
  if (kind === 'term') return helpDetailTerm(id);
  if (kind === 'guide') return helpDetailGuide(id);
  if (kind === 'symbols') return helpDetailSymbols();
  const tabs = [['cards', 'Cards'], ['nemesis', 'Nemesis'], ['resolve', 'Resolve'], ['keywords', 'Keywords']];
  let body = '';
  if (ui.helpTab === 'cards') {
    for (const g of ['Base game', 'Galactic Orders', 'Revolution']) {
      const es = HelpData.playerCards.filter((e) => (e.expansion || 'Base game') === g);
      if (es.length) body += groupHeader(g) + `<div class="listcols stack tight">${es.map((e) => hrow({ title: e.title, summary: SUMMARIES[e.id] || e.intro, thumb: THUMBS[e.id], wide: e.id === 'prime', onClick: () => go(`help/anatomy/${e.id}`) })).join('')}</div>`;
    }
  } else if (ui.helpTab === 'nemesis') {
    body = groupHeader('Nemesis', true) + `<div class="listcols stack tight">${HelpData.nemesisCards.map((e) => hrow({ title: e.title, summary: SUMMARIES[e.id] || e.intro, thumb: THUMBS[e.id], wide: e.id === 'prime', gold: true, onClick: () => go(`help/anatomy/${e.id}`) })).join('')}
      ${hrow({ title: 'Deck symbols', summary: 'Revolution symbols and Challenge Mode badges', thumb: 'BadgeGYR', gold: true, onClick: () => go('help/symbols') })}</div>`;
  } else if (ui.helpTab === 'resolve') {
    body = groupHeader('Resolve a Nemesis card', true) + `<div class="nemesis-panel">${nemesisCardResolve()}</div><div class="listcols stack tight">`
      + TurnData.guide.map((s) => { const n = s.items.filter((i) => i.applies(store.ctx)).length;
        return n ? hrow({ title: s.title, summary: `${n} rule${n === 1 ? '' : 's'}`, sym: s.icon, gold: true, onClick: () => go(`help/guide/${s.id}`) }) : ''; }).join('') + '</div>';
  } else {
    const q = ui.search.trim().toLowerCase();
    const terms = q ? HelpData.glossary.filter((t) => t.term.toLowerCase().includes(q) || t.text.toLowerCase().includes(q)) : HelpData.glossary;
    body = `<input id="help-search" class="search" type="search" placeholder="Search" value="${esc(ui.search)}">`;
    for (const g of ['Core Worlds', 'Galactic Orders', 'Revolution', 'Nemesis']) {
      const ts = terms.filter((t) => (t.expansion || 'Core Worlds') === g);
      if (ts.length) body += groupHeader(g, g === 'Nemesis') + `<div class="listcols stack tight">${ts.map((t) => hrow({ title: t.term, summary: t.text, thumb: t.pictures[0]?.image, sym: t.symbol, gold: g === 'Nemesis', onClick: () => go(`help/term/${encodeURIComponent(termId(t))}`) })).join('')}</div>`;
    }
    if (!terms.length) body += '<div class="panel small muted">No keyword matches your search.</div>';
  }
  return topbar('Help', { onBack: () => (history.length > 1 ? history.back() : go('')) })
    + `<main class="wrap stack tight"><div class="tabs">${tabs.map(([k, l]) => `<button class="${ui.helpTab === k ? 'on' : ''}" ${act(() => { ui.helpTab = k; render(true); })}>${l}</button>`).join('')}</div>${body}</main>`;
}
const termId = (t) => t.id || t.term;
const tag = (name, gold) => `<span class="tag ${gold ? 'gold' : ''}">${esc(name.toUpperCase())}</span>`;
function gallery(pics, gold) {
  if (!pics?.length) return '';
  return `<div class="panel ${gold ? 't-gold' : ''} stack tight gallery"><div class="title t-s" style="color:var(--chrome-l)">${icon('photo.on.rectangle')} FROM THE RULEBOOK</div>
    <div class="listcols stack tight">${pics.map((p) => `<figure role="button" tabindex="0" ${act(() => zoom(p))}><img src="${imgFile(p.image)}" alt="${esc(p.caption)}" loading="lazy"><figcaption>${esc(p.caption)}</figcaption></figure>`).join('')}</div></div>`;
}
function zoom(p) {
  let big = false;
  openModal({ title: p.caption, cls: 'full wide', body: `<div class="zoomwrap" style="height:100%"><img src="${imgFile(p.image)}" alt="${esc(p.caption)}"></div>`,
    onMount: (m) => { const b = m.querySelector('.modal-body'); b.style.padding = '0'; const img = m.querySelector('.zoomwrap img');
      const fit = () => { img.style.maxWidth = big ? 'none' : '100%'; img.style.maxHeight = big ? 'none' : '100%'; img.style.width = big ? (img.naturalWidth * 1.6) + 'px' : ''; img.style.cursor = big ? 'zoom-out' : 'zoom-in'; };
      fit(); img.addEventListener('click', () => { big = !big; fit(); }); } });
}
function detailPage(title, ref, inner) {
  return topbar(title, { back: 'help', right: ref ? helpBtn(ref) : '' }) + `<main class="wrap stack tight" style="max-width:min(var(--wrap),860px)">${inner}${ref ? `<div>${showInBookBtn(ref)}</div>` : ''}</main>`;
}
function helpDetailAnatomy(id) {
  const nem = HelpData.nemesisCards.some((e) => e.id === id);
  const e = [...HelpData.playerCards, ...HelpData.nemesisCards].find((x) => x.id === id);
  if (!e) return detailPage('Help', null, '<div class="panel">Not found.</div>');
  return detailPage(e.title, e.ref, `<div class="row"><span class="title t-l">${esc(e.title.toUpperCase())}</span>${tag(e.expansion || (nem ? 'Nemesis' : 'Base game'), nem)}</div>
    <div>${esc(e.intro)}</div>
    ${e.image ? `<img class="anat-img" src="${imgFile(e.image)}" alt="${esc(e.title)}" style="max-width:${e.imageMaxWidth ? e.imageMaxWidth * 2 : 520}px;width:100%">` : ''}
    <div class="listcols stack tight">${e.parts.map((p) => `<div class="panel ${nem ? 't-gold' : ''}"><b>${esc(p.name)}</b><div class="small muted">${esc(p.text)}</div></div>`).join('')}</div>
    ${gallery(e.gallery, nem)}`);
}
function helpDetailTerm(id) {
  const t = HelpData.glossary.find((x) => termId(x) === decodeURIComponent(id));
  if (!t) return detailPage('Help', null, '<div class="panel">Not found.</div>');
  const gold = t.expansion === 'Nemesis';
  return detailPage(t.term, t.ref, `<div class="row">${icon(t.symbol, 'lg')}<span class="title t-l">${esc(t.term)}</span>${tag(t.expansion || 'Core Worlds', gold)}</div>
    <div class="panel ${gold ? 't-gold' : ''}">${esc(t.text)}</div>${gallery(t.pictures, gold)}`);
}
function helpDetailGuide(id) {
  const s = TurnData.guide.find((x) => x.id === id);
  if (!s) return detailPage('Help', null, '<div class="panel">Not found.</div>');
  const ctx = store.ctx;
  return detailPage(s.title, null, `<div class="title t-m" style="color:var(--gold)">${icon(s.icon)} ${esc(s.title.toUpperCase())}</div>
    <div class="listcols stack tight">${s.items.filter((i) => i.applies(ctx)).map((i) => guideRow(i, ctx)).join('')}</div>`);
}
function helpDetailSymbols() {
  return detailPage('Deck symbols', SetupData.challengeModeRef, `<div class="title t-l">DECK SYMBOLS</div><div class="muted">Used only while preparing the Nemesis Deck.</div>
    <div class="panel">${stepVisual({ type: 'symbol', image: 'SymbolRevolution', name: 'Revolution Symbol', caption: 'Remove these 7 without Revolution' })}</div>
    <div class="panel">${stepVisual({ type: 'symbol', image: 'SymbolRevolutionExclusion', name: 'Revolution Exclusion Symbol', caption: 'Remove these 6 with Revolution' })}</div>
    <div class="nemesis-panel stack tight"><b>Challenge Mode badges</b><div class="badges">${['BadgeGYR', 'BadgeGY', 'BadgeG', 'BadgeYR', 'BadgeR'].map((b) => `<img src="img/${b}.png" alt="${b}">`).join('')}</div>
      <div class="small">Keep only cards showing your mode's color: green Standard, yellow Advanced, red Expert.</div></div>`);
}

// MARK: - Starfield background (seeded, like the iOS app)
function starfield() {
  const c = document.getElementById('stars'), g = c.getContext('2d');
  const draw = () => {
    const w = c.width = innerWidth * devicePixelRatio, h = c.height = innerHeight * devicePixelRatio;
    let bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0E1625'); bg.addColorStop(.55, '#0B0D16'); bg.addColorStop(1, '#000');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const glow = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'transparent'); g.fillStyle = rg; g.fillRect(0, 0, w, h); };
    glow(w * .9, h * .08, Math.max(w, h) * .45, 'rgba(208,36,63,.28)');
    glow(w * .05, h * .95, Math.max(w, h) * .5, 'rgba(176,36,122,.22)');
    let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160 + Math.floor(w * h / 40000); i++) {
      g.globalAlpha = .25 + rnd() * .7; g.fillStyle = '#fff';
      g.beginPath(); g.arc(rnd() * w, rnd() * h, (rnd() * 1.3 + .3) * devicePixelRatio, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  };
  draw(); let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); });
}

starfield();
render(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
