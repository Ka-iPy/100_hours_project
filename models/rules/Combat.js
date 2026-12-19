import { applyStrikes, extraDamage, hostile, masteryEffect, validateStrikes } from "./AttackBenefits.js";
import { pay, requireTurn } from "./Budget.js";
import { invalid, situation } from "./ConditionEngine.js";
import { rustOnHit } from "./Corrosion.js";
import { damageRoll, helpedDamage, hitParticipant } from "./EncounterDamage.js";
import { attackTest, within } from "./EncounterRolls.js";
import { canWield, handsUsed, property } from "./Hands.js";
import { finishManeuver, prepareManeuver, resolveManeuver } from "./ManeuverAttacks.js";
import { masteryFor, trained } from "./Mastery.js";
import { actorData, checkTarget, modifier, participant, self } from "./Participants.js";

const damageCodes = { A: "acid", B: "bludgeoning", C: "cold", F: "fire", O: "force", L: "lightning",
  N: "necrotic", P: "piercing", I: "poison", Y: "psychic", R: "radiant", S: "slashing", T: "thunder" };

function martialArts(char, s) {
  const level = char.getClassLevel("Monk");
  if (!level || !s.feature("Martial Arts") || s.armor || s.shield) return;
  if (s.items.some(e => e.wielded && !(e.item.weaponCategory === "simple" && e.item.type.split("|")[0] === "M" &&
      (char.revised || !property(e.item, "2H") && !property(e.item, "H")) || e.item.name === "Shortsword" ||
      char.revised && property(e.item, "L") && e.item.type.split("|")[0] === "M"))) return;
  return (char.revised ? 6 : 4) + 2 * (Number(level >= 5) + Number(level >= 11) + Number(level >= 17));
}

export function attacksAvailable(char, loader, drawThrown = false) {
  const s = situation(char);
  if (s.form) return [];
  const monk = martialArts(char, s);
  const options = [{ name: "Unarmed Strike", index: -1, unarmed: true, type: "bludgeoning",
    dice: monk ? "1d" + monk : s.feature("Tavern Brawler") ? "1d4" : 1,
    ability: monk ? ["strength","dexterity"] : ["strength"], reach: 5, proficient: true, monk: !!monk }];
  for (const [index, entry] of char.equipment.entries()) {
    const { item } = entry;
    if (item.infusion === "Arcane Propulsion Armor" && entry.equipped && entry.attuned && handsUsed(s.items) < 2) {
      options.push({ index, name: "Propulsion Gauntlet", dice: "1d8", type: "force", ability: ["strength"],
        bonus: 0, proficient: true, ranged: false, thrown: true, range: 20, long: 60, reach: 5, magical: true });
    }
    const draw = drawThrown && property(item, "T") && handsUsed(s.items) < 2;
    if ((!entry.equipped || !entry.wielded) && !draw || !entry.quantity || !canWield(item) || !damageCodes[item.dmgType]) continue;
    const ranged = item.type.split("|")[0] === "R";
    const [range, long] = String(item.range || "").split("/").map(Number);
    const finesse = property(item, "F");
    const ability = finesse || monk ? ["strength","dexterity"] : [ranged ? "dexterity" : "strength"];
    const dice = /^\d+d\d+(?:[+-]\d+)?$/.test(item.dmg1) ? item.dmg1 : Number(item.dmg1);
    if (!dice) continue;
    const versatile = handsUsed(char.equipment) === 1 && property(item,"V") ? item.dmg2 : undefined;
    const bonus = !item.reqAttune || entry.attuned ? Number(item.bonusWeapon || 0) : 0;
    const mastery = masteryFor(char, item, loader);
    options.push({ name: item.name, index, draw: !entry.wielded || !entry.equipped, type: damageCodes[item.dmgType], dice, versatile, ability,
      rust:entry.rust, bonus: Number.isFinite(bonus) ? bonus : 0, proficient: trained(char, item), ranged, range, long: long || range,
      thrown: property(item, "T"), reach: property(item, "R") ? 10 : 5, light: property(item, "L"), mastery,
      heavy: property(item, "H"), loading: property(item, "LD") && !(item.variant === "Repeating Shot" && entry.attuned), eligible: ranged || finesse, monk: !!monk,
      magical: !!(item.bonusWeapon || item.rarity && item.rarity !== "none"), silvered: /Silvered/.test(item.name),
      adamantine: /Adamantine/.test(item.name) });
  }
  return options;
}

