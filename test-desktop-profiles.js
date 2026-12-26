import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { profileHost } from "./desktop/profiles.js";

const directory = mkdtempSync(join(tmpdir(), "vault-profiles-"));
try {
  const opened = [];
  let host = profileHost(directory, player => opened.push(player));
  const routes = {};
  host.configure({
    post(path, handler) { routes[path] = handler; },
    use(handler) { routes.picker = handler; },
  });
  const request = (token, body, path = "/open-profile") => {
    const req = {
      path, body, method: body ? "POST" : "GET", socket: { localPort: 8080 },
      get: key => key === "host" ? "127.0.0.1:8080" : token,
    };
    let result;
    const res = {
      locals: {},
      sendStatus(code) { result = code; },
      redirect(code) { result = code; },
      render(_, locals) { result = locals; },
    };
    host.authorize(req, res, () => routes.picker(req, res, () => { result = req.session.user; }));
    return result;
  };

  const picker = host.register(null);
  assert.equal(request(undefined, {}), 403);
  assert.equal(request(picker, undefined, "/hall"), 403);
  assert.equal(request(picker, { name: " Aria " }), 303);
  assert.ok(request(picker, { name: "aria" }).error);
  assert.ok(request(picker, { name: "" }).error);
  assert.equal(request(picker, { name: "Basil" }), 303);
  const [aria, basil] = opened;
  assert.notEqual(aria.id, basil.id);
  const first = host.register(aria);
  const second = host.register(basil);
  const session = request(first, { id: basil.id });
  assert.deepEqual(session, { ...aria, role: "player" });
  session.role = "dm";
  assert.equal(request(first, undefined, "/hall").role, "dm");
  assert.deepEqual(request(second, undefined, "/hall"), { ...basil, role: "player" });
  host.revoke(first);
  assert.equal(request(first, undefined, "/hall"), 403);
  assert.deepEqual(request(second, undefined, "/hall"), { ...basil, role: "player" });
  assert.equal(request(picker, { id: aria.id }), 303);
  assert.equal(opened.at(-1), aria);

  host = profileHost(directory, () => {});
  host.configure({ post() {}, use(handler) { routes.picker = handler; } });
  assert.deepEqual(request(host.register(null), undefined, "/").players, [aria, basil]);
  assert.equal(request(host.register(aria), undefined, "/hall").role, "player");
  console.log("Desktop profile creation, window ownership, restart and token revocation passed.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
