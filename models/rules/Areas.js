// Positions are the occupied grid points in feet. A diagonal costs one square.
const axes = ["x", "y", "z"];
const vector = (from, to) => axes.map(axis => (to[axis] ?? 0) - (from[axis] ?? 0));
export const distance = (from, to) => Math.max(...vector(from, to).map(Math.abs));

export function inArea(point, origin, area, aim) {
  const { type, size, width = 5, height = size } = area;
  if (!Number.isFinite(size) || size < 0) return false;
  const [x, y, z] = vector(origin, point);
  if (type === "square") return Math.max(Math.abs(x), Math.abs(y)) <= size / 2 && z === 0;
  if (type === "cube") return distance(point, origin) <= size / 2;
  if (type === "cylinder") return z >= 0 && z <= height && Math.hypot(x, y) <= size;
  if (["radius", "sphere", "hemisphere", "emanation"].includes(type))
    return (type !== "hemisphere" || z >= 0) && Math.hypot(x, y, z) <= size;
  if (!aim || !["cone", "line"].includes(type)) return false;
  const direction = vector(origin, aim);
  const length = Math.hypot(...direction);
  if (!length) return false;
  const [dx, dy, dz] = direction;
  const along = (x * dx + y * dy + z * dz) / length;
  const perpendicular = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
  return along > 0 && along <= size + 1e-8 && perpendicular <= (type === "cone" ? along : width) / 2 + 1e-8;
}

const areas = new WeakMap();
export function areaFor(spell) {
  if (areas.has(spell)) return areas.get(spell);
  const { type, distance: reach } = spell.range || {};
  const text = JSON.stringify(spell.entries || []);
  const width = /([\d]+)(?: feet|[- ]foot)[- ]wide/i.exec(text);
  const height = /(\d+)(?: feet|[- ]foot)[- ](?:tall|high)/i.exec(text);
  let area;
  if (type && type !== "point" && type !== "special" && Number.isFinite(reach?.amount)) {
    area = { type, size: reach.amount, self: true };
  } else if (spell.areaTags?.length) {
    const size = /(\d+)[- ]foot(?:[- ]radius)?(?:,? \d+[- ]foot[- ](?:tall|high))? (?:\{@variantrule )?(sphere|cylinder|cube|emanation|hemisphere)/i.exec(text);
    if (size) area = { type: size[2].toLowerCase(), size: Number(size[1]), self: reach?.type === "self" };
    else if (spell.areaTags.includes("R")) {
      const radius = /(\d+)[- ]foot[- ]radius/i.exec(text);
      if (radius) area = { type: "radius", size: Number(radius[1]), self: reach?.type === "self" };
    }
  }
  if (area?.type === "line" && width) area.width = Number(width[1]);
  if (area?.type === "cylinder" && height) area.height = Number(height[1]);
  areas.set(spell, area);
  return area;
}

// Creature attacks use both the 2014 prose and the 2024 tagged area syntax.
// Only a saving throw aimed at a group can be expanded into a single burst.
export function creatureArea(text) {
  if (/\bone (?:\w+ )?creature\b/i.test(text.split(".")[0])) return;
  text = text.split(/\b(?:while|on a failed save|on a successful save)\b/i)[0];
  const shape = /(\d+)[- ]foot(?:[- ]radius)? (cone|line|sphere|emanation|radius)\b/i.exec(text);
  const line = /\bline (?:that is )?(\d+) feet long/i.exec(text);
  const around = /\beach (?:other |(?:Tiny|Small|Medium|Large|Huge) or smaller )?(?:creature|enemy) within (\d+) feet/i.exec(text);
  if (!shape && !line && !around) return;
  const point = /\bpoint (?:(?:of [^.,]+?choice|on the ground|[^.,]+?can see) )?(?:within|up to) (\d+) feet/i.exec(text);
  const type = shape?.[2].toLowerCase() ?? (line ? "line" : "radius");
  const size = Number(shape?.[1] ?? line?.[1] ?? around[1]);
  const area = { type, size, self: !point };
  if (point) {
    area.range = Number(point[1]);
    if (/can see/i.test(point[0])) area.sight = true;
    if (/on the ground/i.test(point[0])) area.ground = true;
  }
  if (type === "line") area.width = Number(/(\d+)(?: feet|[- ]foot)[- ]wide/i.exec(text)?.[1] ?? 5);
  if (/each enemy|each hostile creature/i.test(text)) area.hostile = true;
  if (/each creature of .*?choice/i.test(text)) area.choose = true;
  return area;
}