export function attacksPerAction(char) {
  const s = situation(char);
  if (s.feature("Three Extra Attacks") || s.feature("Extra Attack (3)")) return 4;
  if (s.feature("Extra Attack Improvement") && char.getClassLevel("Warrior Sidekick")) return 3;
  if (s.feature("Two Extra Attacks") || s.feature("Extra Attack (2)")) return 3;
  if (s.feature("Extra Attack")) return 2;
  return 1;
}

export function payAttack(char, actor, target, attack, action, reaction) {
  const b = actor.budget;
  const mode = action.mode || "normal";
  if (reaction) {
    if (mode !== "normal" || reaction === "opportunity" && attack.ranged) invalid("Choose a valid reaction attack.");
    pay(char, actor, "reaction");
    return;
  }
  requireTurn(char, actor);
  const s = situation(char);
  if (mode === "cleave") {
    if (b.cleave?.index !== attack.index || attack.ranged || b.cleave.from === target.id ||
        !within(participant(char, b.cleave.from), target, 5)) invalid("Choose a second nearby target for Cleave.");
    b.used.push("Cleave");
    delete b.cleave;
  } else if (mode === "light") {
    if (b.light == null || b.light === attack.index || b.used.includes("Light") || !attack.light) invalid("Choose a different Light item.");
    if (attack.mastery !== "Nick") pay(char, actor, "bonus");
    b.used.push("Light");
  } else if (mode === "martialArts") {
    if (!attack.unarmed || !attack.monk || !char.revised && !b.attackAction) invalid("Martial Arts is unavailable.");
    pay(char, actor, "bonus");
  } else if (mode === "haste") pay(char, actor, "haste", "attack");
  else if (mode === "normal") {
    if (b.multiattack) invalid("Multiattack and Extra Attack cannot be combined.");
    if (!b.attacks) {
      pay(char, actor);
      b.attacks = actorData(char, actor).active("Slow") ? 1 : attacksPerAction(char);
      b.attackAction = true;
      b.loaded = [];
    }
    if (attack.loading && b.loaded.includes(attack.index) && !s.feature("Crossbow Expert")) invalid("Loading limits this item to one attack per action.");
    b.attacks--;
    b.loaded.push(attack.index);
    if (attack.light) b.light ??= attack.index;
  } else invalid("Unknown attack mode.");
  if (mode === "cleave" || mode === "light" && !s.feature("Two-Weapon Fighting")) attack.omitPositive = true;
}

