import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

import { Campaign } from "../models/Campaign.js";
import { DmScreen, mediaFiles, problem } from "../models/DmScreen.js";
import { screenCatalog } from "../models/ScreenCatalog.js";
import { memberActor } from "../models/ScreenParty.js";
import { changeHP } from "../public/js/dm/combat.js";
import { event, maxHealth } from "../public/js/dm/domain.js";
import { playerHealth, projection } from "../public/js/dm/project.js";
import { lanAddresses } from "../utils/lan.js";

function campaignFor(req) {
  const campaign = Campaign.all().find(row => row.id === req.params.id);
  if (!campaign) throw problem(404, "Campaign not found.");
  return campaign;
}

function handle(handler) {
  return async (req, res) => {
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    try {
      if (req.method !== "GET" && req.get("origin") && req.get("origin") !== `${req.protocol}://${req.get("host")}`) {
        throw problem(403, "Use this host to make changes.");
      }
      return await handler(req, res);
    } catch (error) {
      if (!error.status) console.error("DM screen", error);
      if (res.headersSent) return res.end();
      return res.status(error.status || 500).json({ error: error.status ? error.message : "Could not access the campaign screen." });
    }
  };
}

function owner(handler) {
  return handle((req, res) => {
    const c = campaignFor(req);
    const user = req.session.user;
    if (user.role !== "dm" || c.dm.id !== user.id) throw problem(404, "Campaign not found.");
    return handler(req, res, c);
  });
}

function player(handler) {
  return handle(async (req, res) => {
    const c = campaignFor(req);
    const member = c.members.find(m => m.id === req.session.user.id);
    if (req.session.user.role !== "player" || !member) throw problem(404, "Campaign not found.");
    const screen = await DmScreen.open(c);
    const a = screen.record.state.party.find(p => p.sheetId === member.characterId);
    if (!a) throw problem(404, "The linked character is unavailable.");
    return handler(req, res, screen, a);
  });
}

// A table can have several viewers polling the same multi-MB campaign.
// Screen saves replace the file atomically. Reuse only the projected response,
// and always check the current membership or projector key before serving it.
const displays = new Map();
function tableResponse(screen) {
  const file = statSync(screen.path, { bigint: true, throwIfNoEntry: false });
  const stamp = file && [file.dev, file.ino, file.size, file.mtimeNs, file.ctimeNs].join(":");
  const cached = displays.get(screen.path);
  if (cached && cached.stamp === stamp) return cached;
  const view = projection(DmScreen.load(screen.campaign).record.state);
  const json = JSON.stringify(view);
  const etag = '"' + createHash("sha256").update(json).digest("hex") + '"';
  const data = { stamp, json, etag, image: view.card?.image };
  displays.set(screen.path, data);
  if (displays.size > 8) displays.delete(displays.keys().next().value);
  return data;
}

function audience(handler) {
  return handle((req, res) => {
    const c = campaignFor(req);
    const screen = new DmScreen(c);
    const token = req.get("X-Table-Key");
    // A link-bearing request never falls back to a signed-in DM session.
    const valid = token ? token === screen.link : req.session?.user && c.includes(req.session.user);
    if (!valid) throw problem(404, "This display is unavailable.");
    return handler(req, res, screen, tableResponse(screen));
  });
}

function sendMedia(res, screen, file) {
  const path = screen.mediaPath(file);
  if (!existsSync(path)) throw problem(404, "Media not found.");
  res.sendFile(path, { cacheControl: false });
}

function *archive(screen) {
  const { id, name, notes, edition, description, members } = screen.campaign;
  const campaign = { id, name, notes, edition, description, members: members.map(({ username, characterId }) => ({ username, characterId })) };
  const files = new Set(mediaFiles(screen.record.state));
  yield `{"format":"vault-screen-1","campaign":${JSON.stringify(campaign)},"screen":${JSON.stringify(screen)},"versions":[`;
  let comma = "";
  for (const row of screen.record.history) {
    const version = screen.version(row.revision);
    for (const file of mediaFiles(version.state)) files.add(file);
    yield comma + JSON.stringify(version);
    comma = ",";
  }
  yield '],"media":{';
  comma = "";
  for (const file of files) {
    const path = screen.mediaPath(file);
    if (!existsSync(path)) continue;
    yield `${comma}"${file}":"${readFileSync(path).toString("base64")}"`;
    comma = ",";
  }
  yield "}}";
}

const compress = promisify(gzip);
let catalog;

