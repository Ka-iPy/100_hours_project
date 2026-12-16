import { invalid } from "./ConditionEngine.js";
import { creatures } from "./Creatures.js";
import { selectionId } from "../../utils/featureSelectability.js";

export const knownForms = "Known Beast Forms";
const elementals = ["Air Elemental", "Earth Elemental", "Fire Elemental", "Water Elemental"];

export function formOptions(char) {
  const level = char.getClassLevel("Druid");
  if (level < 2 || !char.getFeature("Wild Shape")) return null;
  const moon = char.getFeature("Circle Forms");
  const limit = moon ? Math.max(1, Math.floor(level / 3)) : level >= 8 ? 1 : level >= 4 ? .5 : .25;
  const maximum = char.revised ? level >= 8 ? 8 : level >= 4 ? 6 : 4 : null;
  const options = creatures(char.revised).filter(m => m.rating <= limit && (level >= 8 || !m.speed.fly) &&
    (char.revised || level >= 4 || !m.speed.swim)).map(({ name, cr, source, speed, ac, hp, senses, actions }) => ({
      name, cr, source, description: ["CR " + cr, "AC " + ac, hp + " HP",
        ...Object.entries(speed).map(([mode,n]) => mode + " " + n + " ft"), ...senses, actions.map(a => a.name).join(", ")].join(" · "),
    }));
  const known = (char.encounter.forms || []).filter(name => options.some(m => m.name === name));
  const special = !char.revised && char.getFeature("Elemental Wild Shape") ? elementals : [];
  return { options, known, maximum, limit, special };
}

export function chooseForms(resolver, feature) {
  const char = resolver.character;
  const roster = formOptions(char);
  if (!roster?.maximum) return;
  resolver.choose(feature.source, knownForms, roster.maximum, roster.options, beast => {
    (char.encounter.forms ??= []).push(beast.name);
  }, feature);
}

function syncKnown(char, forms) {
  char.encounter.forms = forms;
  if (!char.revised) return;
  const id = selectionId(char.getFeature("Wild Shape").source, knownForms);
  if (forms.length !== formOptions(char).maximum) return;
  char.featureSelections[id] = [...forms];
  char.pendingFeatureSelections = char.pendingFeatureSelections.filter(c => c.id !== id);
  const feature = char.getFeature("Wild Shape");
  feature.selectedOption = [...forms];
  const record = char.creation;
  if (record) {
    record.pending = record.pending.filter(c => c.label !== knownForms);
    record.remaining = record.pending.reduce((n, p) => n + p.count, 0);
    if (!record.remaining && record.status === "draft") record.status = char.ruleWarnings.length ? "review" : "ready";
  }
}

export function learnForm(char, action) {
  const roster = formOptions(char);
  if (!roster || !roster.options.some(m => m.name === action.name) || roster.known.includes(action.name))
    invalid("Choose a new eligible beast");
  const { maximum, known } = roster;
  if (maximum && known.length >= maximum) {
    const index = known.indexOf(action.replace);
    if (index < 0 || !char.encounter.replaceForm) invalid("Replace one known form after a long rest");
    known.splice(index, 1);
    char.encounter.replaceForm = false;
  }
  syncKnown(char, [...known, action.name]);
}

export function transform(char, effect, name, gear = []) {
  const roster = formOptions(char);
  const special = roster?.special.includes(name);
  if (!special && !roster?.known.includes(name)) invalid("Learn or record this form first");
  const beast = creatures(char.revised, special ? "elemental" : "beast").find(m => m.name === name);
  if (!beast) invalid("Unknown form");
  const cost = special ? 2 : 1;
  const uses = char.resources["Wild Shape"]?.currentUses;
  if (uses != null && uses < cost) invalid("Insufficient Wild Shape uses");
  if (!Array.isArray(gear) || gear.length > char.equipment.length ||
      new Set(gear.map(e => e?.index)).size !== gear.length ||
      gear.some(e => !Number.isInteger(e?.index) || !char.equipment[e.index]?.equipped ||
        !["wear", "drop", "merge"].includes(e.mode))) invalid("Invalid equipment choices for this form");
  effect.cost = cost;
  for (const entry of char.equipment) delete entry.wornInForm;
  for (const { index, mode } of gear) {
    const entry = char.equipment[index];
    if (mode === "wear") entry.wornInForm = true;
    if (mode === "drop") {
      entry.equipped = entry.wielded = false;
      (char.encounter.ground ??= []).push(entry.toJSON());
    }
  }
  const dropped = new Set(gear.filter(e => e.mode === "drop").map(e => e.index));
  if (dropped.size) char.equipment = char.equipment.filter((_, i) => !dropped.has(i));
  const { intelligence, wisdom, charisma, ...physical } = beast;
  effect.form = physical;
  const level = char.getClassLevel("Druid");
  effect.remaining = char.revised ? level * 300 : Math.floor(level / 2) * 600;
  if (char.revised) {
    char.tempHitPoints = Math.max(char.tempHitPoints, level * (char.getFeature("Circle Forms") ? 3 : 1));
  } else effect.beastHP = beast.hp;
}

export function absorbFormDamage(char, amount) {
  const form = char.encounter.effects.find(e => e.form);
  if (!form?.beastHP) return amount;
  const lost = Math.min(form.beastHP, amount);
  form.beastHP -= lost;
  if (!form.beastHP) char.encounter.effects = char.encounter.effects.filter(e => e !== form);
  return amount - lost;
}

export function polymorphForms(char, revised) {
  return creatures(revised).filter(m => m.rating <= char.getTotalLevel());
}

export function reconcileForms(char) {
  if (!char.encounter.effects.some(e => e.key === "Wild Shape")) {
    for (const entry of char.equipment) delete entry.wornInForm;
  }
  for (const effect of char.encounter.effects) {
    if (!effect.form || effect.form.actions) continue;
    const beast = creatures(effect.form.source === "XMM").find(m => m.name === effect.form.name);
    if (beast) Object.assign(effect.form, { actions: beast.actions, traits: beast.traits, senses: beast.senses });
  }
  const effect = char.encounter.effects.find(e => e.key === "Polymorph");
  if (effect?.source === "XPHB" && char.tempHitPoints <= 0) {
    char.encounter.effects = char.encounter.effects.filter(e => e !== effect);
  }
  if (char.encounter.polymorphTemp && !char.encounter.effects.some(e => e.key === "Polymorph")) {
    char.tempHitPoints = 0;
    delete char.encounter.polymorphTemp;
  }
}
