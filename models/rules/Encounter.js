import { distance } from "./Areas.js";
import { strikeOptions } from "./AttackBenefits.js";
import { inCombat, pay, surge } from "./Budget.js";
import { attacksAvailable, attacksPerAction, heroAttack, transferMark } from "./Combat.js";
import { bounded, invalid } from "./ConditionEngine.js";
import { metalObjects } from "./Corrosion.js";
import { reactionChoices } from "./CreatureReactions.js";
import { creatureMobility } from "./CreatureTraits.js";
import { aidCreature } from "./CreatureEffects.js";
import { creatureActions, escape, useCreatureAction } from "./CreatureActions.js";
import { creatures } from "./Creatures.js";
import { grantTemporary, healParticipant, hitParticipant } from "./EncounterDamage.js";
import { testParticipant } from "./EncounterRolls.js";
import { leftToMove, moveParticipant, resolveMovement, stand, standardAction } from "./Movement.js";
import { braceOptions, comparisons, knowEnemy, specialManeuver } from "./ManeuverActions.js";
import { maneuverCheck, superiorityOptions } from "./Superiority.js";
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
  const corrosion = board.actors.some(a => a.base === "Rust Monster" || a.id === self && char.sidekick?.name === "Rust Monster");
  const actors = board.actors.map(actor => {
    const data = actorData(char, actor);
    const movement = Object.fromEntries(Object.keys(data.speed).map(mode => [mode, leftToMove(data, actor.budget, mode)]));
    const effects = data.effects.filter(e => !e.key.startsWith("external|")).map(e => ({ name: e.name,
      key: e.key, remaining: e.remaining, escape: e.escape, wake: e.wake, freeCheck: e.freeCheck,
      release:e.release, douse:e.douse, detach:e.recurring?.detach, caster:e.caster, repeat: e.repeat?.phase, beastHP: e.beastHP }));
    return { id: actor.id, name: data.name, base: actor.base, source: actor.source, role: data.role, type: data.type,
      reactions:reactionChoices(data), autoReaction:actor.autoReaction, mobility:creatureMobility(data), hp: data.hp, temp: data.temp, maxHP: data.maxHP, ac: data.ac, speed: data.speed, movement, size: data.size,
      senses: data.senses, position: data.position, cover: data.cover, light: data.light, sunlight:data.sunlight, hidden: actor.hidden,
      willing: data.willing, obscured: data.obscured, surprised: !!actor.surprised, terrain: data.terrain, form: data.form?.name,
      distance: distance(hero.position, data.position), visible: visible(hero, data), seesHero: visible(data, hero),
      conditions: data.conditions, manualConditions: actor.id === self ? char.conditions : actor.conditions,
      unable: data.unable, initiative: actor.initiative, budget: actor.budget, ready: actor.ready, effects,
      metal: corrosion ? metalObjects(char,actor,data,loader) : [],
      held: data.held, heldItem: actor.heldItem, dropped: data.dropped, sidekick: !!data.sidekick, recharge: actor.recharge || [], actions: creatureActions(data, char, actor), dodge: !!actor.dodge, disengaged: !!actor.disengaged };
  });
  return { actors, phase: board.phase, order: board.order, active: board.active, interrupt: board.interrupt,
    round: board.round, turn: board.turn, monsters: board.phase === "setup" ? creatureChoices() : undefined,
    summons: !char.revised ? creatures(false).filter(b => b.rating <= 2).map(({ name, cr }) => ({ name, cr })) : [],
    comparisons, brace: board.brace, maneuverMove: board.maneuverMove, strikes: strikeOptions(char),
    attacks: attacksAvailable(char, loader, !!superiorityOptions(char)?.choices.some(o => o.name === "Quick Toss")), count: attacksPerAction(char) };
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
  const brace = board.brace, permission = board.maneuverMove;
  delete board.brace;
  delete board.maneuverMove;
  if (op === "knowEnemy") return knowEnemy(char, action);
  if (op === "close") {
    clearEncounter(char);
    return { closed: true };
  }
  if (op === "facts") {
    const actor = participant(char, action.actor);
    setFacts(actor, action);
    if (action.autoReaction != null) {
      if (action.autoReaction === "off") delete actor.autoReaction;
      else {
        if (!reactionChoices(actorData(char,actor)).includes(action.autoReaction)) invalid("Choose an available reaction.");
        actor.autoReaction = action.autoReaction;
      }
    }
    if (actor.id === self) {
      char.encounter.light = actor.light;
      if (action.sunlight != null) char.encounter.sunlight = actor.sunlight;
    }
    if (typeof action.surprised === "boolean" && board.phase === "setup") actor.surprised = action.surprised;
    return { updated: actor.name };
  }
  if (op === "begin") return beginCombat(char, action, roll);
  if (board.phase === "setup" && ["add","place","remove"].includes(op)) return configure(char, action);
  if (["test","damage","heal","temporary"].includes(op)) {
    const actor = participant(char, action.actor);
    if (op === "test") {
      const test = testParticipant(char, actor, { kind: action.kind, ability: action.ability,
        context: { against:action.against ?? "none", magical:action.magical === true, spellSource:action.spell === true,
          sense:action.sense ?? "none", sight:action.sense === "sight" },
        skill: action.skill, dc: action.dc, indomitable: action.indomitable, advantage: action.advantage === true, disadvantage: action.disadvantage === true }, roll);
      if (actor.id === self) maneuverCheck(char, test, action, action, roll);
      else if (action.maneuver) invalid("Only your character can use this maneuver.");
      return test;
    }
    const amount = bounded(action.amount, 1, 100000);
    if (op === "heal") return healParticipant(char, actor, amount);
    if (op === "temporary") return grantTemporary(char, actor, amount, undefined, action.replace === true);
    return hitParticipant(char, actor, [{ amount, type: action.damage }], { critical: action.critical === true,
      fall:action.fall === true, ranged:action.ranged === true, attack:action.attack === true, silvered:action.silvered === true, adamantine:action.adamantine === true,
      magical: action.magical === true, spell: action.spell === true, project: action.project === true }, roll);
  }
  if (!inCombat(char)) invalid("Roll initiative first.");
  if (op === "brace") {
    if (!brace?.weapons.includes(action.index) || board.interrupt) invalid("Use Brace on a creature entering weapon reach.");
    return heroAttack(char, participant(char, self), participant(char, brace.target),
      { index: action.index, maneuverPool: action.maneuverPool }, loader, roll, "Brace");
  }
  if (op === "maneuverMove") {
    if (!permission || permission.turn !== char.encounter.turn || board.interrupt) invalid("No pending Maneuvering Attack.");
    return moveParticipant(char, participant(char, permission.actor), action, roll, permission);
  }
  if (op === "endTurn") return endTurn(char, roll);
  if (op === "next") return nextTurn(char, roll);
  if (op === "pass") return resolveMovement(char, roll);
  const actor = participant(char, action.actor ?? board.active);
  if (op === "opportunity" || op === "readyAttack") {
    const opportunity = op === "opportunity";
    if (opportunity ? board.interrupt?.reactors[0] !== actor.id : !actor.ready) invalid("No pending reaction.");
    const target = participant(char, opportunity ? board.interrupt.actor ?? board.active : action.target);
    const triggered = { ...action, target: target.id, targets: [target.id], ranged: false };
    const result = actor.id === self && !actorData(char, actor).form && !(char.sidekick && action.creature) ?
      heroAttack(char, actor, target, triggered, loader, roll, op) : useCreatureAction(char, actor, triggered, roll, op, loader);
    if (!opportunity) delete actor.ready;
    return { result, movement: opportunity ? resolveMovement(char, roll) : undefined };
  }
  if (actor.id !== board.active || board.phase !== "acting" || board.interrupt) invalid("Wait for this participant's turn.");
  switch (op) {
    case "maneuver": return specialManeuver(char, actor, action, loader, roll);
    case "retrieveWeapon": {
      const item = actor.dropped?.find(d => d.name === action.item && !distance(actor.position, d.position));
      if (!item || actor.budget.interaction) invalid("Pick up a dropped item at your feet once per turn.");
      pay(char, actor, "free");
      actor.budget.interaction = true;
      actor.dropped.splice(actor.dropped.indexOf(item), 1);
      return { name: item.name, recovered: true };
    }
    case "zone": return relocateZone(char, actor, action, roll);
    case "move": return moveParticipant(char, actor, action, roll);
    case "stand": return stand(char, actor);
    case "aidCreature": return aidCreature(char,actor,action,roll);
    case "escape": return escape(char, actor, action, roll);
    case "surge": surge(char, actor); return { action: actor.budget.action };
    case "dash": case "dodge": case "disengage": case "help": case "hide": case "search": case "ready":
      return standardAction(char, actor, action, roll);
    case "attack": return heroAttack(char, actor, participant(char, action.target), action, loader, roll);
    case "creatureAction": return useCreatureAction(char, actor, action, roll, undefined, loader);
    case "transfer": return transferMark(char, actor, action);
    default: invalid("Unknown encounter action.");
  }
}

export function boardAction(char, action, loader, roll) {
  const result = run(char, action, loader, roll);
  if (["move","pass","opportunity","maneuverMove"].includes(action.op)) {
    const move = result?.movement || result;
    braceOptions(char, move?.actor, move?.before, loader);
  }
  char.encounter.lastAction = { op: action.op, by: action.actor || char.encounter.board?.active, result };
}
