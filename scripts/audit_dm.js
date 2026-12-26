// Optional end-to-end check. Needs Chromium and a matching chromedriver on PATH.
// Pass --screens to save screenshots from the temporary campaigns in the OS temp directory.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { launch, nextTurn } from "../public/js/dm/combat.js";
import { newActor, newEncounter, newScene, newSession, scene, session } from "../public/js/dm/domain.js";
import { newMap } from "../public/js/dm/maps.js";

const directory = mkdtempSync(join(tmpdir(), "vault-dm-test-"));
process.env.CHARACTER_DIR = directory;
const pictures = process.argv.includes("--screens") && mkdtempSync(join(tmpdir(), "vault-dm-ui-"));
if (pictures) console.log("Screenshots in", pictures);
const { createApp } = await import("../app.js");
const { Campaign } = await import("../models/Campaign.js");
const { DmScreen } = await import("../models/DmScreen.js");
const dm = { id: "dm", role: "dm", username: "River of the North" };
const stress = process.argv.includes("--stress");
let user = dm;
const campaign = new Campaign(dm, "The Winding Road", "An expedition to the northern frontier.");
const base = "/campaigns/" + campaign.id;
let driver, server, origin, webdriver, sid = "";

async function host() {
  const app = await createApp({ configure(app) {
    app.use((req, res, next) => {
      req.session = { user };
      req.flash = () => {};
      next();
    });
  } });
  for (const name of ["Mistfall", "Old Salt", "The City of Brass", "Winter at the Red Keep"]) {
    new Campaign(dm, name, "", "2024").save();
  }
  campaign.save();
  const screen = await DmScreen.open(campaign);
  const { state, revision } = screen.record;
  const tower = newMap("Lake Tower", 24, 16);
  state.maps.push(tower);
  scene(state).mapId = tower.id;
  session(state).scenes.push(newScene("The crossroads"), newScene("Deep water"));
  state.party.push(newActor({ name: "Evelyn", maxHP: 18, hp: 13, temp: 2, resist: "fire" }));
  for (const name of ["Bram", "Lorien", "Maeve", "Elk", "Reed"]) state.party.push(newActor({ name }));
  if (stress) {
    for (let i = 0; i < 50; i++) {
      const entry = newSession("Week " + (i + 2));
      entry.scenes = Array.from({ length: 6 }, (_, j) => ({
        ...newScene("Trail " + (j + 1)), notes: "The trail ahead is full of surprises. ".repeat(85),
      }));
      entry.sceneId = entry.scenes[0].id;
      state.sessions.push(entry);
    }
    console.log("Campaign bytes before combat", Buffer.byteLength(JSON.stringify(state)));
  }
  screen.save(state, revision, "Audit setup");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
}

