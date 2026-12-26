import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Character } from "./Character.js";
import { writeJSON } from "../utils/atomic_json.js";

// Keep each host's campaigns with its saves, outside the character JSON index.
const root = process.env.CHARACTER_DIR || fileURLToPath(new URL("../data/generated/characters/", import.meta.url));
const directory = join(root, "campaigns");
export const campaignDirectory = directory;
const file = join(directory, "index.json");
const inviteCode = () => randomBytes(10).toString("hex");

export class Campaign {
  constructor(owner, name, description, edition = "2014") {
    this.id = randomUUID();
    this.dm = { id: owner.id, username: owner.username };
    this.name = name;
    this.description = description;
    this.edition = edition;
    this.notes = "";
    this.code = inviteCode();
    this.members = [];
  }

  static fromJSON(data) {
    return Object.assign(Object.create(Campaign.prototype), data);
  }

  toJSON() {
    return { ...this };
  }

  static all() {
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).map(Campaign.fromJSON) : [];
  }

  save() {
    const others = Campaign.all().filter(item => item.id !== this.id);
    mkdirSync(directory, { recursive: true });
    writeJSON(file, [this, ...others]);
  }

  static forProfile(user) {
    return Campaign.all().filter(c => c.includes(user)).map(c => c.summary(user.id));
  }

  includes({ id, role }) {
    if (role === "dm") return this.dm.id === id;
    return role === "player" && this.members.some(member => member.id === id);
  }

  rotateInvite() {
    this.code = inviteCode();
  }

  summary(userId) {
    return {
      id: this.id, name: this.name, edition: this.edition || "2014", dm: this.dm.username,
      isDM: this.dm.id === userId, size: this.members.length,
    };
  }

  details(user) {
    if (!this.includes(user)) return null;
    return {
      ...this.summary(user.id),
      description: this.description,
      ...(user.role === "dm" ? { notes: this.notes, code: this.code } : {}),
      party: this.members.map(({ id, username, characterId }) => ({
        username,
        character: Character.summariesForPlayer(id).find(c => c.id === characterId),
      })),
    };
  }
}
