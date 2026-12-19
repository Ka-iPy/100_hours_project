import assert from "node:assert/strict";

import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { carryProgress } from "./models/rules/CreationRecord.js";
import { sidekickCatalog } from "./models/rules/SidekickCatalog.js";
import { castingOptions } from "./models/rules/SpellEngine.js";
import { add, advance, bad, begin, die, loader, participant, reload, run } from "./tests/encounter.js";

const builder = new CharacterBuilder(loader);
const warrior = "Warrior Sidekick";
const spellcaster = "Spellcaster Sidekick";
const build = (name, source = "MM", type = warrior, level = 1, extra = {}) => builder.build({
  name: "Companion", sidekick: { name, source }, classes: [{ name: type, source: "TCE", level }],
  sidekickRoll: die(4), ...extra,
});
const find = (h, name) => castingOptions(h, loader).find(o => o.name === name);
const cast = (h, name, extra = {}) => {
  const o = find(h, name);
  assert.ok(o, name);
  run(h, { type: "cast", book: o.book, source: o.source, name: o.name, payment: 0, ...extra });
  return h.encounter.lastCast;
};

let total = 0, count = 0;
for (const m of sidekickCatalog().values()) {
  if (!m.spellcasting.length) continue;
  const h = reload(build(m.name,m.source));
  const options = castingOptions(h,loader);
  const groups = m.magic.flatMap(r => r.names);
  assert.equal(options.length, groups.length || 1, m.name);
  count += m.spellcasting.length;
  total += options.length;
  for (const o of options) {
    assert.ok(o.grant.creature);
    assert.ok(o.payments.length, o.name);
    assert.ok(o.book.startsWith(m.name));
    const sb = h.spellbooks[o.book];
    const entry = [...sb.cantripsKnown, ...sb.known].find(e => e.name === o.name);
    assert.equal(entry.origin.sourceId,h.race.sourceId);
    const pool = o.grant.pool;
    if (pool) assert.equal(h.resources[pool].currentUses,o.grant.uses);
    if (o.grant.slots && o.level) assert.ok(o.payments.every(p => p.book === o.book && p.level >= o.level));
  }
}
assert.equal(total,361);
{
  const h = build("Drow Acolyte","OotA");
  const acolyte = find(h,"Cure Wounds");
  assert.equal(h.spellbooks[acolyte.book].slots.getAvailable(1),3);
  cast(h,"Cure Wounds",{self:true});
  assert.equal(h.spellbooks[acolyte.book].slots.getAvailable(1),2);
  const next = build("Drow Acolyte","OotA",warrior,2,{previous:h});
  carryProgress(next,h);
  assert.equal(reload(next).spellbooks[acolyte.book].slots.getAvailable(1),2);
  const specialist = build("Drow Acolyte","OotA",spellcaster);
  assert.ok(!find(specialist,"Cure Wounds"));
  assert.ok(find(specialist,"Levitate").grant.self);
  const levitate = cast(specialist,"Levitate");
  assert.ok(levitate.self);
  assert.equal(find(specialist,"Levitate").payments.length,0);
  assert.equal(find(specialist,"Darkness").payments.length,1);
  assert.equal(specialist.spellbooks[spellcaster].slots.getAvailable(1),2);
}
{
  const h = build("Priest Acolyte","XMM");
  const target = add(h);
  begin(h);
  assert.equal(find(h,"Healing Word").payments[0].time,"bonus");
  cast(h,"Bless",{targets:["self"],materialAvailable:true});
  assert.equal(participant(h,"self").budget.bonus,0);
  assert.equal(participant(h,"self").budget.action,1);
  assert.equal(find(h,"Healing Word").payments.length,0);
  assert.equal(find(h,"Sanctuary").payments.length,0);
  assert.ok(target);
  bad(h, () => cast(h,"Healing Word",{targets:["self"]}));
}
{
  const h = build("Kenku","XMM");
  const target = add(h);
  begin(h);
  const result = cast(h,"Faerie Fire",{point:{x:5,y:0}});
  assert.equal(result.dc,10);
  assert.ok(result.outcomes.some(r => r.target === target));
  assert.equal(find(h,"Faerie Fire").payments.length,0);
  advance(h); advance(h,die(3));
  assert.equal(find(h,"Faerie Fire").payments.length,0);
  advance(h); advance(h,die(4));
  assert.equal(find(h,"Faerie Fire").payments.length,1);
  assert.ok(h.encounter.lastRecharges[0].ready);
}
{
  const h = build("Pixie","MM");
  h.encounter.silenced = h.encounter.handsBound = true;
  const result = cast(h,"Fly",{self:true});
  assert.equal(result.components.source,"Pixie dust");
  assert.equal(result.components.verbal || result.components.somatic,false);
  assert.equal(find(h,"Fly").payments.length,0);
  run(h,{type:"shortRest"});
  assert.equal(find(h,"Fly").payments.length,0);
  run(h,{type:"longRest"});
  assert.equal(find(h,"Fly").payments.length,1);
}
{
  const h = build("Booyahg Caster","VGM");
  const rolled = h.sidekick.randomSpell;
  assert.equal(find(h,rolled.name).level,1);
  const next = build("Booyahg Caster","VGM",warrior,3,{previous:reload(h)});
  assert.deepEqual(next.sidekick.randomSpell,rolled);
  assert.equal(build("Booyahg Caster","VGM",warrior,1,{preview:true}).sidekick.randomSpell,undefined);
}
{
  const h = build("Magewright","ERLW");
  h.currency = {gp:39};
  bad(h,()=>cast(h,"Knock"),/coins/);
  h.currency.gp = 50;
  assert.equal(cast(h,"Knock").ritualMaterials.gp,40);
  assert.equal(h.currency.gp,10);
  assert.equal(cast(h,"Knock",{materialAvailable:true}).ritualMaterials.paid,false);
  const skriss = build("Skriss","OotA");
  bad(skriss,()=>cast(skriss,"Teleport"),/destination/);
  assert.ok(cast(skriss,"Teleport",{requirementMet:true}).requirement);
}
console.log(count + " creature spell features, " + total + " grants, slot retention, components, recharge and special restrictions passed.");
