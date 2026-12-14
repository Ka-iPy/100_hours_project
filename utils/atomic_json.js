import { randomUUID } from "node:crypto";
import fs from "node:fs";

export function writeJSON(path, value) {
  const temp = path + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp, JSON.stringify(value, null, 2), { flag: "wx", mode: 0o600 });
    fs.renameSync(temp, path);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