async function send(path, body, method = body ? "POST" : "GET") {
  const res = await fetch(webdriver + "/session" + sid + path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const { value } = await res.json();
  if (!res.ok) throw new Error(value.message);
  return value;
}

async function startBrowser() {
  driver = spawn("chromedriver", ["--port=0"], { stdio: ["ignore", "pipe", "inherit"] });
  await once(driver, "spawn");
  let message = "";
  for await (const chunk of driver.stdout.iterator({ destroyOnReturn: false })) {
    message += chunk;
    const port = message.match(/started successfully on port (\d+)/i)?.[1];
    if (port) {
      webdriver = "http://127.0.0.1:" + port;
      break;
    }
  }
  if (!webdriver) throw new Error("ChromeDriver failed to start. " + message);
  sid = "/" + (await send("", { capabilities: { alwaysMatch: {
    browserName: "chrome", "goog:chromeOptions": { args: [
      "--headless=new", "--disable-dev-shm-usage", "--disable-background-networking",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ] },
  } } })).sessionId;
}

const go = path => send("/url", { url: origin + path });
const cdp = (cmd, params) => send("/goog/cdp/execute", { cmd, params });
const js = (fn, ...args) => send("/execute/sync", { script: "return (" + fn + ")(...arguments)", args });
const visible = q => js(q => !!document.querySelector(q)?.getClientRects().length, q);
const text = q => js(q => document.querySelector(q)?.innerText, q);
const input = (q, value) => js((q, v) => {
  const field = document.querySelector(q);
  field.value = v;
  field.dispatchEvent(new Event(field.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
}, q, value);
async function click(q) {
  assert.ok(await visible(q), "Expected a visible " + q);
  const element = await send("/element", { using: "css selector", value: q });
  await send("/element/" + Object.values(element)[0] + "/click", {});
}
async function key(key, code = key) {
  for (const type of ["keyDown", "keyUp"]) await cdp("Input.dispatchKeyEvent", { type, key, code });
}
async function until(check, label) {
  for (let i = 0; i < 160; i++) {
    if (await check()) return;
    await delay(75);
  }
  throw new Error("Timed out waiting for " + label + ". " + await text("#toast"));
}
const waitFor = q => until(() => visible(q), q);
const saved = () => until(async () => await text("#save-state") === "Saved", "autosave");
async function size(width, height, mobile = width <= 980) {
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: 5 });
  await cdp("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
  await delay(60);
}
async function shot(name) {
  if (pictures) writeFileSync(join(pictures, name + ".png"), Buffer.from(await send("/screenshot"), "base64"));
}

// Time the handler and forced layout in the page, excluding driver, network
// and paint. Use these as local comparisons, never as pass/fail thresholds.
async function measure(action, selector) {
  if (!stress) return;
  const result = await js((action, selector) => {
    const times = [];
    const desk = document.getElementById("desk");
    for (let i = 0; i < 25; i++) {
      const el = document.querySelector(selector);
      const start = performance.now();
      if (action === "notes" || action === "search") {
        el.value = action === "notes" ? el.value + "a" : "goblin".slice(0, 1 + i % 6);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      } else el.click();
      void desk.offsetHeight;
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return { median: times[12].toFixed(1), p95: times[23].toFixed(1) };
  }, action, selector);
  console.log(action, "handler + layout in ms", result);
  await saved();
}

async function checkFit() {
  const overflow = await js(() => {
    const nodes = document.querySelectorAll("html, .campaign-grid, .campaign-row, .campaign-panel, .desk-head, #phone-tabs, #stage, #drawer, #roster, .map-bar, .map-controls, .desk-foot, .dialog-body");
    return [...nodes].filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map(el => [innerWidth, innerHeight, el.id || el.className || el.tagName, el.scrollWidth - el.clientWidth]);
  });
  assert.deepEqual(overflow, [], "Unexpected horizontal scrolling " + JSON.stringify(overflow));
}

async function campaigns() {
  await size(390, 800);
  await go("/campaigns");
  await waitFor("#campaign-filter");
  await shot("campaigns");
  await checkFit();
  await input("#campaign-filter", "wind");
  assert.equal(await text("#campaign-count"), "1 of 5");
  await input("#campaign-filter", "unknown");
  assert.ok(await visible("#no-matches"));
  await input("#campaign-filter", "");
  await click("#start-campaign");
  assert.equal(await js(() => document.activeElement.name), "name");
  await shot("create");
  await checkFit();
  await click("#cancel-campaign");
  assert.ok(!await visible("#new-campaign"));
  await click(".campaign-party");
  await waitFor("[data-copy=invite-code]");
  await click("[data-copy=invite-code]");
  await until(() => text("#copy-status"), "copy feedback");
  await shot("invites");
  await checkFit();
  await size(320, 568);
  await checkFit();
  await shot("invites-small");
  assert.ok(await js(() => [...document.querySelectorAll(".invite-field [readonly]")].every(el =>
    el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)));
  await size(1440, 900);
  await shot("campaign");
  await checkFit();
  console.log("Campaign search, creation panel and invitations passed.");
}

async function workspace() {
  const { identifier } = await cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `const original = window.fetch;
      let offline = true;
      window.fetch = (url, ...options) => {
        if (offline && String(url).endsWith("/catalog")) {
          offline = false;
          return Promise.reject(new Error("Test interrupted catalog load"));
        }
        return original(url, ...options);
      };`,
  });
  await click(".campaign-banner a");
  await waitFor("#stage [name=notes]");
  await cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  await waitFor("[data-act=load-catalog]");
  await input("#find", "lake tower");
  assert.match(await text("#library-results"), /Lake Tower/);
  await click("[data-act=load-catalog]");
  await until(async () => !(await text("#drawer")).includes("Loading books"), "catalog");
  await key("/", "Slash");
  assert.equal(await js(() => document.activeElement.id), "find");
  await input("#find", "shortsword");
  await key("ArrowDown");
  await waitFor("#library-results .highlight");
  await key("Enter");
  assert.match(await text("#drawer"), /1d6 piercing damage/i);
  await key("Escape");
  assert.equal(await js(() => document.activeElement.value), "shortsword");
  await key("Escape");
  assert.equal(await js(() => document.activeElement.value), "");
  await measure("search", "#find");
  if (stress) await input("#find", "");
  await measure("notes", "#stage [name=notes]");
  await shot("desk");
  await checkFit();
  await click("#roster [data-act=hp][data-value=damage]");
  assert.equal(await js(() => document.activeElement.name), "amount");
  await click("[data-act=hp-preset][data-id='10']");
  await input("dialog [name=type]", "fire");
  assert.match(await text("#hp-preview"), /→ 10\/18 HP/);
  await shot("hp");
  await size(320, 568);
  await shot("hp-mobile");
  await checkFit();
  await size(640, 360);
  await shot("hp-short");
  await checkFit();
  await size(1366, 768);
  await click("dialog .primary");
  assert.match(await text("#roster .hp-open"), /10\/18 HP/);
  await click("#roster [data-act=hp][data-value=heal]");
  await input("dialog [name=amount]", "2");
  await saved();
  const remote = DmScreen.load(campaign);
  remote.record.state.party[0].hp = 9;
  remote.save(remote.record.state, remote.record.revision, "Player update");
  await until(async () => (await text("#hp-preview")).includes("→ 11/18 HP"), "preview after remote edit");
  await input("dialog [name=amount]", "12");
  assert.match(await text("#hp-preview"), /→ 18\/18 HP/);
  await click("dialog .primary");
  await saved();
  assert.equal(DmScreen.load(campaign).record.state.party[0].hp, 18);
  await click("[data-act=close-drawer]");
  await click("#stage [data-act=toggle-map]");
  await waitFor("#battle-map");
  assert.ok(!await visible("#drawer"));
  await click("#stage [data-act=toggle-map]");
  await input("#stage [name=notes]", "Follow the trail.");
  await click(".desk .campaign-home");
  await waitFor("#invite-code");
  assert.equal(scene(DmScreen.load(campaign).record.state).notes, "Follow the trail.");
  await click(".campaign-banner a");
  await waitFor("#stage [name=notes]");
  console.log("Local search, catalog retry, weapon details, keyboard navigation, HP previews and saving passed.");
}

async function map() {
  await click("#tool-links [data-id=maps]");
  await click("[data-act=map-edit]");
  await input("dialog [name=name]", "The watchtower");
  await js(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 1200;
    const context = canvas.getContext("2d");
    context.fillStyle = "#88ac90";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#f1dc9f";
    context.lineWidth = 24;
    context.strokeRect(12, 12, 576, 1176);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const files = new DataTransfer();
    files.items.add(new File([blob], "tower.png", { type: "image/png" }));
    document.querySelector("dialog [name=image]").files = files.files;
  });
  await click("dialog .primary");
  await waitFor("#battle-map");
  await saved();
  const before = DmScreen.load(campaign).record;
  assert.deepEqual(before.state.maps.slice(-1).map(m => [m.cols, m.rows]), [[8, 16]]);
  const point = await js(() => {
    window.canvas = document.querySelector("#battle-map");
    const r = window.canvas.getBoundingClientRect(), box = window.canvas.parentElement.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, fits: r.width > 0 && r.height <= box.height + 1 && r.width <= box.width + 1 };
  });
  assert.ok(point.fits);
  await shot("portrait");
  const { x, y } = point;
  const mouse = (type, data) => cdp("Input.dispatchMouseEvent", { type, x, y, ...data });
  await mouse("mouseWheel", { deltaX: 0, deltaY: -290 });
  await until(async () => await text(".map-percent") !== "100%", "wheel zoom");
  const zoom = await text(".map-percent");
  await input("[data-change=map-tool]", "reveal");
  await mouse("mousePressed", { button: "middle", buttons: 4 });
  await mouse("mouseMoved", { y: y + 60, button: "middle", buttons: 4 });
  await mouse("mouseReleased", { y: y + 60, button: "middle" });
  const top = await js(() => window.canvas.getBoundingClientRect().top);
  await key("ArrowDown");
  assert.ok(await js(() => window.canvas.getBoundingClientRect().top) < top);
  await delay(325);
  assert.equal(DmScreen.load(campaign).record.revision, before.revision);
  await click("#roll-form .primary");
  await measure("roll", "#roll-form .primary");
  assert.equal(await text(".map-percent"), zoom);
  assert.ok(await js(() => window.canvas.isConnected));
  await key("0", "Digit0");
  assert.equal(await text(".map-percent"), "100%");
  await key("f", "KeyF");
  assert.ok(await visible(".map-focus"));
  await key("Escape");
  await saved();
  await size(390, 800);
  await shot("map-mobile");
  const pinch = (type, span) => js(() => {
    const b = document.querySelector(".map-scroll").getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }).then(({ x, y }) => cdp("Input.dispatchTouchEvent", {
    type, touchPoints: span ? [{ x, y: y - span, id: 1 }, { x, y: y + span, id: 2 }] : [],
  }));
  const revision = DmScreen.load(campaign).record.revision;
  await pinch("touchStart", 24);
  await pinch("touchMove", 58);
  await pinch("touchEnd", 0);
  await delay(350);
  assert.notEqual(await text(".map-percent"), "100%");
  assert.equal(DmScreen.load(campaign).record.revision, revision);
  await click(".map-scroll");
  await saved();
  assert.equal(DmScreen.load(campaign).record.state.maps.at(-1).fog.length, 127);
  await click(".map-share");
  await saved();
  const live = origin + "/table/" + campaign.id;
  const view = await (await fetch(live + "/live")).json();
  assert.ok(view.card?.image.endsWith(".jpg"));
  const url = live + "/visual/" + view.card.image;
  assert.equal((await fetch(url)).status, 200);
  await click(".map-share");
  await saved();
  assert.equal((await fetch(url)).status, 404);
  await click("#phone-tabs [data-act=all-tools]");
  await waitFor(".tool-menu");
  await shot("tools");
  await checkFit();
  await click("dialog [data-act=cancel]");
  console.log("Portrait upload, fit, zoom, pinch, edit isolation, roll continuity and live map blanking passed.");
}

