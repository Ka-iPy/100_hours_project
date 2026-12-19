import assert from "node:assert/strict";

import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { castingOptions } from "./models/rules/SpellEngine.js";
import { add, advance, bad, begin, board, build, die, equip, loader, participant, reload, run, view } from "./tests/encounter.js";

const builder = new CharacterBuilder(loader);
const companion = (name, source = "MM", level = 5) => builder.build({
  name: "Companion", sidekick: { name, source }, classes: [{ name:"Warrior Sidekick",source:"TCE",level }],
  sidekickRoll:die(4),
});
const damage = (h, type, amount, options = {}, roll) => run(h,{ type:"damage",amount,damageType:type,...options },roll);
const round = (h, roll) => {
  do { advance(h,roll); } while (h.encounter.board.active !== "self");
};
const get = (h,id = "self") => view(h).actors.find(a=>a.id === id);
const creature = (h,id,name,target,roll,extra) => {
  const entry = get(h,id).actions.find(a=>a.name === name);
  return board(h,"creatureAction",{actor:id, action:entry.index,target,...extra},roll);
};

for (const [name,source,damageType,kind,exception] of [
  ["Nupperibo","MTF","slashing","resist",{silvered:true}],
  ["Stone Giant Statue","SKT","piercing","immune",{adamantine:true}],
  ["Shadow","MM","bludgeoning","resist",{magical:true}],
]) {
  const h = companion(name,source);
  const initial = h.currentHitPoints;
  const amount = kind === "immune" ? 0 : 2;
  damage(h,damageType,5,{attack:true});
  assert.equal(h.currentHitPoints,initial-amount,name);
  assert.equal(h.encounter.damage,"fire");
  damage(h,damageType,5,{attack:true,...exception});
  assert.equal(h.currentHitPoints,initial-amount-5);
  bad(h,()=>damage(h,"unknown",1));
  damage(h,damageType,5);
  assert.equal(h.currentHitPoints,initial-amount-10);
}
{
  const h = companion("Wretched Sorrowsworn","MPMM");
  board(h,"open");
  const hit = () => board(h,"damage",{actor:"self",amount:5,damage:"piercing",magical:true,attack:true}).amount;
  assert.equal(hit(),5);
  board(h,"facts",{actor:"self",light:"dim"});
  assert.equal(hit(),2);
}
for (const [name,source,against,ability,extra={}] of [
  ["Kharbek","CM","poisoned","constitution"],
  ["Curran Corvalin","TftYP","poisoned","constitution"],
  ["Faerl","CM","charmed","wisdom"],
  ["Thurstwell Vanthampur","BGDIA","frightened","wisdom"],
  ["Don-Jon Raskin","DIP","frightened","wisdom"],
  ["Rock Gnome Recluse","DIP","none","charisma",{magical:true}],
  ["Phaerimm Hatchling","FRAiF","none","dexterity",{spell:true}],
]) {
  const h = companion(name,source);
  board(h,"open");
  const test = fields=>board(h,"test",{actor:"self",kind:"save",ability,dc:10,...fields});
  assert.equal(test({against,...extra}).mode,"Advantage",name);
  assert.equal(test({against:"prone"}).mode,"Normal",name);
}
{
  const h = companion("Kobold Tinkerer","DoSI");
  const foe = add(h,"Kobold");
  for (const actor of ["self",foe]) {
    board(h,"facts",{actor,sunlight:true});
    const check = sense => board(h,"test",{actor,kind:"check",skill:"perception",ability:"wisdom",sense,dc:15});
    assert.equal(check("sight").mode,"Disadvantage");
    assert.equal(check("hearing").mode,"Normal");
  }
}
for (const source of ["MM","XMM","ToA"]) for (const [type,critical,roll,success] of [
  ["force",false,20,true],["force",false,1,false],["force",true,20,false],
  ["radiant",false,20,source === "ToA"],["fire",false,20,source !== "ToA"],
]) {
  const h = companion(source === "ToA" ? "Yellow Musk Zombie" : "Zombie",source);
  h.currentHitPoints = 4;
  damage(h,type,4,{critical},die(roll));
  assert.equal(h.currentHitPoints,Number(success),source+" "+type);
  if(success) assert.equal(h.encounter.lastTest.target,9);
}
{
  const h = companion("Zombie");
  const enemy = add(h,"Zombie");
  for(const actor of ["self",enemy]) {
    const amount = get(h,actor).hp;
    board(h,"damage",{actor,damage:"force",amount:amount-4});
    const last = board(h,"damage",{actor,damage:"force",amount:4},die(20));
    assert.equal(last.hp,1);
    assert.ok(last.fortitude.success);
  }
}
{
  let h = companion("Vegepygmy","MPMM");
  const max = h.currentHitPoints;
  damage(h,"fire",5);
  h = reload(h);
  run(h,{type:"turn"});
  assert.equal(h.currentHitPoints,max-5);
  run(h,{type:"turn"});
  assert.equal(h.currentHitPoints,max-2);
  add(h);
  begin(h);
  assert.equal(h.currentHitPoints,max);
  board(h,"damage",{actor:"self",amount:max,damage:"force"});
  round(h,die(10));
  assert.equal(h.currentHitPoints,3);
}
{
  const h = companion("Chwinga Astronaut","BAM");
  const start = h.currentHitPoints;
  damage(h,"fire",5,{dexSave:"passed"});
  assert.equal(h.currentHitPoints,start);
  damage(h,"fire",5,{dexSave:"failed"});
  assert.equal(h.currentHitPoints,start-2);
}

