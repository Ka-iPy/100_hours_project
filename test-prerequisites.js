import assert from "node:assert/strict";

import loader from "./data/loader.js";
import { CharacterBuilder } from "./models/CharacterBuilder.js";
import { prerequisites, campaignNames, setStory } from "./models/rules/PrerequisiteEngine.js";

await loader.loadAll();
const b = new CharacterBuilder(loader);
const build = (opts) => b.build({ race: "Human", raceSource: "PHB", ...opts });
const ok = (char, req, ctx) => assert.equal(prerequisites(char, req, ctx).ok, true, JSON.stringify(req));
const no = (char, req, ctx) => assert.equal(prerequisites(char, req, ctx).ok, false, JSON.stringify(req));
const manual = (char, req, ctx) => {
  const r = prerequisites(char, req, ctx);
  assert.equal(r.ok, false, JSON.stringify(req));
  assert.equal(r.manual, true, JSON.stringify(req));
};

assert.deepEqual(campaignNames, ["Eberron", "Dragonlance", "Planescape"]);

// API compatibility: result shape
const shape = prerequisites(build({ classes: [{ name: "Fighter", source: "PHB", level: 1 }] }), null);
assert.deepEqual(Object.keys(shape).sort(), ["manual", "ok", "reason"]);

// Level / class level
const fighter1 = build({ classes: [{ name: "Fighter", source: "PHB", level: 1 }] });
const fighter4 = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }] });
ok(fighter4, { level: 4 });
no(fighter1, { level: 4 });
ok(fighter4, { level: { level: 4, class: { name: "Fighter" } } });
no(fighter4, { level: { level: 2, class: { name: "Paladin" } } });

// Ability alternatives (real XPHB Grappler shape)
const grappler = loader.getFeat("Grappler", "XPHB").prerequisite;
const weak = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }], abilityScores: { strength: 10, dexterity: 10 } });
const strong = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }], abilityScores: { strength: 13, dexterity: 10 } });
const dex = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }], abilityScores: { strength: 10, dexterity: 13 } });
no(weak, grappler);
ok(strong, grappler);
ok(dex, grappler);

// Proficiency: armor/weapon/weaponGroup/skill
const modArmor = loader.getFeat("Moderately Armored", "XPHB").prerequisite;
const pal = build({ classes: [{ name: "Paladin", source: "XPHB", level: 4 }] }); // has light armor prof
const wiz = build({ classes: [{ name: "Wizard", source: "XPHB", level: 4 }] }); // no armor
ok(pal, modArmor);
no(wiz, modArmor);
const fightingInit = loader.getFeat("Fighting Initiate", "TCE").prerequisite;
ok(fighter1, fightingInit);
no(wiz, fightingInit);
const strike = loader.getFeat("Strike of the Giants", "BGG").prerequisite;
no(wiz, strike); // wizard lacks martial weapon prof
ok(fighter1, strike);
const giantFoundling = build({ race: "Human", raceSource: "PHB", backgrounds: [{ name: "Giant Foundling", source: "BGG" }], classes: [{ name: "Wizard", source: "PHB", level: 1 }] });
ok(giantFoundling, strike);
const nobody = build({ race: "Human", raceSource: "PHB", backgrounds: [{ name: "Acolyte", source: "PHB" }], classes: [{ name: "Wizard", source: "PHB", level: 1 }] });
no(nobody, strike);

// Purple Dragon Commandant / Spellfire Adept are mixed feat gate + proficiency/feature gate => AND
const pdc = loader.getFeat("Purple Dragon Commandant", "FRHoF").prerequisite;
const fighter4NoFeat = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }] });
no(fighter4NoFeat, pdc); // has martial but missing Purple Dragon Rook feat
const rook = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }], feats: [{ name: "Purple Dragon Rook", source: "FRHoF" }] });
ok(rook, pdc);
const wizard4Rook = build({ classes: [{ name: "Wizard", source: "PHB", level: 4 }], feats: [{ name: "Purple Dragon Rook", source: "FRHoF" }] });
no(wizard4Rook, pdc); // has feat but lacks martial weapon proficiency

