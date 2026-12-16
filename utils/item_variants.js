// The listed requirements are alternatives, each containing mandatory fields.
// Exclusions disqualify a base when any listed property matches.
function matches(item, key, test) {
  const field = item[key];
  return [test].flat().some(value => Array.isArray(field) ? field.includes(value) : field === value);
}

function accepts(template, item) {
  return template.requires.some(group => Object.entries(group).every(([k, v]) => matches(item, k, v))) &&
    !Object.entries(template.excludes || {}).some(([k, v]) => matches(item, k, v));
}

function calculate(expression, base) {
  const formula = /^\[\[baseItem\.(weight|value)\]\] ([+*]) (\d+)$/.exec(expression);
  if (!formula || !Number.isFinite(base[formula[1]])) return undefined;
  return formula[2] === "+" ? base[formula[1]] + Number(formula[3]) : base[formula[1]] * Number(formula[3]);
}

export function variantName(template, base) {
  const name = template.nameRemove ? base.name.replace(template.nameRemove, "") : base.name;
  return (template.namePrefix || "") + name + (template.nameSuffix || "");
}

export function materialize(template, base) {
  if (!base || !accepts(template, base)) throw Object.assign(new Error("Choose a compatible base item"), { status: 400 });
  const { requires, excludes, namePrefix, nameSuffix, nameRemove, ...inherited } = template;
  const item = { ...base, ...inherited, name: variantName(template, base),
    baseItem: base.name + "|" + base.source, variant: template.name };
  if (template.weightExpression) item.weight = calculate(template.weightExpression, base);
  else if (template.weightMult && typeof base.weight === "number") item.weight = base.weight * template.weightMult;
  // Magic items have no shop price unless the template explicitly supplies one.
  item.value = template.valueExpression ? calculate(template.valueExpression, base) :
    template.valueMult && base.value != null ? base.value * template.valueMult : template.value;
  const replace = value => typeof value === "string" ? value.replace(/\{=(\w+)(?:\/(\w+))?\}/g, (raw, key, style) => {
    if (key !== "baseName") return item[key] ?? raw;
    if (style === "l") return base.name.toLowerCase();
    if (style === "a" || style === "at") {
      const article = /^[aeiou]/i.test(base.name) ? "an" : "a";
      return style === "at" ? article[0].toUpperCase() + article.slice(1) : article;
    }
    return base.name;
  }) : value;
  if (template.entries) item.entries = JSON.parse(JSON.stringify(template.entries), (key, value) => replace(value));
  return item;
}

export function variantIndex(rows, bases) {
  const templates = [];
  const lookup = new Map();
  const variants = new Map();
  for (const raw of rows) {
    const template = { ...raw.inherits, name: raw.name.replace(/ \(\*\)$/, ""), edition: raw.edition,
      requires: raw.requires, excludes: raw.excludes, entries: raw.inherits.entries || raw.entries };
    templates.push(template);
    const options = bases.filter(base => accepts(template, base)).map(base => {
      const name = variantName(template, base);
      const factory = () => materialize(template, base);
      const key = name.toLowerCase();
      for (const id of [key, key + "|" + template.source.toLowerCase()]) {
        if (!lookup.has(id)) lookup.set(id, factory);
      }
      return { name, base, id: base.name + "|" + base.source };
    });
    variants.set(template, options);
  }
  return {
    templates, variants,
    find: (name, source) => lookup.get((name + (source ? "|" + source : "")).toLowerCase())?.(),
  };
}
