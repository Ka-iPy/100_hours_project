import { fileURLToPath } from "node:url";

import express from "express";

import loader from "./data/loader.js";
import apiRoutes from "./routes/apiRoutes.js";
import mainRoutes from "./routes/mainRoutes.js";

const directory = name => fileURLToPath(new URL(name, import.meta.url));

// The desktop host authenticates a window before even static assets are served.
// The browser host installs its existing session and flash middleware after assets.
export async function createApp({ authorize, configure }) {
  const app = express();
  app.set("view engine", "ejs");
  app.set("views", directory("views"));
  if (authorize) app.use(authorize);
  app.use(express.static(directory("public")));
  app.use("/utils", express.static(directory("utils")));
  app.use(express.urlencoded({ extended: true, limit: "256kb" }));
  app.use("/character/:id", express.json({ limit: "8mb" }));
  app.use("/campaigns/:id/screen/state", express.json({ limit: "6mb" }));
  app.use(express.json({ limit: "256kb" }));
  configure(app);
  await loader.loadAll();
  app.use("/api", apiRoutes);
  app.use("/", mainRoutes);
  return app;
}
