import assert from "node:assert/strict";

import { actorData } from "./models/rules/Participants.js";
import { superiorityOptions } from "./models/rules/Superiority.js";
import { add, advance, bad, begin, board, build, die, equip, participant, reload, run, view } from "./tests/encounter.js";

const tested = new Set();
function master(source, selections, level = 7, weapon = "Longsword") {
  const create = featureSelections => build("Fighter", level, source, {
    classes: [{ name: "Fighter", source, level, subclass: "Battle Master", subclassSource: source,
      variants: source === "PHB" ? ["Maneuver Options"] : [] }],
    abilityScores: { strength: 18, dexterity: 14, charisma: 14, constitution: 16 },
    featureSelections,
  });
  const group = create().featureChoices.find(o => o.featureName === "Maneuvers");
  const names = [...new Set([...selections, ...group.availableOptions.map(o => o.name)])].slice(0, group.count);
  const h = reload(create({ [group.id]: names }));
  for (const name of selections) assert.ok(superiorityOptions(h).choices.some(o => o.name === name), name);
  equip(h, weapon);
  return h;
}
const left = h => h.resources["Superiority Dice"].currentUses;
const at = (x, y = 0) => ({ x, y, z: 0 });
const data = (h, id = "self") => actorData(h, participant(h,id));
const attack = (h, target, maneuver, fields, roll = die(14)) => {
  const result = board(h, "attack", { index: 0, target, maneuver, mastery: false, ...fields }, roll);
  if (result.maneuver) tested.add(result.maneuver.name);
  return result;
};
const hit = (d20 = 14, save = 2, other = 3) => {
  let rolled = false;
  return sides => {
    if (sides !== 20) return Math.min(sides, other);
    if (rolled) return save;
    rolled = true;
    return d20;
  };
};
const use = (h, maneuver, target, fields) => {
  const result = board(h, "maneuver", { maneuver, target, ...fields }, die(4));
  tested.add(maneuver);
  return result;
};
const reply = (h, action, target, reaction, roll = die(15), extra = {}) => {
  const result = board(h, "creatureAction", { action, target, reaction, ...extra }, roll);
  if (reaction) tested.add(reaction);
  return result.attacks[0];
};