async function combat() {
  await go("/campaigns");
  const screen = DmScreen.load(campaign);
  const { state, revision } = screen.record;
  const book = await (await fetch(origin + base + "/screen/catalog")).json();
  const encounter = newEncounter("Defend the gate");
  encounter.groups.push({ creature: book.monsters.find(m => m.name === "Goblin"), count: 24 });
  encounter.mapId = state.maps[0].id;
  state.encounters.push(encounter);
  launch(state, encounter);
  nextTurn(state);
  screen.save(state, revision, "Audit encounter");
  await size(1440, 900);
  await go(base + "/screen");
  await waitFor("#roster .active");
  await shot("combat");
  const current = await js(() => {
    window.first = document.querySelector("#roster .actor");
    return document.querySelector("#roster .active").dataset.actor;
  });
  await click("#roster [data-act=next-turn]");
  assert.notEqual(await js(() => document.querySelector("#roster .active").dataset.actor), current);
  assert.ok(await js(() => window.first.isConnected));
  await measure("turn", "#roster [data-act=next-turn]");
  await click("#stage [data-act=toggle-map]");
  await waitFor("#battle-map");
  await input("[data-change=map-tool]", "reveal");
  for (const [width, height] of [[1440, 757], [1280, 720], [1121, 740], [1024, 768], [844, 390], [741, 400],
    [768, 1024], [720, 360], [640, 360], [626, 355], [560, 320], [390, 800], [320, 568]]) {
    await size(width, height);
    for (const expanded of [false, true]) {
      await checkFit();
      assert.equal(await js(() => {
        const b = document.querySelector(".map-controls").getBoundingClientRect();
        const stage = document.querySelector("#stage").getBoundingClientRect();
        return b.width > 0 && b.bottom <= stage.bottom + 1 && document.querySelector(".map-scroll").clientHeight > 0;
      }), true, "Map controls at " + width + "×" + height);
      if ([1440, 390, 640, 560].includes(width)) await shot("fight-" + width + (expanded ? "-expanded" : ""));
      await click("[data-act=map-focus]");
    }
  }
  await saved();
  console.log("Large combat, turn order, responsive workspaces and expanded map controls passed.");
}