// Only the published reference data is common to campaigns. Revalidate it
// through the owner route on every visit, including after a profile switch.
async function catalogResponse() {
  const json = Buffer.from(JSON.stringify(await screenCatalog()));
  const etag = 'W/"' + createHash("sha256").update(json).digest("hex") + '"';
  return { json, etag, compressed: await compress(json, { level: 4 }) };
}

export default {
  screen: owner((req, res, campaign) => {
    res.render("screen", { campaign: campaign.summary(req.session.user.id), username: req.session.user.username });
  }),

  catalog: owner(async (req, res) => {
    catalog ??= catalogResponse().catch(error => { catalog = null; throw error; });
    const { json, etag, compressed } = await catalog;
    res.type("json").vary("Accept-Encoding").set({ "Cache-Control": "private, no-cache", "ETag": etag });
    if (req.fresh) return res.status(304).end();
    if (req.acceptsEncodings("gzip")) {
      return res.set("Content-Encoding", "gzip").send(compressed);
    }
    res.send(json);
  }),

  load: owner(async (req, res, campaign) => {
    const screen = await DmScreen.open(campaign);
    if (String(screen.record.revision) === req.query.since) return res.sendStatus(204);
    res.json({ ...screen.record, link: screen.link,
      campaign: { name: campaign.name, description: campaign.description, notes: campaign.notes,
        code: campaign.code, addresses: res.locals.desktop ? [] : lanAddresses(req.socket) } });
  }),

  save: owner((req, res, campaign) => {
    const screen = DmScreen.load(campaign);
    const { revision, state, label, operation } = req.body || {};
    if (operation && operation === screen.record.operation) return res.json(screen.summary());
    if (revision !== screen.record.revision) {
      return res.status(409).json({ error: "Screen changed on another device.", current: screen.record });
    }
    res.json(screen.save(state, revision, label, operation));
  }),

  snapshot: owner((req, res, campaign) => {
    const screen = DmScreen.load(campaign);
    if (req.params.revision === "list") return res.json(screen.record.history);
    res.json(screen.version(Number(req.params.revision)));
  }),

  export: owner(async (req, res, campaign) => {
    const screen = await DmScreen.open(campaign);
    res.attachment(`vault-${campaign.id}.json`);
    Readable.from(archive(screen)).on("error", error => {
      console.error("Screen export", error);
      res.destroy();
    }).pipe(res);
  }),

  refresh: owner(async (req, res, campaign) => {
    const member = campaign.members.find(m => m.characterId === req.params.sheet);
    if (!member) throw problem(404, "Character not found.");
    const pc = await memberActor(member);
    if (!pc) throw problem(404, "Character not found.");
    res.json(pc);
  }),

  media: owner((req, res, campaign) => sendMedia(res, new DmScreen(campaign), req.params.file)),
  upload: owner((req, res, campaign) => {
    new DmScreen(campaign).addMedia(req.params.file, req.body);
    res.sendStatus(204);
  }),

  link: owner((req, res, campaign) => {
    if (typeof req.body?.enabled !== "boolean") throw problem(400, "Specify whether to enable a link.");
    res.json({ token: new DmScreen(campaign).changeLink(req.body.enabled) });
  }),

  table: handle((req, res) => res.render("table")),
  live: audience((req, res, screen, { json, etag }) => {
    res.set("ETag", etag);
    if (req.get("If-None-Match") === etag) return res.status(304).end();
    res.type("json").send(json);
  }),
  visual: audience((req, res, screen, { image }) => {
    if (!image || image !== req.params.file) throw problem(404, "No image on display.");
    sendMedia(res, screen, image);
  }),

  stats: player((req, res, screen, a) => res.json(playerHealth(screen.record.state, a.sheetId))),
  updateHealth: player((req, res, screen, a) => {
    const { revision, state } = screen.record;
    const { hp, temp, previous } = req.body || {};
    if (!Number.isSafeInteger(hp) || hp < 0 || hp > maxHealth(state, a) ||
        !Number.isSafeInteger(temp) || temp < 0 || temp > 1000000) throw problem(400, "Invalid hit points.");
    if (previous?.hp !== a.hp || previous?.temp !== a.temp) throw problem(409, "Your HP changed at the table. Refresh and try again.");
    const loss = (a.hp + a.temp) - (hp + temp);
    if (loss > 0 && hp <= a.hp && temp <= a.temp && (hp === a.hp || !temp)) {
      changeHP(state, a, "damage", loss, "", "normal");
    } else {
      a.temp = temp;
      changeHP(state, a, "set", hp);
    }
    event(state, `${a.name} updated their HP`);
    screen.save(state, revision, `${a.name} updated HP`);
    res.json(playerHealth(state, a.sheetId));
  }),
};
