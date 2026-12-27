import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Script } from "node:vm";

// Run the staged app outside the repository, without access to its node_modules.
const directory = mkdtempSync(join(tmpdir(), "vault-android-"));
const project = join(directory, "app");
process.env.CHARACTER_DIR = join(directory, "characters");
let vault;

async function request(path, { form, json, method, status = 200, token = vault.token } = {}) {
  const origin = "http://127.0.0.1:" + vault.server.address().port;
  const headers = { cookie: "vault=" + token, origin };
  if (json) headers["content-type"] = "application/json";
  const response = await fetch(origin + path, {
    headers, method: method || (form || json ? "POST" : "GET"), redirect: "manual",
    body: form ? new URLSearchParams(form) : JSON.stringify(json),
  });
  assert.equal(response.status, status, path + " returned " + response.status);
  return response;
}

try {
  cpSync("www/nodejs", project, { recursive: true });
  for (const path of ["data/users.json", "data/generated", "config", "profiles.json"]) {
    assert.equal(existsSync(join(project, path)), false, path);
  }
  const { startVault } = await import(pathToFileURL(join(project, "host.js")));
  vault = await startVault(directory);
  await request("/", { token: "unknown", status: 403 });
  assert.match(await (await request("/")).text(), /Switch profiles/);
  await request("/open-profile", { form: { name: "Aria" }, status: 303 });
  assert.match(await (await request("/hall")).text(), /Aria/);
  const wizard = await (await request("/createCharacter")).text();
  const url = wizard.match(/src="(\/createCharacter\/catalog.js[^"]*)"/)[1];
  const script = await (await request(url)).text();
  assert.ok(new Script(script + ";wizardData.rawRaces.length").runInNewContext() > 100);
  await request("/api/sidekicks");
  await request("/api/spellbook");
  const json = { name: "Amber", race: "Human", className: "Fighter", background: "Soldier",
    level: 1, ruleset: "2014", saveDraft: true };
  await request("/createCharacter/preview", { json });
  const { id } = await (await request("/createCharacter", { json, status: 201 })).json();
  const path = "/character/" + id;
  assert.match(await (await request(path)).text(), /Amber/);
  assert.match(await (await request(path + "/markdown")).text(), /Amber/);
  await request("/switch-profile", { form: { role: "dm" }, status: 303 });
  assert.match(await (await request("/campaigns")).text(), /Switch to Player/);
  const created = await request("/campaigns", { form: { name: "Offline test" }, status: 303 });
  const campaign = created.headers.get("location");
  assert.match(await (await request(campaign)).text(), /Open DM screen/);
  assert.match(await (await request(campaign + "/screen")).text(), /data-mobile="true"/);
  for (const asset of ["campaigns", "clipboard", "screen", "maps", "map_view", "map_tokens", "store"]) {
    await request("/js/dm/" + asset + ".js");
  }
  const state = await (await request(campaign + "/screen/state")).json();
  assert.equal(state.state.display.blank, true);
  const library = await (await request(campaign + "/screen/catalog")).json();
  assert.match(library.cards.find(c => c.name === "Shortsword" && c.source === "PHB").text, /1d6 piercing damage/);
  await request("/logout", { form: {}, status: 303 });
  const picker = await (await request("/")).text();
  const player = picker.match(/name="id" value="([^"]+)"/)[1];
  await request("/open-profile", { form: { name: "Basil" }, status: 303 });
  await request(campaign + "/screen", { status: 404 });
  assert.doesNotMatch(await (await request("/hall")).text(), /Amber/);
  await request(path, { status: 404 });
  await request(path, { method: "DELETE", status: 404 });
  const previousToken = vault.token;
  await new Promise(resolve => vault.server.close(resolve));
  vault = await startVault(directory);
  await request("/", { token: previousToken, status: 403 });
  await request("/open-profile", { form: { id: player }, status: 303 });
  assert.match(await (await request("/hall")).text(), /Amber/);
  await request("/api/character/" + id + "/sources/creator");
  console.log("Passed offline catalog, profiles, draft, export, isolation and restart checks.");
} finally {
  vault?.server.close();
  rmSync(directory, { recursive: true, force: true });
}
