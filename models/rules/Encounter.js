import { distance } from "./Areas.js";
import { strikeOptions } from "./AttackBenefits.js";
import { inCombat, surge } from "./Budget.js";
import { attacksAvailable, attacksPerAction, heroAttack, transferMark } from "./Combat.js";
import { bounded, invalid } from "./ConditionEngine.js";
import { creatureActions, escape, useCreatureAction } from "./CreatureActions.js";
import { creatures } from "./Creatures.js";
import { grantTemporary, healParticipant, hitParticipant } from "./EncounterDamage.js";
import { testParticipant } from "./EncounterRolls.js";
import { leftToMove, moveParticipant, resolveMovement, stand, standardAction } from "./Movement.js";
import { clearEncounter, relocateZone } from "./Ongoing.js";
import { actorData, addParticipant, openBoard, participant, position, self, setFacts, visible } from "./Participants.js";
import { beginCombat, endTurn, nextTurn } from "./Turns.js";

let choices;
function creatureChoices() {
  return choices ??= [false, true].flatMap(revised => creatures(revised, "all").map(({ name, source, cr, type }) =>
    ({ name, source, cr, type })));
}

export function boardInfo(char, loader) {
  const board = char.encounter.board;
  if (!board) return;
  const hero = actorData(char, participant(char, self));
  const actors = board.actors.map(actor => {
    const data = actorData(char, actor);
    const movement = Object.fromEntries(Object.keys(data.speed).map(mode => [mode, leftToMove(data, actor.budget, mode)]));
    const effects = data.effects.filter(e => !e.key.startsWith("external|")).map(e => ({ name: e.name,
      key: e.key, remaining: e.remaining, escape: e.escape, repeat: e.repeat?.phase, beastHP: e.beastHP }));
    return { id: actor.id, name: data.name, base: actor.base, source: actor.source, role: data.role, type: data.type,
      hp: data.hp, temp: data.temp, maxHP: data.maxHP, ac: data.ac, speed: data.speed, movement, size: data.size,
      senses: data.senses, position: data.position, cover: data.cover, light: data.light, hidden: actor.hidden,
      willing: data.willing, obscured: data.obscured, surprised: !!actor.surprised, terrain: data.terrain, form: data.form?.name,
      distance: distance(hero.position, data.position), visible: visible(hero, data), seesHero: visible(data, hero),
      conditions: data.conditions, manualConditions: actor.id === self ? char.conditions : actor.conditions,
      unable: data.unable, initiative: actor.initiative, budget: actor.budget, ready: actor.ready, effects,
      recharge: actor.recharge || [], actions: creatureActions(data), dodge: !!actor.dodge, disengaged: !!actor.disengaged };
  });
  return { actors, phase: board.phase, order: board.order, active: board.active, interrupt: board.interrupt,
    round: board.round, turn: board.turn, monsters: board.phase === "setup" ? creatureChoices() : undefined,
    summons: !char.revised ? creatures(false).filter(b => b.rating <= 2).map(({ name, cr }) => ({ name, cr })) : [],
    strikes: strikeOptions(char), attacks: attacksAvailable(char, loader), count: attacksPerAction(char) };
}

function configure(char, action) {
  const board = char.encounter.board;
  if (action.op === "add") {
    const actor = addParticipant(char, action);
    return { added: actor.name, id: actor.id };
  }
  const actor = participant(char, action.actor);
  if (action.op === "remove") {
    if (actor.id === self) invalid("You cannot remove your character.");
    board.actors = board.actors.filter(a => a !== actor);
    return { removed: actor.name };
  }
  actor.position = position(action.position);
  return { placed: actor.name, position: actor.position };
}

function run(char, action, loader, roll) {
  const { op } = action;
  if (op === "open") {
    openBoard(char);
    return { opened: true };
  }
  const board = char.encounter.board;
  if (!board) invalid("Open an encounter first.");
  if (op === "close") {
    clearEncounter(char);
    return { closed: true };
  }
  if (op === "facts") {
    const actor = participant(char, action.actor);
    setFacts(actor, action);
    if (actor.id === self) char.encounter.light = actor.light;
    if (typeof action.surprised === "boolean" && board.phase === "setup") actor.surprised = action.surprised;
    return { updated: actor.name };
  }
  if (op === "begin") return beginCombat(char, action, roll);
  if (board.phase === "setup" && ["add","place","remove"].includes(op)) return configure(char, action);
  if (["test","damage","heal","temporary"].includes(op)) {
    const actor = participant(char, action.actor);
    if (op === "test") return testParticipant(char, actor, { kind: action.kind, ability: action.ability,
      skill: action.skill, dc: action.dc, advantage: action.advantage === true, disadvantage: action.disadvantage === true }, roll);
    const amount = bounded(action.amount, 1, 100000);
    if (op === "heal") return healParticipant(char, actor, amount);
    if (op === "temporary") return grantTemporary(char, actor, amount, undefined, action.replace === true);
    return hitParticipant(char, actor, [{ amount, type: action.damage }], { critical: action.critical === true,
      magical: action.magical === true, spell: action.spell === true, project: action.project === true }, roll);
  }
  if (!inCombat(char)) invalid("Roll initiative first.");
  if (op === "endTurn") return endTurn(char, roll);
  if (op === "next") return nextTurn(char, roll);
  if (op === "pass") return resolveMovement(char, roll);
  const actor = participant(char, action.actor ?? board.active);
  if (op === "opportunity" || op === "readyAttack") {
    const opportunity = op === "opportunity";
    if (opportunity ? board.interrupt?.reactors[0] !== actor.id : !actor.ready) invalid("No pending reaction.");
    const target = participant(char, opportunity ? board.active : action.target);
    const triggered = { ...action, target: target.id, targets: [target.id], ranged: false };
    const result = actor.id === self && !actorData(char, actor).form ?
      heroAttack(char, actor, target, triggered, loader, roll, op) : useCreatureAction(char, actor, triggered, roll, op);
    if (!opportunity) delete actor.ready;
    return { result, movement: opportunity ? resolveMovement(char, roll) : undefined };
  }
  if (actor.id !== board.active || board.phase !== "acting" || board.interrupt) invalid("Wait for this participant's turn.");
  switch (op) {
    case "zone": return relocateZone(char, actor, action, roll);
    case "move": return moveParticipant(char, actor, action, roll);
    case "stand": return stand(char, actor);
    case "escape": return escape(char, actor, action, roll);
    case "surge": surge(char, actor); return { action: actor.budget.action };
    case "dash": case "dodge": case "disengage": case "help": case "hide": case "search": case "ready":
      return standardAction(char, actor, action, roll);
    case "attack": return heroAttack(char, actor, participant(char, action.target), action, loader, roll);
    case "creatureAction": return useCreatureAction(char, actor, action, roll);
    case "transfer": return transferMark(char, actor, action);
    default: invalid("Unknown encounter action.");
  }
}

export function boardAction(char, action, loader, roll) {
  const result = run(char, action, loader, roll);
  char.encounter.lastAction = { op: action.op, by: action.actor || char.encounter.board?.active, result };
}
