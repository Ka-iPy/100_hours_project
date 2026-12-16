import { revisedClass } from "./Progression.js";
import legacy from "./editions/legacy.js";
import revised from "./editions/revised.js";

export function rulesFor(character) {
  return character.revised ? revised : legacy;
}

export function resolveRuleset(options) {
  if (options.ruleset && !["2014", "5e", "2024"].includes(options.ruleset)) {
    throw Object.assign(new Error("Unknown ruleset"), { status: 400 });
  }
  const source = options.classes?.[0]?.source;
  if (options.ruleset === "2014" && (options.raceSource === "XPHB" || options.subraceSource === "XPHB" ||
      options.backgrounds?.some(b => b.source === "XPHB") || options.feats?.some(f => f.source === "XPHB"))) {
    throw Object.assign(new Error("Choose a legacy origin for 2014 rules"), { status: 400 });
  }
  const explicit = options.ruleset === "2024" || options.ruleset === "2014";
  if (explicit && source && revisedClass(source) !== (options.ruleset === "2024")) {
    throw Object.assign(new Error("Class edition does not match the selected rules"), { status: 400 });
  }
  return options.ruleset === "2024" || revisedClass(source) ? revised : legacy;
}

export function casterLevels(classes) {
  let full = 0, half = 0, third = 0;
  for (const { level, progression } of classes) {
    if (progression === "full") full += level;
    if (progression === "1/2") half += level;
    if (progression === "artificer" || progression === "1/2-rounded-up") full += Math.ceil(level / 2);
    if (progression === "1/3") third += level;
  }
  return full + Math.floor(half / 2) + Math.floor(third / 3);
}
