import assert from "node:assert/strict";

import { castingOptions } from "./models/rules/SpellEngine.js";
import { add, advance, bad, begin, board, build, die, loader, participant, reload, run } from "./tests/encounter.js";

const pick = (...names) => names.map(n => n + " Spell");
function mage(source, options, names, level = 9) {
  const spells = names.map(name => loader.getSpell(name, source));
  const group = cantrip => spells.filter(s => !s.level === cantrip).map(({ name, source }) => ({ name, source }));
  const create = featureSelections => build("Sorcerer", level, source, {
    classes: [{ name: "Sorcerer", source, level, variants: source === "PHB" ? ["Metamagic Options"] : [] }],
    abilityScores: { charisma: 16, dexterity: 14, constitution: 14 },
    selectedSpells: group(false), selectedCantrips: group(true), featureSelections,
  });
  const row = create().featureChoices.find(c => c.featureName === "Metamagic");
  const selections = [...new Set([...options, ...row.availableOptions.map(o => o.name)])].slice(0, row.count);
  assert.ok(options.length <= row.count);
  return reload(create({ [row.id]: selections }));
}

const left = h => h.resources["Sorcery Points"].currentUses;
const cast = (h, name, metamagic, fields, roll = die(2)) => {
  run(h, { type: "cast", name, book: "Sorcerer", payment: 0, materialAvailable: true, metamagic, ...fields }, roll);
  return h.encounter.lastCast;
};
const option = (h, name) => castingOptions(h, loader).find(o => o.name === name);
const at = x => ({ x, y: 0 });
const innate = h => run(h, { type: "start", name: "Innate Sorcery" });
const kinds = new Set();
for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  const humanoid = revised ? "Bandit" : "Guard";
  const blasts = mage(source, pick("Careful","Empowered"), ["Fireball"]);
  const foe = add(blasts, "Ogre", 40);
  const friend = add(blasts, "Ogre", 45, 0, { role: "ally" });
  begin(blasts);
  const fire = (careful, more = {}, roll) => cast(blasts, "Fireball", pick("Careful","Empowered"), {
    careful, point: at(40), ...more,
  }, roll);
  for (const ids of [[], ["self"], [foe,foe], ["absent"]]) bad(blasts, () => fire(ids));
  bad(blasts, () => fire([friend], { empowerDice: 4 }));
  bad(blasts, () => fire([friend], { metamagic: pick("Distant") }));
  let dice = 0;
  const blast = fire([friend], {}, sides => sides === 6 && ++dice > 8 ? 6 : 2);
  assert.equal(blast.metamagic.rerolled.length, 3);
  assert.deepEqual(blast.damageRolls[0].dice, [6,6,6,2,2,2,2,2]);
  assert.equal(blast.outcomes[0].damage.amount, 28);
  assert.equal(blast.outcomes[1].save.mode, "Careful Spell");
  assert.equal(blast.outcomes[1].damage.amount, revised ? 0 : 14);
  assert.equal(left(blasts), 7);
  advance(blasts); advance(blasts); advance(blasts);
  fire([friend], {}, die(5));
  assert.equal(left(blasts), 6, "Only Careful spent");
  const controller = mage(source, pick("Heightened","Twinned"), ["Hold Person","Ray of Frost","Scorching Ray","Fire Bolt"]);
  const first = add(controller, humanoid, 20);
  const second = add(controller, humanoid, 40);
  begin(controller);
  for (const name of ["Scorching Ray","Fire Bolt"]) assert.ok(!option(controller, name).metamagic[0].some(o => o.name === "Twinned Spell"));
  bad(controller, () => cast(controller, "Hold Person", pick("Heightened"), { targets: [first], heightened: second }));
  bad(controller, () => cast(controller, "Hold Person", pick("Heightened","Twinned"), { targets: [first,second], heightened: second }));
  const hold = cast(controller, "Hold Person", pick("Heightened"), { targets: [first], heightened: first });
  assert.equal(hold.outcomes[0].save.mode, "Disadvantage");
  assert.equal(left(controller), revised ? 7 : 6);
  const saved = reload(controller);
  advance(saved);
  let rolls = 0;
  board(saved, "endTurn", {}, () => ++rolls === 1 ? 20 : 1);
  assert.equal(rolls, revised ? 2 : 1);
  assert.equal(participant(saved, first).effects.some(e => e.key === "Hold Person"), revised);
  board(saved, "next");
  advance(saved);
  const twin = (targets, payment) => cast(saved, "Hold Person", pick("Twinned"), { targets, payment });
  bad(saved, () => twin([first,first], 0));
  if (!revised) {
    bad(saved, () => twin([first], 0));
    bad(saved, () => twin([first,second], 1));
  }
  const pair = twin([first,second], 0);
  assert.equal(pair.level, revised ? 3 : 2);
  assert.equal(pair.paidLevel, 2);
  assert.equal(pair.outcomes.length, 2);
  assert.equal(saved.spellbooks.Sorcerer.slots.slots[2].used, 2);
  assert.equal(saved.spellbooks.Sorcerer.slots.slots[3].used, 0);
  assert.equal(left(saved), revised ? 6 : 4);
  const focus = mage(source, pick("Subtle","Extended"), ["Haste","Mage Armor","Chromatic Orb","Magic Missile"]);
  focus.equipment = [];
  focus.encounter.silenced = focus.encounter.handsBound = true;
  const without = name => cast(focus, name, pick("Subtle"), { self: true, materialAvailable: false });
  bad(focus, () => without("Chromatic Orb"));
  if (revised) assert.equal(without("Mage Armor").components.material, null);
  else bad(focus, () => without("Mage Armor"));
  const quiet = without("Magic Missile");
  assert.equal(quiet.components.verbal || quiet.components.somatic, false);
  focus.encounter.silenced = focus.encounter.handsBound = false;
  bad(focus, () => cast(focus, "Magic Missile", pick("Extended")));
  const extended = cast(focus, "Haste", pick("Extended"), { self: true });
  assert.equal(extended.remaining, 20);
  const later = reload(focus);
  run(later, { type: "damage", amount: 1, damageType: "force" });
  run(later, { type: "concentration", roll: true });
  assert.equal(later.encounter.lastTest.mode, revised ? "Advantage" : "Normal");
  const sniper = mage(source, pick("Seeking","Distant"), ["Ray of Frost","Shocking Grasp","Lightning Bolt"]);
  const far = add(sniper, "Ogre", 120);
  const near = add(sniper, "Ogre", 30);
  begin(sniper);
  bad(sniper, () => cast(sniper, "Ray of Frost", [], { targets: [far] }));
  bad(sniper, () => cast(sniper, "Lightning Bolt", pick("Distant"), { aim: at(120) }));
  let n = 0;
  const ray = cast(sniper, "Ray of Frost", pick("Seeking","Distant"), { targets: [far] }, sides => ++n === 1 ? 1 : sides);
  assert.equal(ray.metamagic.sought.natural, 1);
  assert.equal(ray.outcomes[0].test.critical, true);
  assert.ok(ray.outcomes[0].damage.amount > 0);
  assert.equal(left(sniper), revised ? 7 : 6);
  advance(sniper); advance(sniper); advance(sniper);
  const touch = cast(sniper, "Shocking Grasp", pick("Seeking","Distant"), { targets: [near] }, die(15));
  assert.equal(touch.range.amount, 30);
  assert.equal(left(sniper), revised ? 6 : 5);
  const quick = mage(source, pick("Quickened","Transmuted"), ["Ray of Frost","Fireball","Shield"]);
  const ogre = add(quick, "Ogre", 40);
  begin(quick);
  bad(quick, () => cast(quick, "Fireball", pick("Transmuted"), { point: at(40), transmute: "fire" }));
  bad(quick, () => cast(quick, "Fireball", pick("Transmuted"), { point: at(40), transmute: "force" }));
  const cold = cast(quick, "Fireball", pick("Transmuted"), { point: at(40), transmute: "cold" });
  assert.equal(cold.damageRolls[0].type, "cold");
  assert.deepEqual(loader.getSpell("Fireball", source).damageInflict, ["fire"]);
  const hasten = () => cast(quick, "Ray of Frost", pick("Quickened"), { targets: [ogre] });
  bad(quick, hasten);
  advance(quick); advance(quick);
  const fast = hasten();
  const budget = participant(quick, "self").budget;
  assert.equal(budget.bonus, 0);
  assert.equal(budget.action, 1);
  bad(quick, () => cast(quick, "Shield", []));
  cast(quick, "Ray of Frost", [], { targets: [ogre] });
  assert.equal(budget.action, 0);
  for (const cast of [blast,hold,pair,quiet,extended,ray,cold,fast,touch]) {
    for (const o of cast.metamagic.options) kinds.add(o.name);
  }
}
assert.equal(kinds.size, 10);
{
  const h = mage("XPHB", pick("Twinned","Heightened","Distant","Subtle","Quickened","Empowered"), ["Hold Person","Fireball"], 20);
  const a = add(h, "Bandit", 40);
  const b = add(h, "Bandit", 50);
  const dual = () => cast(h, "Hold Person", pick("Twinned","Heightened"), {
    targets: [a,b], heightened: b, arcaneApotheosis: "Heightened Spell",
  });
  bad(h, dual);
  innate(h);
  const result = dual();
  assert.equal(left(h), 19);
  assert.equal(result.outcomes[0].save.mode, "Normal");
  assert.equal(result.outcomes[1].save.mode, "Disadvantage");
  assert.equal(h.resources["Arcane Apotheosis"].currentUses, 0);
  bad(h, dual);
  bad(h, () => cast(h, "Hold Person", pick("Twinned","Distant","Subtle"), { targets: [a,b] }));
  run(h, { type: "turn" });
  dual();
  assert.equal(left(h), 18);
  run(h, { type: "end", name: "Innate Sorcery" });
  innate(h);
  run(h, { type: "end", name: "Innate Sorcery" });
  assert.equal(h.resources["Innate Sorcery"].currentUses, 0);
  innate(h);
  assert.equal(left(h), 16);
  run(h, { type: "end", name: "Innate Sorcery" });
  h.resources["Sorcery Points"].currentUses = 1;
  bad(h, () => innate(h));
}
{
  const create = choices => build("Sorcerer", 4, "PHB", { ruleset: "2014", race: "Human", raceSource: "PHB",
    featureSelections: choices, selectedSpells: [{ name: "Hold Person", source: "PHB" }] });
  const picks = {};
  for (const [name, value] of [["Metamagic",pick("Quickened","Subtle")],
    ["Ability Score Improvement or feat",["Metamagic Adept"]], ["Metamagic",pick("Heightened","Seeking")]]) {
    const row = create(picks).featureChoices.find(o => o.featureName === name && !picks[o.id]);
    picks[row.id] = value;
  }
  const h = reload(create(picks));
  const target = add(h, "Guard", 10);
  const heighten = points => cast(h, "Hold Person", pick("Heightened"), { targets: [target], heightened: target, metamagicAdept: points });
  bad(h, () => heighten(3));
  const split = heighten(1);
  assert.deepEqual(split.metamagic.payments.map(p => p.amount), [1,2]);
  assert.equal(left(h), 2);
  heighten();
  assert.equal(left(h), 0);
  bad(h, () => heighten());
}
console.log("All 10 Metamagic options, both editions, Sorcery Incarnate, Arcane Apotheosis and mixed point pools passed.");