const sfa = loader.getFeat("Spellfire Adept", "FRHoF").prerequisite;
const sparkOnly = build({ classes: [{ name: "Fighter", source: "PHB", level: 4 }], feats: [{ name: "Spellfire Spark", source: "FRHoF" }] });
no(sparkOnly, sfa); // missing spellcasting
const caster4 = build({ classes: [{ name: "Wizard", source: "PHB", level: 4 }], feats: [{ name: "Spellfire Spark", source: "FRHoF" }] });
ok(caster4, sfa);

// Edition / spellcasting gates
const wc2014 = loader.getFeat("War Caster", "PHB").prerequisite;
const wc2024 = loader.getFeat("War Caster", "XPHB").prerequisite;
ok(caster4, wc2014);
ok(caster4, wc2024);
no(fighter4, wc2014);
no(fighter4, wc2024);
const warlock1 = build({ classes: [{ name: "Warlock", source: "XPHB", level: 1 }] });
ok(warlock1, wc2014); // Pact Magic counts as spellcasting
ok(warlock1, loader.getFeat("Eldritch Adept", "TCE").prerequisite);

// Spells: known spell, specific spell, and warlock-cantrip choice with damage requirement
const hasFireball = build({ classes: [{ name: "Wizard", source: "PHB", level: 5 }], selectedSpells: [{ name: "Fireball", source: "PHB" }] });
ok(hasFireball, { spell: ["fireball"] });
no(caster4, { spell: ["fireball"] });

const agonizing = loader.optionalFeatures.find(f => f.name === "Agonizing Blast" && f.source === "PHB").prerequisite;
const agonizingX = loader.optionalFeatures.find(f => f.name === "Agonizing Blast" && f.source === "XPHB").prerequisite;
const warlockEB = build({ classes: [{ name: "Warlock", source: "PHB", level: 2 }], selectedCantrips: [{ name: "Eldritch Blast", source: "PHB" }] });
const warlockNoEB = build({ classes: [{ name: "Warlock", source: "PHB", level: 2 }], selectedCantrips: [{ name: "Mage Hand", source: "PHB" }] });
ok(warlockEB, agonizing);
no(warlockNoEB, agonizing);
// XPHB uses choose+entry form; needs class cantrip that deals damage.
ok(warlockEB, agonizingX, { loader });
no(warlockNoEB, agonizingX, { loader });

// Feature/optionalfeature/pact/self-grant loophole
const thirsting = loader.optionalFeatures.find(f => f.name === "Thirsting Blade" && f.source === "XPHB").prerequisite;
const wl5 = build({ classes: [{ name: "Warlock", source: "XPHB", level: 5 }] });
no(wl5, thirsting); // no Pact of the Blade
ok(wl5, thirsting, { selected: ["Pact of the Blade"] });
// self-grant loophole: selected candidate must not satisfy its own prereq unless truly owned
const fakeSelf = build({ classes: [{ name: "Warlock", source: "XPHB", level: 5 }] });
no(fakeSelf, thirsting, { selected: [] });
ok(fakeSelf, thirsting, { selected: ["pact of the blade|xphb"] });

// Pact field shape (TCE style)
const farScribe = loader.optionalFeatures.find(f => f.name === "Far Scribe" && f.source === "TCE").prerequisite;
const wl5tome = build({ classes: [{ name: "Warlock", source: "PHB", level: 5 }] });
no(wl5tome, farScribe);
ok(wl5tome, farScribe, { selected: ["Pact of the Tome"] });