{
  let h = build("Fighter",5,"PHB");
  equip(h,"Longsword");
  h.equipment[0].quantity = 2;
  const enemy = add(h,"Rust Monster");
  begin(h);
  const slash = () => board(h,"attack",{index:0,target:enemy},die(16));
  const first = slash();
  assert.equal(first.rust.penalty,1);
  assert.equal(first.rust.affects,"damage");
  assert.equal(h.equipment.length,2);
  assert.equal(h.equipment[1].rust,undefined);
  h = reload(h);
  const second = slash();
  assert.equal(second.test.total,first.test.total);
  assert.equal(second.damage.amount,first.damage.amount-1);
  assert.equal(h.equipment[0].rust.MM,2);
}
{
  let h = build("Wizard",6,"XPHB",{ selectedCantrips:[{name:"Mending",source:"XPHB"}] });
  equip(h,"Longsword","Chain Mail");
  const enemy = add(h,"Rust Monster");
  const initial = h.calculateArmorClass();
  begin(h,[enemy,"self"]);
  const metal = get(h).metal;
  assert.equal(metal.length,2);
  const main = metal.find(m=>m.kind === "weapon").key;
  const armor = metal.find(m=>m.kind === "armor").key;
  bad(h,()=>creature(h,enemy,"Antennae","self",die(1),{rustItem:"Fake"}));
  const attacks = creature(h,enemy,"Multiattack","self",die(1),{rustItems:[null,main,armor]}).attacks;
  assert.equal(attacks.length,3);
  assert.equal(attacks[1].rust.affects,"attack");
  assert.equal(attacks[2].rust.affects,"AC");
  h = reload(h);
  assert.equal(h.calculateArmorClass(),initial-1);
  advance(h);
  const copy = reload(h);
  delete copy.equipment[0].rust;
  const hit = hero=>board(hero,"attack",{index:0,target:enemy},die(18));
  const normal = hit(copy);
  const rusty = hit(h);
  assert.equal(rusty.test.total,normal.test.total-1);
  assert.equal(rusty.damage.amount,normal.damage.amount);
  board(h,"close");
  h.equipment[1].equipped = false;
  h.equipment[0].equipped = h.equipment[0].wielded = false;
  const spell = castingOptions(h,loader).find(o=>o.name === "Mending");
  const mend = repair => run(h,{type:"cast",book:spell.book,name:spell.name,payment:0,repair,materialAvailable:true});
  mend(0);
  assert.equal(h.equipment[0].rust,undefined);
  assert.equal(h.encounter.lastCast.repaired,"Longsword");
  bad(h,()=>mend(0));
  mend(1);
  assert.equal(h.equipment[1].rust,undefined);
}

