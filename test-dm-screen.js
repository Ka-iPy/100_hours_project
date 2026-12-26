import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { launch, nextTurn } from "./public/js/dm/combat.js";
import { newEncounter, scene } from "./public/js/dm/domain.js";
import { Library } from "./public/js/dm/library.js";
import { mergeChanges } from "./public/js/dm/store.js";

const directory = mkdtempSync(join(tmpdir(), "vault-screen-"));
process.env.CHARACTER_DIR = directory;
const { createApp } = await import("./app.js");
const { Campaign } = await import("./models/Campaign.js");
const { CharacterBuilder } = await import("./models/CharacterBuilder.js");
const { default: loader } = await import("./data/loader.js");
const app = await createApp({ configure(app) {
  app.use((req, res, next) => {
    const id = req.get("test-user");
    req.session = { user: id && { id, username: id, role: id === "player" ? "player" : "dm" } };
    req.flash = () => {};
    next();
  });
} });
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");

try {
  const hero = new CharacterBuilder(loader).build({
    name: "Pip", race: "Human", classes: [{ name: "Fighter", level: 3, source: "PHB" }],
    backgrounds: [{ name: "Soldier", source: "PHB" }],
  });
  hero.playerID = "player";
  await hero.save();
  const campaign = new Campaign({ id: "dm", username: "DM" }, "Road to the Gate", "");
  campaign.members.push({ id: "player", username: "P", characterId: hero.id });
  campaign.save();
  const path = "/campaigns/" + campaign.id;
  const screen = path + "/screen";
  const live = "/table/" + campaign.id + "/live";
  async function request(url, user = "dm", status = 200, body, token) {
    const headers = { "test-user": user, "Content-Type": "application/json" };
    if (token) headers["X-Table-Key"] = token;
    const res = await fetch("http://127.0.0.1:" + server.address().port + url, {
      headers, method: !body ? "GET" : url.endsWith("/link") ? "POST" : "PUT", body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(res.status, status, url);
    return res.headers.get("content-type")?.includes("application/json") ? res.json() : res.text();
  }
  assert.match(await request(screen), /src="\/js\/dm\/screen.js"/);
  assert.match(await request("/js/dm/screen.js"), /ScreenStore/);
  await request(screen + "/state", "other", 404);
  await request(screen + "/state", "player", 404);
  const initial = await request(screen + "/state");
  assert.equal(initial.state.party[0].name, "Pip");
  const state = structuredClone(initial.state);
  const url = `http://127.0.0.1:${server.address().port}${screen}`;
  const catalog = await fetch(url + "/catalog", { headers: { "test-user": "dm" } });
  assert.equal(catalog.headers.get("cache-control"), "private, no-cache");
  assert.equal(catalog.headers.get("content-encoding"), "gzip");
  assert.ok(catalog.headers.get("etag"));
  const library = new Library(await catalog.json());
  const headers = { "test-user": "dm", "If-None-Match": catalog.headers.get("etag"), "Cache-Control": "max-age=0" };
  assert.equal((await fetch(url + "/catalog", { headers })).status, 304);
  assert.equal((await fetch(url + "/catalog", { headers: { ...headers, "test-user": "player" } })).status, 404);
  const privateState = await fetch(url + "/state", { headers });
  assert.equal(privateState.headers.get("cache-control"), "private, no-store");
  await privateState.body.cancel();
  library.refresh(state);
  assert.match(library.search("Shortsword", "item")[0].text, /1d6 piercing damage/);
  const goblin = library.search("Goblin", "monster")[0];
  assert.equal(goblin.name, "Goblin");
  const encounter = newEncounter("At the gate");
  encounter.groups.push({ creature: goblin, count: 1, held: true });
  scene(state).secrets = "A secret passage";
  launch(state, encounter);
  nextTurn(state);
  const save = { revision: initial.revision, operation: "start", state };
  const started = await request(screen + "/state", "dm", 200, save);
  assert.equal((await request(screen + "/state", "dm", 200, save)).revision, started.revision);
  assert.deepEqual(await request(live, "player"), { blank: true });
  const health = await request(path + "/health", "player");
  const change = { hp: health.hp - 1, temp: 0, previous: health };
  await request(path + "/health", "player", 200, change);
  await request(path + "/health", "player", 409, change);
  const local = structuredClone(state);
  const image = "0123456789abcdef01234567.png";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const upload = await fetch(url + "/media/" + image, {
    method: "PUT", headers: { "test-user": "dm", "Content-Type": "application/octet-stream" }, body: png,
  });
  assert.equal(upload.status, 204);
  const visual = user => fetch(`http://127.0.0.1:${server.address().port}/table/${campaign.id}/visual/${image}`, {
    headers: { "test-user": user },
  });
  Object.assign(local.display, { blank: false, track: true, names: true, health: true, card: { image } });
  const conflict = await request(screen + "/state", "dm", 409, {
    revision: started.revision, operation: "display", state: local,
  });
  const merged = mergeChanges(state, local, conflict.current.state);
  assert.equal(merged.party[0].hp, change.hp);
  await request(screen + "/state", "dm", 200, {
    revision: conflict.current.revision, operation: "merged", state: merged,
  });
  assert.throws(() => mergeChanges(10, 9, 8), /Both devices/);
  const view = await request(live, "player");
  assert.deepEqual(view.order.map(row => row.name), ["Pip"]);
  assert.doesNotMatch(JSON.stringify(view), /secret passage|Goblin|sheetId|maxHP/);
  const poll = async (user, tag) => fetch("http://127.0.0.1:" + server.address().port + live, {
    headers: { "test-user": user, ...(tag && { "If-None-Match": tag }) },
  });
  const first = await poll("player");
  const tag = first.headers.get("etag");
  assert.ok(tag);
  assert.deepEqual(await first.json(), view);
  assert.equal((await poll("player", tag)).status, 304);
  assert.equal((await poll("other", tag)).status, 404);
  const picture = await visual("player");
  assert.equal(picture.status, 200);
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), png);
  assert.equal((await visual("other")).status, 404);
  await request(live, "other", 404);
  const link = await request(screen + "/link", "dm", 200, { enabled: true });
  assert.deepEqual(await request(live, "", 200, null, link.token), view);
  await request(screen + "/link", "dm", 200, { enabled: false });
  await request(live, "", 404, null, link.token);
  const old = await request(screen + "/versions/" + started.revision);
  assert.equal(old.state.party[0].hp, health.hp);
  assert.equal(old.state.display.blank, true);
  const latest = await request(screen + "/state");
  latest.state.display.blank = true;
  await request(screen + "/state", "dm", 200, {
    revision: latest.revision, operation: "blank", state: latest.state,
  });
  const blanked = await poll("player", tag);
  assert.equal(blanked.status, 200);
  assert.deepEqual(await blanked.json(), { blank: true });
  assert.equal((await visual("player")).status, 404);
  console.log("DM screen, catalog, party sync, version history and restricted table projection passed.");
} finally {
  server.close();
  rmSync(directory, { force: true, recursive: true });
}
