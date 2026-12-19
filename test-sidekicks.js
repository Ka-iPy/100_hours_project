import assert from "node:assert/strict";

import { Equipment } from "./models/Character.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { checkComponents } from "./models/rules/Components.js";
import { SKILL_ABILITIES } from "./models/rules/ConditionEngine.js";
import { carryProgress, creatorInput } from "./models/rules/CreationRecord.js";
import { restoreHitDice } from "./models/rules/HitDice.js";
import { actorData } from "./models/rules/Participants.js";
import { sidekickBlock, sidekickCatalog, sidekickOptions } from "./models/rules/SidekickCatalog.js";
import { add, advance, bad, begin, board, build, die, loader, participant, reload, run } from "./tests/encounter.js";

const builder = new CharacterBuilder(loader);
const expert = "Expert Sidekick";
const warrior = "Warrior Sidekick";
const caster = "Spellcaster Sidekick";
const side = (className, creature, level = 1, extra = {}, role = "Mage") => builder.build({
  name: "Companion",
  classes: [{ name: className, level, role, source: "TCE" }],
  sidekick: typeof creature === "string" ? { name: creature, source: "MM" } : creature,
  sidekickRoll: die(4), ...extra,
});
const choice = (h, name) => h.featureChoices.find(c => c.featureName === name);
const role = (creature, level, roleName = "Attacker") => {
  const h = side(warrior, creature, level);
  const id = choice(h, "Martial Role").id;
  return side(warrior, creature, level, { featureSelections: { [id]: [roleName] } });
};

