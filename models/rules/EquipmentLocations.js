// Ground entries are serialized snapshots. Retain the parent array so a
// temporary item can expire in place, including inside another container.
function* locations(items, ground) {
  for (const [index, entry] of items.entries()) {
    yield { entry, items, index, ground };
    for (const section of entry.storage || []) yield* locations(section.items, ground);
  }
}

export function* equipmentLocations(char) {
  yield* locations(char.equipment, false);
  yield* locations(char.encounter.ground || [], true);
}

export function craftedItems(char) {
  if (!char.encounter.artificeSerial) return [];
  return [...equipmentLocations(char)].filter(({ entry }) => entry.quantity && entry.artifice);
}
