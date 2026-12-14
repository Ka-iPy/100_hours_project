import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { writeJSON } from "./utils/atomic_json.js";

// Dry run by default. Only migrate a character with one unambiguous owner.
const apply = process.argv.includes("--apply");
const root = fileURLToPath(new URL("./data/", import.meta.url));
const usersPath = path.join(root, "users.json");
const characters = path.join(root, "generated", "characters");
const users = JSON.parse(fs.readFileSync(usersPath, "utf8"));
let assigned = 0;
for (const user of users) {
  if (!user.id) {
    user.id = randomUUID();
    assigned++;
  }
}
if (apply && assigned) writeJSON(usersPath, users);
let migrated = 0;
if (fs.existsSync(characters)) {
  for (const file of fs.readdirSync(characters).filter((name) => name.endsWith(".json"))) {
    const target = path.join(characters, file);
    const data = JSON.parse(fs.readFileSync(target, "utf8"));
    if (data.playerID) continue;
    const owners = users.filter((user) => data.player &&
      (user.id === data.player || user.username === data.player));
    if (owners.length !== 1) {
      console.warn("Unresolved owner", file);
      continue;
    }
    data.playerID = owners[0].id;
    data.player = owners[0].username;
    if (apply) writeJSON(target, data);
    migrated++;
  }
}
console.log(apply ? "Applied" : "Dry run", { assigned, migrated });