const [options, concurrent] = await Promise.all([sidekickOptions(), sidekickOptions()]);
assert.equal(options, concurrent);
assert.equal(sidekickCatalog().size, options.length);
assert.ok(options.length >= 879);
let builds = 0;
for (const row of options) {
  const m = sidekickBlock(row);
  const where = m.name + "|" + m.source;
  assert.ok(m.rating <= 0.5 && m.hp > 0 && m.dice > 0);
  for (const type of row.canSpeak ? [warrior, expert, caster] : [warrior]) {
    const h = side(type, row, 1, { preview: true });
    assert.equal(h.calculateArmorClass(), m.ac, where);
    assert.equal(h.calculateSpeed(), m.speed.walk || 0, where);
    assert.equal(h.passivePerception, m.passive, where);
    assert.deepEqual(h.hitDice, { ["d" + m.faces]: m.dice + 1 });
    for (const [key,value] of Object.entries(m.skills))
      assert.equal(h.skillModifier(key, SKILL_ABILITIES[key]), Number(value), where + " " + key);
    for (const [key,value] of Object.entries(m.saves)) {
      const ability = Object.keys(h.abilityScores.scores).find(k => k.startsWith(key));
      assert.equal(h.abilityScores.getModifier(ability) + h.saveBonus(ability), Number(value), where + " " + key);
    }
    builds++;
  }
}
assert.deepEqual(options.find(b => b.name === "Flying Dagger").actions, ["Dagger"]);
assert.equal(side(warrior, { name: "Goblin Minion", source: "XMM" }).equipment[0].quantity, 3);
assert.throws(() => side(warrior, "Ogre"), /eligible/);
assert.throws(() => side(expert, "Wolf"), /speak/);
assert.throws(() => side(caster, "Skeleton"), /speak/);
assert.throws(() => side(caster, "Guard", 1, {}, "Wizard"), /role/);
assert.throws(() => side(expert, "Guard", 1, { classes: [{ name: "Fighter", source: "PHB", level: 1 }] }), /sidekick/);
assert.ok(!side(warrior, "Wolf").proficiencies.weapons.includes("martial"));
assert.ok(side(warrior, "Guard").proficiencies.weapons.includes("martial"));
assert.ok(!choice(side(expert, "Giant Owl"), "Tools"));
assert.equal(choice(side(expert, "Guard"), "Tools").count, 2);
assert.equal(choice(side(expert, "Goblin"), "Skills").count, 5);
assert.ok(!choice(side(expert, "Goblin"), "Skills").availableOptions.some(s => s.name === "stealth"));
assert.equal(choice(side(caster, "Guard"), "Languages").count, 1);
assert.deepEqual(sidekickBlock({ name: "Blink Dog", source: "MM" }).spoken, ["blink dog"]);
{
  const h = side(warrior, "Wolf", 3, { abilityScores: { dexterity: 30 }, sidekickRoll: die(1) });
  assert.equal(h.maxHitPoints, 11 + 3 * 2);
  assert.equal(h.abilityScores.getTotal("dexterity"), 15);
  assert.equal(h.abilityScores.getAllSources("dexterity")[0].sourceId, "Wolf|MM");
  h.currentHitPoints -= 6;
  h.usedHitDice.d8 = 5;
  assert.equal(restoreHitDice(h).d8, 2);
  const before = reload(h);
  const after = side(warrior, "Wolf", 4, { previous: before, sidekickRoll: die(8) });
  carryProgress(after, before);
  assert.equal(after.currentHitPoints, h.currentHitPoints + 9);
  assert.deepEqual(after.sidekick.rolls, [1,1,1,8]);
  assert.equal(creatorInput(after, loader).inputs.sidekick.name, "Wolf");
  assert.equal(reload(after).abilityScores.getAllSources("dexterity")[0].sourceId, "Wolf|MM");
  assert.throws(() => side(warrior, "Black Bear", 4, { previous: before }), /original creature/);
  assert.throws(() => side(warrior, "Wolf", 2, { previous: before }), /remove/);
}
{
  const h = role("Wolf", 15);
  const target = add(h);
  begin(h);
  const actor = participant(h, "self");
  const attack = () => board(h, "creatureAction", { action: 0, target }, die(19)).attacks[0];
  const first = attack();
  assert.equal(first.test.total, 28);
  assert.equal(first.test.critical, true);
  assert.equal(first.save.dc, 14);
  assert.equal(actor.budget.attacks, 2);
  assert.equal(h.calculateArmorClass(), 14);
  attack();
  attack();
  bad(h, attack);
  h.currentHitPoints -= 20;
  const before = h.currentHitPoints;
  run(h, { type: "secondWind", amount: 3 });
  assert.equal(h.currentHitPoints, before + 18);
  assert.equal(h.resources["Second Wind"].currentUses, 0);
  const bear = role("Black Bear", 15);
  const enemy = add(bear);
  begin(bear);
  assert.equal(board(bear, "creatureAction", { action: 0, target: enemy }).attacks.length, 2);
  bad(bear, () => board(bear, "creatureAction", { action: 1, target: enemy }));
  assert.equal(participant(bear, "self").budget.attacks, 0);
}
{
  const hero = role("Wolf", 7, "Defender");
  const by = add(hero, "Ogre", 5);
  const friend = add(hero, "Wolf", 10, 0, { role: "ally" });
  begin(hero, [by,friend,"self"]);
  const hit = target => board(hero, "creatureAction", { target, action: 0, defend: true });
  bad(hero, () => hit("self"));
  const reply = hit(friend);
  assert.equal(reply.attacks[0].test.mode, "Disadvantage");
  assert.equal(participant(hero, "self").budget.reaction, 0);
}
for (const [name, source, revised] of [["Fighter","PHB",false],["Fighter","XPHB",true],[warrior,"TCE",false]]) {
  const hero = name === warrior ? role("Wolf", 18) : build(name, 18, source);
  add(hero);
  const before = hero.resources.Indomitable.currentUses;
  const save = roll => board(hero, "test", { actor: "self", ability: "intelligence", kind: "save", dc: 10, indomitable: true }, roll);
  assert.equal(save(die(20)).success, true);
  assert.equal(hero.resources.Indomitable.currentUses, before);
  const failed = save(die(1));
  assert.equal(failed.indomitable.bonus, revised ? 18 : 0);
  assert.equal(failed.success, revised);
  assert.equal(hero.resources.Indomitable.currentUses, before - 1);
}
for (const helpType of ["attack","damage","check"]) {
  const hero = side(expert, "Goblin", 20);
  const foe = add(hero);
  const ally = add(hero, "Wolf", 5, 5, { role: "ally" });
  begin(hero, ["self",ally,foe]);
  board(hero, "help", { bonus: true, target: helpType === "check" ? ally : foe, helpType });
  assert.equal(participant(hero, "self").budget.bonus, 0);
  const own = board(hero, "creatureAction", { action: 0, target: foe }).attacks[0];
  assert.equal(own.rolls.some(r => r.name === "Coordinated Strike"), helpType !== "check");
  advance(hero);
  const next = helpType === "check" ? { test: board(hero, "test", { actor: ally, kind: "check", ability: "dexterity", dc: 15 }) } :
    board(hero, "creatureAction", { action: 0, target: foe }).attacks[0];
  assert.equal(next.test.mode, "Advantage");
  if (helpType === "damage") assert.equal(next.rolls.at(-1).name, "Inspiring Help");
  else assert.deepEqual(next.test.help.dice, [6,6]);
}
{
  const options = {
    selectedCantrips: [{ name: "Sacred Flame", source: "PHB" }],
    selectedSpells: [{ name: "Healing Word", source: "PHB" }],
  };
  const id = choice(side(caster, "Acolyte", 20, options, "Healer"), "School of magic").id;
  const h = reload(side(caster, "Acolyte", 20, { ...options, featureSelections: { [id]: ["Evocation"] } }, "Healer"));
  const cast = (name, extra = {}) => {
    run(h, { type: "cast", name, book: caster, payment: 0, ...extra }, die(2));
    return h.encounter.lastCast;
  };
  assert.equal(h.spellbooks[caster].spellcastingAbility, "wisdom");
  assert.equal(cast("Healing Word").healing, 6);
  assert.equal(cast("Healing Word", { sidekickBonus: false }).healing, 4);
  assert.equal(cast("Sacred Flame").damageRolls[0].total, 10);
  h.encounter.effects.push({ key: "Fly", remaining: 10, concentration: true });
  run(h, { type: "damage", amount: 4, damageType: "fire" });
  assert.equal(h.encounter.concentrationDC, undefined);
  assert.ok(h.encounter.effects.some(e => e.concentration));
  const target = add(h, "Ogre", 30);
  begin(h);
  const result = cast("Sacred Flame", { targets: [target] });
  assert.equal(result.outcomes[0].damage.amount, 10);
  assert.equal(result.sidekickBonus.name, "Potent Cantrips");
  assert.equal(actorData(h, participant(h, "self")).type, "humanoid");
}
for (const [name, roleName, allowed] of [["Wand","Mage",true],["Wand","Prodigy",true],["Wand","Healer",false],
  ["Lute","Prodigy",true],["Lute","Mage",false],["Amulet","Healer",true]]) {
  const h = side(caster, "Acolyte", 5, {}, roleName);
  h.equipment = [new Equipment({ item: loader.getItem(name, "PHB"), equipped: true })];
  const check = checkComponents(h, loader.getSpell("Fireball", "PHB"), { book: caster });
  assert.equal(check.ok, allowed, roleName + " · " + name);
}
console.log(options.length + " stat blocks and " + builds + " eligible sidekick builds, roles, advancement, casting and encounter actions passed.");
