// Resistance is bypassed for a chosen element even if the caster declines
// the die minimum. Keep the original dice for the roll history.
export function elementalAdept(char, result, useMinimum = true) {
  const grant = char.traitGrants.find(t => t.key === "elementalAdept" && t.value === result.type);
  if (!grant) return result;
  const ones = useMinimum ? [...result.dice, ...(result.criticalDice || [])].filter(n => n === 1).length : 0;
  return {
    ...result, ignoreResistance: true, elementalAdept: { source: grant.source, ones },
    total: result.total + ones, ...(result.amount != null && { amount: result.amount + ones }),
  };
}

// The 2014 versions name Eldritch Blast. A 2024 invocation belongs to the
// particular cantrip chosen when the invocation was learned.
export function invocation(char, name, spell) {
  return char.features.find(f => {
    if (f.name !== name || !f.isActive()) return false;
    const choice = f.selectedOption;
    if (choice?.source !== "XPHB") return spell.name === "Eldritch Blast";
    if (!choice.group && !choice.cantrip) return spell.name === "Eldritch Blast"; // Older sheets
    return choice.cantrip === spell.name && choice.cantripSource === spell.source;
  });
}

export function modifyTargets(char, spell, rules) {
  if (!char) return rules;
  if (!spell.level) {
    const spear = invocation(char, "Eldritch Spear", spell);
    if (spear) rules.range = spear.selectedOption?.source === "XPHB" ?
      rules.range + 30 * char.getClassLevel("Warlock") : 300;
    if (invocation(char, "Agonizing Blast", spell)) rules.agonizing = true;
    const repel = invocation(char, "Repelling Blast", spell);
    if (repel) rules.repel = repel.selectedOption?.source === "XPHB" ? "L" : "all";
    for (const [key, name] of [["pull", "Grasp of Hadar"], ["lethargy", "Lance of Lethargy"]]) {
      if (invocation(char, name, spell)) rules[key] = true;
    }
  }
  const sniper = char.getFeature("Spell Sniper");
  if (sniper?.isActive() && spell.spellAttack?.length) {
    const revised = sniper.source.sourceId.endsWith("|XPHB");
    if (revised || spell.spellAttack.includes("R")) rules.ignoreCover = true;
    if (revised) rules.closeRange = true;
    if (spell.range?.distance?.type === "feet" && (!revised || rules.range >= 10)) {
      rules.range = revised ? rules.range + 60 : rules.range * 2;
    }
  }
  return rules;
}
