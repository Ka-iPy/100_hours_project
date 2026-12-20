// Some expanded books omit edition on individual records (including spells).
const revisedBooks = new Set(["XPHB", "XDMG", "XMM", "EFA", "FRHoF", "LFL", "ABH"]);

export function revisedPublication(record) {
  return record?.edition === "one" || revisedBooks.has(record?.source);
}
