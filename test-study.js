import assert from "node:assert/strict";

import { Equipment } from "./models/Character.js";
import { carryProgress } from "./models/rules/CreationRecord.js";
import { castingOptions } from "./models/rules/SpellEngine.js";
import { studyOptions } from "./models/rules/Study.js";
import { purseValue } from "./models/rules/Trade.js";
import { wizardInputs } from "./models/rules/WizardSpells.js";
import { add, bad, begin, build, die, loader, reload, run } from "./tests/encounter.js";

const learn = (h, book, name, fields = {}, roll) => {
  run(h, { type: "transcribe", book, name, access: true, source: h.revised ? "XPHB" : "PHB", ...fields }, roll);
  return h.encounter.lastStudy;
};
const copy = (hero, name, ...args) => learn(hero, "Wizard", name, ...args);
const known = (hero, name) => hero.spellbooks.Wizard.known.find(s => s.name === name);
const prices = h => studyOptions(h, loader).books.find(b => b.name === "Wizard").choices;
for (const source of ["PHB","XPHB"]) {
  const revised = source === "XPHB";
  const h = build("Wizard", 3, source, {}, revised ? "Abjurer" : "School of Abjuration");
  h.currency = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  bad(h, () => copy(h, "Shield"), /Insufficient/);
  h.currency.pp = 30;
  h.encounter.clock = { now: 0 };
  bad(h, () => copy(h, "Shield", { access: false }), /access/);
  bad(h, () => copy(h, "Fireball"), /eligible/);
  bad(h, () => copy(h, "Cure Wounds"), /eligible/);
  bad(h, () => copy(h, "Mage Hand"), /eligible/);
  assert.equal(prices(h).find(s => s.name === "Shield").gp, revised ? 50 : 25);
  const charged = copy(h, "Shield");
  assert.equal(charged.gp, revised ? 50 : 25);
  assert.equal(charged.minutes, revised ? 120 : 60);
  assert.equal(h.encounter.clock.now, charged.minutes * 10);
  assert.equal(purseValue(h.currency), (300 - charged.gp) * 100);
  assert.equal(known(h, "Shield").transcribed.gp, charged.gp);
  assert.ok(!h.spellbooks.Wizard.prepared.some(s => s.name === "Shield"));
  bad(h, () => copy(h, "Shield"), /eligible/);
  const scroll = loader.items.find(i => i.source === (revised ? "XDMG" : "DMG") && i.spellScrollLevel === 1 &&
    i.name.startsWith("Spell Scroll"));
  h.equipment.push(new Equipment({ item: scroll, quantity: 2 }));
  const index = h.equipment.length - 1;
  bad(h, () => copy(h, "Misty Step", { index }), /scroll/);
  const loss = copy(h, "Alarm", { index }, die(1));
  assert.equal(loss.success, false);
  assert.equal(known(h, "Alarm"), undefined);
  assert.equal(h.equipment[index].quantity, 1);
  assert.equal(copy(h, "Alarm", { index }, die(20)).success, true);
  assert.equal(h.equipment.length, index);
  assert.equal(purseValue(h.currency), (300 - 3 * charged.gp) * 100);
  const saved = reload(h);
  const next = build("Wizard", 4, source, { previous: saved, classes: [{ name: "Wizard", level: 4, source,
    preparedSpells: [{ name: "Shield", source }] }] });
  carryProgress(next, saved);
  assert.equal(next.spellbooks.Wizard.known.length, 2);
  assert.equal(next.spellbooks.Wizard.prepared[0].name, "Shield");
  const payments = castingOptions(next, loader, false).find(s => s.name === "Alarm").payments;
  assert.equal(payments.length, 1);
  assert.equal(payments[0].ritual, true);
  add(next);
  begin(next);
  bad(next, () => copy(next, "Magic Missile"), /encounter/);
}

const scribe = build("Wizard", 4, "PHB", { classes: [{ name: "Wizard", level: 4, source: "PHB",
  subclass: "Order of Scribes", subclassSource: "TCE" }] });
scribe.currency.gp = 200;
assert.equal(copy(scribe, "Misty Step").minutes, 4);
assert.equal(scribe.currency.gp, 100);

const row = { name: "Wizard", level: 18, source: "PHB",
  selectedSpells: ["Magic Missile", "Shield", "Invisibility", "Misty Step"].map(name => ({ name, source: "PHB" })),
  masteredSpells: [{ name: "Magic Missile" }, { name: "Invisibility" }], preparedSpells: [{ name: "Magic Missile" }] };
const veteran = build("Wizard",18,"PHB",{ classes: [row] });
bad(veteran, () => run(veteran, { type: "studyMastery", spells: ["Shield","Shield"] }), /each mastered/);
run(veteran, { type: "studyMastery", spells: ["Shield","Misty Step"] });
assert.equal(veteran.encounter.lastStudy.minutes, 480);
const picks = wizardInputs(veteran.spellbooks.Wizard);
assert.deepEqual(picks.masteredSpells.map(s => s.name), ["Shield","Misty Step"]);
assert.deepEqual(picks.preparedSpells.map(s => s.name), ["Magic Missile"]);

const book = "Ritual Caster";
const feat = { name: book, source: "PHB" };
const choices = { "feat|Ritual Caster|PHB||Spell list": ["Cleric Spells"] };
const ritualBuild = () => build("Fighter",5,"PHB",{ feats: [feat], featureSelections: choices });
const rituals = ritualBuild().featureChoices.find(c => c.featureName.includes("Ritual Caster Level"));
choices[rituals.id] = rituals.availableOptions.slice(0,2).map(s => s.name);
const priest = ritualBuild();
priest.currency.gp = 200;
bad(priest, () => learn(priest, book, "Cure Wounds"), /eligible/);
bad(priest, () => learn(priest, book, "Find Familiar"), /eligible/);
assert.equal(learn(priest, book, "Silence").gp, 100);
const ritual = castingOptions(reload(priest), loader, false).find(s => s.name === "Silence");
assert.equal(ritual.payments.length, 1);
assert.equal(ritual.payments[0].ritual, true);
console.log("Spell study, scroll checks and consumption, saved transcriptions, ritual limits and mastery passed.");
