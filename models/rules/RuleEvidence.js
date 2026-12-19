import { createHash } from "node:crypto";

import { pins } from "./ReviewedRules.js";

// Only complete records are eligible for an automated status. A partial
// record explains the tested effect and keeps the rest in the review queue.
const passive = { target: "self", trigger: "gain", duration: "while granted", cost: 0 };
const combat = { target: "chosen creatures", trigger: "cast", cost: "eligible payment", duration: "instantaneous" };
const training = { ...passive, handler: "models/FeatureResolver.js", test: "test-feat-slots.js" };
const movement = { ...passive, handler: "models/Character.js", test: "test-rule-evidence.js" };
const hp = { ...passive, handler: "models/CharacterBuilder.js", test: "test-rule-evidence.js" };
const spells = { ...combat, handler: "models/rules/SpellDamage.js", test: "test-target-spells.js" };
const mastery = { ...training, handler: "models/rules/Mastery.js", test: "test-mastery.js" };
const wizard = { ...training, handler: "models/rules/WizardSpells.js", test: "test-preparation.js" };

export const definitions = {
  tough: { ...hp, complete: true, formula: "2 × character level", summary: "Maximum HP increases by 2 per character level." },
  dwarvenToughness: { ...hp, complete: true, formula: "character level", summary: "Maximum HP increases by 1 per character level." },
  fastMovement: { ...movement, complete: true, formula: "+10 ft", restriction: "No heavy armor",
    summary: "Barbarian speed increases by 10 feet without heavy armor." },
  brave: { ...passive, complete: true, trigger: "save against frightened", formula: "advantage",
    handler: "models/rules/ModifierEngine.js", test: "test-rule-evidence.js", summary: "Fear saves have Advantage." },
  skillBoon: { ...training, selection: "ability and one skill", formula: "all skills and one expertise",
    summary: "All skill proficiencies and one Expertise choice." },
  skillAll: { ...training, complete: true, formula: "all skills", summary: "All 18 skill proficiencies without redundant replacements." },
  skillExpertise: { ...training, complete: true, selection: "one trained skill without Expertise",
    formula: "twice proficiency", summary: "One Expertise choice in a skill without Expertise." },
  skilled: { ...training, test: "test-rule-evidence.js", selection: "three distinct skills or tools",
    summary: "Three combined skill or tool choices." },
  elementalAdept: { ...training, handler: "models/rules/FeatRules.js", selection: "distinct damage type",
    summary: "Distinct elements, spell resistance bypass and optional die minimum." },
  adeptDamage: { ...combat, handler: "models/rules/SpellModifiers.js", test: "test-feat-slots.js",
    restriction: "spell damage of selected type", formula: "ignore resistance, optionally raise 1 to 2",
    summary: "Resistance bypass and optional die minimum on supported spell rolls." },
  weaponMastery: { ...mastery, selection: "distinct eligible weapons", formula: "class table",
    summary: "Class limits, weapon selection, rest changes and mastery effects." },
  masterFeat: { ...mastery, selection: "one proficient weapon", summary: "One weapon mastery for the feat." },
  spellMastery: { ...wizard, selection: "one level 1 and one level 2 spell", restriction: "edition and preparation",
    summary: "Spell selection and at-will payment, with separate study and rest changes." },
  signatureSpells: { ...wizard, selection: "two level 3 spells", formula: "one free use each per short or long rest",
    summary: "Always prepared with independent free uses and recovery." },
  slots: { ...passive, formula: "class level table", handler: "models/SpellListResolver.js", test: "test-spell-lists.js",
    summary: "Spell slots compared with the class table at levels 1–20." },
  aid: { ...spells, handler: "models/rules/SpellEffects.js", restriction: "up to three creatures",
    duration: "8 hours", formula: "5 × (slot level − 1)", summary: "Current and maximum HP, overlapping casts and expiry." },
  fireball: { ...spells, target: "20-foot sphere", formula: "(slot level + 5)d6 fire, Dexterity save for half",
    summary: "Area, range, cover, shared damage roll and saving throws." },
  missile: { ...spells, formula: "slot level + 2 darts, 1d4 + 1 force", summary: "Separate dart targets and damage." },
  guardians: { ...spells, handler: "models/rules/Ongoing.js", test: "test-encounter-effects.js",
    duration: "concentration, up to 10 minutes", trigger: "edition-specific area events",
    summary: "Moving area, affected creatures and repeated damage timing." },
  moonbeam: { ...spells, handler: "models/rules/Ongoing.js", test: "test-encounter-effects.js",
    duration: "concentration, up to 1 minute", trigger: "edition-specific area events",
    summary: "Repeated saves and damage when the area or a creature moves." },
  polymorph: { ...spells, handler: "models/rules/SpellEffects.js", target: "one creature",
    duration: "concentration, up to 1 hour", summary: "Beast eligibility, transformed HP and reversion." },
  metamagic: { ...combat, handler: "models/rules/Metamagic.js", test: "test-metamagic.js",
    cost: "Sorcery Points or Metamagic Adept", restriction: "known option and supported cast",
    summary: "Edition-specific Metamagic costs, point pools, Sorcery Incarnate, Arcane Apotheosis and cast modifiers." },
  maneuver: { ...combat, target: "self, ally or chosen creature", trigger: "attack, check, reaction or action",
    cost: "one Superiority Die", handler: "models/rules/Superiority.js", test: "test-maneuvers.js",
    summary: "Battle Master maneuver dice, saves, movement, conditions and reaction triggers across PHB, TCE and XPHB." },
  sidekick: { ...passive, handler: "models/rules/Sidekicks.js", test: "test-sidekicks.js",
    selection: "CR 1/2 or lower creature stat block",
    summary: "Sidekick base stats, speech eligibility, Hit Dice rolls, advancement and encounter actions." },
};

const registry = new Map(pins.map(([id, hash, key]) => [id, { hash, key }]));
export const contentDigest = entity => createHash("sha256").update(JSON.stringify(entity)).digest("hex").slice(0, 32);

export function ruleEvidence(id, entity) {
  const pin = registry.get(id);
  if (!pin) return;
  const definition = definitions[pin.key];
  const digest = contentDigest(entity);
  if (!definition || digest !== pin.hash) return { key: pin.key, digest, status: "changed" };
  return { ...definition, key: pin.key, digest, status: definition.complete ? "verified" : "partial" };
}

// Attach only the evidence that reaches this exact clause. Slot progression
// on a class, for example, says nothing about a narrative prerequisite.
export function clauseDecision(row, relative, kind) {
  const proof = row.evidence;
  if (proof?.status === "verified") return "verified";
  if (proof?.status === "changed") return "changed";
  if (kind === "heading") return "heading";
  if (row.status === "descriptive") return "reference";
  if (kind === "inline-ref") return "link";
  if (!proof) return "review";
  if (proof.key === "slots") return relative === "casterProgression" ? "partial" : "review";
  if (row.collection === "spells" && !["entries","entriesHigherLevel","duration","range","damageInflict","savingThrow","scalingLevelDice"]
    .includes(relative.split("/")[0])) return "review";
  return relative.startsWith("entries") || ["damageInflict","duration","range","savingThrow","scalingLevelDice",
    "skillProficiencies","expertise","skillToolLanguageProficiencies"].includes(relative) ? "partial" : "review";
}
