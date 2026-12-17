import assert from "node:assert/strict";

import SpellListResolver from "./models/SpellListResolver.js";
import { castingOptions } from "./models/rules/SpellEngine.js";
import { preparationOptions } from "./models/rules/Preparation.js";
import { classChoices, spellSelections } from "./models/rules/Progression.js";
import { wizardInputs } from "./models/rules/WizardSpells.js";
import { bad, build, loader, reload, run } from "./tests/encounter.js";

const resolver = new SpellListResolver(loader);
const rows = (names, source) => names.map(name => ({ name, source }));
const prep = (hero, kind, remove, add, book = "Wizard") => run(hero, { type: "prepare", book, kind, remove, add });
const cast = (hero, name) => run(hero, { type: "cast", book: "Wizard", name, payment: 0, materialAvailable: true });
const options = (hero, name) => castingOptions(hero, loader, false).find(o => o.name === name).payments;
const invalid = fn => assert.throws(fn, { status: 400 });

for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  const row = {
    name: "Wizard", level: 20, source, selectedCantrips: rows(["Fire Bolt"], source),
    selectedSpells: rows(["Magic Missile","Shield","Detect Magic","Mage Armor","Scorching Ray","Misty Step","Fly","Fireball"], source),
    preparedSpells: rows(["Shield"], source),
    masteredSpells: rows(["Magic Missile","Scorching Ray"], source),
    signatureSpells: rows(["Fly","Fireball"], source),
  };
  const make = changes => build("Wizard",20,source,{ classes:[{ ...row, ...changes }] });
  const h = make({});
  const verify = (changes, hero = make(changes)) => spellSelections(hero, classChoices({ ...row, ...changes },[],loader), resolver, true);
  assert.equal(verify({}, h)[0].wizard.max, revised ? 25 : 24);
  invalid(() => verify({ preparedSpells: rows(["Sleep"],source) }));
  invalid(() => verify({ preparedSpells: rows(["Shield","Shield"],source) }));
  invalid(() => verify({ preparedSpells: rows(["Fly"],source) }));
  invalid(() => verify({ signatureSpells: rows(["Scorching Ray"],source) }));
  invalid(() => verify({ masteredSpells: rows(["Detect Magic","Magic Missile"],source) }));
  if (revised) invalid(() => verify({ masteredSpells: rows(["Shield","Scorching Ray"],source) }));
  assert.deepEqual(wizardInputs(reload(h).spellbooks.Wizard), {
    preparedSpells: row.preparedSpells, masteredSpells: row.masteredSpells, signatureSpells: row.signatureSpells,
  });
  assert.equal(h.spellbooks.Wizard.prepared.length, revised ? 5 : 3);
  assert.equal(options(h,"Detect Magic").length,1);
  assert.ok(options(h,"Detect Magic")[0].ritual);
  bad(h, () => prep(h,"spells","Shield","Detect Magic"));
  if (!revised) {
    assert.equal(options(h,"Magic Missile").length,0);
    run(h,{ type:"longRest" });
    prep(h,"spells","Shield","Magic Missile");
  }
  assert.match(options(h,"Magic Missile")[0].label,/at will/);
  cast(h,"Magic Missile");
  cast(h,"Magic Missile");
  assert.equal(h.spellbooks.Wizard.slots.slots[1].used,0);
  cast(h,"Fireball");
  assert.equal(h.resources["Signature Spell · Fireball"].currentUses,0);
  assert.equal(h.resources["Signature Spell · Fly"].currentUses,1);
  assert.equal(options(h,"Fireball")[0].level,3);
  assert.equal(h.spellbooks.Wizard.slots.slots[3].used,0);
  run(h,{ type:"shortRest" });
  assert.equal(h.resources["Signature Spell · Fireball"].currentUses,1);
  if (revised) {
    prep(h,"spells","Shield","Detect Magic");
    assert.ok(options(h,"Detect Magic").some(p=>p.book));
    bad(h, () => prep(h,"spells","Detect Magic","Shield"));
    run(h,{ type:"longRest" });
    bad(h, () => prep(h,"mastery","Scorching Ray","Mage Armor"));
    prep(h,"mastery","Magic Missile","Mage Armor");
    assert.match(options(h,"Mage Armor")[0].label,/at will/);
    bad(h, () => prep(h,"mastery","Mage Armor","Magic Missile"));
    prep(h,"cantrips","Fire Bolt","Ray of Frost");
    assert.equal(h.spellbooks.Wizard.cantripsKnown[0].name,"Ray of Frost");
    bad(h, () => prep(h,"cantrips","Ray of Frost","Fire Bolt"));
  } else assert.deepEqual(preparationOptions(h,loader),[]);

  const choices = resolver.getSpellSelectionContext("Wizard",source,3,null,null,4).spells.filter(s=>s.level===2);
  const invalidRow = { name:"Wizard",source,level:3,selectedCantrips:[],selectedSpells:choices.slice(0,3) };
  const illegal = build("Wizard",3,source,{classes:[invalidRow]});
  invalid(() => spellSelections(illegal,[invalidRow],resolver,true));
  const preview = spellSelections(illegal,[invalidRow],resolver,false)[0];
  assert.equal(preview.ok,false);
  assert.match(preview.wizard.errors[0],/at most 2/);
  const cleric = build("Cleric",6,source,{ selectedSpells: rows(["Bless","Cure Wounds"],source) });
  run(cleric,{type:"longRest"});
  prep(cleric,"spells","Bless","Healing Word","Cleric");
  assert.ok(!cleric.spellbooks.Cleric.known.some(s=>s.name==="Bless"));
  assert.ok(cleric.spellbooks.Cleric.prepared.some(s=>s.name==="Healing Word"));
  bad(cleric,()=>prep(cleric,"spells","Cure Wounds","Wish","Cleric"));
  const paladin = build("Paladin",6,source,{ selectedSpells: rows(["Bless","Cure Wounds"],source) });
  run(paladin,{type:"longRest"});
  prep(paladin,"spells","Bless","Shield of Faith","Paladin");
  if (revised) bad(paladin,()=>prep(paladin,"spells","Shield of Faith","Bless","Paladin"));
  else prep(paladin,"spells","Shield of Faith","Bless","Paladin");
}
console.log("Wizard preparation, learning limits, rituals, Spell Mastery, Signature Spells and rest replacements passed.");
