import { registerPlugin } from "@capacitor/core";
import { Nodejs } from "@capawesome/capacitor-nodejs";

const vault = registerPlugin("Vault");
const retry = document.querySelector("button");
retry.onclick = () => location.reload();

function failed() {
  document.querySelector("p").textContent = "Couldn’t open your library. Try again or close and reopen the app.";
  retry.hidden = false;
}

async function connect() {
  let sent = false;
  async function request() {
    if (sent) return;
    sent = true;
    await Nodejs.send({ eventName: "connect", args: [] });
  }
  await Nodejs.addListener("message", ({ eventName, args }) => {
    if (eventName === "listening") {
      vault.open({ port: args[0], token: args[1] }).catch(failed);
    } else if (eventName === "failed") failed();
  });
  await Nodejs.addListener("ready", () => request().catch(failed));
  // A recreated activity reconnects to the same Node process.
  if ((await Nodejs.isReady()).ready) await request();
}
setTimeout(failed, 45000);
connect().catch(failed);
