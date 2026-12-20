import assert from "node:assert/strict";

import { searchSpells } from "./public/js/spell_search.js";

const spells = [
  { name: "Delayed Blast Fireball" },
  { name: "Fire Bolt" },
  { name: "Fireball", source: "PHB" },
  { name: "Fireball", source: "XPHB" },
  { name: "Melf’s Acid Arrow" },
  { name: "Shield" },
];
const find = text => searchSpells(spells, text);
assert.deepEqual(find(""), spells);
assert.deepEqual(find("Fireball").slice(0, 3), [spells[2], spells[3], spells[0]]);
for (const query of ["FIRE BALL", "fierball", "firebal", "firball"]) {
  assert.deepEqual(find(query).slice(0, 2), spells.slice(2, 4), query);
}
assert.deepEqual(find("frbl"), spells.slice(1, 4));
assert.equal(find("fire")[0], spells[1]);
assert.equal(find("melf's acid")[0], spells[4]);
assert.equal(find("arrow ac")[0], spells[4]);
assert.equal(find("sheild")[0], spells[5]);
assert.deepEqual(find("xyzxyz"), []);
assert.deepEqual(searchSpells([spells[3]], "fierball"), [spells[3]]);
console.log("Spell search ranking, fuzzy matches and separate printings passed.");
