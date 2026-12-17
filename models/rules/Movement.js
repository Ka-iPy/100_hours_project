import { distance } from "./Areas.js";
import { canReact, pay, requireTurn } from "./Budget.js";
import { invalid, situation } from "./ConditionEngine.js";
import { otherActors, testParticipant, within } from "./EncounterRolls.js";
import { followZones, storeFor, zoneEvents } from "./Ongoing.js";
import { actorData, moveTo, checkTarget, participant, position, sameSide, self, visible } from "./Participants.js";

export function leftToMove(data, budget, mode = "walk") {
  return Math.max(0, (data.speed[mode] || 0) + (budget.dash || 0) - (budget.moved || 0));
}

function spendMovement(actor, data, feet, mode) {
  if (!Object.hasOwn(data.speed, mode) || !data.speed[mode] || leftToMove(data, actor.budget, mode) < feet)
    invalid("Insufficient " + mode + " movement.");
  actor.budget.moved += feet;
}

function opportunityReach(data) {
  const reach = data.actions?.filter(a => a.hit != null && a.melee).map(a => a.reach) || [];
  return Math.max(5, ...reach);
}

function completeMove(char, actor, move, roll) {
  const data = actorData(char, actor);
  if (data.unable || !data.speed[move.mode]) return { stopped: true };
  if (move.withdraw) delete actor.budget.withdraw;
  else spendMovement(actor, data, move.cost, move.mode);
  const before = moveTo(char, actor, move.to, true);
  const events = [...zoneEvents(char, actor, "enter", roll, before), ...followZones(char, actor, before, roll)];
  for (const other of otherActors(char, actor)) {
    const exposed = actorData(char, other);
    if (other.hidden && !other.obscured && other.cover !== 99 && visible(data, { ...exposed, hidden: false }) && within(actor, other, 5))
      other.hidden = false;
  }
  return { ...move, before, events };
}

export function resolveMovement(char, roll) {
  const board = char.encounter.board;
  const pending = board.interrupt;
  if (!pending) invalid("No pending move.");
  pending.reactors.shift();
  const actor = participant(char, board.active);
  if (actorData(char, actor).unable || !actorData(char, actor).speed[pending.move.mode]) pending.reactors = [];
  if (pending.reactors.length) return { pending: pending.reactors[0] };
  delete board.interrupt;
  return completeMove(char, actor, pending.move, roll);
}

export function moveParticipant(char, actor, action, roll) {
  requireTurn(char, actor);
  const data = actorData(char, actor);
  if (data.unable || actor.surprised || actor.budget.lethargic || actor.budget.dazed) invalid("Cannot move.");
  const to = position(action.position);
  const mode = action.mode ?? "walk";
  const distanceMoved = distance(actor.position, to);
  if (!distanceMoved) invalid("Choose a different position.");
  if (!Object.hasOwn(data.speed, mode) || !data.speed[mode]) invalid("Choose an available speed.");
  const terrain = data.terrain;
  if (mode === "swim" && terrain !== "water" || mode === "climb" && terrain !== "climb")
    invalid("Choose the corresponding terrain first.");
  if (to.z !== actor.position.z && !["fly","burrow"].includes(mode) && !["climb","water"].includes(terrain))
    invalid("Choose a way to change elevation.");
  let multiplier = 1;
  if (terrain === "difficult" && !data.active("Freedom of Movement") && mode !== "fly") multiplier++;
  if (["climb","water"].includes(terrain) && mode === "walk") multiplier++;
  if (data.has("prone")) {
    if (mode !== "walk") invalid("Stand up before changing movement modes.");
    multiplier++;
  }
  const cost = distanceMoved * multiplier;
  const withdraw = action.withdraw === true;
  if (withdraw ? !actor.budget.withdraw || cost > actor.budget.withdraw : cost > leftToMove(data, actor.budget, mode))
    invalid("Not enough movement remaining.");
  const move = { to, mode, cost, withdraw };
  const reactors = [];
  for (const other of otherActors(char, actor)) {
    if (distance(other.position, to) === 0) invalid("That space is occupied.");
    if (sameSide(actor, other)) continue;
    const observer = actorData(char, other);
    if (data.has("frightened") && visible(data, observer) &&
        distance(to, observer.position) < distance(actor.position, observer.position) &&
        data.effects.some(e => e.caster === other.id && e.conditions?.includes("frightened")))
      invalid("Cannot willingly move closer to the source of fear.");
    const reach = opportunityReach(observer);
    if (!withdraw && !actor.disengaged && within(actor, other, reach) && distance(to, other.position) > reach &&
        canReact(char, other) && !observer.active("Shocking Grasp") && visible(observer, data)) reactors.push(other.id);
  }
  if (reactors.length) {
    char.encounter.board.interrupt = { move, reactors };
    return { pending: reactors[0], move };
  }
  return completeMove(char, actor, move, roll);
}

