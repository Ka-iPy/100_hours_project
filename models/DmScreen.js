import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { campaignDirectory } from "./Campaign.js";
import { memberActor } from "./ScreenParty.js";
import { actors, find, modeNames, newScreen } from "../public/js/dm/domain.js";
import { writeJSON } from "../utils/atomic_json.js";

const historyLimit = 40;
const json = path => JSON.parse(readFileSync(path, "utf8"));
const id = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
const object = value => value && typeof value === "object" && !Array.isArray(value);
const recordList = rows => Array.isArray(rows) && rows.every(object);
const distinct = rows => recordList(rows) && rows.every(row => id(row.id)) &&
  new Set(rows.map(row => row.id)).size === rows.length;
const numeric = value => Number.isSafeInteger(value) && value >= 0;
export const mediaPattern = /^[a-f0-9]{24}\.(?:jpg|png|webp|mp3|ogg|wav)$/;

export function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

// Check invariants before replacing a playable version. Unknown annotations
// remain private: player responses are separately projected, never redacted.
export function validateScreen(s) {
  const bad = message => { throw problem(400, "Invalid screen: " + message); };
  if (!object(s) || s.schema !== 1 || !["2014", "2024"].includes(s.edition) ||
      !modeNames.includes(s.mode) || !numeric(s.clock)) bad("rules or clock");
  for (const key of ["sessions", "party", "monsters", "npcs", "encounters", "reports", "houseRules",
    "macros", "tables", "maps", "sounds", "handouts", "log", "layouts"]) {
    if (!distinct(s[key])) bad(key);
  }
  if (!Array.isArray(s.pins) || !s.pins.every(p => typeof p === "string") || !object(s.layout) ||
      !object(s.world) || !distinct(s.world.items) || !distinct(s.world.records) || !numeric(s.world.gold)) bad("world or layout");
  if (!find(s.sessions, s.sessionId)) bad("session");
  for (const entry of s.sessions) {
    if (!distinct(entry.scenes) || !find(entry.scenes, entry.sceneId) || !distinct(entry.jots) ||
        entry.scenes.some(scene => !Array.isArray(scene.npcIds) || !Array.isArray(scene.encounterIds))) bad("scene");
  }
  if (s.combat && (!distinct(s.combat.enemies) || !Array.isArray(s.combat.order) ||
      !numeric(s.combat.round) || s.combat.round < 1 || s.combat.enemies.length > 300)) bad("encounter");
  const all = actors(s);
  if (!distinct(all)) bad("duplicate participant");
  const ids = new Set(all.map(a => a.id));
  if (s.combat && (new Set(s.combat.order).size !== s.combat.order.length ||
      s.combat.order.some(key => !ids.has(key)) || (s.combat.active && !s.combat.order.includes(s.combat.active)))) {
    bad("turn order");
  }
  const sheets = new Set();
  for (const a of all) {
    if (!["pc", "monster", "lair"].includes(a.kind) || typeof a.name !== "string" ||
        !numeric(a.hp) || !numeric(a.maxHP) || !a.maxHP || a.hp > a.maxHP || !numeric(a.temp) ||
        !numeric(a.exhaustion) || a.exhaustion > 6 || !distinct(a.effects) || !distinct(a.resources) ||
        !distinct(a.checks) || !recordList(a.recharge) || !object(a.saves) || !object(a.passives) ||
        !["resist", "immune", "vulnerable", "conditionImmune"].every(k => Array.isArray(a[k]))) bad("participant");
    if (a.sheetId && (!id(a.sheetId) || sheets.has(a.sheetId))) bad("linked character");
    if (a.sheetId) sheets.add(a.sheetId);
  }
  for (const e of s.encounters) {
    if (!recordList(e.groups) || e.groups.some(g => !object(g.creature) || !Array.isArray(g.creature.actions) ||
        !numeric(g.count) || !g.count || g.count > 150)) bad("encounter groups");
  }
  if (s.monsters.some(m => !recordList(m.actions)) || s.tables.some(t => !recordList(t.rows))) bad("library");
  for (const map of s.maps) {
    if (!distinct(map.tokens) || !recordList(map.shapes) || !Array.isArray(map.fog) ||
        ![map.cols, map.rows].every(n => numeric(n) && n > 0 && n <= 100)) bad("map");
  }
  if (!object(s.display) || !recordList(s.display.rolls) || s.display.rolls.length > 6 ||
      typeof s.display.blank !== "boolean" || (s.display.card && !object(s.display.card))) bad("display");
  for (const file of mediaFiles(s)) if (!mediaPattern.test(file)) bad("asset");
  return s;
}

export function mediaFiles(s) {
  return [...new Set([
    ...s.maps.map(m => m.image), ...s.handouts.map(h => h.image), ...s.npcs.map(n => n.portrait),
    ...s.sounds.map(track => track.file), s.display.card?.image,
  ].filter(Boolean))];
}

