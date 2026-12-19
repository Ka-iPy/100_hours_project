import assert from "node:assert/strict";

import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { carryProgress } from "./models/rules/CreationRecord.js";
import { creaturePool } from "./models/rules/CreaturePowers.js";
import { sidekickCatalog } from "./models/rules/SidekickCatalog.js";
import { add, advance, bad, begin, board, die, loader, participant, reload, run, view } from "./tests/encounter.js";

const builder = new CharacterBuilder(loader);
const build = (name, source = "MM", level = 1) => builder.build({
  name: "Companion", sidekick: { name, source }, classes: [{ name: "Warrior Sidekick", source: "TCE", level }],
  sidekickRoll: die(4),
});
const options = (h, id = "self") => view(h).actors.find(a => a.id === id).actions;
const find = (h, name, id) => options(h,id).find(a => a.name.startsWith(name));
const use = (h, name, target, roll, fields = {}) =>
  board(h,"creatureAction",{ action:find(h,name,fields.actor).index,target,...fields },roll);
const round = (h, roll) => {
  do { advance(h,roll); } while (h.encounter.board.active !== "self");
};

let tracked = 0;
for (const block of sidekickCatalog().values()) {
  const powers = block.actions.filter(e => e.limit);
  if (!powers.length) continue;
  const h = reload(build(block.name,block.source));
  for (const e of powers) {
    tracked++;
    const resource = h.resources[creaturePool(e.name)];
    if (e.limit.noGrapple) {
      assert.equal(resource,undefined);
      continue;
    }
    assert.equal(resource?.currentUses,e.limit.uses,block.name + " " + e.name);
    assert.equal(resource.rechargeType,e.limit.rest);
    assert.equal(resource.sources[0].sourceId,h.race.sourceId);
  }
}
assert.equal(tracked,84);

{
  let h = build("Myconid Adult");
  for (let i = 3; i > 0; i--) {
    const target = add(h);
    begin(h);
    assert.equal(find(h,"Pacifying").left,i);
    use(h,"Pacifying",target);
    assert.equal(find(h,"Pacifying").left,i-1);
    board(h,"close");
    h = reload(h);
  }
  const next = build("Myconid Adult","MM",2);
  carryProgress(next,h);
  run(next,{type:"shortRest"});
  const target = add(next);
  begin(next);
  assert.equal(find(next,"Pacifying").left,0);
  bad(next, () => use(next,"Pacifying",target), /recharg/);
  board(next,"close");
  run(next,{type:"longRest"});
  board(next,"open");
  assert.equal(find(next,"Pacifying").left,3);
}
{
  let h = build("Ape","XMM",6);
  const target = add(h,"Ogre",15);
  begin(h);
  use(h,"Rock",target,die(1));
  assert.equal(find(h,"Rock").left,0);
  bad(h, () => use(h,"Rock",target), /recharg/);
  h = reload(h);
  round(h,die(5));
  assert.equal(find(h,"Rock").left,0);
  round(h,die(6));
  assert.equal(find(h,"Rock").left,1);
  use(h,"Rock",target,die(1));
  board(h,"close");
  run(h,{type:"shortRest"});
  board(h,"open");
  assert.equal(find(h,"Rock").left,1);
}
{
  const h = build("Cat");
  const foe = add(h,"Myconid Adult");
  begin(h,[foe,"self"]);
  use(h,"Pacifying","self",die(20),{actor:foe});
  assert.equal(find(h,"Pacifying",foe).left,2);
  assert.equal(find(reload(h),"Pacifying",foe).left,2);
}

for (const source of ["MM","XMM"]) {
  const h = build("Ice Mephit",source);
  const near = add(h,"Ogre",5);
  const far = add(h,"Ogre",15);
  const friend = add(h,"Ogre",10,5,{role:"ally"});
  const cover = add(h,"Ogre",10);
  add(h,"Ogre",20);
  add(h,"Ogre",5,5);
  board(h,"facts",{actor:cover,cover:99});
  begin(h);
  bad(h, () => use(h,"Frost",near,die(3),{aim:{x:0,y:0}}));
  bad(h, () => use(h,"Frost",near,die(3),{aim:{x:-5,y:0}}));
  let n=0, saves=0;
  const result = use(h,"Frost",far, sides => sides === 20 ? (++saves === 1 ? 20 : 1) : ++n);
  assert.equal(n,source === "MM" ? 2 : 3);
  assert.equal(saves,3);
  assert.deepEqual(result.attacks.map(x=>x.target),[near,far,friend]);
  for(const [i,r] of result.attacks.entries()) {
    assert.equal(r.rolls[0].amount,source === "MM" ? 3 : 6);
    assert.equal(r.save.success,!i);
    assert.equal(r.secondary.amount, i ? r.rolls[0].amount : Math.floor(r.rolls[0].amount/2));
  }
  assert.equal(find(h,"Frost").left,0);
  assert.equal(participant(h,"self").budget.action,0);
}
{
  const h = build("Scorchbringer Guard","GGR");
  const far = add(h,"Ogre",30);
  add(h,"Ogre",15,5);
  begin(h);
  const line = use(h,"Scorchbringer",far);
  assert.deepEqual(line.attacks.map(a=>a.target),[far]);
}
{
  const h = build("Vine Blight Tangler","WttHC");
  const target = add(h,"Ogre",65);
  add(h,"Ogre",60,0,{role:"ally"});
  add(h,"Ogre",45);
  begin(h);
  bad(h, () => use(h,"Entangling",target), /range/);
  const hit = use(h,"Entangling",target,die(1),{point:{x:60,y:0}});
  assert.deepEqual(hit.attacks.map(a=>a.target),[target]);
  assert.ok(participant(h,target).effects[0].conditions.includes("restrained"));
  round(h,die(1));
  assert.equal(participant(h,target).effects.length,0);
}

