import { invalid, situation } from "./ConditionEngine.js";
import { actorData, participant, self } from "./Participants.js";
import { recharge, spend } from "./ResourceEngine.js";

export const inCombat = char => ["acting", "between"].includes(char.encounter.board?.phase);

export function startInitiative(char, action) {
  const state = char.encounter;
  const restoreTo = (key, minimum) => {
    const pool = char.resources[key];
    if (pool && pool.currentUses !== null) pool.currentUses = Math.max(pool.currentUses, Math.min(pool.calculateMax(), minimum));
  };
  if (char.getFeature("Relentless")?.source.sourceId.endsWith("|PHB") &&
      !Object.keys(char.resources).some(k => k.startsWith("Superiority Dice") && char.resources[k].currentUses))
    restoreTo("Superiority Dice", 1);
  if (char.getFeature("Superior Inspiration")) restoreTo("Bardic Inspiration", char.revised ? 2 : 1);
  if (char.getFeature("Perfect Focus")) restoreTo("Focus Points", 4);
  if (char.getFeature("Perfect Self") && !char.resources["Ki Points"]?.currentUses) restoreTo("Ki Points", 4);
  if (char.revised && char.getFeature("Archdruid")) restoreTo("Wild Shape", 1);
  if (action.persistent === true) {
    spend(char, "Persistent Rage");
    restoreTo("Rage", Infinity);
  }
  // Effects applied in setup use the old turn counter. Rebase their start
  // markers when initiative starts so their durations cannot freeze.
  for (const store of [state,...state.board?.actors || []]) for (const e of store.effects || []) {
    if (e.born != null) e.born = 1;
    if (e.zone?.used) delete e.zone.used;
  }
  state.turn = state.round = 1;
  delete state.life.saveTurn;
  for (const key of ["resurgenceTurn", "resistanceTurn", "reactionTurn", "restoreTurn"]) delete state[key];
  recharge(char, "turn");
  recharge(char, "round");
}

export function resetBudget(char, actor) {
  const data = actorData(char, actor);
  actor.budget = { action: 1, bonus: 1, reaction: 1, haste: Number(data.active("Haste")), attacks: 0,
    moved: 0, dash: 0, hits: [], used: [], lethargic: !!actor.lethargy };
  delete actor.lethargy;
  if (actor.id === self) delete char.encounter.reactionTurn;
}

export function requireTurn(char, actor) {
  const board = char.encounter.board;
  if (board.phase !== "acting" || board.active !== actor.id) invalid("Wait for this participant's turn.");
  if (board.interrupt) invalid("Resolve the pending reaction first.");
}

export function canReact(char, actor) {
  const data = actorData(char, actor);
  const blocked = data.effects.some(e => e.limitedActions || e.shell) || data.active("Slow") || data.active("Arms of Hadar") ||
    data.effects.some(e => e.key === "Shocking Grasp" && e.source === "PHB");
  return !!actor.budget.reaction && !blocked && !data.unable && !actor.budget.lethargic &&
    !actor.surprised && !actor.budget.noReaction;
}

export function pay(char, actor, cost = "action", kind = "") {
  const budget = actor.budget;
  if (kind !== "emerge" && actorData(char,actor).effects.some(e => e.shell)) invalid("Emerge from the shell first.");
  if (actorData(char, actor).unable || budget.lethargic || actor.surprised) invalid("This participant cannot act.");
  if (cost === "reaction") {
    if (!canReact(char, actor)) invalid("Reaction unavailable.");
    if (actor.id === self) char.encounter.reactionTurn = char.encounter.turn;
  } else requireTurn(char, actor);
  if (cost === "free") return;
  const data = actorData(char,actor);
  if (data.effects.some(e => e.limitedActions) && (budget.actionTaken || budget.bonusTaken))
    invalid("Only one action or bonus action while affected by the cloud.");
  if (data.active("Slow") && cost !== "reaction") {
    if (budget.actionTaken || budget.bonusTaken) invalid("Slow allows only an action or a bonus action.");
  }
  if (cost === "action" || cost === "haste") budget.actionTaken = true;
  if (cost === "bonus") budget.bonusTaken = true;
  if (["action","bonus","haste"].includes(cost) && actorData(char, actor).active("Daze")) {
    if (budget.dazed || budget.moved) invalid("Daze allows only movement, an action or a bonus action.");
    budget.dazed = true;
  }
  if (cost === "haste" && !["attack", "dash", "disengage", "hide", "utilize"].includes(kind))
    invalid("This action isn't available through Haste.");
  if (!["action", "bonus", "reaction", "haste"].includes(cost) || !budget[cost]) invalid("No " + cost + " remaining.");
  if (cost === "action" && char.revised && kind === "magic") {
    if (budget.magic || budget.surge && budget.action === 1 && budget.regularSpent)
      invalid("Action Surge cannot grant a second Magic action.");
    budget.magic = true;
    budget.regularSpent = true;
  } else if (cost === "action" && !budget.surge) budget.regularSpent = true;
  budget[cost]--;
}

