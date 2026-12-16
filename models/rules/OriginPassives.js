import { TracedFeature } from "../Character.js";
import { TracedModifier } from "../TracedModifier.js";
import { invalid, SKILL_ABILITIES } from "./ConditionEngine.js";
import { selectionId } from "../../utils/featureSelectability.js";

const inherited = source => ["race", "subrace"].includes(source?.category);
const newSkills = [{ any: 2 }];

// Only the previous owned sheet can supply an ancestry. Selections never
// contain trusted speeds or a client-supplied list of proficiencies.
function legacyBenefits(previous, source) {
  if (!previous?.race) return [];
  if (previous.race.sourceId === source.sourceId) return previous.encounter.ancestralLegacy || [];
  const benefits = [];
  for (const [name, sources] of Object.entries(previous.proficiencies.skillSources)) {
    const grant = sources.find(inherited);
    if (grant && previous.proficiencies.skills[name]?.proficient)
      benefits.push({ key: "skill", value: name, from: grant.sourceId });
  }
  for (const { key, value, source: grant } of previous.traitGrants) {
    if (inherited(grant) && ["climb", "fly", "swim"].includes(key) && !benefits.some(b => b.key === key))
      benefits.push({ key, value, from: grant.sourceId });
  }
  return benefits;
}

export function originBenefits(resolver, data, source, previous) {
  if (!data || !inherited(source)) return data;
  const char = resolver.character;
  const result = { ...data };
  if (data.source === "VRGR" && ["Dhampir", "Hexblood", "Reborn"].includes(data.name)) {
    const benefits = legacyBenefits(previous, source);
    result.skillProficiencies = newSkills;
    if (benefits.length) {
      char.encounter.ancestralLegacy = benefits;
      delete result.skillProficiencies;
      const keep = [];
      for (const benefit of benefits) {
        const name = benefit.key === "skill" ? benefit.value : benefit.key + " · " + benefit.value;
        resolver.choose(source, "Ancestral Legacy · " + name, 1, [
          { name: "Keep", description: "From " + benefit.from },
          { name: "Release", description: "Release every inherited benefit to gain two new skills." },
        ], option => { if (option.name === "Keep") keep.push(benefit); });
      }
      const complete = char.featureChoices.filter(c => c.source === source && c.featureName.startsWith("Ancestral Legacy · "))
        .every(c => char.featureSelections[c.id]);
      if (complete && !keep.length) result.skillProficiencies = newSkills;
      for (const { key, value, from } of keep) {
        if (key === "skill") char.proficiencies.addSkillProficiency(value, "proficient", source);
        else char.traitGrants.push({ key, value, source, inheritedFrom: from });
      }
    }
  }
  if (data.source === "EFA" && data.name === "Khoravar") {
    result.skillToolLanguageProficiencies = [{ choose: [{ from: ["anySkill", "anyTool"] }] }];
  }
  if (data.source === "PSK" && data.name === "Vahadar") result.languageProficiencies = [{ any: 1 }];
  if (data.source === "PSX" && data.name === "Ixalan") {
    char.traitGrants.push({ key: "climb", value: 25, source });
  }
  if (data.source !== "SCAG" || data.raceName !== "Half-Elf") return result;
  const group = data.entries.find(e => e.name === "Variant Feature (Choose 1)");
  if (!group) return result;
  // The data flattens several alternatives onto the same subrace.
  for (const key of ["skillProficiencies", "weaponProficiencies", "additionalSpells"]) delete result[key];
  const options = group.entries.map(({ name, entries }) => ({ name, description: resolver.builder.formatEntries(entries) }));
  resolver.choose(source, data.name.replace(/^Variant; /, ""), 1, options, ({ name, description }) => {
    char.addFeature(new TracedFeature({ name, description, source }));
    if (name === "Skill Versatility") result.skillProficiencies = newSkills;
    if (name === "Elf Weapon Training") result.weaponProficiencies = data.weaponProficiencies;
    if (["Drow Magic", "Cantrip"].includes(name)) result.additionalSpells = data.additionalSpells;
    if (name === "Swim") char.traitGrants.push({ key: "swim", value: 30, source });
    if (name === "Fleet of Foot") char.speed.add(new TracedModifier({ value: 5 }).addSource(source));
  });
  return result;
}

export function trainingOptions(char) {
  if (char.race?.sourceId !== "Khoravar|EFA") return;
  const pool = char.encounter.training;
  if (!pool?.length) return;
  const id = selectionId(char.race, "Proficiencies");
  const current = char.featureSelections[id]?.[0];
  if (!current) return;
  const prof = char.proficiencies;
  const locked = prof.skills[current]?.expertise || char.toolExpertise.some(t => t.name === current);
  const options = pool.filter(name => !prof.skills[name]?.proficient && !prof.tools.includes(name));
  return { id, current, options, allowed: !!char.encounter.restChoices?.training && !locked, locked };
}

export function replaceTraining(char, value) {
  const training = trainingOptions(char);
  if (!training?.allowed || !training.options.includes(value)) invalid("Choose a new eligible proficiency after a long rest.");
  const { current, id } = training;
  const prof = char.proficiencies;
  const before = char.skillModifier("perception", "wisdom");
  if (Object.hasOwn(SKILL_ABILITIES, current)) {
    prof.skillSources[current] = prof.skillSources[current].filter(s => s.sourceId !== char.race.sourceId);
    prof.skills[current].proficient = prof.skillSources[current].length > 0;
  } else {
    const index = prof.tools.indexOf(current);
    if (index < 0) invalid("The previous proficiency is missing.");
    prof.tools.splice(index, 1);
    const grant = prof.toolSources.findIndex(s => s.sourceId === char.race.sourceId);
    if (grant >= 0) prof.toolSources.splice(grant, 1);
  }
  if (Object.hasOwn(SKILL_ABILITIES, value)) prof.addSkillProficiency(value, "proficient", char.race);
  else prof.addToolProficiency(value, char.race);
  char.passivePerception += char.skillModifier("perception", "wisdom") - before;
  char.featureSelections[id] = [value];
  char.encounter.restChoices.training = false;
}