const effects = (h, id) => participant(h,id).effects;
const status = (h, id) => effects(h,id).flatMap(e => e.conditions || []);
function hitThenSave(save, value = 1) {
  let hit = false;
  return sides => {
    if (sides !== 20) return Math.min(value,sides);
    if (hit) return save;
    hit = true;
    return 17;
  };
}
for (const source of ["MM","XMM"]) {
  for (const pass of [false,true]) {
    let h = build("Cockatrice",source);
    const target = add(h);
    begin(h);
    use(h,source === "MM" ? "Bite" : "Petrifying",target,hitThenSave(1));
    assert.deepEqual(status(h,target),["restrained"]);
    h = reload(h);
    round(h,die(pass ? 20 : 1));
    assert.deepEqual(status(h,target),pass ? [] : ["petrified"]);
    if (!pass) assert.equal(effects(h,target)[0].remaining,14400);
  }
}
for (const strong of [false,true]) {
  const h = build("Pseudodragon");
  const target = add(h);
  begin(h);
  use(h,"Sting",target,hitThenSave(strong ? 1 : 6));
  assert.deepEqual(status(h,target),strong ? ["poisoned","unconscious"] : ["poisoned"]);
  assert.equal(effects(h,target)[0].remaining,600);
  board(h,"damage",{actor:target,amount:1,damage:"fire"});
  assert.deepEqual(status(h,target),["poisoned"]);
}
{
  const h = build("Pseudodragon","XMM");
  const target = add(h);
  const helper = add(h,"Ogre",10);
  begin(h,["self",helper,target]);
  use(h,"Sting",target,die(1));
  assert.deepEqual(status(h,target),["poisoned","unconscious"]);
  const key = effects(h,target)[0].key;
  advance(h);
  bad(h, () => board(h,"aidCreature",{target,key:"bad"}));
  board(h,"aidCreature",{target,key});
  assert.equal(participant(h,helper).budget.action,0);
  assert.deepEqual(status(h,target),["poisoned"]);
}
{
  const h = build("Space Eel","BAM");
  const target = add(h);
  begin(h);
  use(h,"Tail Spine",target,hitThenSave(1));
  assert.deepEqual(status(h,target),["poisoned","paralyzed"]);
  advance(h);
  let saves = 0;
  advance(h,sides => { if (sides === 20) saves++; return sides; });
  assert.equal(saves,1);
  assert.deepEqual(status(h,target),[]);
}
{
  const h = build("Kuo-toa","XMM");
  const target = add(h);
  begin(h);
  use(h,"Sticky Net",target,die(1));
  const effect = effects(h,target)[0];
  assert.deepEqual(effect.freeCheck,{ dc:10,skill:"athletics" });
  advance(h);
  board(h,"aidCreature",{target,key:effect.key},die(20));
  assert.deepEqual(status(h,target),[]);
}

for (const source of ["MM","XMM"]) {
  const h = build("Dretch",source);
  const target = add(h,"Ogre",10);
  begin(h);
  use(h,"Fetid Cloud",target,die(1));
  assert.deepEqual(status(h,target),source === "MM" ? [] : ["poisoned"]);
  advance(h,die(1));
  assert.deepEqual(status(h,target),["poisoned"]);
  assert.ok(effects(h,target)[0].limitedActions);
  board(h,"move",{position:{x:15,y:0}});
  advance(h,die(1));
  advance(h,die(1));
  assert.deepEqual(status(h,target),[]);
}
{
  const h = build("Vine Blight");
  const target = add(h);
  const other = add(h,"Ogre",10);
  begin(h);
  use(h,"Entangling Plants",target,die(1),{chosen:[other]});
  assert.deepEqual(status(h,other),["restrained"]);
  assert.deepEqual(status(h,target),[]);
  assert.equal(view(h).actors.find(a=>a.id === target).terrain,"difficult");
  assert.equal(view(h).actors[0].terrain,"clear");
}
{
  const h = build("Ssurran Poisoner","BAM");
  const target = add(h,"Ogre",30);
  begin(h);
  assert.equal(use(h,"Poison Bomb",target,die(5)).supply.depleted,false);
  round(h);
  assert.equal(use(h,"Poison Bomb",target,die(4)).supply.depleted,true);
  board(h,"close");
  run(h,{type:"longRest"});
  board(h,"open");
  assert.equal(find(h,"Poison Bomb").left,0);
}