export class DmScreen {
  constructor(campaign, record = null) {
    if (!id(campaign.id)) throw problem(404, "Campaign not found.");
    this.campaign = campaign;
    this.dir = join(campaignDirectory, campaign.id);
    this.path = join(this.dir, "screen.json");
    this.record = record || { revision: 0, state: newScreen(campaign.edition), history: [] };
  }

  static fromJSON(record, campaign) {
    return new DmScreen(campaign, record);
  }

  toJSON() {
    return this.record;
  }

  static load(campaign) {
    const screen = new DmScreen(campaign);
    return existsSync(screen.path) ? DmScreen.fromJSON(json(screen.path), campaign) : screen;
  }

  static async open(campaign) {
    const screen = DmScreen.load(campaign);
    const { state } = screen.record;
    const added = campaign.members.filter(m => !state.party.some(p => p.sheetId === m.characterId));
    const detached = state.party.filter(a => a.sheetId && !campaign.members.some(m => m.characterId === a.sheetId));
    for (const a of detached) {
      // Preserve a departed player's place in the scene and history without
      // granting access to the campaign or to subsequent sheet changes.
      delete a.sheetId;
      delete a.playerName;
      a.absent = true;
      a.hidden = true;
    }
    for (const member of added) {
      try {
        const a = await memberActor(member);
        if (a) state.party.push(a);
      } catch (error) {
        console.error("Could not read party character", member.characterId, error.message);
      }
    }
    if (!screen.record.revision || detached.length || added.some(m => state.party.some(a => a.sheetId === m.characterId))) {
      screen.save(state, screen.record.revision, screen.record.revision ? "Party membership" : "Created screen");
    }
    return screen;
  }

  summary() {
    const { revision, label, at, operation } = this.record;
    return { revision, label, at, operation };
  }

  save(state, revision, label, operation = "") {
    validateScreen(state);
    if (Buffer.byteLength(JSON.stringify(state)) > 5 * 1024 * 1024) throw problem(413, "Screen data exceeds the 5 MB limit. Export and archive older sessions.");
    mkdirSync(this.dir, { recursive: true });
    // Re-read at the synchronous commit boundary, including after an async sheet import.
    const previous = existsSync(this.path) ? json(this.path) : null;
    if (revision !== (previous?.revision || 0)) throw problem(409, "The table changed on another device.");
    const history = previous?.history || [];
    if (previous) {
      const { history: ignored, state: oldState, ...metadata } = previous;
      writeJSON(this.versionPath(previous.revision), { ...metadata, state: oldState });
      history.unshift(metadata);
    }
    const expired = history.splice(historyLimit);
    const record = { revision: revision + 1, label: String(label || "Autosave").slice(0, 140), at: Date.now(),
      operation: id(operation) ? operation : "", state, history };
    writeJSON(this.path, record);
    this.record = record;
    for (const item of expired) rmSync(this.versionPath(item.revision), { force: true });
    if ((this.campaign.edition || "2014") !== state.edition) {
      this.campaign.edition = state.edition;
      this.campaign.save();
    }
    return this.summary();
  }

  versionPath(revision) {
    return join(this.dir, `version-${revision}.json`);
  }

  version(revision) {
    if (!this.record.history.some(row => row.revision === revision)) throw problem(404, "Version no longer available.");
    return json(this.versionPath(revision));
  }

  mediaPath(file) {
    if (typeof file !== "string" || !mediaPattern.test(file)) throw problem(400, "Invalid media file.");
    return join(this.dir, "media", file);
  }

  addMedia(file, buffer) {
    const path = this.mediaPath(file);
    if (!Buffer.isBuffer(buffer)) throw problem(400, "Send a media file.");
    const formats = {
      jpg: buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
      png: buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
      webp: buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
      mp3: buffer.toString("ascii", 0, 3) === "ID3" || (buffer[0] === 255 && (buffer[1] & 0xe0) === 0xe0),
      ogg: buffer.toString("ascii", 0, 4) === "OggS",
      wav: buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE",
    };
    if (!formats[file.split(".")[1]]) throw problem(400, "Unsupported image or audio format.");
    mkdirSync(join(this.dir, "media"), { recursive: true });
    if (existsSync(path)) {
      if (readFileSync(path).equals(buffer)) return; // retry after a lost response
      throw problem(409, "That media ID already exists.");
    }
    writeFileSync(path, buffer, { mode: 0o600, flag: "wx" });
  }

  get link() {
    const file = join(this.dir, "link.json");
    return existsSync(file) ? json(file).token : "";
  }

  changeLink(enabled) {
    mkdirSync(this.dir, { recursive: true });
    const token = enabled ? randomBytes(24).toString("hex") : "";
    writeJSON(join(this.dir, "link.json"), { token });
    return token;
  }
}