export function heroAttack(char, actor, target, action, loader, roll, reaction) {
  if (actor.id !== self || actor.id === target.id) invalid("Choose a target for your attack.");
  const data = actorData(char, actor);
  if (data.unable) invalid("Cannot attack.");
  const victim = actorData(char, target);
  const attack = attacksAvailable(char, loader, action.maneuver === "Quick Toss").find(o => o.index === action.index);
  if (!attack) invalid("Choose an available attack.");
  if (action.throw === true && !attack.thrown) invalid("This attack has no thrown option.");
  attack.ranged ||= action.throw === true || action.maneuver === "Quick Toss";
  const maneuver = prepareManeuver(char, actor, target, attack, action, reaction);
  const s = situation(char);
  const feet = checkTarget(data, victim, attack.ranged ? attack.long : attack.reach);
  if (attack.ranged && !attack.long) invalid("No range available.");
  const sharpshooter = s.feature("Sharpshooter");
  attack.ignoreCover = !!(attack.ranged && sharpshooter);
  attack.closeRange = !!(s.feature("Crossbow Expert") || char.revised && sharpshooter);
  attack.disadvantage = attack.ranged && !sharpshooter && feet > attack.range ||
    attack.heavy && (char.revised ? data[attack.ranged ? "dexterity" : "strength"] < 13 : ["S","T"].includes(data.size));
  const abilities = attack.ability;
  attack.ability = action.ability || abilities.sort((a,b) => data[b] - data[a])[0];
  if (!abilities.includes(attack.ability)) invalid("Choose an eligible attack ability.");
  attack.mod = modifier(data, attack.ability);
  const weaponBonus = attack.bonus || 0;
  if (attack.ranged && !attack.thrown && s.feature("Archery")) attack.bonus = weaponBonus + 2;
  if (attack.rust?.XMM) attack.bonus = (attack.bonus || 0) - attack.rust.XMM;
  if (action.versatile && !attack.versatile) invalid("This grip is unavailable.");
  if (action.versatile) attack.dice = attack.versatile;
  if (action.mastery && typeof action.mastery === "string" && action.mastery !== attack.mastery) {
    if (!s.feature("Tactical Master") || !["Push","Sap","Slow"].includes(action.mastery) || !attack.mastery)
      invalid("Choose a learned mastery property.");
    attack.mastery = action.mastery;
  }
  const strikes = validateStrikes(char, action);
  if (maneuver?.name === "Quick Toss") pay(char, actor, "bonus");
  else payAttack(char, actor, target, attack, action, reaction);
  hostile(char, actor, target);
  const test = attackTest(char, actor, target, attack, roll);
  const result = { name: attack.name, target: target.id, test };
  const maneuverDamage = resolveManeuver(char, actor, target, attack, result, maneuver, roll);
  const options = { source: actor, attack: true, ranged:attack.ranged, magical: attack.magical, silvered: attack.silvered, adamantine: attack.adamantine,
    critical: test.critical };
  if (!test.success) {
    if (attack.mastery === "Graze" && attack.mod > 0 && action.mastery !== false) {
      result.mastery = { name: "Graze" };
      result.damage = hitParticipant(char, target, [{ type: attack.type, amount: attack.mod }], options, roll);
    }
    return result;
  }
  let mod = attack.omitPositive ? Math.min(0, attack.mod) : attack.mod;
  if (s.feature("Dueling") && !attack.unarmed && !attack.ranged && !action.versatile &&
      s.items.filter(e => e.wielded).length === 1 && !property(char.equipment[attack.index].item, "2H")) mod += 2;
  const extra = extraDamage(char, actor, target, attack, test, action, roll);
  if (maneuverDamage) extra.push(maneuverDamage);
  extra.push(...helpedDamage(char, actor, target, test, attack.type, roll));
  result.rolls = [damageRoll(attack.dice, attack.type, test.critical, roll, mod + weaponBonus - (attack.rust?.MM || 0)), ...extra];
  result.damage = hitParticipant(char, target, result.rolls, options, roll);
  (actor.budget.hits ??= []).push(target.id);
  finishManeuver(char, actor, target, result, roll);
  if (strikes.length) result.strikes = applyStrikes(char, actor, target, strikes, roll);
  result.mastery = masteryEffect(char, actor, target, attack, action, result.damage, roll);
  result.rust = rustOnHit(char,actor,victim,attack,loader,roll);
  return result;
}

export function transferMark(char, actor, action) {
  if (actor.id !== self || !["Hunter's Mark","Hex"].includes(action.name)) invalid("Select a mark.");
  const effect = char.encounter.effects.find(e => e.key === "external|" + action.name && e.targets?.length);
  if (!effect) invalid("No active mark.");
  const old = participant(char, effect.targets[0]);
  const target = participant(char, action.target);
  if (actorData(char, old).hp || !actorData(char, target).hp || target.id === self ||
      effect.source === "PHB" && old.damagedTurn === char.encounter.turn) invalid("Wait until the previous target has fallen and the mark can move.");
  checkTarget(actorData(char, actor), actorData(char, target), 90, true);
  pay(char, actor, "bonus");
  const moving = old.effects.filter(e => e.parent === effect.instance);
  old.effects = old.effects.filter(e => e.parent !== effect.instance);
  target.effects.push(...moving);
  effect.targets = [target.id];
  return { name: action.name, from: old.id, to: target.id };
}
