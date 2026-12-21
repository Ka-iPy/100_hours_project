// The native runtime resolves its built-in bridge through CommonJS NODE_PATH.
const { app, channel } = require("bridge");
const { join } = require("node:path");
const directory = app.datadir();
process.env.CHARACTER_DIR = join(directory, "characters");

const ready = import("./host.js")
  .then(({ startVault }) => startVault(directory))
  .catch(error => console.error("Vault startup failed", error));

channel.on("connect", async () => {
  const vault = await ready;
  if (vault) channel.post("listening", vault.server.address().port, vault.token);
  else channel.post("failed");
});
app.on("pause", lock => lock.release());
