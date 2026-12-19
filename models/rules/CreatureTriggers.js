import { burst } from "./CreatureActions.js";
import { creatureSave } from "./CreatureEffects.js";
import { otherActors, within } from "./EncounterRolls.js";
import { expireAfter, storeFor } from "./Ongoing.js";
import { actorData, applyCondition, self } from "./Participants.js";

// A burst can drop more creatures. Mark a source before resolving its burst,
// so overlapping areas resolve exactly once per death, even after a reload.
export function deathBursts(char, loader, roll) {
  const state = char.encounter;
  const board = state.board;
  const events = [];
  if (!board) return events;
  let changed;
  do {
    changed = false;
    for (const actor of board.actors) {
      const hero = actor.id === self;
      if (hero ? char.currentHitPoints : actor.hp) {
        delete actor.burst;
        continue;
      }
      if (actor.burst) continue;
      const data = actorData(char,actor);
      const entry = data.traits?.find(t => t.name === "Death Burst");
      if (!entry || hero && !state.life.dead && !/drops to 0 hit points/i.test(entry.text)) continue;
      changed = actor.burst = true;
      if (entry.area && entry.save?.ability) {
        events.push(burst(char,actor,entry,{},roll,loader));
      } else if (/cloud of smoke/i.test(entry.text)) {
        const zone = { name:"Smoke", point:{ ...actor.position }, area:{ type:"sphere",size:5 }, triggers:[] };
        state.effects.push({ key:"Smoke|" + actor.id, name:"Smoke", remaining:10, boardOnly:true, born:state.turn, zone });
        events.push({ name:entry.name, applied:"Heavily obscured by smoke for 1 minute" });
      }
    }
  } while (changed);
  return events;
}

export function stench(char, target, roll) {
  const victim = actorData(char,target);
  if (!victim.hp || victim.conditionImmune.includes("poisoned")) return [];
  const events = [];
  for (const source of otherActors(char,target)) {
    if (!within(source,target,5)) continue;
    const data = actorData(char,source);
    const entry = data.traits?.find(t => t.name === "Stench");
    if (!entry?.save || !data.hp) continue;
    const species = /other than a ([\w ]+?)(?:\)| that)/i.exec(entry.text)?.[1]?.toLowerCase();
    const key = "Stench immunity|" + (species || source.id);
    if (victim.effects.some(e => e.key === key) || species &&
        (victim.traits?.some(t => t.name === "Stench" && t.text.toLowerCase().includes(species)) ||
         (target.base || char.sidekick?.name || "").toLowerCase() === species)) continue;
    const save = creatureSave(char,source,target,entry,{},roll);
    const event = { name:"Stench", target:target.id, save };
    if (!save.success) {
      event.condition = applyCondition(target,victim,"poisoned","Stench|" + source.id,{
        expires:expireAfter(target,"start"), boardOnly:true, caster:source.id,
      });
    } else if (/immune/i.test(entry.text)) {
      const hours = Number(/(\d+) hours?/i.exec(entry.text)?.[1] || 1);
      storeFor(char,target).effects.push({ key, name:"Stench immunity", boardOnly:!victim.hero,
        remaining:hours * 600, born:char.encounter.turn });
    }
    events.push(event);
  }
  return events;
}
