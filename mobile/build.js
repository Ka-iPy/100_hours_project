import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const root = dirname(fileURLToPath(import.meta.url));
const www = join(root, "www");
const node = join(www, "nodejs");
// Always stage a fresh allowlist. Never copy web accounts, local saves or secrets.
rmSync(www, { recursive: true, force: true });
mkdirSync(node, { recursive: true });
const copy = (source, dest) => cpSync(join(root, source), dest, { recursive: true });
for (const file of [
  "app.js", "models", "utils", "views", "public", "routes/mainRoutes.js", "routes/apiRoutes.js",
  "controllers/mainController.js", "controllers/characterController.js", "controllers/apiController.js", "controllers/campaignController.js",
  "controllers/screenController.js", "routes/screenRoutes.js",
  "data/loader.js", "data/class", "data/spells", "data/bestiary",
  "data/book/book-phb.json", "data/book/book-dmg.json", "data/book/book-xscreen.json",
]) copy("../" + file, join(node, file));
for (const file of readdirSync(join(root, "../data"))) {
  if (file.endsWith(".json") && file !== "users.json") copy("../data/" + file, join(node, "data", file));
}
copy("../desktop/profiles.js", join(node, "profiles.js"));
copy("src/index.cjs", join(node, "index.cjs"));
copy("src/host.js", join(node, "host.js"));
writeFileSync(join(node, "package.json"), JSON.stringify({ type: "module", main: "index.cjs", private: true }));
// Keep the application's ESM file URLs intact for the loader and template paths.
// Bundling only external dependencies avoids unpacking thousands of files on first launch.
for (const pkg of ["express", "ejs"]) {
  await build({
    absWorkingDir: root, bundle: true, platform: "node", target: "node24", format: "cjs",
    stdin: { contents: 'module.exports = require("' + pkg + '");', resolveDir: root },
    outfile: join(node, "node_modules", pkg, "index.js"),
  });
}
copy("src/index.html", join(www, "index.html"));
copy("../public/images/vault.svg", join(www, "vault.svg"));
copy("../public/fonts/source-serif-4.woff2", join(www, "serif.woff2"));
await build({ absWorkingDir: root, entryPoints: ["src/boot.js"], bundle: true, outfile: join(www, "boot.js") });
