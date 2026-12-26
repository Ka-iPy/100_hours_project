import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import express from "express";

import { lanAddresses } from "./utils/lan.js";

const directory = mkdtempSync(join(tmpdir(), "vault-campaigns-"));
process.env.CHARACTER_DIR = directory;
delete process.env.HOST;
const { default: routes } = await import("./routes/mainRoutes.js");
const app = express();
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  const id = req.get("test-user");
  req.session = { user: id && { id, username: id, role: id.startsWith("dm") ? "dm" : "player" } };
  req.flash = () => {};
  next();
});
app.use(routes);
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");

async function request(user, path, status, form) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    headers: { "test-user": user }, redirect: "manual",
    method: form ? "POST" : "GET", body: form && new URLSearchParams(form),
  });
  const body = await response.text();
  assert.equal(response.status, status, `${path}: ${body.slice(0, 300)}`);
  return response.headers.get("location") || body;
}

try {
  const socket = { localAddress: "::ffff:192.168.1.4", localPort: 4040 };
  const interfaces = { wifi: ["10.1.1.2", "127.0.0.1", "192.168.1.4", "203.0.113.1"]
    .map(address => ({ address, family: "IPv4" })) };
  assert.deepEqual(lanAddresses(socket, interfaces), [
    "http://192.168.1.4:4040/campaigns", "http://10.1.1.2:4040/campaigns",
  ]);
  for (const id of ["player", "other"]) {
    writeFileSync(join(directory, id + ".json"), JSON.stringify({ id, playerID: id, name: id + " hero" }));
  }
  assert.equal(await request("", "/campaigns", 302), "/login");
  assert.equal(await request("dm", "/hall", 302), "/campaigns");
  const dashboard = await request("dm", "/campaigns", 200);
  assert.match(dashboard, /New campaign/);
  assert.doesNotMatch(dashboard, /Join campaign|Character hall/);
  const hall = await request("player", "/hall", 200);
  assert.match(hall, /Join campaign/);
  assert.doesNotMatch(hall, /New campaign|Create campaign/);
  await request("player", "/campaigns", 403, { name: "Forbidden" });
  await request("dm", "/campaigns/join", 403, {});
  await request("dm", "/createCharacter", 403);
  await request("dm", "/campaigns", 400, { name: " " });
  const path = await request("dm", "/campaigns", 303, { name: "The <Keep>" });
  const page = await request("dm", path, 200);
  assert.match(page, /The &lt;Keep&gt;/);
  const code = page.match(/readonly value="([a-f0-9-]+)"/)[1];
  const settings = { notes: "hidden door", description: "public quest" };
  await request("dm", path + "/settings", 303, settings);
  await request("player", path, 404);
  await request("dm2", path, 404);
  await request("dm2", path + "/settings", 404, settings);
  const joinParty = (characterId, status) => request("player", "/campaigns/join", status, { code, characterId });
  await joinParty("other", 400);
  assert.equal(await joinParty("player", 303), path);
  await joinParty("player", 400);
  const player = await request("player", path, 200);
  assert.match(player, /public quest/);
  assert.ok(!player.includes(code) && !player.includes(code.replaceAll("-", "")) && !player.includes(settings.notes));
  assert.match(await request("dm", path, 200), /player hero/);
  await request("player", path + "/settings", 403, settings);
  await request("player", path + "/invite", 403, {});
  await request("dm", path + "/invite", 303, {});
  assert.match(await request("player", path, 200), /player hero/);
  await request("player", path + "/leave", 303, {});
  await request("player", path, 404);
  await joinParty("player", 400);
  console.log("Campaign roles, LAN addresses and party privacy passed.");
} finally {
  server.close();
  rmSync(directory, { recursive: true, force: true });
}
