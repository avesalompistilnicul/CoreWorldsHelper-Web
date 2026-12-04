// Ported from the iOS app (Data/*.swift) by a converter; texts and rulebook quotes are unchanged.
import { R, SetupStep, SetupSection, TurnStep, TurnPhase, PlayerAction, GuideItem, GuideSection, AnatomyEntry, AnatomyPart, Picture, GlossaryTerm, TurnContext, BADGES, CHALLENGES } from "./model.js";

export const bonusRef = R("base", 15, "Players should first record all Empire Point bonuses");

export const printedRef = R("base", 15, "Each player should now gather all the cards in his Empire");

export const totalRef = R("base", 15, "Each player adds the Empire Points printed on his cards");

export const ordersRef = R("galacticOrders", 7, "In a 2-player game of Core Worlds, only the player with the most tokens scores points for each Galactic Order Card");

export const advancementRef = R("revolution", 4, "the Advancement adds its Energy Generation, Empire Points, and card text to that World");

export const you = TurnPhase({id: "score.you", number: 1, title: "Your Scoring", subtitle: "Bonus Empire Points first, then the printed ones.", icon: "person.fill", ref: bonusRef, steps: [TurnStep({id: "score.you.bonus", actor: "player", title: () => ("Bonus Empire Points"), detail: (ctx) => { let s = "Score every card with a + next to its Empire Points: Warzone bonuses (such as World Ship and Queen Alais) and Empire bonuses (such as the Core Worlds).";
s += ctx.config.galacticOrders ? " Units garrisoned under your Worlds and cards under your Capital City count as part of your Empire." : " Units garrisoned under your Worlds count as part of your Empire.";
if (ctx.config.revolution) { s += " Your Advancements' bonuses count for the Worlds they are attached to." };
s += " Keep a running tally with your Energy Marker.";
return s }, ref: bonusRef}), TurnStep({id: "score.you.orders", actor: "player", title: () => ("Galactic Order Cards"), detail: () => ("On each Galactic Order Card where you have more Faction Tokens than the Nemesis, or the same number, add 1 bonus point per token you have there. A two player game has no points for second place."), ref: ordersRef, applies: ($0) => ($0.config.galacticOrders)}), TurnStep({id: "score.you.printed", actor: "player", title: () => ("Printed Empire Points"), detail: (ctx) => { let places = ["hand", "draw deck", "discard pile", "Warzone (Units and Worlds)", "Units garrisoned under your Worlds"];
if (ctx.config.galacticOrders) { places.push("cards under your Capital City") };
return "Put every card in your Empire in one stack: " + places.join(", ") + ". Total the Empire Points printed on them." }, ref: printedRef}), TurnStep({id: "score.you.advancements", actor: "player", title: () => ("Advancements"), detail: () => ("Each Advancement adds its Empire Points to the World it is attached to. Count them with your printed points."), ref: advancementRef, applies: ($0) => ($0.config.revolution)}), TurnStep({id: "score.you.total", actor: "player", title: () => ("Your total"), detail: () => ("Printed Empire Points plus your bonus tally on the Energy Marker. You'll enter it in the last step."), ref: totalRef})]});

export const nemesisBonusRef = R("nemesis", 12, "The Nemesis receives the Bonus Empire Points listed on its Worlds and Advance-");

export const nemesisStartingDeckRef = R("nemesis", 12, "include the cards in the Nemesis Empire’s Starting Deck");

export const nemesisSameWayRef = R("nemesis", 12, "the winner is determined the same way as in a normal two player game");

export const nemesis = TurnPhase({id: "score.nemesis", number: 2, title: "Nemesis Scoring", subtitle: "Same as a two player game, with two differences.", icon: "eye.trianglebadge.exclamationmark.fill", ref: nemesisSameWayRef, steps: [TurnStep({id: "score.nem.starting", actor: "nemesis", title: () => ("Turn over its Starting Deck"), detail: () => ("Its face-down Starting Deck has waited since setup. These cards now count for its bonuses and its printed points."), ref: nemesisStartingDeckRef}), TurnStep({id: "score.nem.bonus", actor: "nemesis", title: (ctx) => (ctx.config.revolution ? "Bonuses on Worlds and Advancements only" : "Bonuses on Worlds only"), detail: (ctx) => { let s = "Score the + bonuses on its Worlds below the Dagda Prime Card: Home World, conquered Worlds and Core Worlds";
if (ctx.config.revolution) { s += ", and on its Advancements" };
s += ". Count them against all its cards, Starting Deck included. Ignore the bonuses on its Units, such as World Ship and Queen Alais.";
return s }, ref: nemesisBonusRef}), TurnStep({id: "score.nem.orders", actor: "nemesis", title: () => ("Galactic Order Cards"), detail: () => ("On each Galactic Order Card where the Nemesis has more Faction Tokens than you, or the same number, it scores 1 bonus point per token it has there."), ref: ordersRef, applies: ($0) => ($0.config.galacticOrders)}), TurnStep({id: "score.nem.printed", actor: "nemesis", title: () => ("Printed Empire Points"), detail: (ctx) => { let s = "Stack every card it owns: the drafted cards below the Prime Cards, its Home World and conquered Worlds below Dagda";
if (ctx.config.revolution) { s += ", its Advancements" };
s += ", and its Starting Deck. Total the Empire Points printed on them.";
return s }, ref: nemesisSameWayRef}), TurnStep({id: "score.nem.total", actor: "nemesis", title: () => ("Nemesis total"), detail: () => ("Printed Empire Points plus its bonus points. You'll enter it in the last step."), ref: totalRef})]});

export const tieRef = R("base", 15, "In case of a tie, the tied Empire whose Worlds generate the most Energy wins");

export const result = TurnPhase({id: "score.result", number: 3, title: "Final Result", subtitle: "Compare the totals and save the game.", icon: "flag.checkered", ref: tieRef, steps: [TurnStep({id: "score.res.winner", actor: "table", title: () => ("Highest total wins"), detail: (ctx) => (`Tie: the Empire whose Worlds generate the most Energy wins${ctx.config.revolution ? " (Advancements included)" : ""}. Still tied: the most Worlds wins. Still tied: you share control of the galaxy.`), ref: tieRef, reminder: true})]});

export const phases = [you, nemesis, result];
