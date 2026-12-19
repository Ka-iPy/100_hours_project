import { finishManeuver, prepareManeuver, resolveManeuver } from "./ManeuverAttacks.js";
import { elementalAdept } from "./SpellModifiers.js";
import { sizes } from "./Creatures.js";
import { displace, markDamage, hostile } from "./AttackBenefits.js";
import { empowerDamage, metamagicSave, spellType } from "./Metamagic.js";
import { situation } from "./ConditionEngine.js";
import { damageRoll, helpedDamage, hitParticipant, sharedEvasion } from "./EncounterDamage.js";
import { attackTest, testParticipant } from "./EncounterRolls.js";
import { expireAfter } from "./Ongoing.js";
import { actorData, applyCondition, participant, self } from "./Participants.js";

export function spellFormula(plan, cast, wounded) {
  const { name, revised } = plan;
  const level = cast.level;
  const formula = (expression, type = cast.damageTypes?.[0]) => ({ expression, type });
  if (name === "Magic Missile") return [formula("1d4+1")];
  if (name === "Scorching Ray") return [formula("2d6")];
  if (name === "Disintegrate") return [formula((10 + 3 * (level - 6)) + "d6+40")];
  if (name === "Finger of Death") return [formula("7d8+30")];
  if (name === "Toll the Dead") return [formula(cast.cantripRolls[wounded ? 1 : 0].expression)];
  if (name === "Ice Knife") return [formula("1d10", "piercing")];
  if (name === "Ice Storm") return [formula((level - 2) + (revised ? "d10" : "d8"), "bludgeoning"), formula("4d6","cold")];
  if (name === "Flame Strike") {
    const count = type => revised ? level : 4 + ((cast.choice || "fire") === type ? level - 5 : 0);
    return ["fire","radiant"].map(type => formula(count(type) + "d6", type));
  }
  if (name === "Destructive Wave") return [formula("5d6","thunder"), formula("5d6", cast.choice)];
  if (name === "Spirit Guardians") return [formula(cast.damage, cast.choice)];
  return [formula(cast.damage || cast.cantripRolls[0]?.expression)];
}

export function spellSave(spell, plan, dc) {
  if (!spell.savingThrow?.length) return;
  return { dc, ability: spell.savingThrow[0], half: !!plan.half };
}

function rollSpell(char, plan, cast, profile, critical, first, roll) {
  const s = situation(char);
  const empowered = cast.book === "Wizard" && cast.school === "V" && s.feature("Empowered Evocation");
  const potent = !cast.level && char.features.some(f => f.name === "Potent Spellcasting" && f.isActive() &&
    f.source.sourceId.split("|")[1] === cast.book);
  const blast = plan.agonizing;
  const parts = profile.map(({ expression, type }, i) => {
    const specialist = first || cast.sidekickBonus?.name === "Potent Cantrips" ? cast.sidekickBonus?.value || 0 : 0;
    const bonus = i ? 0 : specialist + (empowered && first ? Math.max(0, char.abilityScores.getModifier("intelligence")) : 0) +
      (potent ? char.abilityScores.getModifier("wisdom") : 0) + (blast ? char.abilityScores.getModifier("charisma") : 0);
    return damageRoll(expression, spellType(cast.metamagic, type), critical, roll, bonus);
  });
  return empowerDamage(cast.metamagic, parts, roll).map(part => elementalAdept(char, part, cast.useElementMinimum));
}

function aftermath(char, caster, actor, cast, outcome, roll) {
  const { name } = cast;
  const data = actorData(char, actor);
  const ends = expireAfter(caster, "start");
  const add = (key, expires = ends) => {
    const effect = { key, name, caster: self, spell: true, source: cast.source, level: cast.level, boardOnly: true, expires };
    const prior = data.effects.find(e => e.key === key);
    if (prior) Object.assign(prior, effect);
    else data.effects.push(effect);
  };
  if (name === "Guiding Bolt") add(name, expireAfter(caster));
  if (name === "Chill Touch") add(name, cast.source === "XPHB" ? expireAfter(caster) : ends);
  if (name === "Ray of Frost") add(name);
  if (name === "Starry Wisp") add(name, expireAfter(caster));
  if (name === "Shocking Grasp") add(name, expireAfter(actor, "start"));
  if (name === "Ray of Sickness") {
    if (cast.source !== "XPHB") outcome.save = testParticipant(char, actor,
      { dc: cast.dc, ability: "constitution", ...metamagicSave(cast.metamagic, actor.id), context: { spellSource: true, against: "poisoned" } }, roll);
    if (!outcome.save?.success) outcome.condition = applyCondition(actor, data, "poisoned", name,
      { expires: expireAfter(caster), boardOnly: true, caster: self });
  }
  if (outcome.save?.success) return;
  if (["Frostbite","Vicious Mockery","Mind Sliver"].includes(name)) add(name, expireAfter(caster));
  if (["Sapping Sting","Earth Tremor","Destructive Wave"].includes(name))
    outcome.condition = applyCondition(actor, data, "prone", name, { boardOnly: true, caster: self });
  if (name === "Arms of Hadar") add(name);
  if (name === "Sunburst") {
    outcome.condition = applyCondition(actor, data, "blinded", name, { caster: self, spell: true, remaining: 10,
      repeat: { phase: "end", save: { dc: cast.dc, ability: "constitution", ...metamagicSave(cast.metamagic, actor.id, true) } } });
  }
}

function reactions(action, target, leading) {
  return { leading: leading?.has(target.id), project: target.id === action.project,
    ...(target.id === self && { reaction: action.reaction, rescue: action.rescue, rescueSave: action.rescueSave }) };
}

