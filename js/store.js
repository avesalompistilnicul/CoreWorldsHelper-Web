// Game state (port of the iOS GameStore). Saved in localStorage, so a play survives reloads.
import * as SetupData from './data/setup.js';
import * as TurnData from './data/turn.js';
import * as ScoringData from './data/scoring.js';
import { configView, turnContext, counts, LAST_ROUND } from './data/model.js';

const K = { config: 'cw.config.v1', completed: 'cw.completed.v1', turn: 'cw.turn.v1', games: 'cw.games.v1', setupIndex: 'cw.setupIndex.v1' };
export const LOOP_IDS = ['act.nemesis', 'act.you.passed', 'act.nemesis.passed'];
export const CARD = 'card', PASS = 'pass';

export const END_REASONS = {
  round10: 'Both passed in Round 10',
  nemesisDeckEmpty: 'The Nemesis Deck ran out',
};
export const OUTCOMES = {
  won: { title: 'Victory', icon: 'trophy.fill' },
  lost: { title: 'Defeat', icon: 'xmark.shield.fill' },
  shared: { title: 'Shared galaxy', icon: 'equal.circle.fill' },
};

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
}
function persist(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } }

const newTurn = (youStartWithDestiny = true) => ({
  round: 1, youStartWithDestiny, completed: [], phaseIndex: 0, gameOver: null, scorePhase: 0, savedGameId: null, actionLogs: {},
});
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

