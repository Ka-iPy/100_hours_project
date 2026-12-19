import { pay } from "./Budget.js";
import { prepared } from "./CreatureReactions.js";
import { bounded, invalid } from "./ConditionEngine.js";
import { actorData, checkTarget, participant, self } from "./Participants.js";
import { testParticipant, within } from "./EncounterRolls.js";

const metals = /^(?:dagger|handaxe|javelin|light hammer|mace|sickle|spear|dart|battleaxe|flail|glaive|greataxe|greatsword|halberd|lance|longsword|maul|morningstar|pike|rapier|scimitar|shortsword|trident|war pick|warhammer|musket|pistol)$/i;

function metal(item) {
  if (!item || item.infusion || item.bonusWeapon || item.bonusAc || item.rarity && item.rarity !== "none") return;
  if (metals.test(item.name)) return "weapon";
  const type = item.type?.split("|")[0];
  if (type === "S") return "shield";
  if (["MA","HA"].includes(type) && !/^Hide/i.test(item.name)) return "armor";
}

export const rustPenalty = rust => (rust?.MM || 0) + (rust?.XMM || 0);

export function metalObjects(char, actor, data, loader) {
  if (data.form) return [];
  const result = [];
  function add(item, held, index, rust) {
    const kind = metal(item);
    if (!kind || rust?.broken) return;
    result.push({ name:item.name, key:index == null ? item.name : index + "|" + item.name, kind,
      index, held:!!held, penalty:rustPenalty(rust), ac:item.ac });
  }
  if (actor.id === self) {
    for (const [index,e] of char.equipment.entries()) {
      if (e.quantity > 0) add(e.item, e.wielded || data.sidekick && data.held.includes(e.item.name),index,e.rust);
    }
  } else {
    for (const name of new Set([...data.held, ...(data.armorItems || [])])) {
      const item = loader?.getItem(name,actor.source === "XMM" ? "XPHB" : "PHB");
      if (item) add(item, data.held.includes(name), undefined, actor.rust?.[item.name]);
    }
  }
  return result;
}

function corrode(char, target, object, edition) {
  const { name, index, kind, ac } = object;
  const equipment = index != null && char.equipment[index];
  if (equipment && equipment.quantity > 1) {
    const extra = equipment.constructor.fromJSON(equipment.toJSON());
    extra.quantity--;
    extra.equipped = extra.wielded = false;
    char.equipment.push(extra);
    equipment.quantity = 1;
  }
  const rust = equipment ? equipment.rust ??= {} : (target.rust ??= {})[name] ??= {};
  rust.kind = kind;
  rust[edition] = (rust[edition] || 0) + 1;
  const penalty = rustPenalty(rust);
  const limit = kind === "weapon" ? 5 : kind === "shield" ? 2 : ac - 10;
  const broken = penalty >= limit;
  if (broken) {
    if (equipment) char.equipment.splice(index,1);
    else rust.broken = true;
  }
  if (equipment && kind !== "weapon") char.refreshEquipmentModifiers();
  return { name, penalty, broken, affects: kind !== "weapon" ? "AC" : edition === "MM" ? "damage" : "attack" };
}

export function rustTouch(char, actor, target, entry, key, loader, roll) {
  const victim = actorData(char,target);
  const data = actorData(char,actor);
  checkTarget(data,victim,5,/can see/i.test(entry.text));
  const legacy = /ferrous/i.test(entry.text);
  const eligible = metalObjects(char,target,victim,loader)
    .filter(o => !legacy || o.kind !== "weapon" || o.held);
  const object = key ? eligible.find(o => o.key === key) : eligible.length === 1 && eligible[0];
  if (!object) invalid("Choose a nonmagical metal weapon or armor carried by the target.");
  actor.budget.forcedSave = true;
  const save = testParticipant(char,target,{ ...entry.save, cover:false },roll);
  const rust = !save.success && corrode(char,target,object,legacy ? "MM" : "XMM");
  return { name:entry.name, target:target.id, save, rust, rustItem:key };
}

export function rustOnHit(char, actor, victim, attack, loader, roll) {
  const target = participant(char,victim.id);
  if (within(actor,target,5) && actor.cover !== 99 && prepared(char,target,"Reflexive Antennae")) {
    const metal = metalObjects(char,actor,actorData(char,actor),loader);
    const weapon = metal.find(o => attack.index != null ? o.index === attack.index : o.name === attack.name);
    const item = weapon || metal[0];
    const touch = victim.actions.find(a => a.name === "Antennae");
    if (item && touch) {
      pay(char,target,"reaction");
      const effect = rustTouch(char,target,actor,touch,item.key,loader,roll);
      return { ...effect.rust, name:item.name, save:effect.save, reflexive:true };
    }
  }
  if (!victim.traits?.some(t => t.name === "Rust Metal") || attack.magical || attack.ranged && !attack.thrown) return;
  const list = metalObjects(char,actor,actorData(char,actor),loader);
  const weapon = list.find(o => o.kind === "weapon" && (attack.index != null ? o.index === attack.index : o.name === attack.name));
  if (weapon) return corrode(char,actor,weapon,"MM");
}

export function mendItem(char, index) {
  const entry = char.equipment[bounded(index,0,char.equipment.length-1)];
  if (!entry.rust?.XMM) invalid("Choose equipment corroded by revised Antennae.");
  delete entry.rust.XMM;
  if (!entry.rust.MM) delete entry.rust;
  char.refreshEquipmentModifiers();
  return entry.item.name;
}