function saveAgainst(char, caster, target, plan, save, roll, meta) {
  const data = actorData(char, target);
  if (target.role === "enemy") caster.budget.forcedSave = true;
  const disadvantage = plan.name === "Shatter" && data.type === "construct" ||
    plan.name === "Blight" && data.type === "plant" ||
    plan.name === "Sunburst" && !plan.revised && ["undead","ooze"].includes(data.type);
  return { ...save, ...testParticipant(char, target, { ...save, cover: plan.name !== "Sacred Flame",
    context: { spellSource: true }, disadvantage, ...metamagicSave(meta, target.id) }, roll) };
}

function areaDamage(char, plan, cast, action, save, profile, roll) {
  const caster = participant(char, self);
  const parts = rollSpell(char, plan, cast, profile, false, true, roll);
  const leading = sharedEvasion(char, plan.targets, save, action.shareEvasion);
  const outcomes = plan.targets.map(target => ({
    target: target.id, name: target.name, save: saveAgainst(char, caster, target, plan, save, roll, cast.metamagic),
  }));
  for (const [i, target] of plan.targets.entries()) {
    const result = outcomes[i];
    result.damage = hitParticipant(char, target, parts, { ...reactions(action, target, leading),
      source: caster, save: result.save, spell: true }, roll);
    aftermath(char, caster, target, cast, result, roll);
  }
  cast.damageRolls = [...(cast.damageRolls || []), ...parts];
  return outcomes;
}

function invocationHit(char, hero, target, plan, action, result, index, roll) {
  const amount = action.repelling?.[index];
  const data = actorData(char, target);
  if (amount && plan.repel) {
    result.repelling = plan.repel !== "all" && sizes.indexOf(data.size) > sizes.indexOf(plan.repel)
      ? { tooLarge: true } : displace(char, hero, target, amount, roll);
  }
  if (char.encounter.board.active !== hero.id) return;
  if (action.pull && !hero.budget.used.includes("Grasp of Hadar")) {
    hero.budget.used.push("Grasp of Hadar");
    result.pull = displace(char, hero, target, -10, roll);
  }
  if (action.lethargy && !hero.budget.used.includes("Lance of Lethargy")) {
    const name = "Lance of Lethargy";
    hero.budget.used.push(name);
    const prior = data.effects.find(e => e.key === name);
    const effect = { name, key: name, caster: self, expires: expireAfter(hero), boardOnly: true };
    if (prior) Object.assign(prior, effect);
    else data.effects.push(effect);
    result.lethargy = true;
  }
}

export function spellDamage(char, plan, cast, spell, action, roll) {
  const hero = participant(char, self);
  const save = spellSave(spell, plan, cast.dc);
  const shared = plan.kind === "blast" || plan.kind === "save" && plan.targets.length > 1;
  if (shared) return areaDamage(char, plan, cast, action, save, spellFormula(plan, cast), roll);
  const results = [];
  let missile;
  for (const [index, target] of plan.targets.entries()) {
    const victim = actorData(char, target);
    const result = { target: target.id, name: victim.name };
    results.push(result);
    hostile(char, hero, target);
    let maneuverDamage;
    if (plan.kind === "attack" && plan.name !== "Magic Missile") {
      const ranged = !spell.spellAttack?.includes("M");
      const attack = { spell: true, hit: cast.attack, type: spellType(cast.metamagic, spellFormula(plan, cast)[0].type),
        book: cast.book, seekMiss: cast.metamagic?.seek && !cast.metamagic.sought,
        ability: cast.ability, ranged, ignoreCover: plan.ignoreCover, closeRange: plan.closeRange };
      const maneuver = action.maneuver && index === (action.maneuverAt ?? 0) &&
        prepareManeuver(char, hero, target, attack, action);
      const test = result.test = attackTest(char, hero, target, attack, roll);
      if (test.seeking) cast.metamagic.sought = { index, ...test.seeking, next: test.natural };
      maneuverDamage = resolveManeuver(char, hero, target, attack, result, maneuver, roll);
      if (!test.success) continue;
    } else if (plan.kind === "save") result.save = saveAgainst(char, hero, target, plan, save, roll, cast.metamagic);
    if (plan.name === "Magic Missile" && victim.active("Shield")) {
      result.prevented = "Shield";
      continue;
    }
    if (plan.name === "Blight" && ["undead","construct"].includes(victim.type)) {
      result.prevented = victim.type;
      continue;
    }
    const wounded = victim.hp < victim.maxHP;
    const formula = spellFormula(plan, cast, wounded);
    const parts = missile || rollSpell(char, plan, cast, formula, result.test?.critical, !index,
      plan.name === "Blight" && victim.type === "plant" ? sides => sides : roll);
    if (plan.name === "Magic Missile") missile = parts;
    if (maneuverDamage) parts.push(maneuverDamage);
    parts.push(...helpedDamage(char, hero, target, result.test, parts[0]?.type, roll, false));
    if (result.test) parts.push(...markDamage(char, hero, target, result.test.critical, roll, true));
    const response = index === (action.reactAt ?? 0) ? reactions(action, target) : {};
    result.rolls = parts;
    result.damage = hitParticipant(char, target, parts, { ...response, attack: !!result.test,
      critical: result.test?.critical, save: result.save, source: hero, spell: true }, roll);
    cast.damageRolls = [...(cast.damageRolls || []), ...parts];
    finishManeuver(char, hero, target, result, roll);
    aftermath(char, hero, target, cast, result, roll);
    if (result.test?.success && target.id !== self)
      invocationHit(char, hero, target, plan, action, result, index, roll);
  }
  if (plan.name === "Ice Knife") {
    results.push(...areaDamage(char, { ...plan, targets: plan.secondary }, cast, action, save, [{ type: "cold", expression: cast.damage }], roll));
  }
  return results;
}