async function projector() {
  await size(1440, 900);
  await click(".map-share");
  await saved();
  await go("/table/" + campaign.id);
  await waitFor(".public-card img");
  await until(() => js(() => document.querySelector(".public-card img")?.naturalWidth), "decoded table image");
  assert.ok(await js(() => {
    window.sharedImage = document.querySelector(".public-card img");
    return window.sharedImage.clientHeight === innerHeight;
  }));
  const screen = DmScreen.load(campaign);
  const { state } = screen.record;
  state.combat.active = state.combat.order.at(-1);
  Object.assign(state.display, { track: true, names: true });
  screen.save(state, screen.record.revision, "Show turn order");
  await waitFor(".public-turn.current");
  await shot("projector");
  for (const [width, height] of [[1440, 900], [390, 800]]) {
    await size(width, height);
    assert.ok(await js(() => {
      const active = document.querySelector(".public-turn.current").getBoundingClientRect();
      return window.sharedImage.isConnected && active.top >= 0 && active.bottom <= innerHeight + 1;
    }));
  }
  await shot("projector-mobile");
  state.display.blank = true;
  screen.save(state, screen.record.revision, "Blank display");
  await waitFor("#table-display.blank");
  assert.ok(await js(() => !window.sharedImage.isConnected && !document.querySelector("#table-display").childElementCount));
  console.log("Projector fit, image continuity, active turn visibility and blanking passed.");
}