{
  const h = companion("Vegepygmy","MPMM");
  damage(h,"cold",h.currentHitPoints);
  run(h,{type:"turn"});
  assert.ok(h.encounter.life.dead);
  run(h,{type:"turn"});
  assert.equal(h.currentHitPoints,0);
}
{
  let h = build("Fighter",10,"PHB");
  const first = add(h,"Ice Mephit",5);
  const second = add(h,"Steam Mephit",10);
  const third = add(h,"Ogre",15);
  const hp = participant(h,second).hp;
  board(h,"damage",{actor:second,damage:"force",amount:hp-1});
  const start = get(h,third).hp;
  const loss = board(h,"damage",{actor:first,damage:"force",amount:100},die(1));
  assert.equal(loss.events.length,2);
  assert.equal(get(h,second).hp,0);
  assert.equal(get(h,third).hp,start-1);
  h = reload(h);
  board(h,"facts",{actor:first,hidden:true});
  assert.equal(get(h,third).hp,start-1);
}
{
  const h = companion("Giant Corrupted Rat","WttHC");
  const target = add(h);
  const hp = participant(h,target).hp;
  board(h,"damage",{actor:"self",damage:"force",amount:h.currentHitPoints},die(1));
  assert.equal(get(h,target).hp,hp);
  const loss = board(h,"damage",{actor:"self",damage:"force",amount:1000},die(1));
  assert.ok(h.encounter.life.dead);
  assert.equal(loss.events.length,1);
  assert.equal(get(h,target).hp,hp-2);
}
{
  const h = build("Fighter",10,"PHB");
  const puff = add(h,"Smoke Mephit");
  board(h,"damage",{actor:puff,damage:"force",amount:100});
  assert.equal(get(h).obscured,true);
  assert.equal(get(h,puff).visible,false);
}
for(const source of ["PHB","XPHB"]) {
  const h = build("Fighter",10,source);
  const trog = add(h,"Troglodyte");
  const ogre = add(h,"Ogre",10);
  begin(h,[ogre,trog,"self"]);
  advance(h,die(1));
  assert.deepEqual(get(h,trog).conditions,[]);
  advance(h,die(1));
  assert.ok(get(h).conditions.includes("poisoned"));
  advance(h,die(20));
  assert.equal(get(h,ogre).conditions.includes("poisoned"),false);
  advance(h,die(20));
  advance(h,die(20));
  assert.equal(get(h).conditions.includes("poisoned"),false);
  round(h,die(1));
  assert.equal(get(h).conditions.includes("poisoned"),false);
}
for (const source of ["PHB","XPHB"]) {
  const h = build("Paladin",10,source);
  const target = add(h,source === "PHB" ? "Gas Spore" : "Gas Spore Fungus");
  board(h,"damage",{actor:target,amount:100,damage:"force"},die(1));
  const infection = h.encounter.effects.find(e=>e.spores);
  assert.ok(infection);
  board(h,"close");
  const cured = reload(h);
  const condition = source === "PHB" ? "disease" : "poisoned";
  run(cured,{type:"recover",name:"Lay on Hands",condition});
  assert.ok(!cured.encounter.effects.some(e=>e.spores));
  if (source === "PHB") {
    run(h,{type:"advanceTime",minutes:infection.remaining/20});
    assert.ok(infection.conditions.includes("poisoned"));
    run(h,{type:"advanceTime",minutes:infection.remaining/10});
  } else {
    run(h,{type:"longRest"});
    assert.equal(h.encounter.lastRest.benefits,false);
  }
  assert.ok(h.encounter.life.dead);
  assert.equal(h.currentHitPoints,0);
}

const hitSave = () => {
  let first = true;
  return sides => {
    if (sides !== 20) return 1;
    if (!first) return 1;
    first = false;
    return 19;
  };
};
const walk = (h,x,y=0,extra={}) => board(h,"move",{position:{x,y},...extra});
for (const source of ["MM","XMM"]) for (const path of [[],[[15]],[[10,5],[20,0]],[[10],[20]]]) {
  const h = companion("Goat",source,6);
  const charge = path.length===2 && path[0].length===1;
  const target = add(h,"Ogre",(path.at(-1)?.[0] || 0)+5);
  begin(h);
  for (const point of path) walk(h,...point);
  const ram = () => creature(h,"self","Ram",target,hitSave()).attacks[0];
  const first = ram();
  assert.equal(!!first.charge,charge);
  if(source === "MM") {
    assert.equal(first.rolls.length,charge?2:1);
    assert.equal(get(h,target).conditions.includes("prone"),charge);
  } else assert.equal(first.rolls[0].dice.length,Number(charge));
  assert.equal(!!ram().charge,false);
}
{
  const h = companion("Panther");
  const target = add(h,"Ogre",25);
  begin(h);
  bad(h,()=>creature(h,"self","Bite",target,die(10),{followUp:true}));
  walk(h,20);
  const pounce = creature(h,"self","Claw",target,hitSave()).attacks[0];
  assert.ok(pounce.charge);
  assert.ok(get(h,target).conditions.includes("prone"));
  creature(h,"self","Bite",target,die(10),{followUp:true});
  assert.equal(get(h).budget.bonus,0);
  bad(h,()=>creature(h,"self","Bite",target,die(10),{followUp:true}));
}
{
  const h = companion("Owl");
  add(h);
  begin(h);
  walk(h,-10,0,{mode:"fly"});
  assert.equal(h.encounter.board.interrupt,undefined);
  assert.equal(get(h).position.x,-10);
}
for(const source of ["MM","XMM"]) {
  const h = companion(source==="MM"?"Goblin":"Panther",source);
  add(h);
  begin(h);
  board(h,"disengage",{bonus:true});
  walk(h,-10);
  assert.equal(get(h).budget.action,1);
  assert.equal(get(h).budget.bonus,0);
  assert.equal(h.encounter.board.interrupt,undefined);
}
{
  const h = companion("Orc");
  add(h,"Ogre",40);
  begin(h);
  bad(h,()=>walk(h,-10,0,{mobility:"Aggressive"}));
  walk(h,25,0,{mobility:"Aggressive"});
  assert.equal(get(h).budget.moved,0);
  assert.equal(get(h).budget.bonus,0);
  walk(h,35);
}
{
  const h = companion("Hobgoblin","MM",6);
  const target = add(h);
  add(h,"Ogre",10,0,{role:"ally"});
  begin(h);
  const hit = ()=>creature(h,"self","Longsword",target,die(12)).attacks[0];
  assert.ok(hit().rolls.some(r=>r.name==="Martial Advantage"));
  assert.ok(!hit().rolls.some(r=>r.name==="Martial Advantage"));
}
{
  const h = build("Fighter",10);
  const ape = add(h,"Giant Ape",90);
  begin(h,[ape,"self"]);
  const toss = fields => creature(h,ape,"Boulder Toss","self",die(1),fields);
  bad(h,()=>toss({point:{x:-5,y:0}}),/range/);
  const hit = toss({});
  assert.equal(hit.point.x,0);
  assert.equal(hit.attacks[0].target,"self");
}
{
  const h = build("Fighter",10,"PHB");
  const rex = add(h,"Tyrannosaurus Rex");
  const extra = add(h,"Ogre",10);
  begin(h,[rex,"self",extra]);
  const multi = targets => creature(h,rex,"Multiattack","self",die(1),{targets});
  bad(h,()=>multi(["self"]),/different/);
  bad(h,()=>multi(["self","self"]),/different/);
  assert.equal(multi(["self",extra]).attacks.length,2);
}

