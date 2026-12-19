const counts = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8 };
const repeated = (n, value) => Array(n).fill(value);
const cache = new WeakMap();
const normalize = name => name.toLowerCase().split(" (")[0].trim();
const singular = name => name.replace(/s$/, "");

// Compile only complete, bounded sequences. Each step references a real action
// from this stat block. Disarming and other temporary restrictions are checked
// on the resulting plans at use time.
export function multiattackPlans(actions, entry) {
  if (entry.name !== "Multiattack") return [];
  if (cache.has(entry)) return cache.get(entry);
  const plans = [];
  const text = entry.text.toLowerCase();
  const modes = (a, mode) => mode === "melee" ? a.melee : mode === "ranged" ? a.range : true;
  function available(index, mode, special) {
    const a = actions[index];
    return a && a !== entry && a.cost === "action" && (special || a.hit != null) && modes(a,mode);
  }
  function lookup(name, mode, special) {
    const key = singular(name.trim().replace(/^(?:(?:with|using) )?(?:its|a|the) /,""));
    return actions.findIndex((a,i) => available(i,mode,special) && singular(normalize(a.name)) === key);
  }
  function add(sequence, mode, flags = {}) {
    if (sequence.length < 2 || sequence.length > 10 || sequence.some(n => n < 0) || plans.length >= 128) return;
    const ranged = sequence.map(i => !!actions[i].range && (!actions[i].melee || mode === "ranged"));
    if (plans.some(p => p.sequence.join() === sequence.join() && p.ranged.join() === ranged.join())) return;
    const label = sequence.map((i,n) => actions[i].name + (actions[i].melee && ranged[n] ? " (ranged)" : "")).join(" + ");
    plans.push({ sequence, ranged, label, ...flags });
  }
  function combine(choices, mode, distinct = false, prefix = []) {
    if (choices.some(c => !c.length) || plans.length >= 128 || choices.length > 10) return;
    if (!choices.length) return add(prefix,mode);
    for (const i of choices[0]) {
      if (i >= 0 && (!distinct || !prefix.includes(i))) combine(choices.slice(1),mode,distinct,[...prefix,i]);
    }
  }
  const list = (names,mode) => names.split(/,\s*(?:or )?| or | and /).map(name => lookup(name,mode)).filter(i => i >= 0);
  function parse(part, mode) {
    const choices = [];
    for (const clause of part.trim().split(/,? and (?=one |two |three |four |five |six |seven |eight |uses )/)) {
      const match = /^(\w+) (.*)$/.exec(clause);
      if (!match) return;
      const [,number,rest] = match;
      if (number === "uses") {
        const times = rest.endsWith(" twice") ? 2 : 1;
        choices.push(...repeated(times,[lookup(rest.replace(/ twice$/,""),null,true)]));
        continue;
      }
      const count = counts[number];
      if (!Number.isInteger(count)) return;
      const weapon = /^(?:(melee|ranged) )?attacks?(?: with (.+)|, using (.+) in any combination|, each one with a different weapon)?$/.exec(rest);
      const kind = weapon?.[1] || mode;
      if (weapon && !weapon[2] && !weapon[3]) {
        const options = actions.map((_,i) => i).filter(i => available(i,kind));
        choices.push(...repeated(count,options));
      } else {
        const names = weapon ? weapon[2] || weapon[3] : rest.replace(/^(?:with|using) /,"").replace(/ attacks?$/,"");
        choices.push(...repeated(count,list(names,kind)));
      }
      mode = kind;
    }
    combine(choices,mode,part.includes("different weapon"));
  }

  const first = text.split(".")[0].replace(/^.*?\bmakes /,"");
  const random = /^1d(\d+) (.+) attacks$/.exec(first);
  const both = /^two (.+) attacks, two (.+) attacks, or one of each$/.exec(first);
  const series = /^.*? uses its (.+), then its (.+), and then its (.+)$/.exec(first);
  const chained = /\bif (?:that attack hits|it hits with its tentacles), [^.]+?can make one (.+?) attack against the same target/.exec(text);
  const follow = /^one attack with its (.+?)\. if this attack hits, .*?can make a melee attack using its (.+?) against the same target/.exec(text.replace(/^.*?\bmakes /,""));
  if (random && Number(random[1]) <= 10) {
    const die = Number(random[1]);
    add(repeated(die,lookup(random[2])),null,{ die, label: "1d" + die + " attacks" });
  } else if (both) combine(repeated(2,both.slice(1).map(name => lookup(name))));
  else if (series) add(series.slice(1).map(name => lookup(name,null,true)));
  else if (chained) {
    const head = /^one attack with its (.+)$/.exec(first);
    const pair = /^two attacks: one with its (.+) and one with its (.+)$/.exec(first);
    const steps = (head || pair)?.slice(1) || [];
    if (steps.length) add([...steps,chained[1]].map(name => lookup(name,"melee")),"melee",{ follow:true });
  }
  else if (follow) add(follow.slice(1).map(name => lookup(name,"melee")),"melee",{ follow:true });
  else {
    const named = /^(\w+) (?:(melee|ranged) )?attacks: (.*)$/.exec(first);
    const body = (named?.[3] ?? first).replace(/, and it can use .*$/,"");
    for (const part of body.split(/,? or (?:it makes )?(?=(?:one|two|three|four|five|six|seven|eight) )/)) {
      parse(part,named?.[2]);
    }
    const replace = /can replace one of (?:those|the) attacks with (?:a|an|its) (.+?) attack\b/.exec(text);
    if (replace) {
      const index = lookup(replace[1]);
      for (const { sequence } of [...plans]) for (let i = 0; i < sequence.length; i++) add(sequence.with(i,index));
    }
  }
  cache.set(entry,plans);
  return plans;
}
