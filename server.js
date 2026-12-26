import { randomBytes } from "node:crypto";
import os from "node:os";
import { join } from "node:path";

import Database from "better-sqlite3";
import SqliteStoreFactory from "better-sqlite3-session-store";
import dotenv from "dotenv";
import session from "express-session";
import logger from "morgan";

import { createApp } from "./app.js";
import authRoutes from "./routes/authRoutes.js";
import { lanAddresses } from "./utils/lan.js";

const SqliteStore = SqliteStoreFactory(session);
// Keep the session DB off the external HDD (project dir) — synchronous sqlite
// writes (fsync) to a spinning disk added 150-600ms per saved session.
const db = new Database(join(os.homedir(), ".dndvault-sessions.db"));

dotenv.config({
  path: "./config/.env",
});

const port = process.env.PORT || 3000;
const app = await createApp({ configure: configureBrowser });

function configureBrowser(app) {
  //Logging
  app.use(logger("dev"));

  //Session
  app.use(
    session({
      store: new SqliteStore({
        client: db,
      }),
      secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
      resave: false,
      saveUninitialized: false,
    }),
  );

  /**
   * Minimal flash middleware. Replaces `express-flash`, whose render proxy
   * called `req.flash()` on every render — deleting `req.session.flash` even
   * when no message existed, marking the session modified and forcing a
   * synchronous store write per page view.
   */
  app.use((req, res, next) => {
    req.flash = (type, message) => {
      if (type == null) {
        const all = req.session.flash || {};
        if (Object.keys(all).length) delete req.session.flash;
        return all;
      }
      if (message == null) {
        const value = req.session.flash?.[type];
        if (value !== undefined) {
          delete req.session.flash[type];
          if (!Object.keys(req.session.flash).length) delete req.session.flash;
        }
        return value;
      }
      req.session.flash = req.session.flash || {};
      req.session.flash[type] = message;
      return message;
    };
    const pending = ["/login", "/signup"].includes(req.path) && req.method === "GET" ? req.flash() : null;
    res.locals.messages = pending && Object.keys(pending).length ? pending : {};
    next();
  });
  app.use("/", authRoutes);
}

const server = app.listen(port, process.env.HOST || "0.0.0.0", () => {
  const { address, port: localPort } = server.address();
  console.log(`Server listening on ${address}:${localPort}`);
  for (const url of lanAddresses({ localAddress: address, localPort })) {
    console.log(`LAN campaigns: ${url}`);
  }
});
