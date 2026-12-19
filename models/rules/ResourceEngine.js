import { SourceReference, TracedResource } from "../TracedModifier.js";
import { bounded, invalid } from "./ConditionEngine.js";
import { craftedItems } from "./EquipmentLocations.js";
import { revisedClass } from "./Progression.js";
import { optionPool } from "./CharacterOptions.js";
import { signatureName } from "./WizardSpells.js";
import { grantPools } from "./GrantedSpells.js";
import { subclassPool } from "./classes/subclasses.js";
import { pools } from "./classes/resources.js";

const costs = [0, 2, 3, 5, 6, 7];
const minimumLevels = [0, 2, 3, 5, 7, 9];

export function syncResources(char, loader) {
  const previous = char.resources;
  const resources = {};
  function register(name, maximum, recharge, feature, partial, detail) {
    if (!feature || maximum == null || !feature.isActive()) return;
    const max = maximum === "Unlimited" ? null : Number(maximum);
    if (max !== null && (!Number.isInteger(max) || max <= 0)) return;
    const prior = previous[name];
    const spent = prior && prior.currentUses != null ? prior.calculateMax() - prior.currentUses : 0;
    const resource = new TracedResource({ name, maxUses: max, rechargeType: recharge,
      currentUses: max == null ? null : Math.max(0, max - spent), partial, detail, managed: true });
    resources[name] = resource.addSource(feature.source);
  }
  for (const cls of char.classes) {
    const data = loader.getClass(cls.className, cls.classSource);
    const level = cls.level;
    const table = label => {
      const group = data?.classTableGroups?.find(g => g.colLabels?.includes(label));
      return group?.rows?.[level - 1]?.[group.colLabels.indexOf(label)];
    };
    const add = (name, maximum, recharge = "longRest", grant = name, partial = 0, detail = "", at) => {
      const feature = cls.features.find(f => f.name === grant && (!at || f.source.level === at));
      if (resources[name] && feature) name += " (" + cls.className + ")";
      register(name, maximum, recharge, feature, partial, detail);
    };
    pools[cls.className]?.({ cls, table, add, level, revised: revisedClass(cls.classSource),
      mod: ability => char.abilityScores.getModifier(ability) });
  }
  const pb = char.calculateProficiencyBonus();
  for (const f of char.features) {
    if (!f.source) continue;
    if (char.sidekick && f.name.startsWith("Creature · ")) {
      const limit = f.effects.find(e => e.type === "creaturePower");
      if (limit) register(f.name, limit.uses, limit.rest, f, 0, limit.die ? "Recharge d6 · " + limit.die + "+" : "");
    }
    optionPool(char, f, register);
    if (!resources[f.name]) subclassPool(char, f, register);
    const feat = f.source.category === "feat";
    const revised = f.source.sourceId?.endsWith("|XPHB");
    if (revised) {
      if (f.name === "Celestial Revelation" && char.getTotalLevel() >= 3 ||
          ["Large Form", "Draconic Flight"].includes(f.name) && char.getTotalLevel() >= 5 ||
          ["Persistent Rage","Know Your Enemy","Unbreakable Majesty","Zealous Presence","Rage of the Gods","Beguiling Magic",
           "Mantle of Majesty","Undying Sentinel","Holy Nimbus","Living Legend","Avenging Angel","Spell Thief","Telekinetic Master"].includes(f.name))
        register(f.name, 1, "longRest", f);
      if (f.name === "Warrior of the Gods") register(f.name, 4 + [6,12,17].filter(n => char.getClassLevel("Barbarian") >= n).length, "longRest", f, 0, "d12");
      if (f.name === "Stonecunning") register(f.name, pb, "longRest", f);
      if (["Moonlight Step","Cosmic Omen","Star Map","Dread Ambusher"].includes(f.name))
        register(f.name, Math.max(1, char.abilityScores.getModifier("wisdom")), "longRest", f);
      if (f.name === "Glorious Defense") register(f.name, Math.max(1, char.abilityScores.getModifier("charisma")), "longRest", f);
    }
    if (["Warding Flare", "War Priest"].includes(f.name)) {
      const short = revised && (f.name === "War Priest" || char.getFeature("Improved Warding Flare"));
      register(f.name, Math.max(1, char.abilityScores.getModifier("wisdom")), short ? "shortRest" : "longRest", f);
    }
    if (f.name === "Arcane Shot" && f.source.category === "subclass") register(f.name, 2, "shortRest", f);
    if (f.source.sourceId.endsWith("|TCE") && ["Tireless","Nature's Veil","Favored Foe"].includes(f.name))
      register(f.name, pb, "longRest", f);
    if (feat && f.name === "Metamagic Adept")
      register("Sorcery Points (Metamagic Adept)", 2, "longRest", f, 0, "Metamagic only");
    if (feat && f.name === "Martial Adept" || f.name === "Superior Technique" && f.selectedOption?.source === "TCE")
      register("Superiority Dice (" + f.name + ")", 1, "shortRest", f, 0, "d6");
    if (feat && f.name === "Lucky") register("Luck Points", char.revised ? pb : 3, "longRest", f);
    if (feat && f.name.startsWith("Magic Initiate")) register(f.name, 1, "longRest", f);
    if (f.name === "Adrenaline Rush") register(f.name, pb, char.revised ? "shortRest" : "longRest", f);
    if (f.name === "Healing Hands" || f.name === "Relentless Endurance") register(f.name, 1, "longRest", f);
    if (f.name === "Giant Ancestry") register(f.name, pb, "longRest", f);
    if (f.name === "Breath Weapon") register(f.name, char.revised ? pb : 1, char.revised ? "longRest" : "shortRest", f);
    if (f.name === "Stone's Endurance") register(f.name, f.source.sourceId.endsWith("|MPMM") ? pb : 1,
      f.source.sourceId.endsWith("|MPMM") ? "longRest" : "shortRest", f);
    if (f.name === "Portent") register(f.name, char.getFeature("Greater Portent") ? 3 : 2, "longRest", f);
    if (f.name === "Psionic Power") {
      const level = char.getClassLevel(f.source.sourceId.split("|")[1]);
      const size = level >= 17 ? 12 : level >= 11 ? 10 : level >= 5 ? 8 : 6;
      register("Psionic Energy Dice", revised ? 4 + 2 * Math.floor((level - 1) / 4) : 2 * pb, "longRest", f, revised ? 1 : 0, "d" + size);
    }
  }
  grantPools(char, register);
  for (const spell of char.spellbooks.Wizard?.known || []) {
    if (spell.signature) register(signatureName(spell.name), 1, "shortRest", char.getFeature("Signature Spells"));
  }
  for (const rule of char.encounter.rulings || []) {
    if (!rule.maximum) continue;
    const key = "catalog|" + rule.id;
    const source = new SourceReference({ category: "variantRule", sourceId: key, sourceName: rule.title });
    const prev = previous[key];
    const spent = prev ? prev.calculateMax() - prev.currentUses : rule.spent || 0;
    if (rule.reason) { rule.spent = spent; continue; }
    delete rule.spent;
    resources[key] = new TracedResource({ name: key, detail: rule.title, maxUses: rule.maximum, managed: true,
      currentUses: Math.max(0, rule.maximum - spent), rechargeType: rule.recharge }).addSource(source);
  }
  for (const [key, value] of Object.entries(previous)) {
    if (!value.managed && !resources[key]) resources[key] = value;
  }
  const infusions = resources["Infused Items"];
  if (infusions && char.encounter.artificeSerial) {
    infusions.currentUses = Math.max(0, infusions.calculateMax() - craftedItems(char).length);
    infusions.rechargeType = "equipment";
    infusions.detail = "Remaining capacity";
  }
  char.resources = resources;
}

