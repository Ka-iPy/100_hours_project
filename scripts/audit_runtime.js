import assert from "node:assert/strict";

import loader from "../data/loader.js";
import { CharacterBuilder } from "../models/CharacterBuilder.js";
import { Character, Equipment } from "../models/Character.js";
import { inventorySummary, itemSpells, unpack } from "../models/rules/Inventory.js";
import { ruleIndex, describeRule, rollDice } from "../models/rules/CatalogEngine.js";
import { act, inspect, refresh } from "../models/rules/RulesEngine.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const build = (name, source, subclass) => builder.build({ race: "Dwarf", raceSource: source,
  classes: [{ name, source, level: 20, subclass, subclassSource: source }] });
const restore = json => Character.fromJSON(JSON.parse(json));
const perform = (char, type, args) => act(char, { type, ...args }, loader);
let casts = 0, forms = 0, rolls = 0, tables = 0;
const caster = build("Wizard","PHB");
const base = JSON.stringify(caster);
// Use a test book to exercise the casting path independently of class-list eligibility.
for (const spell of loader.spells) {
  const hero = restore(base);
  const book = hero.spellbooks.Wizard;
  const entry = { name: spell.name, source: spell.source, level: spell.level };
  book.known = book.prepared = spell.level ? [entry] : [];
  book.cantripsKnown = spell.level ? [] : [entry];
  const option = inspect(hero,loader).spells.find(s => s.book === "Wizard" && s.name === spell.name);
  const context = spell.name + "|" + spell.source;
  assert.equal(option?.source, spell.source, context);
  assert.ok(option.payments.length, context);
  // The fixture supplies the named components separately. Missing and consumed
  // materials are covered with real equipment in test-components.js.
  perform(hero, "cast", { name: spell.name, book: "Wizard", payment: 0, self: false, materialAvailable: true });
  if (spell.level) assert.equal(book.slots.slots[spell.level].used, 1, context);
  assert.equal(hero.encounter.lastCast.source, spell.source, context);
  if (option.profile.remaining) {
    const saved = restore(JSON.stringify(hero));
    perform(saved, "round");
    const effect = saved.encounter.effects.find(e => e.spell);
    assert.equal(effect?.remaining ?? 0, option.profile.remaining - 1, context);
  }
  casts++;
}
for (const source of ["PHB","XPHB"]) {
  const druid = build("Druid",source,"Circle of the Moon");
  const json = JSON.stringify(druid);
  for (const option of inspect(druid).forms.options) {
    const hero = restore(json);
    perform(hero, "learnForm", { name: option.name });
    perform(hero, "start", { name: "Wild Shape", form: option.name });
    const saved = restore(JSON.stringify(hero));
    refresh(saved,loader);
    assert.ok(Number.isFinite(saved.calculateSpeed()) && Number.isFinite(saved.calculateArmorClass()), option.name);
    perform(saved, "end", { name: "Wild Shape" });
    assert.equal(saved.calculateArmorClass(), druid.calculateArmorClass(), option.name);
    assert.equal(saved.calculateSpeed(), druid.calculateSpeed(), option.name);
    forms++;
  }
}
for (const record of ruleIndex(loader).values()) {
  const entry = describeRule(record, caster, loader);
  for (const expression of entry.rolls) {
    assert.ok(Number.isSafeInteger(rollDice(expression).total), entry.title);
    rolls++;
  }
  entry.tables.forEach((table, i) => {
    const { total } = rollDice(table.expression);
    assert.ok(table.outcomes.some(row => row.low <= total && row.high >= total), entry.title + " table " + i);
    tables++;
  });
}
const carrier = build("Fighter", "XPHB");
let packs = 0, offerings = 0, potions = 0;
for (const item of loader.items) {
  carrier.equipment = [new Equipment({ item, equipped: true, attuned: true })];
  const summary = inventorySummary(carrier);
  assert.ok([summary.weight, summary.value, summary.capacity].every(Number.isFinite), item.name);
  for (const option of itemSpells(carrier, loader)) {
    const hero = restore(JSON.stringify(carrier));
    perform(hero, "cast", { name: option.name, book: option.book, payment: 0 });
    const entry = restore(JSON.stringify(hero)).equipment[0];
    const price = option.payments[0];
    const result = hero.encounter.lastCast;
    if (price.charges) {
      const before = carrier.equipment[0].item.charges;
      if (entry) assert.equal(entry.charges, before - price.charges, item.name);
      else assert.ok(before === price.charges && hero.encounter.depletion?.destroyed, item.name);
    }
    if (price.consume) assert.ok(!entry && result.item?.consumed, item.name);
    if (price.counter && entry) {
      let units = price.units ?? 1;
      if (price.days) {
        if (Number.isInteger(price.days)) units = price.days;
        else {
          units = result.item.units;
          assert.ok(units >= 11 && units <= 20, item.name);
        }
      }
      if (price.randomLock) units = [3, 8].includes(result.item.lockDie) ? 1 : 0;
      const left = () => hero.equipment[0].spellUses[price.counter];
      assert.equal(entry.spellUses[price.counter], units || undefined, item.name);
      perform(hero, "shortRest");
      if (price.mode !== "rest") assert.equal(left(), units || undefined, item.name);
      if (price.mode === "daily") perform(hero, "dawn");
      if (price.mode === "dusk") perform(hero, "dusk");
      if (price.days) for (let i = units; i > 0; i--) {
        assert.equal(left(), i, item.name);
        perform(hero, "dawn");
      }
      if (price.mode !== "limited") assert.equal(left(), undefined, item.name);
    }
    offerings++;
  }
  if (inspect(carrier, loader).potions[0]) {
    const hero = restore(JSON.stringify(carrier));
    perform(hero, "drink", { index: 0 });
    assert.equal(hero.equipment.length, 0, item.name);
    const saved = restore(JSON.stringify(hero));
    perform(saved, "shortRest");
    assert.equal(saved.encounter.effects.length, 0, item.name);
    potions++;
  }
  if (item.packContents?.length) {
    unpack(carrier, 0, loader);
    assert.equal(carrier.equipment.length, item.packContents.length, item.name);
    assert.ok(carrier.equipment.every(e => e.quantity > 0 && e.source), item.name);
    packs++;
  }
}
console.log({ casts, forms, rolls, tables, items: loader.items.length, packs, offerings, potions });