export function stand(char, actor) {
  requireTurn(char, actor);
  const data = actorData(char, actor);
  if (!data.has("prone") || data.unable || actor.surprised) invalid("Cannot stand up.");
  const cost = Math.floor(data.speed.walk / 2);
  spendMovement(actor, data, cost, "walk");
  const store = storeFor(char, actor);
  store.effects = store.effects.filter(e => !e.conditions?.includes("prone"));
  if (actor.id === self) char.conditions = char.conditions.filter(c => c !== "prone");
  else actor.conditions = actor.conditions.filter(c => c !== "prone");
  return { cost, stood: true };
}

export function standardAction(char, actor, action, roll) {
  const { op } = action;
  const data = actorData(char, actor);
  const bonus = action.bonus === true;
  const s = situation(char);
  if (bonus && (!data.hero || !(s.feature("Cunning Action") && ["dash","disengage","hide"].includes(op) ||
      char.revised && (op === "dash" && s.feature("Step of the Wind") || op === "disengage" && s.feature("Patient Defense")))))
    invalid("This bonus action is unavailable.");
  pay(char, actor, bonus ? "bonus" : action.haste ? "haste" : "action", op);
  if (op === "dash") {
    const mode = action.mode ?? "walk";
    if (!Object.hasOwn(data.speed, mode) || !data.speed[mode]) invalid("Choose an available speed.");
    actor.budget.dash += data.speed[mode];
    return { additional: data.speed[mode] };
  }
  if (op === "dodge") actor.dodge = true;
  else if (op === "disengage") actor.disengaged = true;
  else if (op === "help") {
    const target = participant(char, action.target);
    if (sameSide(actor, target)) invalid("Choose an opponent to distract.");
    checkTarget(data, actorData(char, target), 5);
    target.help = { by: actor.id, side: actor.role === "enemy" };
  } else if (op === "hide") {
    const observers = otherActors(char, actor).filter(a => !sameSide(a, actor)).map(a => actorData(char, a));
    if (!actor.obscured && actor.cover < 5 && observers.some(o => !o.unable && visible(o, data)))
      invalid("Find cover or break line of sight first.");
    const dc = char.revised ? 15 : Math.max(0, ...observers.filter(o => !o.unable)
      .map(o => o.hero ? char.passivePerception : o.passive ?? 10));
    const test = testParticipant(char, actor, { kind: "check", ability: "dexterity", skill: "stealth", dc }, roll);
    actor.hidden = test.success;
    actor.stealth = test.total;
    return { test };
  } else if (op === "search") {
    const target = participant(char, action.target);
    if (!target.hidden) invalid("Choose a hidden target.");
    const test = testParticipant(char, actor, { kind: "check", ability: "wisdom", skill: "perception", dc: Math.max(0, target.stealth ?? 15) }, roll);
    if (test.success) target.hidden = false;
    return { test };
  } else if (op === "ready") {
    if (typeof action.trigger !== "string" || !action.trigger.trim() || action.trigger.length > 200) invalid("Describe a trigger.");
    actor.ready = action.trigger.trim();
  } else invalid("Unknown action.");
  return { action: op, by: actor.name };
}