export function spend(char, name, amount = 1) {
  bounded(amount, -1000, 1000);
  if (!Object.hasOwn(char.resources, name)) invalid("Unknown resource");
  const pool = char.resources[name];
  if (pool.rechargeType === "equipment") invalid("This capacity depends on your active items.");
  if (pool.currentUses === null) return;
  const next = pool.currentUses - amount;
  if (next < 0 || next > pool.calculateMax()) invalid("Resource limit exceeded");
  pool.currentUses = next;
}

export function recharge(char, event) {
  for (const resource of Object.values(char.resources)) {
    if (resource.currentUses === null) continue;
    const max = resource.calculateMax();
    if (event === resource.rechargeType ||
        (event === "longRest" && ["shortRest", "turn", "round"].includes(resource.rechargeType)) ||
        (event === "shortRest" && ["turn", "round"].includes(resource.rechargeType))) resource.currentUses = max;
    else if (event === "shortRest" && resource.partial) resource.currentUses = Math.min(max, resource.currentUses + resource.partial);
  }
}

export function convertSlot(char, level, create) {
  bounded(level, 1, create ? 5 : 9);
  const book = char.spellbooks[char.spellbooks.Sorcerer?.sharedSlots || "Sorcerer"];
  if (!book || !char.resources["Sorcery Points"]) invalid("Font of Magic is required");
  const slot = book.slots.slots[level];
  if (create) {
    if (char.revised && minimumLevels[level] > char.getClassLevel("Sorcerer")) invalid("Sorcerer level too low");
    spend(char, "Sorcery Points", costs[level]);
    slot.max++;
    slot.temporary = (slot.temporary || 0) + 1;
  } else {
    if (book.slots.getAvailable(level) < 1) invalid("No available spell slot");
    spend(char, "Sorcery Points", -level);
    book.slots.use(level);
  }
}

export function exchangeResource(char, action) {
  const { name, level } = action;
  if (!char.revised) invalid("Requires revised rules");
  const cls = name === "Bardic Inspiration" ? "Bard" : "Druid";
  const book = char.spellbooks[char.spellbooks[cls]?.sharedSlots || cls];
  if (!book) invalid("No eligible spellbook");
  const slots = book.slots;
  if (name === "Wild Resurgence" || name === "Nature Magician") {
    const amount = bounded(action.amount, 1, name === "Wild Resurgence" ? 1 : 4);
    const slot = slots.slots[name === "Wild Resurgence" ? 1 : amount * 2];
    if (!(char.resources[name]?.currentUses > 0)) invalid("Conversion unavailable");
    spend(char, "Wild Shape", amount);
    spend(char, name);
    slot.max++;
    slot.temporary = (slot.temporary || 0) + 1;
    return;
  }
  if (name === "Wild Shape") {
    if (!char.getFeature("Wild Resurgence") || char.resources[name]?.currentUses !== 0 ||
        char.encounter.resurgenceTurn === char.encounter.turn) invalid("Wild Resurgence unavailable");
  } else if (name !== "Bardic Inspiration" || !char.getFeature("Font of Inspiration")) invalid("Unknown conversion");
  if (slots.getAvailable(bounded(level, 1, 9)) < 1) invalid("No spell slot available");
  spend(char, name, -1);
  slots.use(level);
  if (name === "Wild Shape") char.encounter.resurgenceTurn = char.encounter.turn;
}
