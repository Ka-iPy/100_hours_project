import assert from "node:assert/strict";
import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { Character } from "./models/Character.js";
import { creationRecord, creatorSelections } from "./models/rules/CreationRecord.js";

await loader.loadAll();
const builder = new CharacterBuilder(loader);
const refresh = hero => Character.fromJSON(JSON.parse(JSON.stringify(hero)));
const choice = (hero, label) => hero.featureChoices.find(c => c.featureName === label);
const mage = { name: "Sorcerer", source: "PHB", level: 3, variants: ["Sorcerous Versatility"] };
const old = ["Careful Spell", "Distant Spell"];
const newMagic = ["Careful Spell", "Empowered Spell"];
const allNew = ["Extended Spell", "Empowered Spell"];

function plan(row, group, picks, cantrips = []) {
  const classes = [{ selectedCantrips: cantrips.map(name => ({ name, source: row.source })), selectedSpells: [], ...row }];
  const head = builder.build({ classes, preview: true });
  const id = choice(head, group).id;
  const prior = builder.build({ classes, featureSelections: { [id]: picks } });
  prior.creation = { status: "ready", books: classes.map(({ selectedCantrips, selectedSpells }) => ({ selectedCantrips, selectedSpells })) };
  const advance = (level, names, changes = {}, previous = prior, preview = false) =>
    builder.build({ classes: [{ ...classes[0], level, ...changes }], featureSelections: { [id]: names },
      previous: refresh(previous), preview, saveDraft: true });
  return { id, classes, prior, advance };
}

{
  const { id, advance, prior, classes } = plan(mage, "Metamagic", old, ["Light"]);
  assert.throws(() => advance(3, newMagic), /0 replacements/);
  assert.throws(() => advance(4, allNew), /1 replacement/);
  const next = advance(4, newMagic);
  assert.equal(choice(next, "Metamagic").replacements.allowed, 1);
  const cantrip = { selectedCantrips: [{ name: "Mage Hand", source: "PHB" }] };
  assert.ok(advance(4, old, cantrip).getFeature("Distant Spell"));
  assert.throws(() => advance(4, newMagic, cantrip), /0 replacements/);
  const preview = advance(4, newMagic, cantrip, prior, true);
  assert.match(choice(preview, "Metamagic").warning, /Sorcerous Versatility/);
  const draft = advance(4, ["Extended Spell"]);
  draft.creation = creationRecord(draft, { feats: [] }, [{ ...classes[0], level: 4 }], [
    { cantrips: 4, spells: 5, ok: true },
  ], loader, prior);
  assert.equal(draft.creation.status, "draft");
  assert.deepEqual(draft.creation.lastComplete.picks[id], old);
  assert.deepEqual(creatorSelections(refresh(draft))[id], ["Extended Spell"]);
  assert.throws(() => advance(4, allNew, {}, draft), /1 replacement/);
  assert.deepEqual(advance(4, newMagic, {}, draft).featureSelections[id], newMagic);
}
{
  const { advance } = plan({ ...mage, source: "XPHB", variants: [] }, "Metamagic", old);
  assert.throws(() => advance(4, allNew), /1 replacement/);
  assert.ok(advance(5, allNew).getFeature("Empowered Spell"));
}
{
  const row = { name: "Fighter", level: 6, source: "PHB", subclass: "Battle Master", subclassSource: "PHB" };
  const list = ["Disarming Attack","Distracting Strike","Pushing Attack"];
  const { id, advance } = plan(row, "Maneuvers", list);
  const growing = advance(7, list);
  assert.equal(choice(growing, "Maneuvers").count, 5);
  assert.equal(growing.pendingFeatureSelections.find(c => c.id === id).count, 2);
  assert.deepEqual(creatorSelections(growing)[id], list);
  const more = ["Trip Attack","Goading Attack","Precision Attack"];
  assert.ok(advance(7, [...list.slice(0, 2), ...more]).getFeature("Precision Attack"));
  assert.throws(() => advance(7, [list[0], "Feinting Attack", ...more]), /1 replacement/);
}
{
  const row = { name: "Warlock", level: 2, source: "XPHB" };
  const list = ["Devil's Sight","Eldritch Mind","Armor of Shadows"];
  const { advance } = plan(row, "Eldritch Invocations", list);
  assert.ok(advance(2, [...list].reverse()).getFeature("Eldritch Mind"));
  assert.ok(advance(3, [...list.slice(0, 2), "Fiendish Vigor"]).getFeature("Fiendish Vigor"));
  assert.throws(() => advance(3, ["Fiendish Vigor", "Misty Visions", list[0]]), /1 replacement/);
}
console.log("Per-level feature replacements, shared versatility, growing groups and retained choices across drafts passed.");
