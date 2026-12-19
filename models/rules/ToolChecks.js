import { bounded, invalid, situation, SKILL_ABILITIES } from "./ConditionEngine.js";
import { d20Test } from "./RollEngine.js";

export function toolProfile(item) {
  if (item.source !== "XPHB" || !["AT","T","GS","INS"].includes(item.type?.split("|")[0])) return;
  const fields = item.entries?.find(e => e.type === "list")?.items || [];
  const field = key => fields.find(e => e.name === key)?.entries?.[0];
  const ability = field("Ability:")?.toLowerCase();
  const text = field("Utilize:");
  if (!Object.values(SKILL_ABILITIES).includes(ability) && ability !== "constitution" || typeof text !== "string") return;
  const tasks = [...text.matchAll(/([^()]+)\(\{@dc (\d+)\}\)/g)].map(([,label,dc]) => ({
    label: label.replace(/^[, ]*(or )?/, "").replace(/\{@\w+ ([^}|]+)[^}]*\}/g, "$1").trim(), dc: Number(dc),
  }));
  if (tasks.length) return { ability, tasks };
}

export function toolCheck(char, action, roll) {
  const entry = char.equipment[bounded(action.index, 0, char.equipment.length - 1)];
  const profile = toolProfile(entry.item);
  const state = situation(char);
  if (!profile || !entry.quantity || state.incapable || state.form) invalid("Tool unavailable");
  const task = profile.tasks[bounded(action.task, 0, profile.tasks.length - 1)];
  const name = entry.item.name;
  const proficient = char.proficiencies.tools.some(t => t.toLowerCase().split("|")[0] === name.toLowerCase());
  const skill = action.skill || "none";
  if (skill !== "none" && !Object.hasOwn(SKILL_ABILITIES, skill)) invalid("Unknown skill");
  const overlap = proficient && char.proficiencies.skills[skill]?.proficient;
  // A tool's ability can differ from the skill's usual ability. Keep the
  // player's encounter context intact while evaluating this single roll.
  const chime = state.effects.find(e => e.key === "Chime") &&
    (entry.item.type?.split("|")[0] === "INS" || /^Tinker.s Tools/i.test(name));
  const view = Object.create(char);
  view.encounter = { ...char.encounter, check: profile.ability, roll: "check", skill, proficient,
    toolAbility: profile.ability, toolExpertise: char.toolExpertise.some(t => t.name === name.toLowerCase()),
    toolProficient: proficient, advantage: chime || state.advantage || !!(char.revised && overlap) };
  const test = d20Test(view, task.dc, roll);
  if (chime) {
    char.encounter.effects = char.encounter.effects.filter(e => e.key !== "Chime");
    test.explanation += " · Chime";
  }
  test.title = name + " · " + task.label + " · " + profile.ability + (skill === "none" ? "" : " (" + skill + ")");
  test.explanation += proficient ? " · tool proficiency" : " · no tool proficiency";
  if (char.revised && overlap) test.explanation += " · skill and tool overlap";
  return test;
}
