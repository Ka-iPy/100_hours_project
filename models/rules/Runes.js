import { completedBuild } from "./AdvancementLimits.js";
import { abilityName, spellReference } from "./AdditionalSpells.js";
import { invalid } from "./ConditionEngine.js";
import { grantSpell } from "./GrantedSpells.js";
import { selectionId } from "../../utils/featureSelectability.js";

const runeShaper = "Rune Shaper|BGG";
const abilityLabel = "Spellcasting Ability";
const runeLabel = "Rune Magic";

export function runeCatalog(loader) {
  const feat = loader.getFeat("Rune Shaper", "BGG");
  const table = feat.entries.flatMap(e => e.items || []).find(e => e.name === runeLabel)?.entries.find(e => e.type === "table");
  return (table?.rows || []).map(([name, tag]) => {
    const ref = tag.match(/\{@spell ([^}]+)\}/i)?.[1];
    const { spell } = spellReference(loader, ref);
    return { name, spell, description: spell.name, source: spell.source };
  });
}

export function chooseRunes(resolver, source, previous) {
  const { character: char, loader } = resolver;
  const previousSource = previous?.feats.find(f => f.source?.sourceId === runeShaper)?.source;
  const base = completedBuild(previous);
  const existing = label => previousSource && (base?.picks || previous.featureSelections)[selectionId(previousSource, label)];
  const ability = existing(abilityLabel)?.[0];
  const known = existing(runeLabel);
  let casting;
  resolver.choose(source, abilityLabel, 1, ability ? [ability] : ["int", "wis", "cha"], key => { casting = abilityName(key); });
  const grant = (spell, rune) => grantSpell(char, source, spell, casting, {
    pool: "Rune Shaper · " + (rune ? rune + " Rune" : "Comprehend Languages"),
    uses: 1, recharge: "longRest", slots: true, pendingAbility: !casting, rune,
  });
  grant(loader.getSpell("Comprehend Languages", "PHB"));
  const picks = [];
  resolver.choose(source, runeLabel, Math.floor(char.calculateProficiencyBonus() / 2), runeCatalog(loader),
    option => picks.push(option));
  if (known && picks.length && base) {
    const lost = known.filter(rune => !picks.some(p => p.name === rune));
    if (lost.length > char.getTotalLevel() - base.levelOrder.length) {
      const reason = "Rune Shaper can replace one known rune per new character level.";
      if (!resolver.preview) invalid(reason);
      char.ruleWarnings.push({ reason });
      return;
    }
  }
  for (const { spell, name } of picks) grant(spell, name);
  if (!previousSource) (char.encounter.restChoices ??= {}).runes = true;
}

function carried(items, name) {
  return items.some(e => e.quantity > 0 && (e.runes?.includes(name) || e.storage?.some(s => carried(s.items, name))));
}

export function hasRune(char, rune) {
  return !rune || carried(char.equipment, rune);
}

export function runeOptions(char) {
  const feat = char.feats.find(f => f.source?.sourceId === runeShaper && f.isActive());
  if (!feat) return;
  const runes = (char.spellbooks["Rune Shaper"]?.known || []).filter(s => s.grant?.rune).map(s => ({
    name: s.grant.rune, spell: s.name, active: hasRune(char, s.grant.rune),
  }));
  const items = char.equipment.flatMap(({ item, quantity }, index) => {
    const mundane = item.nonmagical || (!item.rarity || item.rarity === "none") &&
      !item.reqAttune && !item.attachedSpells && !item.wondrous && !item.bonusWeapon && !item.bonusAc;
    return mundane && quantity === 1 ? [{ index, name: item.name }] : [];
  });
  return { runes, items, allowed: !!char.encounter.restChoices?.runes };
}

export function inscribeRunes(char, choices) {
  const options = runeOptions(char);
  if (!options?.allowed || !Array.isArray(choices) || !choices.length || choices.length > options.runes.length ||
      choices.some(c => !options.items.some(i => i.index === c?.index) || !options.runes.some(r => r.name === c?.rune)) ||
      new Set(choices.map(c => c.rune)).size !== choices.length) invalid("Choose each known rune once and a nonmagical object for it after a long rest.");
  for (const { rune, index } of choices) (char.equipment[index].runes ??= []).push(rune);
  char.encounter.restChoices.runes = false;
}

export function fadeRunes(char) {
  function clear(items) {
    for (const e of items) {
      delete e.runes;
      for (const s of e.storage || []) clear(s.items);
    }
  }
  clear(char.equipment);
  clear(char.encounter.ground || []);
  if (char.feats.some(f => f.source?.sourceId === runeShaper)) (char.encounter.restChoices ??= {}).runes = true;
}
