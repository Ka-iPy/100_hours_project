import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Only the profile picker can enumerate or create players. A player window
// keeps one immutable owner ID for its entire lifetime, including reloads.
export function profileHost(directory, openWindow, closeWindow) {
  const file = join(directory, "profiles.json");
  const players = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const windows = new Map();

  function persist(entries) {
    const temp = file + ".tmp";
    writeFileSync(temp, JSON.stringify(entries, null, 2), { mode: 0o600 });
    renameSync(temp, file);
  }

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
    app.post("/logout", (req, res) => {
      const id = req.session.user?.id;
      if (!id) return res.sendStatus(403);
      windows.delete(req.get("X-Vault-Window"));
      openWindow(null);
      res.sendStatus(204);
      closeWindow?.(id);
    });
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
        persist([...players, player]);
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
      // Mode belongs to the open window, never to the saved profile.
      windows.set(token, player && { id: player.id, username: player.username, role: "player" });
      return token;
    },
    revoke(token) { windows.delete(token); },
  };
}
