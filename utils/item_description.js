import loader from "../data/loader.js";

import { weaponRules } from "./catalog_links.js";
import { formatEntries } from "./featureSelectability.js";
import { Parser } from "./parser.js";

// Plain-language uses for starting gear listed only in the 2014 price table.
const gearUses = new Map([
  ["Abacus", "Slide beads along rods to count or keep track of sums."],
  ["Blanket", "A covering for warmth while sleeping or resting outdoors."],
  ["Common Clothes", "An everyday outfit for ordinary work and leisure."],
  ["Costume Clothes", "An outfit for a performance or for dressing the part of another person."],
  ["Fine Clothes", "Formal clothing suited to court visits and social occasions."],
  ["Traveler's Clothes", "Durable clothing suited to long journeys."],
  ["Robes", "Loose outer garments worn over other clothing."],
  ["Grappling Hook", "Tie a rope to the hook and cast it over a ledge or railing to anchor the line."],
  ["Hammer", "A hand tool for driving nails, stakes, or pitons."],
  ["Hourglass", "Measures elapsed time as sand falls between two glass bulbs."],
  ["Ink (1-ounce bottle)", "A supply of ink for writing or drawing with a pen."],
  ["Ink Pen", "Dip the nib in ink to write on paper or parchment."],
  ["Miner's Pick", "A pointed tool for breaking up rock or hard ground."],
  ["Pack Saddle", "Secures baggage and supplies to a pack animal."],
  ["Shovel", "A long-handled tool for digging and moving loose earth."],
  ["Signet Ring", "Press the engraved face into soft wax to seal a letter with a distinctive mark."],
  ["Whetstone", "An abrasive stone for sharpening blades and edged tools."],
]);

// Original instrument descriptions, separate from edition-specific rules.
const instruments = new Map([
  ["Bagpipes", "A wind instrument with a bag that feeds air to a melody pipe and one or more drones."],
  ["Drum", "A percussion instrument with a stretched head struck by hand or with sticks."],
  ["Dulcimer", "A stringed instrument with strings stretched across a shallow wooden sound box."],
  ["Flute", "A wind instrument played by blowing across an opening and covering finger holes to change pitch."],
  ["Horn", "A wind instrument with a flared bell, played by buzzing the lips against the mouthpiece."],
  ["Lute", "A plucked string instrument with a rounded, pear-shaped body and a fretted neck."],
  ["Lyre", "A small stringed instrument with strings running from a sound box to a crossbar between two arms."],
  ["Pan Flute", "A row of pipes of different lengths, each sounding a different note when blown across."],
  ["Shawm", "A double-reed woodwind with a flared bell and a loud, piercing tone."],
  ["Viol", "A bowed string instrument with a fretted neck, held upright on the lap or between the legs."],
]);

// Mundane gear often stores its rules in fields or shared type records.
export function itemDescription(item, text) {
  const [kind, book = "PHB"] = (item.type || "").split("|");
  const type = kind && loader.getReference("itemtype", kind, book);
  text ||= item.detail;
  if (kind === "INS" && ["PHB", "XPHB"].includes(item.source) && instruments.has(item.name)) {
    const rules = text || formatEntries(type?.entries);
    return [instruments.get(item.name), rules && `Instrument rules (${item.source})\n${rules}`].filter(Boolean).join("\n\n");
  }
  if (["LA", "MA", "HA", "S"].includes(kind) && item.ac != null) {
    const dex = kind === "LA" ? " + Dex modifier" : kind === "MA" ? " + Dex modifier (max 2)" : "";
    const stats = [type?.name, kind === "S" ? `+${item.ac} AC` : `AC ${item.ac}${dex}`];
    if (item.strength) stats.push(`Strength ${item.strength}`);
    if (item.stealth) stats.push("Disadvantage on Stealth checks");
    return [stats.filter(Boolean).join(" · "), text].filter(Boolean).join("\n\n");
  }
  if (kind !== "M" && kind !== "R") {
    if (text) return text;
    if (item.source === "PHB" && gearUses.has(item.name)) return gearUses.get(item.name);
    if (kind === "SCF") return `${item.group?.[0] || "Spellcasting Focus"}. Can replace material components without a listed cost that the spell does not consume.`;
    if (kind === "A") return "Ammunition. Each attack with a compatible weapon expends one piece of ammunition.";
    return formatEntries(type?.entries) || type?.name || "No description in this source.";
  }
  const category = item.weaponCategory ? item.weaponCategory + " " : "";
  const label = category + (kind === "M" ? "melee weapon" : "ranged weapon");
  const stats = [label[0].toUpperCase() + label.slice(1)];
  if (item.dmg1) {
    const damage = Parser.dmgTypeToFull(item.dmgType)?.toLowerCase();
    const dice = item.dmg2 ? item.dmg1 + " (" + item.dmg2 + " with two hands)" : item.dmg1;
    stats.push([dice, damage, "damage"].filter(Boolean).join(" "));
  }
  if (item.range) stats.push("Range " + item.range + " ft.");
  if (item.reload) stats.push("Reload after " + item.reload + " shots");

  const paragraphs = [stats.join(" · "), text];
  for (const { type, rule, note } of weaponRules(item)) {
    const body = formatEntries(rule.entries);
    if (!body) continue;
    const title = (type === "itemmastery" ? "Mastery · " : "") + rule.name;
    const prefix = rule.name + "\n";
    const description = body.startsWith(prefix) ? body.slice(prefix.length) : body;
    paragraphs.push(title + (note ? " (" + note + ")" : "") + "\n" + description);
  }
  return paragraphs.filter(Boolean).join("\n\n");
}
