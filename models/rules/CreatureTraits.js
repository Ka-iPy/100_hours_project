// The same stat block can be a sidekick, a transformed character or another
// participant. Keep applicability independent from how that character rolls.
export function creatureRollTraits(traits, fields) {
  const rows = [];
  const { roll, against, check, skill, sense, sunlight } = fields;
  const save = roll === "save", attack = roll === "attack";
  const ability = roll === "check" || roll === "initiative";
  const magic = fields.magical || fields.spellSource;
  function add(name, active, reason, kind = "advantage") {
    rows.push({ name, active:!!active, reason, kind });
  }
  for (const { name, text } of traits || []) {
    switch (name) {
      case "Pack Tactics": add(name,attack && fields.adjacentAlly,"Requires an ally adjacent to the target"); break;
      case "Sure-Footed": add(name,save && ["strength","dexterity"].includes(check) && against === "prone","Only against being knocked prone"); break;
      case "Magic Resistance": add(name,save && magic,"Requires a save against magic"); break;
      case "Gnome Cunning":
        add(name,save && magic && ["intelligence","wisdom","charisma"].includes(check),"Requires a mental save against magic");
        break;
      case "Fey Ancestry": add(name,save && against === "charmed","Only against charm"); break;
      case "Dark Devotion": add(name,save && ["charmed","frightened"].includes(against),"Only against charm or fear"); break;
      case "Stout Resilience": case "Dwarven Resilience": add(name,save && against === "poisoned","Only against poison"); break;
      case "Brave": add(name,save && against === "frightened","Only against fear"); break;
      case "Sunlight Sensitivity":
        add(name,sunlight && (attack || ability && skill === "perception" && (fields.sight || sense === "sight")),
          "Requires direct sunlight and an attack or sight-based Perception","disadvantage");
        break;
      case "Sun Sickness": case "Sunlight Weakness":
        add(name,sunlight && (ability || save || attack),"Requires direct sunlight","disadvantage");
        break;
      case "Blood Frenzy":
        add(name,attack && fields.targetInjured && (fields.melee || !/melee attack/i.test(text)),"Requires a wounded target and an eligible attack");
        break;
      case "Ambusher":
        add(name,attack && fields.round === 1 && (/surprised/i.test(text) ? fields.targetSurprised : fields.targetHasNotActed),
          "Requires an eligible target in the first round");
        break;
      default:
        if (name.startsWith("Keen ")) add(name,ability && skill === "perception" && name.toLowerCase().includes(sense || "none"),
          "Choose an applicable sense for Perception");
    }
  }
  return rows;
}

export function conditionalDefense(data, key, type, options) {
  return data.conditional?.[key]?.some(e => {
    const spell = options.spell || options.spellSource;
    const magical = options.magical || spell;
    if (e.special === "damage from spells") return !!spell;
    if (e.special === "See Living Shadow") return options.light !== "bright" && !["radiant","psychic"].includes(type);
    if (!e[key]?.includes(type)) return false;
    const note = [e.preNote,e.note].join(" ");
    if (/Bless spell/i.test(note)) return options.attack && options.blessed && !spell;
    if (/dim light or darkness/i.test(note)) return ["dim","darkness"].includes(options.light);
    if (/from magic weapons/i.test(note)) return options.attack && magical && !spell && (!/by good creatures/i.test(note) || options.good);
    if (!/nonmagical/i.test(note) || magical || /attacks/i.test(note) && !options.attack) return false;
    return !(options.silvered && /silvered/i.test(note)) && !(options.adamantine && /adamantine/i.test(note));
  });
}

export function fortitudeSave(traits, values, amount, critical, test) {
  const rule = traits?.find(t => t.name === "Undead Fortitude");
  if (!rule || critical || !amount) return;
  const bypass = /unless the damage is fire/i.test(rule.text) ? "fire" : "radiant";
  if (values.some(v => v.type === bypass && v.amount)) return;
  const dc = amount + 5;
  const save = dc <= 1000 ? test(dc) : { target:dc, success:false };
  return { ...save, name:rule.name };
}

export function suppressRegeneration(store, traits, values) {
  const entry = traits?.find(t => t.name === "Regeneration");
  if (!entry) return;
  const types = entry.text.match(/\b(?:acid|cold|fire|radiant|necrotic|lightning)\b/gi)?.map(t => t.toLowerCase()) || [];
  const stop = values.find(v => v.amount && types.includes(v.type));
  if (stop) store.regenerationBlocked = stop.type;
}

