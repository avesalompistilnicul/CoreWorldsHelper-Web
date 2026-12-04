// Data model shared by the rules data files (ported from the iOS app's Swift models).
// Every step carries a rulebook reference: book, PDF page and an exact quote.

export const R = (book, page, quote) => ({ book, page, quote });

export const RULEBOOKS = {
  base: { file: 'rulebooks/cw_rulebook_web4.pdf', title: 'Core Worlds Rulebook' },
  galacticOrders: { file: 'rulebooks/cw_expansion_rulebook3.pdf', title: 'Galactic Orders Rulebook' },
  revolution: { file: 'rulebooks/revolution_rulebook_web5.pdf', title: 'Revolution Rulebook' },
  nemesis: { file: 'rulebooks/nemesis_rulebook2bgg.pdf', title: 'Nemesis Rulebook' },
};

export const CHALLENGES = {
  standard: { id: 'standard', title: 'Standard', colorName: 'Green', color: '#3DB05A' },
  advanced: { id: 'advanced', title: 'Advanced', colorName: 'Yellow', color: '#F0C431' },
  expert: { id: 'expert', title: 'Expert', colorName: 'Red', color: '#D8343A' },
};
export const challengeBlurb = (c) => `Keep only Nemesis Cards with the ${c.colorName.toLowerCase()} symbol.`;

export const ACTORS = {
  table: { id: 'table', label: 'Table', icon: 'square.grid.3x2.fill' },
  player: { id: 'player', label: 'You', icon: 'person.fill' },
  nemesis: { id: 'nemesis', label: 'Nemesis', icon: 'eye.trianglebadge.exclamationmark.fill' },
};

/// Challenge Mode badges printed on the Nemesis cards.
export const BADGES = [
  { image: 'BadgeGYR', modes: ['standard', 'advanced', 'expert'] },
  { image: 'BadgeGY', modes: ['standard', 'advanced'] },
  { image: 'BadgeG', modes: ['standard'] },
  { image: 'BadgeYR', modes: ['advanced', 'expert'] },
  { image: 'BadgeR', modes: ['expert'] },
];

const fn = (v) => (typeof v === 'function' ? v : () => v);

export function SetupStep(o) {
  return {
    id: o.id, actor: o.actor, title: fn(o.title), detail: fn(o.detail), ref: o.ref, applies: o.applies,
    visual: null,
    withVisual(f) { return { ...this, visual: f }; },
  };
}
export function SetupSection(o) {
  return { ...o, stepsFor(config, actor) { return o.steps.filter(s => s.applies(config) && (!actor || s.actor === actor)); } };
}

/// TurnStep({ ...labelled }) or TurnStep(id, actor, title, detail, ref, { when, reminder }).
export function TurnStep(a, actor, title, detail, ref, opts = {}) {
  let o = typeof a === 'object' ? a : { id: a, actor, title, detail, ref, applies: opts.when, reminder: opts.reminder };
  return {
    id: o.id, actor: o.actor, title: fn(o.title), detail: fn(o.detail), ref: o.ref,
    applies: o.applies || (() => true), visual: o.visual || null, reminder: !!o.reminder,
  };
}
export const OPTIONAL_IDS = ['energy.surge', 'energy.explore', 'energy.capital'];
export const counts = (step) => !step.reminder && !OPTIONAL_IDS.includes(step.id);

export function TurnPhase(o) {
  return { ...o, stepsFor(ctx, actor) { return o.steps.filter(s => s.applies(ctx) && (!actor || s.actor === actor)); } };
}
export function PlayerAction(o) {
  return { free: false, expansion: null, applies: () => true, ...o };
}
export function GuideItem(o) {
  return { applies: () => true, visual: null, emphasis: () => false, ...o };
}
export const GuideSection = (o) => o;
export const AnatomyEntry = (o) => ({ expansion: null, imageMaxWidth: null, gallery: [], ...o });
export const AnatomyPart = (o) => o;
export const Picture = (o) => o;
export const GlossaryTerm = (o) => ({ expansion: null, symbol: 'text.book.closed', pictures: [], ...o });

/// What setup steps see: the config plus derived values (as in the Swift GameConfig).
export function configView(config) {
  return {
    ...config,
    challenge: typeof config.challenge === 'object' ? config.challenge : (CHALLENGES[config.challenge] || CHALLENGES.standard),
    buonoInPlay: config.galacticOrders && config.nemesisPromos,
  };
}

export const LAST_ROUND = 10;
/// What turn steps and actions see (Swift TurnContext).
export function turnContext(config, round, youHaveDestiny) {
  const sector = Math.floor((round + 1) / 2);
  return {
    config: configView(config), round, youHaveDestiny, sector,
    sectorNumeral: ['I', 'II', 'III', 'IV', 'V'][Math.max(0, Math.min(4, sector - 1))],
    isLastRound: round === LAST_ROUND,
    handSize: round >= 9 ? 7 : 6,
    first: youHaveDestiny ? 'You' : 'The Nemesis',
  };
}
export const TurnContext = (o) => turnContext(o.config, o.round, o.youHaveDestiny);
