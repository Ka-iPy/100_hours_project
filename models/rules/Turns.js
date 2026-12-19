import { maneuverCheck } from "./Superiority.js";
import { wornItem } from "./ItemBenefits.js";
import { inCombat, requireTurn, resetBudget, startInitiative } from "./Budget.js";
import { bounded, invalid, situation } from "./ConditionEngine.js";
import { stench } from "./CreatureTriggers.js";
import { regenerate } from "./CreatureTraits.js";
import { healParticipant } from "./EncounterDamage.js";
import { testParticipant } from "./EncounterRolls.js";
import { lifeAction, startLifeTurn, syncLife, tickLife } from "./Life.js";
import { phaseEffects } from "./Ongoing.js";
import { actorData, participant, self } from "./Participants.js";
import { rechargeSidekick } from "./SidekickSpells.js";
import { startTurn } from "./RecoveryEngine.js";
import { recharge } from "./ResourceEngine.js";
import { advanceClock, interruptRest } from "./Rest.js";

function startActor(char, actor, roll) {
  const state = char.encounter;
  const board = state.board;
  board.active = actor.id;
  board.phase = "acting";
  actor.starts = (actor.starts || 0) + 1;
  delete actor.dodge;
  delete actor.ready;
  delete actor.disengaged;
  for (const other of board.actors) {
    if (other.help?.by === actor.id) delete other.help;
    if (other.checkHelp?.by === actor.id) delete other.checkHelp;
  }
  const events = phaseEffects(char, actor, "start", roll);
  resetBudget(char, actor);
  const data = actorData(char,actor);
  const regen = regenerate(data.hero ? state : actor,data.traits,data.hp,data.maxHP,n => healParticipant(char,actor,n));
  if (regen) events.push(regen);
  events.push(...stench(char,actor,roll));
  if (actor.id === self) {
    startLifeTurn(char);
    startTurn(char);
    events.push(...rechargeSidekick(char, roll));
    if (syncLife(char).canRoll) {
      lifeAction(char, "death-save", roll);
      state.life.saveTurn = state.turn;
      events.push({ deathSave: state.lastTest });
    }
  }
  if (actor.recharge?.length) {
    const data = actorData(char, actor);
    actor.recharge = actor.recharge.filter(key => {
      const entry = data.actions?.find(a => a.name === key);
      if (!entry?.recharge) return false;
      const die = roll(6);
      events.push({ recharge: key, die, ready: die >= entry.recharge });
      return die < entry.recharge;
    });
  }
  return { active: actor.name, events, round: state.round, turn: state.turn };
}

export function beginCombat(char, action, roll) {
  const board = char.encounter.board;
  if (board.phase !== "setup") invalid("Initiative has already been rolled.");
  const totals = action.initiative ?? {};
  if (Array.isArray(totals) || typeof totals !== "object") invalid("Choose initiative totals for the participants.");
  for (const [id, value] of Object.entries(totals)) {
    participant(char, id);
    bounded(value, -100, 1000);
  }
  interruptRest(char, "initiative");
  startInitiative(char, action);
  board.round = board.turn = 1;
  const results = [];
  for (const actor of board.actors) {
    const data = actorData(char, actor);
    actor.budget = { reaction: 1, hits: [], used: [] };
    if (actor.id === self && !data.unable && wornItem(char, "Helm of Awareness")?.item.infusion) actor.surprised = false;
    const surprised = actor.surprised && char.revised;
    const test = Object.hasOwn(totals, actor.id) ? { total: totals[actor.id], manual: true } :
      testParticipant(char, actor, { kind: "initiative", ability: "dexterity", disadvantage: surprised }, roll);
    if (actor.id === self) maneuverCheck(char, test, { kind: "initiative" }, action, roll);
    if (char.revised) actor.surprised = false;
    actor.initiative = test.total;
    results.push({ id: actor.id, name: data.name, dexterity: data.dexterity, test });
  }
  results.sort((a, b) => b.test.total - a.test.total || b.dexterity - a.dexterity);
  board.order = results.map(r => r.id);
  return { initiative: results, ...startActor(char, participant(char, board.order[0]), roll) };
}

export function endTurn(char, roll) {
  const board = char.encounter.board;
  const actor = participant(char, board.active);
  requireTurn(char, actor);
  const events = phaseEffects(char, actor, "end", roll);
  actor.acted = true;
  actor.surprised = false;
  if (actor.id === self) {
    const s = situation(char);
    const rage = s.effects.find(e => e.key === "Rage");
    if (rage && !s.feature("Persistent Rage") && actor.starts > (rage.started || 0)) {
      if (char.revised && (actor.budget.hostile || actor.budget.forcedSave) && (rage.extensions || 0) < 98) {
        rage.remaining = Math.min(2, rage.remaining + 1);
        rage.extensions = (rage.extensions || 0) + 1;
      } else if (!char.revised && !actor.budget.hostile && !(actor.damagedTurn >= (actor.lastEnd || 1)))
        char.encounter.effects = s.effects.filter(e => e !== rage);
    }
  }
  actor.lastEnd = board.turn;
  board.phase = "between";
  return { ended: actor.name, events };
}

export function nextTurn(char, roll) {
  const state = char.encounter;
  const board = state.board;
  if (!inCombat(char) || board.phase !== "between") invalid("End the current turn first.");
  const index = board.order.indexOf(board.active);
  const next = board.order[(index + 1) % board.order.length];
  board.order = board.order.filter(id => board.actors.some(a => a.id === id));
  state.turn = ++board.turn;
  recharge(char, "turn");
  if (next === board.order[0]) {
    state.round = ++board.round;
    advanceClock(char, 1);
    tickLife(char);
    recharge(char, "round");
  }
  return startActor(char, participant(char, next), roll);
}