export function regenerate(store, traits, hp, max, heal) {
  const entry = traits?.find(t => t.name === "Regeneration");
  const blocked = store.regenerationBlocked;
  delete store.regenerationBlocked;
  if (!entry || store.life?.dead || store.regenerationDeath || hp >= max || !hp && /at least 1 hit point/i.test(entry.text)) return;
  if (blocked && !hp && /dies only if/i.test(entry.text)) {
    if (store.life) store.life.cause = "Regeneration suppressed at zero hit points";
    else store.regenerationDeath = blocked;
    return { name:entry.name, prevented:"Died with regeneration suppressed by " + blocked };
  }
  if (blocked) return { name:entry.name, prevented:"Suppressed by " + blocked };
  const amount = Number(/regains (\d+) hit points/i.exec(entry.text)?.[1]);
  if (amount) return { name:entry.name, ...heal(amount) };
}

export function advanceInfection(store, effect, rounds) {
  if (!effect.spores) return;
  const left = effect.remaining - rounds;
  if (left <= 0) {
    if (store.life) store.life.cause = "Gas Spore infection";
    else store.hp = 0;
  } else if (left <= effect.spores.poisonAt && !effect.conditions.includes("poisoned")) {
    effect.conditions.push("poisoned");
  }
}

export function creatureMobility(data) {
  const features = [...data.traits || [], ...data.actions || []];
  const bonus = [], moves = [];
  for (const { name } of features) {
    if (name === "Nimble Escape" || name === "Elusive") bonus.push("disengage","hide");
    if (name === "Escape") bonus.push("dash","disengage");
    if (["Slippery","Low Cunning"].includes(name) && data.actions?.some(a => a.name === name && a.cost === "bonus")) bonus.push("disengage");
    if (name === "Sprint") bonus.push("dash");
    if (name === "Shadow Stealth" && data.light !== "bright") bonus.push("hide");
    if (name === "Bubble Dash" && data.terrain === "water" || name === "Aggressive") moves.push(name);
  }
  return { bonus:[...new Set(bonus)], moves:[...new Set(moves)] };
}

export function trackApproach(actor, before, to, feet, mode) {
  const direction = ["x","y","z"].map(k => (to[k] - before[k]) / feet);
  const old = actor.budget.approachPath;
  const same = old?.mode === mode && old.direction.every((d,i) => d === direction[i]);
  actor.budget.approachPath = { direction, mode, feet:feet + (same ? old.feet : 0) };
}

export function straightApproach(actor, target, minimum, path) {
  if (!path || path.feet < minimum) return false;
  const delta = ["x","y","z"].map(k => target.position[k] - actor.position[k]);
  const length = Math.max(...delta.map(Math.abs));
  return length > 0 && path.direction.every((d,i) => d * length === delta[i]);
}

export function approachAttack(actor, data, target, victim, entry, ranged) {
  const pending = actor.budget.approachPath;
  delete actor.budget.approachPath;
  const moved = /moved (?:at least )?(\d+)\+? feet straight toward/i.exec(entry.text);
  if (moved) {
    const allowed = !entry.maxSize || "TSMLHG".indexOf(victim.size) <= "TSMLHG".indexOf(entry.maxSize);
    const charge = straightApproach(actor,target,Number(moved[1]),pending) && allowed;
    const replaces = /damage, or .*? damage if /i.test(entry.text);
    if (!charge) return { ...entry, damage:entry.damage.slice(0,1), conditions:[], save:null };
    return { ...entry, damage:replaces ? entry.damage.slice(1) : entry.damage, charged:true,
      follow:/another Claws attack/i.test(entry.text) ? "Claws" : undefined };
  }
  if (ranged || !pending) return entry;
  for (const t of data.traits || []) {
    if (!["Charge","Pounce","Trampling Charge","Dive Attack"].includes(t.name)) continue;
    const feet = /at least (\d+) feet straight/i.exec(t.text)?.[1];
    if (!feet || !straightApproach(actor,target,Number(feet),pending)) continue;
    const name = /hits it with (?:an? )?([\w ]+?) attack/i.exec(t.text)?.[1]?.toLowerCase();
    if (t.name === "Dive Attack" ? pending.mode !== "fly" || pending.direction[2] >= 0 : name !== entry.name.toLowerCase()) continue;
    const dice = /extra \d+ \((\d+d\d+)\)/i.exec(t.text)?.[1];
    const damage = dice && entry.damage[0] ? [...entry.damage,{ expression:dice,type:entry.damage[0].type }] : entry.damage;
    const follow = t.name === "Pounce" ? "Bite" : t.name === "Trampling Charge" ? "Hooves" : undefined;
    return { ...entry, charged:true, damage, conditions:[...entry.conditions,...t.conditions], save:t.save || entry.save, follow };
  }
  return entry;
}