for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  {
    const h = master(source, ["Trip Attack","Menacing Attack","Pushing Attack","Goading Attack","Precision Attack"]);
    const target = add(h);
    begin(h);
    const start = left(h);
    bad(h, () => attack(h, target, "Disarming Attack"));
    bad(h, () => attack(h, target, "Trip Attack", { maneuverPool: "Second Wind" }));
    bad(h, () => attack(h, target, ["Trip Attack","Pushing Attack"]));
    const miss = attack(h, target, "Trip Attack", {}, die(1));
    assert.equal(miss.test.success, false);
    assert.equal(left(h), start);
    const trip = attack(h, target, "Trip Attack", {}, hit(20));
    assert.equal(trip.maneuver.die, 6);
    assert.equal(trip.maneuver.condition.name, "prone");
    assert.equal(data(h,target).has("prone"), true);
    assert.equal(left(h), start - 1);
    advance(h);
    board(h,"stand");
    advance(h);
    const precise = attack(h, target, "Precision Attack", {}, hit(2,1,8));
    assert.equal(precise.test.success, true);
    assert.equal(precise.test.maneuver.die, 8);
    const scare = attack(h, target, "Menacing Attack", {}, hit());
    assert.ok(scare.maneuver.condition.applied);
    assert.ok(data(h,target).has("frightened"));
    advance(h);
    assert.equal(reply(h,0,"self").test.mode,"Disadvantage");
    advance(h);
    const push = attack(h, target, "Pushing Attack", {}, hit());
    assert.equal(push.maneuver.movement.after.x, 20);
    assert.equal(left(h), 1);
    advance(h);
    assert.equal(data(h,target).has("frightened"), false);
  }
  {
    const h = master(source, ["Disarming Attack","Distracting Strike","Sweeping Attack","Goading Attack"]);
    const target = add(h), other = add(h, "Ogre", 5, 5);
    const ally = add(h,"Ogre",0,5,{ role: "ally" });
    begin(h, ["self",ally,target,other]);
    bad(h, () => attack(h, target, "Disarming Attack", { disarm: "Fictitious item" }));
    const disarm = attack(h, target, "Disarming Attack", { disarm: "Greatclub" }, hit());
    assert.equal(disarm.maneuver.dropped, "Greatclub");
    assert.equal(view(h).actors.find(a => a.id === target).actions[0].enabled,false);
    attack(h, target, "Distracting Strike", {}, hit());
    advance(h);
    assert.equal(reply(h, 0, target).test.mode, "Advantage");
    advance(h);
    bad(h, () => reply(h, 0, ally));
    board(h, "retrieveWeapon", { item: "Greatclub" });
    assert.ok(reply(h, 0, ally).test.success);
    advance(h); advance(h);
    const hp = data(h,other).hp;
    const swept = attack(h, target, "Sweeping Attack", { maneuverTarget: other }, hit());
    assert.equal(data(h,other).hp, hp - swept.maneuver.die);
    const goad = attack(h, other, "Goading Attack", {}, hit());
    assert.equal(goad.maneuver.save.success, false);
    advance(h); advance(h); advance(h);
    assert.equal(reply(h, 0, ally).test.mode, "Disadvantage");
  }
  {
    const h = master(source, ["Parry","Riposte","Feinting Attack"]);
    const ogre = add(h);
    begin(h, [ogre,"self"]);
    const counter = reply(h,0,"self","Riposte",hit(1,14),{counterIndex:0});
    assert.equal(counter.counter.test.success, true);
    assert.equal(counter.counter.maneuver.die, 3);
    assert.equal(participant(h, "self").budget.reaction, 0);
    advance(h);
    const feint = attack(h, ogre, "Feinting Attack");
    assert.equal(feint.test.mode, "Advantage");
    assert.equal(feint.test.dice.length, 2);
    assert.equal(participant(h,"self").budget.bonus, 0);
    advance(h);
    const parry = reply(h,0,"self","Parry",hit());
    assert.equal(parry.maneuver.reduction, revised ? 7 : 5);
    assert.equal(parry.maneuver.ability, revised ? "strength" : "dexterity");
    assert.equal(left(h), 2);
  }
  {
    const h = master(source, ["Commander's Strike","Rally","Maneuvering Attack","Bait and Switch"]);
    const ogre = add(h,"Ogre",5);
    const ally = add(h,"Ogre",0,5,{role:"ally"});
    begin(h);
    const ac = data(h,ally).ac;
    const swap = use(h,"Bait and Switch",ally,{protectAlly:true});
    assert.equal(data(h,ally).ac, ac + swap.maneuver.die);
    assert.equal(data(h).position.y,5);
    assert.equal(data(h,ally).position.y,0);
    assert.equal(participant(h,"self").budget.moved,5);
    const rally = use(h, "Rally", ally);
    assert.equal(rally.temporary, revised ? 7 : 6);
    advance(h); advance(h); advance(h);
    assert.equal(data(h,ally).ac, ac);
    const order = use(h, "Commander's Strike", ally, { allyAttack: 0, maneuverTarget: ogre });
    assert.equal(order.result.attacks.length,1);
    assert.equal(participant(h,"self").budget.attacks,1);
    assert.equal(participant(h,"self").budget.bonus,Number(revised));
    assert.equal(participant(h,ally).budget.reaction,0);
    advance(h); advance(h); advance(h);
    attack(h,ogre,"Maneuvering Attack",{maneuverTarget:ally});
    bad(h, () => board(h,"maneuverMove",{ position: at(-25) }));
    board(h,"maneuverMove",{ position: at(-15) });
    assert.equal(data(h,ally).position.x,-15);
    assert.equal(participant(h,ally).budget.reaction,0);
    assert.equal(participant(h,ally).budget.moved,0);
    bad(h, () => board(h,"maneuverMove",{ position: at(-5) }));
  }
}
for (const source of ["PHB", "XPHB"]) {
  const revised = source === "XPHB";
  const h = master(source, ["Ambush","Tactical Assessment","Commanding Presence","Evasive Footwork","Lunging Attack"], 15);
  const dice = h.resources["Superiority Dice"];
  assert.equal(dice.detail, "d10");
  const ogre = add(h, "Ogre", revised ? 10 : 5);
  if (revised) {
    const defenses = board(h,"knowEnemy", {target:ogre});
    assert.ok(defenses.defenses.immune);
    assert.equal(h.resources["Know Your Enemy"].currentUses,0);
    bad(h, () => board(h,"knowEnemy", {target:ogre, maneuverPool:"Relentless"}));
    assert.equal(board(h,"knowEnemy", {target:ogre}).restoredWith, "Superiority Dice");
    assert.equal(left(h),5);
  } else {
    bad(h, () => board(h,"knowEnemy",{target:ogre, comparisons:["ac","ac"]}));
    run(h, { type: "advanceTime", hour: 9, minutes: 1 });
    const before = h.encounter.clock.now;
    const info = board(h,"knowEnemy",{target:ogre, comparisons:["strength","fighter"]});
    assert.deepEqual(info.comparisons, {strength:"superior",fighter:"inferior"});
    assert.equal(h.encounter.clock.now, before + 10);
  }
  for (const [maneuver,ability,skill] of [["Tactical Assessment","intelligence","investigation"], ["Commanding Presence","charisma","performance"]]) {
    const input = { actor:"self", maneuver, ability, kind:"check", skill, dc:12 };
    bad(h, () => board(h,"test",{ ...input, ability:"wisdom" }));
    const test = board(h,"test",input,die(8));
    assert.equal(test.maneuver.die,8);
    assert.equal(test.success,true);
    tested.add(maneuver);
  }
  h.resources["Superiority Dice"].currentUses = 0;
  const start = board(h,"begin",{initiative:{self:21,[ogre]:9}, maneuver:"Ambush"}, die(10));
  tested.add("Ambush");
  assert.equal(start.initiative[0].test.total,revised ? 29 : 31);
  assert.equal(left(h),0);
  if (revised) {
    assert.equal(h.resources.Relentless.currentUses,0);
    bad(h, () => use(h,"Evasive Footwork"));
    advance(h); advance(h);
    const ac = data(h).ac;
    use(h,"Evasive Footwork");
    assert.equal(data(h).ac,ac + 4);
    assert.ok(participant(h,"self").disengaged);
    advance(h); advance(h);
    assert.equal(data(h).ac,ac);
    use(h,"Lunging Attack");
    assert.equal(participant(h,"self").budget.dash,data(h).speed.walk);
    board(h,"move",{position:at(5)});
    const lunge = attack(h,ogre);
    assert.equal(lunge.maneuver.name,"Lunging Attack");
    assert.equal(lunge.maneuver.die,8);
    assert.equal(attack(h,ogre).maneuver,undefined);
  } else {
    h.resources["Superiority Dice"].currentUses = 2;
    const ac = data(h).ac;
    board(h,"move",{position:at(-5),maneuver:"Evasive Footwork"},die(4));
    assert.equal(data(h).ac, ac + 4);
    const resumed = reload(h);
    const enemy = actorData(resumed,participant(resumed,ogre));
    const reaction = board(resumed,"opportunity",{ actor:ogre,action:0 },die(ac - enemy.actions[0].hit));
    const check = reaction.result.attacks[0].test;
    assert.equal(check.total,ac);
    assert.equal(check.success,false);
    assert.equal(data(resumed).ac,ac);
    board(h,"pass");
    assert.equal(data(h).ac,ac);
    bad(h, () => attack(h,ogre));
    assert.ok(attack(h,ogre,"Lunging Attack").test.success);
  }
}
{
  const h = master("PHB", ["Brace","Quick Toss","Grappling Strike"],3,"Dagger");
  const target = add(h,"Ogre",15);
  begin(h,[target,"self"]);
  bad(h, () => board(h,"brace",{index:0}));
  board(h,"move",{position:at(5)});
  assert.ok(view(h).brace.weapons.includes(0));
  const brace = board(h,"brace",{index:0},hit());
  tested.add(brace.maneuver.name);
  assert.equal(brace.maneuver.die,3);
  bad(h, () => board(h,"brace",{index:0}));
  advance(h);
  const grapple = attack(h,target,"Grappling Strike",{},hit(14,5));
  assert.equal(grapple.maneuver.condition.applied,true);
  assert.equal(data(h,target).speed.walk,0);
  advance(h);
  const freed = board(h,"escape",{},hit(2,19));
  assert.ok(freed.test.success);
  assert.ok(data(h,target).speed.walk);
  advance(h);
  h.equipment[0].wielded = false;
  const toss = attack(h,target,"Quick Toss",{},die(16));
  assert.equal(toss.test.mode,"Disadvantage");
  assert.equal(participant(h,"self").budget.bonus,0);
  assert.equal(participant(h,"self").budget.action,1);
  assert.equal(left(h),1);
}
assert.equal(tested.size, 23, [...tested].join(", "));
console.log("23 maneuvers, initiative, Know Your Enemy, Relentless and reactions passed.");
{
  const source = "XPHB";
  const create = featureSelections => build("Fighter", 3, source, {
    classes: [
      { name: "Fighter", source, level: 3, subclass: "Battle Master", subclassSource: source },
      { name: "Wizard", source, level: 1, selectedCantrips: [{ name: "Fire Bolt", source }] },
      { name: "Sorcerer", source, level: 2, selectedCantrips: [{ name: "Ray of Frost", source }] },
    ], abilityScores: { strength: 15, dexterity: 14, intelligence: 16, charisma: 16 }, featureSelections,
  });
  const slot = create().featureChoices.find(c => c.featureName === "Maneuvers");
  const h = reload(create({ [slot.id]: ["Precision Attack","Goading Attack","Trip Attack"] }));
  const enemy = add(h, "Ogre", 25);
  begin(h);
  run(h,{type:"start",name:"Innate Sorcery"});
  const ray = (maneuver, roll, book = "Wizard") => {
    run(h, {type:"cast",name:book === "Wizard" ? "Fire Bolt" : "Ray of Frost",book,payment:0,targets:[enemy],maneuver},roll);
    return h.encounter.lastCast;
  };
  bad(h, () => ray("Trip Attack"));
  const bolt = ray("Precision Attack",hit(2,1,8));
  assert.equal(bolt.outcomes[0].test.mode,"Normal");
  assert.equal(bolt.outcomes[0].test.success,true);
  assert.equal(bolt.outcomes[0].test.maneuver.die,8);
  assert.equal(left(h),3);
  advance(h); advance(h);
  const frost = ray("Goading Attack",hit(14,1),"Sorcerer");
  assert.equal(frost.outcomes[0].test.mode,"Advantage");
  assert.equal(frost.dc,bolt.dc + 1);
  assert.equal(frost.damageRolls[1].type,"cold");
  assert.equal(frost.damageRolls[1].name,"Goading Attack");
  assert.equal(left(h),2);
}
