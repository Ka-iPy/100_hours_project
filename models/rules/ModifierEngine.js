import { hitPointLimit } from "./HitPoints.js";
import { isPotion } from "./Potions.js";
import { SourceReference, TracedModifier } from "../TracedModifier.js";
import { addPassives } from "./classes/passives.js";
import { conditionalDefense, creatureRollTraits } from "./CreatureTraits.js";
import { sidekickBlock } from "./SidekickCatalog.js";
import { situation } from "./ConditionEngine.js";

export const manualKinds = ["armorClass", "initiative", "speed", "check", "save", "attack", "advantage",
  "disadvantage", "minimum", "maximum", "resist", "immune", "vulnerable", "dice", "reroll", "swim", "fly", "climb"];
export const triggers = ["always", "bloodied", "underwater", "concentrating", "unarmored", "shield",
  "bright", "dim", "darkness", "nearby", "undead", "fiend", "fey", "beast", "dragon", "humanoid", "construct",
  "strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
const ruleMarker = "Encounter rules";
const ref = name => new SourceReference({ category: "variantRule", sourceName: name, sourceId: "rules|" + name });
const signed = n => n >= 0 ? "+" + n : String(n);

export function triggered(key, state) {
  switch (key) {
    case "always": return true;
    case "unarmored": return !state.armor;
    case "nearby": return state.distance <= 10;
    case "concentrating": return state.effects.some(e => e.concentration);
    case "bloodied": case "underwater": case "shield": return !!state[key];
    default: return [state.light, state.target, state.check].includes(key);
  }
}

// Rows are also the explanations shown for disabled effects. Only derived
// modifiers carry this marker, so refreshing never destroys a manual base.
export function evaluate(char) {
  const s = situation(char);
  const rows = [];
  const pb = char.calculateProficiencyBonus();
  const mod = key => char.abilityScores.getModifier(key);
  const add = (source, kind, value, active = true, reason = "", group = "") => {
    rows.push({ source, kind, value, active: !!active, reason: active ? "" : reason, group });
  };
  const feature = (name, ...args) => {
    const f = s.feature(name);
    if (f) add(f.source, ...args);
  };
  addPassives(char, s, feature);
  if (s.fastTravel && !s.feature("Dungeon Delver")) add(ref("Fast travel"), "passivePerception", -5);
  const check = s.roll === "check" || s.roll === "initiative";
  const save = s.roll === "save";
  if (save && s.check === "death" && char.revised) feature("Survivor", "advantage", "Defy Death");
  if (save && s.check === "death") feature("Defy Death", "advantage", "Death saves");
  feature("Constructed Resilience", "advantage", "Poison", save && s.against === "poisoned", "Requires a save against poison");
  feature("Littlest Yeti", "advantage", "Influence yeti", check && s.check === "charisma" && s.influencingYeti, "Requires a Charisma check to influence a yeti");
  feature("Religious Study", "advantage", "Chosen god", check && s.skill === "religion" && s.aboutDeity, "Requires a Religion check about your god");
  feature("Spirit Medium", "advantage", "Spirits", check && ["religion", "arcana"].includes(s.skill) && s.aboutSpirits, "Research spirits or the afterlife");
  if (s.active("Borrowed Eyes")) feature("Borrowed Eyes", "advantage", "Enhanced senses",
    check && ["perception", "investigation"].includes(s.skill), "Requires Perception or Investigation");
  if (!s.active("Suppress Watchers")) feature("Dread Presence", "disadvantage", "Watchers",
    check && ["deception", "performance", "persuasion"].includes(s.skill) && s.watchersVisible || save && s.scrying,
    "Only against Scrying or observers who see your watchers");
  if (s.active("Cloak of Stars")) feature("Cloak of Stars", "incomingDisadvantage", "Attacks");
  const attack = s.roll === "attack";
  const attacks = [["Three Extra Attacks",4],["Extra Attack (3)",4],["Two Extra Attacks",3],
    ["Extra Attack (2)",3],["Extra Attack",2],["Devouring Blade",3],["Thirsting Blade",2]];
  const extra = attacks.filter(([name]) => s.feature(name)).sort((a,b) => b[1] - a[1])[0];
  if (extra) feature(extra[0], "attacksPerAction", extra[1], attack && !s.spellAttack, "Only for a qualifying Attack action");
  if (s.active("Large Form")) {
    feature("Large Form", "speed", 10);
    feature("Large Form", "advantage", "Strength checks", check && s.check === "strength", "Strength checks only");
  }
  if (s.active("Draconic Flight")) feature("Draconic Flight", "fly", "Walking speed");
  if (s.active("Stonecunning")) feature("Stonecunning", "tremorsense", 60, s.touchingStone, "Touch stone to use tremorsense");
  if (s.active("Celestial Revelation")) feature("Celestial Revelation", "damage", pb, attack, "Once on your turn");
  if (char.revised) {
    feature("Remarkable Athlete", "advantage", "initiative or Athletics",
      s.roll === "initiative" || s.roll === "check" && s.check === "strength" && s.athletics, "Requires initiative or Strength (Athletics)");
    feature("Assassinate", "advantage", "initiative or opening attack", s.roll === "initiative" ||
      attack && s.round === 1 && s.targetHasNotActed, "Requires initiative or an opening attack before the target acts");
  } else {
    feature("Assassinate", "advantage", "opening attack", attack && s.targetHasNotActed, "Target must not have acted");
  }
  const superior = !!s.feature("Superior Critical");
  feature(superior ? "Superior Critical" : "Improved Critical", "criticalThreshold", superior ? 18 : 19,
    attack && (!s.spellAttack || !!char.getClassLevel("Warrior Sidekick")), "Requires an eligible attack");
  feature("Witch Sight", "truesight", 30, char.revised, "2024 version only");
  feature("Gift of the Depths", "swim", "Walking speed");
  if (s.effects.some(e => e.concentration && e.extendedFocus))
    feature("Extended Spell", "advantage", "concentration", save && s.check === "constitution" && !!s.concentrationDC, "Requires a concentration save");
  feature("Eldritch Mind", "advantage", "concentration", save && s.check === "constitution" && !!s.concentrationDC, "Requires a concentration save");
  feature("War Caster", "advantage", "concentration", save && s.check === "constitution" && !!s.concentrationDC, "Requires a concentration save");
  feature("Dread Ambusher", "initiative", mod("wisdom"));
  feature("Hare-Trigger", "initiative", pb);
  feature("Integrated Protection", "armorClass", 1);
  if (char.race?.sourceId === "Simic Hybrid|GGR") feature("Carapace", "armorClass", 1, s.kind !== "HA", "Remove heavy armor");
  feature("Tactical Wit", "initiative", mod("intelligence"));
  feature("Rakish Audacity", "initiative", mod("charisma"));
  feature("Indomitable Might", "minimumTotal", char.abilityScores.getTotal("strength"),
    s.check === "strength" && (check || char.revised && save), "Strength check or qualifying save only");
  feature("Luck", "reroll", "Natural 1");
  feature("Reliable Talent", "minimum", 10, s.proficient && s.roll === "check", "Requires a proficient check");
  feature("Feral Instinct", "advantage", "initiative", s.roll === "initiative", "Only on initiative");
  feature("Danger Sense", "advantage", "Dexterity saves",
    save && s.check === "dexterity" && !s.incapable && (char.revised || !(s.has("blinded") || s.has("deafened"))),
    "Requires a Dexterity save and awareness");
  feature("Aura of Protection", "save", Math.max(1, mod("charisma")), !s.incapable, "Incapacitated");
  feature("Aura of Devotion", "conditionImmune", "charmed", !s.incapable, "Incapacitated");
  feature("Aura of Alacrity", "speed", 10, char.revised || !s.incapable, "Requires an active aura");
  if (char.revised) feature("Second-Story Work", "climb", "Walking speed");
  feature("Aquatic Affinity", "swim", "Walking speed");
  if (s.active("Wrath of the Sea")) {
    feature("Wrath of the Sea", "aura", s.feature("Aquatic Affinity") ? 10 : 5);
    feature("Stormborn", "fly", "Walking speed");
    for (const type of ["lightning","cold","thunder"]) feature("Stormborn", "resist", type);
  }
  for (const type of ["bludgeoning","slashing","piercing"]) {
    feature("Avatar of Battle", "resist", type, char.revised || !s.magical, "Nonmagical sources only");
    if (s.active("Starry Form")) feature("Full of Stars", "resist", type);
  }
  feature("Aura of Courage", "conditionImmune", "frightened", !s.incapable, "Incapacitated");
  feature("Aura of Protection", "aura", char.getClassLevel("Paladin") >= 18 ? 30 : 10, !s.incapable, "Incapacitated");
  feature("Roving", "climb", "Walking speed");
  feature("Roving", "swim", "Walking speed");
  feature("Feral Senses", "blindsight", 30, char.revised, "2024 version only");
  feature("Lucky", "reroll", "Natural 1", char.race?.sourceName === "Halfling", "Halfling trait only");
  feature("Gnome Cunning", "advantage", "magical mental saves", save && s.magical && ["intelligence","wisdom","charisma"].includes(s.check), "Requires a mental save against magic");
  feature("Psychic Defenses", "resist", "psychic");
  feature("Psychic Defenses", "advantage", "mental saves", save && ["charmed","frightened"].includes(s.against), "Charm or fear only");
  feature("Spell Resistance", "advantage", "spell saves", save && s.spellSource, "Requires a spell");
  feature("Spell Resistance", "resist", s.damage, s.spellSource, "Requires a spell");
  feature("Otherworldly Glamour", "check", Math.max(1, mod("wisdom")), check && s.check === "charisma", "Charisma checks only");
  feature("Elegant Courtier", "check", mod("wisdom"), s.skill === "persuasion" && s.check === "charisma", "Charisma (Persuasion) only");
  feature("Magic Resistance", "advantage", "magical saves", save && (s.magical || s.spellSource), "Requires a save against magic");
  feature("Leading Evasion", "damage", "None on success, half on failure", save && s.check === "dexterity" && !s.incapable, "Requires an eligible Dexterity save");
  feature("Evasion", "damage", "None on success, half on failure", save && s.check === "dexterity" && (!char.revised || !s.incapable), "Requires an eligible Dexterity save");
  feature("Gnomish Cunning", "advantage", "mental saves", save && ["intelligence", "wisdom", "charisma"].includes(s.check),
    "Requires an Intelligence, Wisdom or Charisma save");
  feature("Fey Ancestry", "advantage", "charm", save && s.against === "charmed", "Requires a save against being charmed");
  feature("Brave", "advantage", "fear", save && s.against === "frightened", "Requires a save against fear");
  feature("Dwarven Resilience", "advantage", "poison", save && s.against === "poisoned", "Requires a save against poison");
  feature("Sunlight Sensitivity", "disadvantage", "sunlight", s.sunlight && (attack || s.sight), "Requires direct sunlight");
  if (s.active("Rage") && s.kind !== "HA") {
    for (const damage of ["bludgeoning", "piercing", "slashing"]) feature("Rage", "resist", damage);
    feature("Rage", "advantage", "Strength", s.check === "strength" && (check || save), "Strength checks and saves only");
    const level = char.getClassLevel("Barbarian");
    feature("Mindless Rage", "conditionImmune", "charmed");
    feature("Mindless Rage", "conditionImmune", "frightened");
    feature("Divine Fury", "dice", "1d6+" + Math.floor(level / 2), attack && !s.spellAttack, "First qualifying hit on your turn");
    const damage = level >= 16 ? 4 : level >= 9 ? 3 : 2;
    const eligible = attack && !s.spellAttack && s.check === "strength" && (char.revised || s.melee);
    feature("Rage", "damage", damage, eligible, "Requires an eligible Strength attack");
    if (char.revised) feature("Frenzy", "dice", damage + "d6", eligible && s.active("Reckless Attack"), "First qualifying hit with Reckless Attack");
  }
  if (s.active("Superior Defense") || s.active("Empty Body")) {
    const name = s.active("Superior Defense") ? "Superior Defense" : "Empty Body";
    feature(name, "resist", s.damage, s.damage !== "force", "Except force damage");
  }
  if (s.active("Trance of Order")) feature("Trance of Order", "minimum", 10);
  if (s.active("Elemental Attunement")) feature("Elemental Attunement", "reach", "+10 feet for unarmed strikes");
  if (s.active("Vow of Enmity")) feature("Vow of Enmity", "advantage", "marked target", attack && s.markedTarget, "Only against the chosen target");
  if (s.active("Peerless Athlete")) feature("Peerless Athlete", "advantage", "Athletics", check && s.athletics, "Requires Athletics");
  if (s.active("Dragon Wings")) feature("Dragon Wings", "fly", char.revised ? 60 : "Walking speed");
  if (s.active("Giant's Might")) {
    feature("Giant's Might", "advantage", "Strength", s.check === "strength" && (check || save), "Strength checks and saves only");
    const level = char.getClassLevel("Fighter");
    feature("Giant's Might", "dice", level >= 18 ? "1d10" : level >= 10 ? "1d8" : "1d6", attack && !s.spellAttack, "Once per turn on an eligible hit");
  }
  if (s.active("Psychic Veil")) feature("Psychic Veil", "advantage", "unseen attack", attack && s.unseen, "Requires unseen attack");
  if (s.active("Corona of Light")) feature("Corona of Light", "aura", "60 feet of bright light");
  feature("Radiant Soul", "resist", "radiant", char.getClassLevel("Warlock") >= 6, "Celestial patron only");
  feature("Thought Shield", "resist", "psychic");
  feature("Inured to Undeath", "resist", "necrotic");
  feature("Divine Health", "conditionImmune", "disease");
  feature("Aura of Warding", "resist", s.damage, char.revised && ["necrotic","psychic","radiant"].includes(s.damage) && !s.incapable, "2024 aura requires matching damage and an active aura");
  if (s.active("Reckless Attack")) feature("Reckless Attack", "advantage", "Strength attack",
    attack && s.check === "strength" && (char.revised || s.melee), "Requires an eligible Strength attack");
  if (s.active("Innate Sorcery")) {
    feature("Innate Sorcery", "spellDC", 1);
    feature("Innate Sorcery", "advantage", "Sorcerer spell attack", attack && s.spellAttack && s.spellBook === "Sorcerer", "Requires a Sorcerer spell attack");
  }
  if (s.form) {
    const origin = ref(s.polymorphed ? "Polymorph" : "Wild Shape");
    add(origin, "form", s.form.name);
    add(origin, "size", s.form.size);
    if (!char.revised || s.polymorphed) add(origin, "creatureType", s.form.type || "beast");
    for (const sense of s.form.senses || []) add(origin, "sense", sense);
    for (const key of ["resist", "immune", "vulnerable", "conditionImmune"]) {
      for (const value of s.form[key] || []) add(origin, key, value);
    }
    for (const [mode, value] of Object.entries(s.form.speed)) if (mode !== "walk") add(origin, mode, value.number ?? value);
  }
  if (s.form || char.sidekick) {
    const origin = s.form ? ref(s.polymorphed ? "Polymorph" : "Wild Shape") : char.race;
    const block = s.form || sidekickBlock(char.sidekick);
    for (const row of creatureRollTraits(block.traits,s)) add(origin,row.kind,row.name,row.active,row.reason);
    for (const kind of ["resist","immune","vulnerable"]) {
      if (conditionalDefense(block,kind,s.damage,s)) add(origin,kind,s.damage);
    }
  }
  if (s.active("Shell Defense")) add(ref("Shell Defense"),"armorClass",4);
  if (s.effects.some(e => e.shell)) {
    if (save && ["strength","constitution"].includes(s.check)) add(ref("Shell Defense"),"advantage",s.check);
    if (save && s.check === "dexterity") add(ref("Shell Defense"),"disadvantage",s.check);
  }
  if (s.active("Squirming Dodge") && save) add(ref("Squirming Dodge"),"advantage","saves");
  if (s.effects.some(e => e.taunted) && attack) add(ref("Taunt"),"disadvantage","attack");
  const fractal = s.effects.find(e => e.fractal)?.fractal;
  if (fractal) {
    add(ref("Fractal size"),"size",fractal);
    if (fractal === "T" ? attack || s.check === "dexterity" : ["M","L","H"].includes(fractal) && !attack && s.check === "strength")
      add(ref("Fractal size"),"advantage",s.roll);
  }
  if (s.active("Wild Shape") && char.revised) feature("Circle Forms", "minimumAC", 13 + mod("wisdom"));
  const marked = s.active("Hunter's Mark") || s.active("external|Hunter's Mark");
  feature("Precise Hunter", "advantage", "marked target", marked && attack && s.markedTarget, "Requires Hunter's Mark on this target");
  if (marked) add(s.feature("Favored Enemy")?.source || ref("Hunter's Mark"), "dice", s.feature("Foe Slayer") && char.revised ? "1d10" : "1d6", attack && s.markedTarget, "Marked target only");
  for (const [name,kind,value] of [
    ["Shield","armorClass",5],["Fly","fly",60],["Darkvision","darkvision",char.revised ? 150 : 60],
    ["Spider Climb","climb","Walking speed"],["Water Breathing","breathing","Underwater"],
    ["See Invisibility","sight","Invisible creatures"],["True Seeing","truesight",120],
    ["Freedom of Movement","movement","Ignore nonmagical difficult terrain"],
    ["Protection from Poison","resist","poison"],["Stoneskin","resist","bludgeoning"],
    ["Stoneskin","resist","slashing"],["Stoneskin","resist","piercing"],
    ["Mind Blank","immune","psychic"],["Heroism","conditionImmune","frightened"],
    ["Barkskin","minimumAC",char.revised ? 17 : 16],
  ]) {
    if (s.active(name)) add(ref(name), kind, value, name !== "Stoneskin" || char.revised || !s.magical, "Nonmagical damage only");
  }
  if (s.active("Blur")) add(ref("Blur"), "incoming attacks", "Disadvantage if the attacker relies on sight");
  if (s.active("Invisibility") || s.active("Greater Invisibility")) add(ref("Invisibility"), "advantage", "unseen attack", attack && s.unseen, "Requires an unseen attack");
  if (s.active("Bane")) add(ref("Bane"), "dice", "−1d4", save || attack, "Attacks and saves only");
  for (const effect of s.effects) {
    const { key, choice } = effect;
    if (key === "Guidance") add(ref(key), "dice", "1d4", check && (!choice || s.skill === choice), choice ? "Only " + choice : "Ability checks only");
    if (key === "Resistance") {
      if (effect.source === "XPHB") add(ref(key), "damageReduction", "1d4", choice === s.damage && s.resistanceTurn !== s.turn, "Once per turn against " + choice);
      else add(ref(key), "dice", "1d4", save, "Saving throws only");
    }
    if (key === "Protection from Energy" && choice) add(ref(key), "resist", choice);
    if (key === "Enhance Ability") add(ref(key), "advantage", choice, check && choice === s.check, "Checks using " + choice);
    if (key === "Blade Ward" && effect.source === "XPHB") add(ref(key), "incoming attacks", "Subtract 1d4");
  }
  if (s.active("Bless")) add(ref("Bless"), "dice", "1d4", save || attack, "Attacks and saves only");
  for (const effect of s.effects) if (effect.maneuverAC) feature(effect.key, "armorClass", effect.maneuverAC);
  if (s.active("Shield of Faith")) add(ref("Shield of Faith"), "armorClass", 2);
  if (s.active("Haste")) {
    add(ref("Haste"), "armorClass", 2);
    add(ref("Haste"), "advantage", "Dexterity saves", save && s.check === "dexterity", "Dexterity saves only");
  }
  if (s.active("Mage Armor")) add(ref("Mage Armor"), "baseAC", "13 + Dexterity modifier",
    char.armorClass.modifiers.some(m => m.sources[0]?.sourceId === "Mage Armor|spell"), "Another base AC formula applies");
  if (s.active("Longstrider")) add(ref("Longstrider"), "speed", 10);
  for (const { key, value, source } of s.polymorphed ? [] : char.traitGrants) {
    const restrictedMovement = ["MA","HA"].includes(s.kind) &&
      (key === "fly" && /Aarakocra|Fairy/.test(source.sourceName) || key === "climb" && source.sourceId === "Ixalan|PSX");
    const changed = s.form && (["size","fly","swim","climb","burrow","darkvision","tremorsense","blindsight","truesight"].includes(key) ||
      key === "creatureType" && !char.revised || char.revised && key !== "creatureType" && ["race","subrace"].includes(source.category));
    if (key === "advantage" && typeof value === "string") {
      add(source, key, value, save && s.against === value, "Requires a save against " + value);
      continue;
    }
    add(source, key, value, !restrictedMovement && !changed, changed ? "Replaced by beast form" : "Remove medium or heavy armor");
  }
  for (const effect of s.effects) {
    if (!effect.potion) continue;
    const { resistance, benefit } = effect.potion;
    const source = SourceReference.item(effect.name, effect.source);
    if (resistance || benefit === "allResistance") add(source, "resist", resistance || s.damage);
    if (["climb","fly"].includes(benefit)) add(source, benefit, "Walking speed");
    if (benefit === "waterBreathing") add(source, benefit, true);
  }
  for (const e of char.equipment) {
    const item = e.item;
    if (isPotion(item)) continue;
    const enabled = (!s.form || e.wornInForm && !s.polymorphed) && e.equipped && e.quantity > 0 && (!item.reqAttune || e.attuned);
    const reason = s.form && !e.wornInForm ? "Merged into form" : !e.equipped ? "Not equipped" : "Requires attunement";
    const source = SourceReference.item(item.name, item.source);
    if (item.infusion === "Helm of Awareness" || item.source === "EFA" && item.name === "Helm of Awareness") {
      add(source, "advantage", "initiative", enabled && s.roll === "initiative", enabled ? "Only on initiative" : reason);
    }
    if (save && s.check === "death") {
      if (item.name === "Ioun Stone of Vitality") add(source, "save", 1, enabled, reason);
      if (item.name === "Powered Armor") add(source, "advantage", "Death saves", enabled, reason);
    }
    for (const [key, kind] of [["bonusAc", "armorClass"], ["bonusSavingThrow", "save"], ["bonusAbilityCheck", "check"], ["bonusSpellSaveDc", "spellDC"], ["bonusSpellAttack", "spellAttack"]]) {
      if (Number(item[key])) add(source, kind, Number(item[key]), enabled, reason, item.name + "|" + kind);
    }
    for (const [mode, speeds] of Object.entries(item.modifySpeed || {})) {
      for (const [kind, value] of Object.entries(speeds)) {
        if (mode === "static" && kind === "walk") add(source, "minimumSpeed", value, enabled, reason);
        else if (mode === "bonus" && kind === "*") add(source, "speed", value, enabled, reason, item.name);
        else if (mode === "multiply") add(source, "multiply " + kind, value, false, "Activate per item text");
        else add(source, kind, value === "walk" ? "Walking speed" : value, enabled, reason);
      }
    }
    for (const key of ["resist", "immune", "vulnerable", "conditionImmune"]) {
      for (const value of [item[key]].flat()) if (typeof value === "string") add(source, key, value, enabled, reason);
    }
  }
  for (const effect of [...s.overrides, ...s.effects.filter(e => e.kind)]) {
    const value = effect.scale === "pb" ? pb : effect.scale === "level" ? char.getTotalLevel()
      : Object.hasOwn(char.abilityScores.scores, effect.scale) ? mod(effect.scale) : effect.value;
    const origin = ref(effect.name);
    if (effect.ruleId) origin.sourceId = "catalog|" + effect.ruleId;
    const blocked = effect.ruleId && char.encounter.rulings?.find(r => r.id === effect.ruleId)?.reason;
    add(origin, effect.kind, value, !blocked && triggered(effect.trigger, s), blocked || "Requires " + effect.trigger, origin.sourceId + "|" + effect.kind);
  }
  for (const condition of char.conditions) {
    if (s.immunities.has(condition)) add(ref("Condition immunity"), "suppressed", condition);
  }
  if (s.has("invisible") && attack) add(ref("Invisible"), "advantage", "attacks", s.unseen, "Target can see you");
  if (s.has("petrified")) add(ref("Petrified"), "resist", s.damage);
  const automaticFailure = save && ["strength","dexterity"].includes(s.check) &&
    ["unconscious","petrified","paralyzed","stunned"].some(s.has) ||
    check && s.sight && s.has("blinded");
  if (automaticFailure) add(ref("Condition"), "automaticFailure", s.roll);
  if (s.exhaustion.halfHP) add(ref("Exhaustion"), "maximumHP", Math.floor(char.maxHitPoints / 2));
  if (char.exhaustion >= 6) add(ref("Exhaustion"), "condition", "Dead");
  if (s.stopped) add(ref("Movement restricted"), "stop", 0);
  if (s.exhaustion.speedLoss) add(ref("Exhaustion"), "speed", -s.exhaustion.speedLoss);
  if (s.exhaustion.penalty) add(ref("Exhaustion"), "d20", -s.exhaustion.penalty);
  if (s.exhaustion.checkDisadvantage && check || s.exhaustion.saveDisadvantage && (attack || save)) add(ref("Exhaustion"), "disadvantage", s.roll);
  if ((s.has("poisoned") || s.has("frightened") && s.sourceVisible) && (attack || check)) add(ref("Condition"), "disadvantage", s.roll);
  if (attack && ["prone", "restrained", "blinded"].some(s.has)) add(ref("Condition"), "disadvantage", "attacks");
  if (save && s.check === "dexterity" && s.has("restrained")) add(ref("Restrained"), "disadvantage", "Dexterity save");
  if (s.sight && check && s.light === "dim") add(ref("Dim light"), "disadvantage", "sight");
  if (s.advantage) add(ref("External advantage"), "advantage", s.roll);
  if (s.disadvantage) add(ref("External disadvantage"), "disadvantage", s.roll);
  // Resolve each non-stacking family in one pass, retaining inactive sources for the UI.
  const strongest = new Map();
  for (const row of rows) {
    if (!row.active || !row.group) continue;
    const prior = strongest.get(row.group);
    if (!prior) {
      strongest.set(row.group, row);
      continue;
    }
    const replace = Number(row.value) > Number(prior.value);
    Object.assign(replace ? prior : row, { active: false, reason: "Same effect already applied" });
    if (replace) strongest.set(row.group, row);
  }
  const has = (kind, value) => rows.some(r => r.active && r.kind === kind && (value === undefined || r.value === value));
  const sum = kind => rows.reduce((total, r) => total + (r.active && r.kind === kind ? Number(r.value) : 0), 0);
  const advantage = has("advantage"), disadvantage = has("disadvantage");
  const rollMode = automaticFailure ? "Automatic failure" : advantage === disadvantage ? "Normal" : advantage ? "Advantage" : "Disadvantage";
  feature("Sneak Attack", "dice", Math.ceil(char.getClassLevel("Rogue") / 2) + "d6",
    attack && s.eligibleAttack && !s.incapable && (rollMode === "Advantage" || s.adjacentAlly && rollMode !== "Disadvantage") && !!char.resources["Sneak Attack"]?.currentUses,
    "Needs an eligible attack, advantage or a nearby ally without disadvantage, and an unused turn");
  const immune = has("immune", s.damage);
  const resist = has("resist", s.damage) || s.has("petrified");
  const vulnerable = has("vulnerable", s.damage);
  const minimum = Math.max(1, ...rows.filter(r => r.active && r.kind === "minimum").map(r => r.value));
  const maximum = Math.min(20, ...rows.filter(r => r.active && r.kind === "maximum").map(r => r.value));
  return { rows, rollMode, immune, resist, vulnerable, bonus: signed((s.roll === "initiative" ? sum("check") : sum(s.roll)) + sum("d20")), minimum, maximum,
    damage: immune ? "Immune" : resist === vulnerable ? "Normal" : resist ? "Resistant" : "Vulnerable",
    spellDC: sum("spellDC"), spellAttack: sum("spellAttack"), effectiveHP: hitPointLimit(char) };
}

// A fixed speed and a grant tied to walking can coexist. Use the fastest
// active grant for each mode and retain the sources of ties.
export function movementSpeeds(char, rows = evaluate(char).rows) {
  const walk = char.calculateSpeed();
  const sources = char.speed.getAllSources();
  if (!char.speed.baseSource && char.race) sources.unshift(char.race);
  const speeds = [{ mode: "walk", feet: walk, sources }];
  for (const mode of ["fly", "swim", "climb", "burrow"]) {
    let feet = 0;
    const grants = [];
    for (const row of rows) {
      if (!row.active || row.kind !== mode) continue;
      const value = row.value === "Walking speed" ? walk : Number(row.value);
      if (!Number.isFinite(value) || value <= 0 || value < feet) continue;
      if (value > feet) grants.length = 0;
      feet = value;
      grants.push(row.source);
    }
    if (feet) speeds.push({ mode, feet, sources: grants });
  }
  return speeds.map(({ mode, feet, sources }) => ({
    mode, feet, sources: [...new Set(sources.map(source => source?.sourceName).filter(Boolean))],
  }));
}

export function clearDerived(char) {
  for (const key of ["armorClass", "speed", "initiative"]) {
    char[key].modifiers = char[key].modifiers.filter(m => !m.conditions.includes(ruleMarker));
  }
}

export function applyModifiers(char) {
  clearDerived(char);
  const s = situation(char);
  const apply = (kind, value, source) => char[kind].add(new TracedModifier({ value }).addSource(source).addCondition(ruleMarker));
  if (s.form) {
    const source = SourceReference.race(s.form.name, s.form.source);
    const dex = Math.floor((s.form.dexterity - 10) / 2);
    let ac = s.form.ac;
    if (s.armor) ac = s.armor.ac + (s.kind === "HA" ? 0 : s.kind === "MA" ? Math.min(2, dex) : dex) + Number(!!s.feature("Defense"));
    else if (s.active("Mage Armor")) ac = Math.max(ac, 13 + dex);
    if (char.revised && s.feature("Circle Forms")) ac = Math.max(ac, 13 + char.abilityScores.getModifier("wisdom"));
    if (s.shield) ac += 2;
    apply("armorClass", ac - char.armorClass.calculate(), source);
    apply("speed", (s.form.speed.walk ?? 0) - char.speed.calculate(), source);
    apply("initiative", Math.floor((s.form.dexterity - 10) / 2) - (s.polymorphed ? char.initiative.calculate() : char.abilityScores.getModifier("dexterity")), source);
  }
  const { rows } = evaluate(char);
  // Keep a manually adjusted sheet value and replace only our previous bonus.
  const adjustment = kind => rows.reduce((n, r) => n + (r.kind === kind && r.active ? r.value : 0), 0);
  const perception = adjustment("passivePerception");
  char.passivePerception += perception - (char.encounter.passiveBonus ?? 0);
  char.encounter.passiveBonus = perception;
  char.passiveInvestigation = 10 + char.skillModifier("investigation", "intelligence") + adjustment("passiveInvestigation");
  for (const row of rows) {
    if (row.active && row.kind === "minimumSpeed" && char.speed.calculate() < row.value)
      apply("speed", row.value - char.speed.calculate(), row.source);
    if (row.active && ["armorClass", "speed", "initiative"].includes(row.kind)) apply(row.kind, row.value, row.source);
  }
  if (s.active("Barkskin")) {
    const ac = char.revised ? 17 : 16;
    if (char.armorClass.calculate() < ac) apply("armorClass", ac - char.armorClass.calculate(), ref("Barkskin"));
  }
  if (s.active("Haste")) apply("speed", char.speed.calculate(), ref("Haste"));
  if (s.exhaustion.halfSpeed) apply("speed", -Math.ceil(char.speed.calculate() / 2), ref("Exhaustion"));
  if (s.stopped || char.speed.calculate() < 0) apply("speed", -char.speed.calculate(), ref("Movement restricted"));
}

export function breakdown(char) {
  const rows = [];
  for (const key of ["armorClass", "speed", "initiative", "proficiencyBonus"]) {
    const stat = char[key];
    rows.push({ name: key, total: stat.calculate(), entries: stat.getModifierBreakdown() });
  }
  for (const [ability, stat] of Object.entries(char.abilityScores.tracedScores)) {
    rows.push({ name: ability, total: stat.calculate(), entries: stat.getModifierBreakdown() });
  }
  const passives = evaluate(char).rows;
  for (const key of ["passivePerception", "passiveInvestigation"]) {
    const total = char[key];
    const modifiers = passives.filter(r => r.kind === key && r.active).map(r => ({ value: r.value, sources: [r.source] }));
    const adjustment = char.encounter.sheetEdits?.stats?.[key];
    if (adjustment) modifiers.push({ value: adjustment, sources: [ref("Sheet adjustment")] });
    const base = total - modifiers.reduce((n, r) => n + r.value, 0);
    rows.push({ name: key, total, entries: [{ value: base, sources: [ref("Base and skill")] }, ...modifiers] });
  }
  const bonuses = char.traitGrants.filter(t => t.key === "hp").map(t => ({ value: t.value, sources: [t.source] }));
  const adjustment = char.encounter.sheetEdits?.stats?.maxHitPoints;
  if (adjustment) bonuses.push({ value: adjustment, sources: [ref("Sheet adjustment")] });
  const hp = char.maxHitPoints - bonuses.reduce((sum, t) => sum + t.value, 0);
  const origins = char.classes.map(c => c.source);
  if (char.sidekick) origins.unshift(char.race);
  rows.push({ name: "maximum HP", total: char.maxHitPoints,
    entries: [{ value: hp, sources: [...origins, ref("Constitution")] }, ...bonuses] });
  for (const [ability, proficient] of Object.entries(char.proficiencies.savingThrows)) {
    const base = char.abilityScores.getModifier(ability);
    const entries = [{ value: base, sources: [ref(ability)] }];
    const bonus = proficient ? char.calculateProficiencyBonus() : 0;
    if (proficient) entries.push({ value: bonus, sources: [char.proficiencies.saveSources[ability] || ref("Sheet proficiency")] });
    const adjustment = char.saveBonus(ability) - bonus;
    if (adjustment) entries.push({ value: adjustment, sources: [char.race] });
    rows.push({ name: ability + " save", total: base + bonus + adjustment, entries });
  }
  return rows;
}
