import assert from "node:assert/strict";

import { add, advance, bad, begin, build, die, loader, participant, reload, run } from "./tests/encounter.js";
import { actorData } from "./models/rules/Participants.js";
import { castingOptions } from "./models/rules/SpellEngine.js";

const groupName = "Eldritch Invocations";
const blast = "Eldritch Blast";
const damage = "Agonizing Blast";
const range = "Eldritch Spear";
const push = "Repelling Blast";
const lesson = "Lessons of the First Ones";
function setup(source, level, cantrips, picks) {
  const selections = {};
  const create = () => build("Warlock", level, source, {
    abilityScores: { charisma: 18 }, race: "Human", raceSource: source, featureSelections: selections,
    selectedCantrips: cantrips.map(name => ({ name, source })),
  });
  const select = (label, names) => {
    const choice = create().featureChoices.find(c => c.featureName === label);
    assert.ok(choice, label);
    selections[choice.id] = [names].flat();
    return create();
  };
  const hero = select(groupName, picks);
  return { hero, select, create, selections };
}
const cast = (hero, target, name = blast, extras = {}) => {
  run(hero, { type: "cast", name, book: "Warlock", payment: 0, targets: [target], ...extras }, die(13));
  return hero.encounter.lastCast;
};
const profile = (hero, name) => castingOptions(hero, loader).find(o => o.name === name).targets[0];
const poison = "Poison Spray";
{
  const { select, create } = setup("XPHB", 5, [blast, poison], [damage, damage, range, push, "Devil's Sight"]);
  select(damage + " cantrip", poison);
  select(range + " cantrip", poison);
  select(push + " cantrip", blast);
  const hero = reload(create());
  assert.deepEqual(hero.features.filter(f => f.name === damage).map(f => f.selectedOption.cantrip), [poison, blast]);
  assert.throws(() => select(damage + " cantrip (2)", poison), { status: 400 });
  const target = add(hero, "Ogre", 20);
  begin(hero);
  assert.equal(profile(hero, blast).range, 120);
  assert.equal(profile(hero, poison).range, 180);
  assert.ok(!profile(hero, poison).repel);
  bad(hero, () => cast(hero, target, poison, { repelling: [10] }));
  bad(hero, () => cast(hero, target, blast, { repelling: [15,0] }));
  const result = cast(hero, target, blast, { repelling: [10,5] });
  assert.deepEqual(result.outcomes.map(o => o.damage.amount), [14,14]);
  assert.equal(participant(hero, target).position.x, 35);
}
{
  const { hero } = setup("XPHB", 2, [blast], [damage, range, push]);
  assert.equal(hero.getFeature(range).selectedOption.cantrip, blast);
  const target = add(hero, "Ogre", 160);
  begin(hero);
  assert.equal(profile(hero, blast).range, 180);
  assert.equal(cast(hero, target, blast, { agonizing: false }).outcomes[0].damage.amount, 10);
  assert.equal(participant(hero, target).position.x, 160);
}
{
  const { hero } = setup("PHB", 5, [blast], [range, "Grasp of Hadar", "Lance of Lethargy"]);
  const target = add(hero, "Ogre", 200);
  begin(hero);
  assert.equal(profile(hero, blast).range, 300);
  const speed = () => actorData(hero, participant(hero, target)).speed.walk;
  const initial = speed();
  const result = cast(hero, target, blast, { pull: true, lethargy: true });
  assert.equal(result.outcomes.filter(o => o.pull).length, 1);
  assert.equal(participant(hero, target).position.x, 190);
  assert.equal(speed(), initial - 10);
  advance(hero);
  advance(hero);
  assert.equal(speed(), initial - 10);
  advance(hero);
  assert.equal(speed(), initial);
}
{
  const { select } = setup("XPHB", 2, [blast], [lesson, lesson, "Devil's Sight"]);
  const first = select("Origin feat", "Skilled");
  assert.ok(!first.featureChoices.find(c => c.featureName === "Origin feat (2)").availableOptions.some(o => o.name === "Skilled"));
  const hero = select("Origin feat (2)", "Tough");
  assert.ok(hero.getFeature("Skilled"));
  assert.ok(hero.getFeature("Tough"));
  assert.throws(() => select("Origin feat (2)", "Skilled"), { status: 400 });
}
{
  const { select, hero } = setup("XPHB", 2, [blast, "Mage Hand"], ["Pact of the Tome", damage, "Devil's Sight"]);
  const label = "Pact of the Tome Cantrip Selection";
  assert.ok(!hero.featureChoices.find(c => c.featureName === label).availableOptions.some(o => o.name === blast));
  const tome = select(label, ["Fire Bolt","Light","Guidance"]);
  assert.ok(tome.featureChoices.find(c => c.featureName === damage + " cantrip").availableOptions.some(o => o.name === "Fire Bolt"));
  const trained = select(damage + " cantrip", "Fire Bolt");
  assert.equal(trained.getFeature(damage).selectedOption.cantrip, "Fire Bolt");
}
assert.throws(() => setup("XPHB", 2, [blast], [damage, damage, "Devil's Sight"]), { status: 400 });
assert.throws(() => setup("XPHB", 2, [blast], [range, "Devil's Sight", "Devil's Sight"]), { status: 400 });
assert.throws(() => setup("XPHB", 2, ["Toll the Dead"], [push, "Devil's Sight", lesson]), { status: 400 });
assert.throws(() => setup("XPHB", 2, ["Chill Touch"], [range, "Devil's Sight", lesson]), { status: 400 });
console.log("Repeatable Warlock invocations, per-cantrip damage and range, beam effects, Tome and origin feat exclusions passed.");
