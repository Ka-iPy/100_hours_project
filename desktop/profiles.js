import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Only the profile picker can enumerate or create players. A player window
// keeps one immutable owner ID for its entire lifetime, including reloads.
export function profileHost(directory, openWindow) {
  const file = join(directory, "profiles.json");
  const players = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const windows = new Map();

  function authorize(req, res, next) {
    const token = req.get("X-Vault-Window");
    if (!windows.has(token) || req.get("host") !== "127.0.0.1:" + req.socket.localPort) {
      return res.sendStatus(403);
    }
    const user = windows.get(token);
    req.session = { user };
    res.locals.desktop = true;
    res.locals.messages = {};
    next();
  }

  function configure(app) {
    app.post("/profiles", (req, res) => {
      openWindow(null);
      res.sendStatus(204);
    });
    app.use((req, res, next) => {
      if (req.session.user) {
        if (["/", "/login", "/signup"].includes(req.path)) return res.redirect("/hall");
        return next();
      }

      const picker = (error = "") => res.render("profiles", { players, error });
      if (req.method === "GET" && req.path === "/") return picker();
      if (req.method !== "POST" || req.path !== "/open-profile") return res.sendStatus(403);
      let player = players.find(entry => entry.id === req.body?.id);
      if (!player) {
        const name = typeof req.body?.name === "string" ? req.body.name.trim().normalize() : "";
        if (!name || name.length > 48) return picker("Enter a name of up to 48 characters.");
        if (players.some(entry => entry.username.toLowerCase() === name.toLowerCase())) {
          return picker("That name is taken. Choose the existing profile or enter another name.");
        }
        player = { id: randomUUID(), username: name };
        const temp = file + ".tmp";
        writeFileSync(temp, JSON.stringify([...players, player], null, 2), { mode: 0o600 });
        renameSync(temp, file);
        players.push(player);
      }
      openWindow(player);
      res.redirect(303, "/");
    });
  }

  return {
    authorize, configure,
    register(player) {
      const token = randomUUID();
      windows.set(token, player);
      return token;
    },
    revoke(token) { windows.delete(token); },
  };
}