export const store = {
  config: { galacticOrders: false, revolution: false, nemesisPromos: true, challenge: 'standard', ...load(K.config, {}) },
  completed: new Set(load(K.completed, [])),
  setupIndex: load(K.setupIndex, 0),
  turn: { ...newTurn(), ...load(K.turn, {}) },
  games: load(K.games, []),
  listeners: new Set(),

  save() {
    persist(K.config, this.config);
    persist(K.completed, [...this.completed]);
    persist(K.setupIndex, this.setupIndex);
    persist(K.turn, this.turn);
    persist(K.games, this.games);
    this.listeners.forEach((f) => f());
  },
  set(fn) { fn(this); this.save(); },

  // MARK: Setup
  get cfg() { return configView(this.config); },
  get setupSections() { return SetupData.sections.filter((s) => s.stepsFor(this.cfg).length > 0); },
  get activeSteps() { return SetupData.sections.flatMap((s) => s.stepsFor(this.cfg)); },
  get setupDoneCount() { return this.activeSteps.filter((s) => this.completed.has(s.id)).length; },
  toggleSetup(step) { this.set((s) => { s.completed.has(step.id) ? s.completed.delete(step.id) : s.completed.add(step.id); }); },
  checkAllSetup(steps) { this.set((s) => steps.forEach((x) => s.completed.add(x.id))); },
  uncheckAllSetup(steps) { this.set((s) => steps.forEach((x) => s.completed.delete(x.id))); },
  goToSetupSection(i) { this.set((s) => { s.setupIndex = Math.min(Math.max(i, 0), Math.max(s.setupSections.length - 1, 0)); }); },
  resetProgress() { this.set((s) => { s.completed = new Set(); s.setupIndex = 0; }); },

  // MARK: Main menu
  get savedGame() { return this.games.find((g) => g.id === this.turn.savedGameId) || null; },
  get isFinishedAndSaved() { return !!this.turn.gameOver && !!this.savedGame; },
  get hasPlayInProgress() {
    if (this.isFinishedAndSaved) return false;
    const t = this.turn;
    return this.completed.size > 0 || t.round > 1 || t.phaseIndex > 0 || t.completed.length > 0
      || Object.values(t.actionLogs).some((l) => l.length) || !!t.gameOver;
  },
  newGame() { this.set((s) => { s.turn = newTurn(s.turn.youStartWithDestiny); }); },
  startNewPlay() { this.set((s) => { s.turn = newTurn(s.turn.youStartWithDestiny); s.completed = new Set(); s.setupIndex = 0; }); },

  // MARK: Turn tracker
  get youHaveDestiny() { const t = this.turn; return t.round % 2 === 1 ? t.youStartWithDestiny : !t.youStartWithDestiny; },
  get ctx() { return turnContext(this.config, this.turn.round, this.youHaveDestiny); },
  key(id) { return `r${this.turn.round}.${id}`; },
  isDone(step) { return this.turn.completed.includes(this.key(step.id)); },
  toggleTurn(step) {
    this.set((s) => {
      const k = s.key(step.id), c = s.turn.completed;
      const i = c.indexOf(k); i >= 0 ? c.splice(i, 1) : c.push(k);
    });
  },
  mark(k, on) {
    const c = this.turn.completed, i = c.indexOf(k);
    if (on && i < 0) c.push(k);
    if (!on && i >= 0) c.splice(i, 1);
  },
  get currentPhase() { return TurnData.phases[Math.min(Math.max(this.turn.phaseIndex, 0), TurnData.phases.length - 1)]; },
  remaining(phase, ctx = this.ctx) { return phase.stepsFor(ctx).filter((st) => counts(st) && !this.isDone(st)).length; },
  goToPhase(i) { this.set((s) => { s.turn.phaseIndex = Math.min(Math.max(i, 0), TurnData.phases.length - 1); }); },
  nextRound() { if (this.turn.round < LAST_ROUND) this.set((s) => { s.turn.round += 1; s.turn.phaseIndex = 0; }); },
  previousRound() { if (this.turn.round > 1) this.set((s) => { s.turn.round -= 1; s.turn.phaseIndex = 0; }); },
  setDestinyStart(you) { this.set((s) => { s.turn.youStartWithDestiny = you; }); },

  // MARK: Action Phase loop
  get actionLog() { return this.turn.actionLogs[`r${this.turn.round}`] || []; },
  set actionLog(v) { this.turn.actionLogs[`r${this.turn.round}`] = v; },
  get actionStage() {
    const log = this.actionLog;
    const last = log.at(-1);
    if (!last) return this.youHaveDestiny ? 'yourTurn' : 'nemesisCard';
    const youPassed = log.some((t) => !t.nemesis && t.action === PASS);
    if (last.nemesis) {
      if (last.action === PASS) return 'done';
      return youPassed ? 'nemesisPass' : 'yourTurn';
    }
    if (last.action === PASS) return this.youHaveDestiny && log.length === 1 ? 'nemesisCard' : 'nemesisPass';
    const free = TurnData.actions.find((a) => a.id === last.action)?.free;
    return free ? 'yourTurn' : 'nemesisCard';
  },
  syncLoopChecks() {
    const log = this.actionLog;
    this.mark(this.key('act.nemesis'), log.some((t) => t.nemesis && t.action === CARD));
    this.mark(this.key('act.you.passed'), log.some((t) => !t.nemesis && t.action === PASS));
    this.mark(this.key('act.nemesis.passed'), log.some((t) => t.nemesis && t.action === PASS));
    if (log.length) this.mark(this.key('act.order'), true);
  },
  logTurn(nemesis, action) { this.set((s) => { s.actionLog = [...s.actionLog, { nemesis, action }]; s.syncLoopChecks(); }); },
  undoTurn() { this.set((s) => { if (s.actionLog.length) { s.actionLog = s.actionLog.slice(0, -1); s.syncLoopChecks(); } }); },
  checkAllPhase(phase) {
    this.set((s) => {
      const steps = phase.stepsFor(s.ctx);
      steps.filter((st) => !st.reminder && !LOOP_IDS.includes(st.id)).forEach((st) => s.mark(s.key(st.id), true));
      if (steps.some((st) => LOOP_IDS.includes(st.id))) {
        for (let g = 0; g < 8 && s.actionStage !== 'done'; g++) {
          const st = s.actionStage;
          s.actionLog = [...s.actionLog, st === 'yourTurn' ? { nemesis: false, action: PASS } : { nemesis: true, action: st === 'nemesisCard' ? CARD : PASS }];
        }
        s.syncLoopChecks();
      }
    });
  },
  uncheckAllPhase(phase) {
    this.set((s) => {
      const steps = phase.stepsFor(s.ctx);
      steps.forEach((st) => s.mark(s.key(st.id), false));
      if (steps.some((st) => LOOP_IDS.includes(st.id))) s.actionLog = [];
    });
  },

  // MARK: Game end, scoring and played games
  endGame(reason) { this.set((s) => { s.turn.gameOver = reason; s.turn.scorePhase = 0; }); },
  resumeGame() { this.set((s) => { s.turn.gameOver = null; }); },
  goToScorePhase(i) { this.set((s) => { s.turn.scorePhase = Math.min(Math.max(i, 0), ScoringData.phases.length - 1); }); },
  saveGame(yourScore, nemesisScore, outcome) {
    if (!this.turn.gameOver) return;
    this.set((s) => {
      const rec = { id: uuid(), date: new Date().toISOString(), config: { ...s.config }, round: s.turn.round,
        endReason: s.turn.gameOver, yourScore, nemesisScore, outcome };
      const i = s.games.findIndex((g) => g.id === s.turn.savedGameId);
      if (i >= 0) { rec.id = s.games[i].id; rec.date = s.games[i].date; s.games[i] = rec; }
      else { s.games.unshift(rec); s.turn.savedGameId = rec.id; }
    });
  },
  deleteGame(id) { this.set((s) => { s.games = s.games.filter((g) => g.id !== id); }); },
};

export function setupSummary(config) {
  const p = [];
  if (config.galacticOrders) p.push('Galactic Orders');
  if (config.revolution) p.push('Revolution');
  if (config.nemesisPromos) p.push('Promos');
  if (!p.length) p.push('Base game');
  p.push(configView(config).challenge.title);
  return p.join(' · ');
}

export function savedStatus() {
  const t = store.turn;
  if (t.gameOver) return 'Game over: scoring';
  if (t.round === 1 && t.phaseIndex === 0 && t.completed.length === 0) return 'Setting up';
  return `Round ${t.round} of 10 · ${store.currentPhase.title}`;
}
