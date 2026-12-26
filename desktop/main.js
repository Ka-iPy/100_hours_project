import { once } from "node:events";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { app, BrowserWindow, dialog, Menu } from "electron";

import { profileHost } from "./profiles.js";

const windows = new Map();
let server, origin, profiles;

function openWindow(player) {
  const key = player?.id ?? "picker";
  const existing = windows.get(key);
  if (existing) {
    if (existing.isMinimized()) existing.restore();
    existing.focus();
    return;
  }
  const win = new BrowserWindow({
    width: player ? 1400 : 980, height: 850, minWidth: 360, minHeight: 480,
    backgroundColor: "#0b1719", show: false,
    icon: fileURLToPath(new URL("./icon.png", import.meta.url)),
    webPreferences: {
      partition: "vault-" + key, sandbox: true, contextIsolation: true, nodeIntegration: false,
    },
  });
  windows.set(key, win);
  const token = profiles.register(player);
  const contents = win.webContents;
  const session = contents.session;
  const local = url => url.startsWith(origin + "/");
  session.setPermissionRequestHandler((_web, _permission, respond) => respond(false));
  session.setPermissionCheckHandler(() => false);
  session.webRequest.onBeforeSendHeaders((details, respond) => {
    if (!local(details.url)) return respond({ cancel: true });
    details.requestHeaders["X-Vault-Window"] = token;
    respond({ requestHeaders: details.requestHeaders });
  });
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (event, url) => {
    if (!local(url)) event.preventDefault();
  });
  win.on("page-title-updated", (event, title) => {
    event.preventDefault();
    win.setTitle(player ? player.username + " — " + title : title);
  });
  win.on("closed", () => {
    profiles.revoke(token);
    session.webRequest.onBeforeSendHeaders(null);
    windows.delete(key);
  });
  win.once("ready-to-show", () => win.show());
  win.loadURL(origin + (player ? "/hall" : "/")).catch(error => {
    if (!win.isDestroyed() && error.code !== "ERR_ABORTED") dialog.showErrorBox("Unable to open Character Vault", error.message);
  });
}

async function start() {
  const directory = app.getPath("userData");
  // Character.js resolves its storage directory on import.
  process.env.CHARACTER_DIR = join(directory, "characters");
  const { createApp } = await import(app.isPackaged ? "./vault/app.js" : "../app.js");
  profiles = profileHost(directory, openWindow, id => windows.get(id)?.destroy());
  const vault = await createApp(profiles);
  server = vault.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
    { label: "Vault", submenu: [
      { label: "Profiles", accelerator: "CmdOrCtrl+Shift+P", click: () => openWindow(null) },
      { role: "close" }, { role: "quit" },
    ] },
    { role: "editMenu" },
    { label: "View", submenu: [{ role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { role: "togglefullscreen" }] },
  ]));
  openWindow(null);
  app.on("activate", () => openWindow(null));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => { if (origin) openWindow(null); });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => server?.close());
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox("Character Vault could not start", error.message);
    app.quit();
  });
}
