import { metamagicSave, spellType } from "./Metamagic.js";
import { syncHitPointBonus } from "./HitPoints.js";
import { distance } from "./Areas.js";
import { invalid } from "./ConditionEngine.js";
import { grantTemporary, healParticipant } from "./EncounterDamage.js";
import { testParticipant } from "./EncounterRolls.js";
import { lifeAction } from "./Life.js";
import { expireAfter, followZones, storeFor, syncBoard, zoneEvents } from "./Ongoing.js";
import { actorData, moveTo, addParticipant, participant, self } from "./Participants.js";
import { spellDamage, spellFormula, spellSave } from "./SpellDamage.js";

function restore(char, target, cast, action, roll) {
  const store = storeFor(char, target);
  if (cast.name === "Spare the Dying") {
    if (target.id === self) lifeAction(char, "stabilize");
    else target.stable = true;
    return { stable: true };
  }
  if (cast.name === "Lesser Restoration") {
    const name = action.choice;
    if (!actorData(char, target).has(name)) invalid("Select a condition affecting this target.");
    const owner = target.id === self ? char : target;
    owner.conditions = owner.conditions.filter(c => c !== name);
    store.effects = store.effects.filter(e => !e.conditions?.includes(name));
    return { removed: name };
  }
  const dispelled = [];
  for (const e of [...store.effects]) {
    if (cast.name === "Remove Curse" ? !["Hex","Bestow Curse"].includes(e.key) : !e.spell || e.key.startsWith("external|")) continue;
    const test = cast.name === "Dispel Magic" && e.level > cast.level ?
      testParticipant(char, participant(char, self), { kind: "check", ability: cast.ability, dc: 10 + e.level }, roll) : undefined;
    const ended = !test || test.success;
    if (ended) store.effects = store.effects.filter(effect => effect !== e);
    dispelled.push({ name: e.name, ended, test });
  }
  return { dispelled };
}

function summon(char, plan, parent, roll) {
  const board = char.encounter.board;
  const added = plan.summons.map(s => addParticipant(char, s));
  const initiative = testParticipant(char, added[0], { kind: "initiative", ability: "dexterity" }, roll).total;
  for (const actor of added) {
    actor.initiative = initiative;
    actor.summonedBy = parent.instance;
    actor.budget.reaction = 1;
    if (board.order.length) {
      const index = board.order.findIndex(id => participant(char, id).initiative < initiative);
      board.order.splice(index === -1 ? board.order.length : index, 0, actor.id);
    }
  }
  parent.targets = added.map(a => a.id);
  parent.boardOnly = true;
  return added.map(({ id, name, position }) => ({ target: id, name, position, initiative }));
}

function createZone(char, plan, cast, parent, save, roll) {
  const { name, point, area, aim, revised, exclude } = plan;
  const first = name === "Moonbeam" && revised || name === "Insect Plague";
  const follow = name === "Spirit Guardians";
  const triggers = revised || name === "Insect Plague" ? ["enter","end"] : ["enter","start"];
  if (revised && name !== "Insect Plague") triggers.push("moved");
  if (first || name === "Cloudkill" && revised) triggers.push("cast");
  parent.zone = { point, area, aim, triggers, exclude, follow, skipSelf: follow, spell: true, name,
    hostile: name === "Conjure Animals", useElementMinimum: cast.useElementMinimum,
    damage: spellFormula(plan, cast).map(d => ({ ...d, type: spellType(cast.metamagic, d.type) })), save };
  if (cast.metamagic) {
    const { careful, prevent, heightened, repeat } = cast.metamagic;
    parent.zone.metamagic = { careful, prevent, heightened, repeat };
  }
  parent.boardOnly = true;
  return plan.targets.flatMap(actor => zoneEvents(char, actor, "cast", roll, undefined, parent));
}

function controlEffect(char, target, plan, cast, save, roll) {
  const data = actorData(char, target);
  const result = {};
  const { name } = plan;
  const condition = plan.condition === "choice" ? cast.choice : plan.condition;
  if (condition && data.conditionImmune.includes(condition)) return { blocked: "Immune to " + condition };
  if (name === "Hold Monster" && !plan.revised && data.type === "undead") return { blocked: "Undead" };
  if (name === "Cause Fear" && ["construct","undead"].includes(data.type)) return { blocked: data.type };
  if (name === "Tasha's Hideous Laughter" && !plan.revised && data.intelligence <= 4) return { blocked: "Intelligence" };
  if (name === "Hypnotic Pattern" && data.has("blinded")) return { blocked: "Blinded" };
  const forced = plan.kind !== "shape" || !target.willing;
  const combatCharm = /^(?:Charm|Dominate) /.test(name) && target.role === "enemy";
  if (forced) {
    if (target.role === "enemy") participant(char, self).budget.forcedSave = true;
    result.save = testParticipant(char, target,
      { ...save, ...metamagicSave(cast.metamagic, target.id), advantage: combatCharm, context: { spellSource: true, against: condition || "none" } }, roll);
    if (result.save.success) return { ...result, blocked: "Saved" };
  }
  const fields = result.fields = { conditions: condition ? [condition] : [] };
  if (["Hold Person","Hold Monster","Cause Fear","Blindness/Deafness","Slow","Tasha's Hideous Laughter"].includes(name))
    fields.repeat = { phase: "end", save: { ...save, ...metamagicSave(cast.metamagic, target.id, true) } };
  if (name === "Tasha's Hideous Laughter") fields.conditions.push("prone");
  if (name === "Hypnotic Pattern") {
    fields.conditions.push("incapacitated");
    fields.untilDamage = true;
  }
  if (name === "Entangle") fields.escape = cast.dc;
  if (name === "Polymorph" && !data.hero) {
    fields.form = plan.form;
    if (!plan.revised) fields.beastHP = plan.form.hp;
  }
  return result;
}