async function player() {
  const { default: loader } = await import("../data/loader.js");
  const { CharacterBuilder } = await import("../models/CharacterBuilder.js");
  const { Equipment } = await import("../models/Character.js");
  user = { id: "player", username: "Kit", role: "player" };
  const hero = new CharacterBuilder(loader).build({
    name: "Pip", race: "Human", classes: [{ name: "Fighter", level: 3, source: "PHB" }],
    backgrounds: [{ name: "Soldier", source: "PHB" }],
  });
  hero.playerID = user.id;
  hero.equipment = ["PHB", "XPHB"].map(book => new Equipment({ item: loader.getItem("Shortsword", book) }));
  await hero.save();
  await go("/hall#party");
  await click("#party .roster-tools button");
  await input("#join-party [name=code]", campaign.code.match(/.{1,4}/g).join("-"));
  await click("#join-party .rpg-btn-primary");
  await waitFor("#my-health fieldset:enabled");
  await checkFit();
  await shot("player");
  assert.ok(!await visible("#invite-code"));
  await input("#my-health [name=temp]", "5");
  await click("#my-health .rpg-btn-primary");
  await until(async () => (await text("#my-health [role=status]")).includes("HP saved"), "player HP");
  assert.equal(DmScreen.load(campaign).record.state.party.find(a => a.sheetId === hero.id).temp, 5);
  await go("/character/" + hero.id);
  await click("[aria-controls=tab-inventory]");
  for (const book of ["PHB", "XPHB"]) {
    await click("#equipment-list [data-name=Shortsword][data-source=" + book + "]");
    await waitFor("#reference .rpg-tooltip-desc");
    const description = await text("#reference .rpg-tooltip-desc");
    assert.match(description, /1d6 piercing damage/);
    assert.match(description, /Finesse/);
    assert.equal(description.includes("Mastery · Vex"), book === "XPHB");
    await shot("shortsword-" + book);
    await click("#reference .rpg-tooltip-links [data-type=itemproperty]");
    await waitFor("#reference #reference-back");
    await waitFor("#reference .rpg-tooltip-desc");
    assert.notEqual(await text("#reference-title"), "Shortsword");
    await click("#reference-back");
    assert.equal(await text("#reference-title"), "Shortsword");
    assert.equal(await text("#reference .rpg-tooltip-desc"), description);
    await click("#reference form [aria-label='Close reference']");
  }
  console.log("Joining from the hall, player HP and both editions of the inventory Shortsword passed.");
}

try {
  await host();
  await startBrowser();
  await campaigns();
  await workspace();
  await map();
  await combat();
  await projector();
  await player();
  const errors = (await send("/log", { type: "browser" })).filter(e => e.level === "SEVERE");
  assert.deepEqual(errors, []);
} catch (error) {
  if (sid) {
    await shot("failure").catch(() => {});
    console.error(await send("/log", { type: "browser" }).catch(() => []));
  }
  throw error;
} finally {
  if (sid) await send("", undefined, "DELETE").catch(() => {});
  driver?.kill();
  server?.close();
  rmSync(directory, { force: true, recursive: true });
}
