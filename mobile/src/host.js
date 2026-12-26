import { randomUUID } from "node:crypto";
import { once } from "node:events";

import { createApp } from "./app.js";
import { profileHost } from "./profiles.js";

export async function startVault(directory) {
  // Android has one active WebView. Reuse desktop ownership checks and profile storage.
  const token = randomUUID();
  const profiles = profileHost(directory, switchPlayer);
  let windowId = profiles.register(null);
  function switchPlayer(player) {
    profiles.revoke(windowId);
    windowId = profiles.register(player);
  }

  const vault = await createApp({
    authorize(req, res, next) {
      const cookies = req.get("cookie")?.split(/;\s*/) || [];
      if (!cookies.includes("vault=" + token)) return res.sendStatus(403);
      if (req.get("origin") && req.get("origin") !== "http://127.0.0.1:" + req.socket.localPort) {
        return res.sendStatus(403);
      }
      // Keep private pages out of the history cache after a player switch.
      if (req.accepts("html")) res.set("Cache-Control", "no-store");
      res.set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
      res.locals.mobile = true;
      req.headers["x-vault-window"] = windowId;
      profiles.authorize(req, res, next);
    },
    configure(app) {
      app.post(["/profiles", "/logout"], (_req, res) => {
        switchPlayer(null);
        res.redirect(303, "/");
      });
      profiles.configure(app);
    },
  });
  const server = vault.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { server, token };
}
