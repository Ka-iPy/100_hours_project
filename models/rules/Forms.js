import { readFileSync } from "node:fs";

import { invalid } from "./ConditionEngine.js";
import { formatEntries } from "../../utils/featureSelectability.js";

const bestiaries = new Map();
function beasts(revised) {
  if (bestiaries.has(revised)) return bestiaries.get(revised);
  const url = new URL("../../data/bestiary/bestiary-" + (revised ? "xmm" : "mm") + ".json", import.meta.url);
  const forms = JSON.parse(readFileSync(url, "utf8")).monster
    .filter(m => m.type === "beast" && !m._copy && m.hp?.average)
    .map(m => {
      const cr = m.cr.cr ?? m.cr;
      const [n, d = 1] = cr.split("/").map(Number);
      return { name: m.name, source: m.source, cr, rating: n / d, size: m.size.join("/"),
        ac: m.ac[0].ac ?? m.ac[0], hp: m.hp.average, speed: m.speed, senses: m.senses,
        intelligence: m.int, wisdom: m.wis, charisma: m.cha, strength: m.str, dexterity: m.dex, constitution: m.con, skills: m.skill, saves: m.save,
        description: formatEntries([m.trait, m.action, m.bonus, m.reaction]) };
    });
  bestiaries.set(revised, forms);
  return forms;
}

export function formOptions(char) {
  const level = char.getClassLevel("Druid");
  if (level < 2 || !char.resources["Wild Shape"]) return null;
  const moon = char.getFeature("Circle Forms");
  const limit = moon ? Math.max(1, Math.floor(level / 3)) : level >= 8 ? 1 : level >= 4 ? .5 : .25;
  const maximum = char.revised ? level >= 8 ? 8 : level >= 4 ? 6 : 4 : null;
  const options = beasts(char.revised).filter(m => m.rating <= limit && (level >= 8 || !m.speed.fly) &&
    (char.revised || level >= 4 || !m.speed.swim)).map(({ name, cr }) => ({ name, cr }));
  const known = (char.encounter.forms || []).filter(name => options.some(m => m.name === name));
  return { options, known, maximum, limit };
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
  char.encounter.forms = [...known, action.name];
}

export function transform(char, effect, name) {
  if (!formOptions(char)?.known.includes(name)) invalid("Learn or record this form first");
  const beast = beasts(char.revised).find(m => m.name === name);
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
  return beasts(revised).filter(m => m.rating <= char.getTotalLevel());
}

export function reconcileForms(char) {
  const effect = char.encounter.effects.find(e => e.key === "Polymorph");
  if (effect?.source === "XPHB" && char.tempHitPoints <= 0) {
    char.encounter.effects = char.encounter.effects.filter(e => e !== effect);
  }
  if (char.encounter.polymorphTemp && !char.encounter.effects.some(e => e.key === "Polymorph")) {
    char.tempHitPoints = 0;
    delete char.encounter.polymorphTemp;
  }
}