function applyToTarget(char, target, plan, cast, parent, save, action, roll) {
  const { kind, name } = plan;
  const data = actorData(char, target);
  const result = { target: target.id, name: data.name };
  if (kind === "restore") return { ...result, ...restore(char, target, cast, action, roll) };
  if (kind === "heal") {
    if (data.active("Chill Touch")) return { ...result, prevented: "Chill Touch" };
    return { ...result, ...healParticipant(char, target, cast.healing) };
  }
  if (!parent) return result;
  let fields = {};
  if (kind === "control" || kind === "shape") {
    const outcome = controlEffect(char, target, plan, cast, save, roll);
    result.save = outcome.save;
    if (outcome.blocked) return { ...result, prevented: outcome.blocked };
    fields = outcome.fields;
  }
  if (name === "Heroism") fields.heroism = Math.max(0, cast.modifier);
  if (name === "Aid") fields.hpBonus = 5 * (cast.level - 1);
  if (["Greater Invisibility","Invisibility"].includes(name)) fields.conditions = ["invisible"];
  const owner = storeFor(char, target);
  if (data.hero && plan.self) Object.assign(parent, fields);
  else {
    const key = name;
    const existing = owner.effects.find(e => e.key === key);
    if (existing && !fields.hpBonus) owner.effects = owner.effects.filter(e => e !== existing);
    owner.effects.push({ key, name, spell: true, parent: parent.instance, caster: self, source: cast.source,
      level: cast.level, choice: cast.choice, ...fields });
  }
  if (name === "Polymorph" && !data.hero && plan.revised) {
    grantTemporary(char, target, fields.form.hp, parent.instance, true);
    result.temporary = fields.form.hp;
  }
  if (fields.hpBonus) result.grantedHP = syncHitPointBonus(char, data.hero ? undefined : target);
  if (name === "Enhance Ability" && cast.choice === "constitution" && !data.hero)
    grantTemporary(char, target, cast.temporary, parent.instance);
  result.conditions = fields.conditions;
  result.applied = name;
  return result;
}

export function applySpellPlan(char, plan, cast, spell, parent, action, roll) {
  const state = char.encounter;
  const hero = participant(char, self);
  const save = spellSave(spell, plan, cast.dc);
  if (parent) {
    parent.targets = plan.targets.map(t => t.id);
    parent.caster = self;
    parent.born = state.turn;
    parent.tickActor = state.board.active;
    parent.trackTargets = ["control","benefit","shape","mark"].includes(plan.kind);
    if (!plan.self) parent.boardOnly = true;
  }
  const { kind } = plan;
  if (["attack","save","blast"].includes(kind)) {
    cast.outcomes = spellDamage(char, plan, cast, spell, action, roll);
    if (cast.damageRolls?.length) {
      cast.damageRolls = cast.damageRolls.map(r => ({ ...r, label: r.type, bonuses: r.bonus ? [{ name: "Bonus", value: r.bonus }] : [],
        total: r.amount }));
      state.lastRoll = { ...cast.damageRolls[0], title: cast.name };
    }
  } else if (kind === "summon") cast.outcomes = summon(char, plan, parent, roll);
  else if (kind === "zone") cast.outcomes = createZone(char, plan, cast, parent, save, roll);
  else if (kind === "teleport") {
    const before = moveTo(char, hero, plan.point);
    cast.outcomes = [{ target: self, moved: distance(before, plan.point), events: [...zoneEvents(char, hero, "enter", roll, before), ...followZones(char, hero, before, roll)] }];
  } else {
    cast.outcomes = plan.targets.map(actor => applyToTarget(char, actor, plan, cast, parent, save, action, roll));
    if (parent?.trackTargets) parent.targets = cast.outcomes.filter(o => o.applied).map(o => o.target);
  }
  if (plan.name === "Ice Storm" || plan.name === "Entangle") {
    const zone = { point: plan.point, area: plan.area, triggers: [], name: plan.name };
    if (parent) parent.zone = zone;
    else state.effects.push({ key: "Ice Storm terrain", name: plan.name, boardOnly: true, expires: expireAfter(hero), zone });
  }
  syncBoard(char);
}