export function surge(char, actor) {
  if (actor.id !== self || actor.budget.surge || !situation(char).feature("Action Surge")) invalid("Action Surge unavailable.");
  pay(char, actor, "free");
  spend(char, "Action Surge");
  actor.budget.surge = true;
  actor.budget.action++;
}

export function payCast(char, spell, payment, quickened) {
  if (!inCombat(char)) return;
  const actor = participant(char, self);
  const time = spell.time?.[0];
  const cost = quickened ? "bonus" : payment.time || time?.unit;
  if (payment.ritual || !["action", "bonus", "reaction"].includes(cost) || !payment.time && time.number !== 1)
    invalid("This casting requires more time than one encounter action.");
  const budget = actor.budget;
  const turn = char.encounter.turn;
  if (quickened === "XPHB" && budget.leveledCast === turn || spell.level && budget.quickened === turn)
    invalid("Quickened Spell precludes other level 1+ spells on this turn.");
  if (quickened === "XPHB") budget.quickened = turn;
  if (spell.level) budget.leveledCast = turn;
  if (char.revised) {
    if (payment.book && budget.usedSlot === char.encounter.turn) invalid("Already spent a spell slot this turn.");
    if (payment.book) budget.usedSlot = char.encounter.turn;
  } else {
    const otherSpell = cost !== "bonus" && (spell.level || cost !== "action");
    if (cost === "bonus" && budget.levelSpell === turn || otherSpell && budget.bonusSpell === turn)
      invalid("A bonus action spell only allows an action cantrip on the same turn.");
    if (cost === "bonus") budget.bonusSpell = turn;
    if (otherSpell) budget.levelSpell = turn;
  }
  pay(char, actor, cost, "magic");
}

const outsideCombat = [
  "turn","round","initiative","beginRest","resumeRest","shortRest","longRest","advanceTime","sorcerousRest",
  "transcribe","studyMastery","prepare","changeMastery","pactRecovery","arcaneRecovery","hitDie","learnForm","inscribe","replaceTraining","dusk","midnight","dawn",
];

export function checkSheetAction(char, action) {
  if (!inCombat(char)) return;
  const { type, name } = action;
  if (outsideCombat.includes(type)) invalid("Finish the encounter before doing this.");
  if (type === "death-save") invalid("Death saves happen at the start of your turn.");
  if (type === "board") return;
  const actor = participant(char, self);
  if (type === "artifice" && action.op !== "refuel") {
    if (action.op === "make") invalid("Create items outside encounters after a long rest.");
    const transmute = action.op === "transmute";
    pay(char, actor, transmute ? "action" : "bonus", transmute ? "magic" : "");
  } else if (type === "project" || type === "damage" && action.reaction) {
    if (!canReact(char, actor)) invalid("Reaction unavailable.");
    // DefenseEngine records the reaction once the damage and trigger are valid.
    actor.budget.reaction--;
  } else if (["secondWind","extendRage","createSlot","wardSlot"].includes(type) || type === "convertSlot" && !char.revised) {
    pay(char, actor, "bonus");
  } else if (type === "recover" && !["Dark One's Blessing","Self-Restoration"].includes(name)) {
    const bonus = ["Adrenaline Rush","Healing Light","Warrior of the Gods"].includes(name) ||
      char.revised && ["Wholeness of Body","Lay on Hands"].includes(name);
    pay(char, actor, bonus ? "bonus" : "action");
  } else if (type === "drink") pay(char, actor, char.revised ? "bonus" : "action");
  else if (type === "start") {
    if (name === "Reckless Attack") {
      pay(char, actor, "free");
      if (actor.budget.attacked) invalid("Choose Reckless Attack before your first attack.");
    } else if (name === "Hunter's Mark") invalid("Use the spell panel and select the marked target.");
    else if (["Wild Shape", "Corona of Light"].includes(name)) {
      pay(char, actor, name === "Wild Shape" && (char.revised || char.getFeature("Combat Wild Shape")) ? "bonus" : "action");
    } else if (char.resources[name] || name === "Wrath of the Sea") pay(char, actor, "bonus");
    else if (name === "Mage Armor" && char.getFeature("Armor of Shadows")) pay(char, actor, "action", "magic");
  }
}
