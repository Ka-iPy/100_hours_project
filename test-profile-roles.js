import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import express from "express";
import session from "express-session";

import User from "./models/User.js";
import authRoutes from "./routes/authRoutes.js";

const directory = mkdtempSync(join(tmpdir(), "vault-role-"));
process.env.CHARACTER_DIR = directory;
const { default: mainRoutes } = await import("./routes/mainRoutes.js");
let users = [];
User.getUsers = () => structuredClone(users);
User.saveUsers = entries => { users = structuredClone(entries); };
const app = express();
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));
app.use(session({ secret: "isolated role test", saveUninitialized: false, resave: false }));
app.use((req, res, next) => {
  req.flash = () => {};
  res.locals.messages = {};
  next();
});
app.use(authRoutes, mainRoutes);
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
let cookie = "";
async function request(path, status, form) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    headers: { cookie }, redirect: "manual", method: form ? "POST" : "GET",
    body: form && new URLSearchParams(form),
  });
  cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
  const body = await response.text();
  assert.equal(response.status, status, `${path}: ${body.slice(0, 200)}`);
  return response.headers.get("location") || body;
}

try {
  assert.doesNotMatch(await request("/signup", 200), /Profile type|name="role"/);
  const credentials = { username: "Sky", password: "example" };
  assert.equal(await request("/signup", 302, credentials), "/login");
  assert.equal(await request("/login", 302, credentials), "/hall");
  const hall = await request("/hall", 200);
  const account = hall.match(/<details [^>]*id="account-menu"[^>]*>.*?<\/details>/s)?.[0] || "";
  assert.match(account, /<summary [^>]*aria-label="Account for Sky"[^>]*>\s*<span>Sky<\/span>/);
  assert.match(account, /Switch to DM[\s\S]*Log out/);
  await request("/switch-profile", 400, { role: "invalid" });
  assert.equal(await request("/switch-profile", 303, { role: "dm" }), "/campaigns");
  assert.match(await request("/campaigns", 200), /Switch to Player[\s\S]*Log out/);
  const campaign = await request("/campaigns", 303, { name: "Test table" });
  assert.match(await request(campaign, 200), /Switch to Player/);
  assert.equal(await request("/switch-profile", 303, { role: "player" }), "/hall");
  assert.doesNotMatch(await request("/hall", 200), /Test table/);
  await request(campaign, 404);
  await request("/switch-profile", 303, { role: "dm" });
  assert.match(await request("/campaigns", 200), /Test table/);
  await request("/logout", 302, {});
  assert.equal(users[0].role, undefined);
  users[0].role = "dm"; // Previously saved roles must not override the login default.
  assert.equal(await request("/login", 302, credentials), "/hall");
  assert.match(await request("/hall", 200), /Switch to DM/);
  console.log("Player default, session switching, campaign retention and logout passed.");
} finally {
  server.close();
  rmSync(directory, { recursive: true, force: true });
}