for (const source of ["MM","XMM"]) {
  const h = build("Scout",source);
  const near = add(h);
  const far = add(h,"Ogre",50);
  begin(h);
  const { plans } = find(h,"Multiattack");
  assert.equal(plans.length, source === "XMM" ? 4 : 2);
  const mixed = plans.findIndex(p => p.sequence.join() === "1,2");
  bad(h, () => use(h,"Multiattack",near,die(1),{plan:plans.length}));
  if (source === "MM") {
    assert.equal(mixed,-1);
    bad(h, () => use(h,"Multiattack",far,die(1),{plan:0}));
    const result = use(h,"Multiattack",far,die(1),{plan:1});
    assert.deepEqual(result.attacks.map(r=>r.name),["Longbow","Longbow"]);
  } else {
    assert.ok(mixed>=0);
    const result = use(h,"Multiattack",near,die(1),{plan:mixed,targets:[near,far]});
    assert.deepEqual(result.attacks.map(r=>r.target),[near,far]);
    assert.deepEqual(result.attacks.map(r=>r.name),["Shortsword","Longbow"]);
  }
}
for (const [name,source,count] of [["Gingerbrute","MCV4EC",2],["Violet Fungus","MM",3],["Tower Hand","QftIS",2]]) {
  const h = build(name,source);
  const target = add(h);
  begin(h);
  assert.equal(use(h,"Multiattack",target,die(3)).attacks.length,count);
}
{
  const h = build("Lizardfolk");
  const target = add(h);
  begin(h);
  assert.ok(find(h,"Multiattack").plans.every(p=>p.sequence[0] !== p.sequence[1] && !p.ranged.some(Boolean)));
  const result = use(h,"Multiattack",target,die(1));
  assert.equal(result.attacks.length,2);
}
{
  let h = build("Tri-flower Frond","ToA");
  const target = add(h);
  begin(h);
  const before = participant(h,target).hp;
  const result = use(h,"Multiattack",target,sides=> sides===20 && status(h,target).includes("unconscious") ? 13 : 1);
  assert.equal(result.attacks.length,3);
  assert.equal(result.attacks[2].rolls.length,1);
  const loss = result.attacks[2].damage.amount;
  assert.equal(participant(h,target).hp,before-loss);
  h = reload(h);
  advance(h,die(1));
  assert.equal(participant(h,target).hp,before-loss-7);
  assert.deepEqual(status(h,target),["poisoned","unconscious","grappled"]);
}
{
  let h = build("Space Eel","BAM");
  const target = add(h);
  begin(h);
  const bite = use(h,"Bite",target,die(16)).attacks[0];
  assert.equal(bite.rolls.length,1);
  const hp = participant(h,target).hp;
  assert.equal(find(h,"Multiattack").enabled,false);
  h = reload(h);
  advance(h);
  board(h,"move",{position:{x:10,y:0}});
  advance(h,die(3));
  assert.equal(participant(h,target).hp,hp-4);
  bad(h, () => board(h,"move",{position:{x:15,y:0}}));
  board(h,"aidCreature",{target,key:effects(h,target)[0].key});
  assert.equal(participant(h,"self").budget.bonus,0);
  assert.equal(find(h,"Multiattack").enabled,true);
}

let multis = 0, sequences = 0;
for (const block of sidekickCatalog().values()) {
  if (!block.actions.some(a => a.name === "Multiattack")) continue;
  const h = build(block.name,block.source);
  const target = add(h,"Guard");
  begin(h);
  const action = find(h,"Multiattack");
  assert.ok(action.enabled,block.name);
  multis++;
  const metal = view(h).actors.find(a => a.id === target).metal;
  const rustItem = metal.find(o => o.kind === "weapon")?.key;
  for (const [plan,p] of action.plans.entries()) {
    const copy = reload(h);
    const result = board(copy,"creatureAction",{ action:action.index,plan,target,rustItem },die(1));
    assert.equal(result.attacks.length,p.follow || p.die ? 1 : p.sequence.length,block.name);
    assert.equal(participant(copy,"self").budget.action,0);
    sequences++;
  }
}
assert.equal(multis,130);
console.log(tracked+" creature power limits, areas, attachments, conditions and "+sequences+" Multiattack sequences passed.");
