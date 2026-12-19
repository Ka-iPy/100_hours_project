import { distance } from "./Areas.js";
import { pay } from "./Budget.js";
import { rollDice } from "./CatalogEngine.js";
import { invalid } from "./ConditionEngine.js";
import { useCreaturePower } from "./CreaturePowers.js";
import { sizes } from "./Creatures.js";
import { damageRoll, healParticipant, hitParticipant } from "./EncounterDamage.js";
import { expireAfter, followZones, storeFor, zoneEvents } from "./Ongoing.js";
import { actorData, checkTarget, moveTo, participant, position, sameSide, self } from "./Participants.js";

const simple = new Set(["Shell Defense","Augment","Diminish","Squirming Dodge","Stuffing","Cloak of the Mountain",
  "Pixie Dust (1/Day)","Counsel of the Past (2/Day)","Taunt","Chime"]);

export function creatureUtility(entry) {
  const { name, text } = entry;
  if (entry.cost === "reaction") return;
  if (name === "Teleport" && /up to 40 feet to an unoccupied space it can see/i.test(text))
    return { kind:name, bite:/bite attack/i.test(text) };
  if (name === "Magic Missile" && /a dart of magical force/i.test(text)) return { kind:name };
  if (name === "Invisibility" || name === "Superior Invisibility") {
    if (/\b(?:concentration|for 1 minute)\b/i.test(text) && /invisible/i.test(text)) return { kind:name };
  }
  if (simple.has(name) && !(name === "Taunt" && !/disadvantage on attack rolls/i.test(text)))
    return { kind:name, selfTarget:name.startsWith("Pixie Dust") || name.startsWith("Counsel of the Past") };
}

function grant(char, actor, target, name, fields) {
  const store = storeFor(char,target);
  store.effects = store.effects.filter(e => e.key !== name && !(fields.concentration && e.concentration));
  if (fields.concentration && target.id === self) delete store.concentrationDC;
  store.effects.push({ key:name, name, caster:actor.id, boardOnly:true, born:char.encounter.turn, ...fields });
  return { name, target:target.id, applied:name };
}

function teleport(char,actor,action,roll,utility,strike) {
  const data = actorData(char,actor);
  const to = position(action.destination);
  const feet = distance(to,actor.position);
  if (!feet || feet > 40 || char.encounter.board.actors.some(a => !distance(to,a.position)))
    invalid("Choose an unoccupied space within 40 feet.");
  if (data.has("blinded") && !(data.senses.blindsight >= feet)) invalid("Choose a visible destination.");
  const bite = action.bite;
  if (bite && (!utility.bite || !["before","after"].includes(bite))) invalid("Choose when to bite.");
  const attacks = [];
  const attack = () => {
    const entry = data.actions.find(a => a.name === "Bite");
    if (!entry) invalid("No bite available.");
    attacks.push(strike(entry,participant(char,action.target)));
  };
  if (bite === "before") attack();
  if (actorData(char,actor).unable) return { name:"Teleport", attacks, prevented:"Incapacitated" };
  const before = moveTo(char,actor,to);
  const events = [...zoneEvents(char,actor,"enter",roll,before), ...followZones(char,actor,before,roll)];
  if (bite === "after" && !actorData(char,actor).unable) attack();
  return { name:"Teleport", before, to, attacks, events, applied:"Teleported " + feet + " ft" };
}

export function useUtility(char,actor,entry,utility,action,roll,strike) {
  const data = actorData(char,actor);
  const name = entry.name;
  if (name === "Shell Defense" && data.active(name)) {
    pay(char,actor,"bonus","emerge");
    const store = storeFor(char,actor);
    store.effects = store.effects.filter(e => e.key !== name);
    if (/prone/i.test(entry.text)) {
      const owner = data.hero ? char : actor;
      if (!owner.conditions.includes("prone")) owner.conditions.push("prone");
    }
    return { name, expired:name };
  }
  pay(char,actor,entry.cost);
  const supply = useCreaturePower(char,actor,data,entry,roll);
  if (name === "Teleport") return teleport(char,actor,action,roll,utility,strike);
  if (name === "Shell Defense") {
    const shell = /prone/i.test(entry.text);
    return grant(char,actor,actor,name,{ shell, conditions:shell ? ["prone"] : [] });
  }
  if (name === "Squirming Dodge") return grant(char,actor,actor,name,{ expires:expireAfter(actor,"start") });
  if (name === "Augment" || name === "Diminish") {
    const size = sizes.indexOf(data.size) + (name === "Augment" ? 1 : -1);
    if (size < 0 || size > sizes.indexOf("H")) invalid("The fractal has reached its size limit.");
    return grant(char,actor,actor,"Fractal size",{ fractal:sizes[size] });
  }
  if (name === "Stuffing") {
    const healing = rollDice("2d4+2",roll);
    return { name, supply, healing, ...healParticipant(char,actor,healing.total) };
  }
  if (["Invisibility","Superior Invisibility","Cloak of the Mountain"].includes(name)) {
    const concentration = /concentration/i.test(entry.text);
    const ends = /attack/i.test(entry.text);
    return grant(char,actor,actor,"Creature · " + name,{ concentration, conditions:["invisible"],
      breakOnAttack:ends, breakOnDamageDealt:/deals damage/i.test(entry.text), breakOnCast:/casts a spell/i.test(entry.text),
      breakOnIncapacitated:concentration || /incapacitated/i.test(entry.text), remaining:/for 1 minute/i.test(entry.text) ? 10 : undefined });
  }
  const target = utility.selfTarget && action.recipientSelf ? actor : participant(char,action.target);
  if (target === actor && !utility.selfTarget) invalid("Choose another creature.");
  const victim = actorData(char,target);
  if (name === "Chime") {
    if (!sameSide(actor,target)) invalid("Choose an ally.");
    checkTarget(data,victim,60,true);
    return grant(char,actor,target,name,{ expires:expireAfter(actor,"start") });
  }
  if (name === "Magic Missile") {
    checkTarget(data,victim,60,true);
    if (victim.active("Shield")) return { name,target:target.id,prevented:"Shield" };
    const part = damageRoll("1d4+1","force",false,roll);
    return { name,target:target.id,rolls:[part],damage:hitParticipant(char,target,[part],{ source:actor,magical:true },roll) };
  }
  if (name === "Taunt") {
    checkTarget(data,victim,60,true);
    if (victim.has("deafened")) invalid("Choose a creature that can hear you.");
    return strike(entry,target);
  }
  checkTarget(data,victim,5,entry.name.startsWith("Pixie Dust"));
  if (name.startsWith("Pixie Dust")) return grant(char,actor,target,"Pixie Dust",{ remaining:10, safeLanding:true });
  if (name.startsWith("Counsel of the Past")) return grant(char,actor,target,"Counsel of the Past",{ remaining:100 });
  invalid("Choose a supported creature ability.");
}