const reaction = (h,actor,autoReaction) => board(h,"facts",{actor,autoReaction});
for (const source of ["PHB","XPHB"]) {
  let h = build("Fighter",5,source);
  equip(h,"Longsword");
  const foe = add(h,"Noble");
  bad(h,()=>reaction(h,foe,"Uncanny Dodge"));
  reaction(h,foe,"Parry");
  begin(h);
  const ac = get(h,foe).ac;
  const hit = n=>board(h,"attack",{target:foe,index:0},die(n));
  hit(1);
  assert.equal(participant(h,foe).budget.reaction,1);
  h = reload(h);
  const parry = hit(ac-6);
  assert.equal(parry.test.success,false);
  assert.equal(parry.test.total,ac);
  assert.equal(parry.test.target,ac+2);
  assert.equal(participant(h,foe).budget.reaction,0);
  round(h);
  assert.equal(participant(h,foe).budget.reaction,1);
}
{
  const h = companion("Hadozee Warrior","BAM");
  const enemy = add(h);
  begin(h,[enemy,"self"]);
  reaction(h,"self","Uncanny Dodge");
  const attack = creature(h,enemy,"Greatclub","self",die(15)).attacks[0];
  assert.equal(attack.damage.amount,Math.floor(attack.rolls[0].amount/2));
  assert.equal(participant(h,"self").budget.reaction,0);
}
{
  const h = companion("Kalaman Soldier","DSotDQ");
  const friend = add(h,"Ogre",5,0,{role:"ally"});
  begin(h);
  reaction(h,"self","Hold the Line");
  const test = ()=>board(h,"test",{actor:friend,kind:"save",ability:"constitution",dc:15});
  assert.equal(test().mode,"Advantage");
  assert.equal(test().mode,"Normal");
}
{
  const h = companion("First-Year Student","SCC");
  add(h);
  begin(h);
  reaction(h,"self","Beginner's Luck (2/Day)");
  let count=0;
  const check = ()=>board(h,"test",{actor:"self",kind:"save",ability:"dexterity",dc:14},()=>count++ ? 19 : 1);
  const save = check();
  assert.ok(save.success);
  assert.equal(save.dice[0],19);
  assert.equal(h.resources["Creature · Beginner's Luck (2/Day)"].currentUses,1);
  assert.equal(get(h).budget.reaction,0);
}
{
  const h = build("Fighter",5);
  equip(h,"Longsword");
  const enemy = add(h,"Rust Monster");
  begin(h);
  reaction(h,enemy,"Reflexive Antennae");
  const hit = board(h,"attack",{target:enemy,index:0},hitSave());
  assert.equal(hit.rust.penalty,1);
  assert.equal(get(h,enemy).budget.reaction,0);
}
{
  const h = companion("Hadozee Shipmate","BAM");
  add(h);
  begin(h);
  reaction(h,"self","Safe Descent");
  const fall = () => board(h,"damage",{actor:"self",amount:5,damage:"bludgeoning",fall:true});
  assert.equal(fall().amount,0);
  assert.equal(fall().amount,5);
}
console.log("Creature defenses, damage types, survival, corrosion, reactions, ongoing triggers and movement passed.");