// Narrative facts: campaign/renown/alignment/other/otherSummary
const hero = build({ classes: [{ name: "Fighter", source: "PHB", level: 6 }], alignment: "neutral good" });
const rank = loader.optionalFeatures.find(f => f.name === "Celebrated in House").prerequisite;
const before = prerequisites(hero, rank);
assert.equal(before.manual, true);
setStory(hero, "Eberron", 25);
ok(hero, rank);
no(hero, { campaign: ["Dragonlance"] });
manual(hero, { campaign: ["Dragonlance"] }, { campaigns: [] });
ok(hero, { creatureType: "humanoid", size: "M", alignment: ["NG"] });
no(build({ classes:[{name:"Fighter",source:"PHB",level:1}], alignment:"chaotic evil" }), { alignment: ["L","N"] });
manual(hero, { other: "DM review" });
no(fighter1, { other: "review", level: 10 }); // concrete unmet level means not manual-satisfied

// Story setter validation preserved
assert.throws(() => setStory(hero, "Nope", 1), { status: 400 });
assert.throws(() => setStory(hero, "Eberron", -1), { status: 400 });

// Self-grant loophole for feats: subject is excluded from owned-feat/category checks
const mark = build({ campaign: "Eberron", race: "Human", raceSource: "PHB", classes: [{ name: "Fighter", source: "PHB", level: 1 }], feats: [{ name: "Aberrant Dragonmark", source: "EFA" }] });
const subject = mark.feats[0];
const noOtherMark = { other: "No other dragonmark" };
ok(mark, noOtherMark, { subject }); // candidate doesn't count itself
no(mark, noOtherMark, { subject: null }); // but existing other dragonmark blocks another
const exclusive = { exclusiveFeatCategory: ["D"] };
ok(mark, exclusive, { subject });
no(mark, exclusive);

// Feat prerequisite with source/variant suffixes
const adepts = loader.getFeat("Adept of the Red Robes", "DSotDQ").prerequisite;
const hasInit = build({ campaign: "Dragonlance", classes: [{ name: "Wizard", source: "PHB", level: 4 }], feats: [{ name: "Initiate of High Sorcery", source: "DSotDQ" }] });
const noInit = build({ classes: [{ name: "Wizard", source: "PHB", level: 4 }] });
no(hasInit, adepts);
const list = hasInit.featureChoices.find(c => c.featureName === "Spell list");
const trained = family => build({ campaign: "Dragonlance", classes: [{ name: "Wizard", source: "PHB", level: 4 }],
  feats: [{ name: "Initiate of High Sorcery", source: "DSotDQ" }], featureSelections: { [list.id]: [family] } });
ok(trained("Lunitari"), adepts);
no(trained("Nuitari"), adepts);
no(noInit, adepts);

// Rune Shaper mixed-key array (spellcastingFeature OR background) remains OR
const rune = loader.getFeat("Rune Shaper", "BGG").prerequisite;
ok(caster4, rune);
no(giantFoundling, { background: [{ name: "Rune Carver", source: "BGG" }] });
const runeCarver = build({ backgrounds: [{ name: "Rune Carver", source: "BGG" }], classes: [{ name: "Fighter", source: "PHB", level: 1 }] });
ok(runeCarver, rune);

// Catalog field shapes smoke test using real prerequisite-bearing records.
function recordsWithPrereqs() {
  const out = [];
  for (const col of ["feats", "optionalFeatures", "backgrounds", "races", "subraces", "items", "charoptions"]) {
    for (const it of loader[col] || []) {
      if (it?.prerequisite) out.push({ col, it, req: it.prerequisite });
    }
  }
  return out;
}
const all = recordsWithPrereqs();
assert.ok(all.length > 100);
let checked = 0;
for (const { req } of all) {
  const r = prerequisites(fighter4, req, { loader, campaigns: ["Eberron"], renown: 25, selected: ["Pact of the Blade", "Pact of the Tome", "Pact of the Chain"], spells: [{ name: "Eldritch Blast", source: "PHB" }] });
  assert.equal(typeof r.ok, "boolean");
  assert.equal(typeof r.reason, "string");
  assert.equal(typeof r.manual, "boolean");
  checked++;
}

console.log(`Prerequisite engine checks passed (${checked} catalog records).`);
