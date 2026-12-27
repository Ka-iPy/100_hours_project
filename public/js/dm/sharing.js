import { copyField as copyToClipboard } from "./clipboard.js";
import { currentMap, find, fullyCovered, scene, uid } from "./domain.js";
import { renderDisplay } from "./display.js";
import { projection } from "./project.js";
import { jsonRequest, request } from "./store.js";
import {
  $, area, assetInput, button, check, choice, chip, empty, group, h, input, insertAsset,
  label, row, safeName, stack, title, tool,
} from "./ui.js";

function copyField(text, caption) {
  return `<div class="row"><label class="grow">${h(caption)}<input type="text" readonly value="${h(text)}" data-copy></label>
    ${button("copy", "Copy", "", "small")}</div>`;
}

export function renderInvites(app) {
  const { code, addresses } = app.store.campaign;
  return stack(
    title("Party invitations"),
    `<p>Sign in on the same host, then choose Join campaign in the character hall.</p>`,
    ...addresses.map(url => copyField(url, "LAN address")),
    !addresses.length ? `<p class="hint">No LAN address available. Standalone profiles can join on the same device.</p>` : "",
    copyField(code.match(/.{1,4}/g).join("-"), "Player invite code"),
    `<a href="/campaigns/${h(app.campaignId)}" class="btn">Campaign details &amp; replace code</a>`,
    title("Linked characters"),
    ...app.s.party.filter(a => a.sheetId).map(a => choice("actor", a.id, a.name, a.playerName)),
    button("panel", "Player display", "display"));
}

export function updatePreview(app) {
  const root = $("#projection-preview");
  if (!root) return;
  const view = projection(app.s);
  renderDisplay(root, view, app.store.asset(view.card?.image));
}

export function renderSharing(app) {
  const { display: d, handouts } = app.s;
  const current = currentMap(app.s);
  const liveMap = !d.blank && find(app.s.maps, d.mapId);
  const { link, campaign } = app.store;
  const path = "/table/" + app.campaignId;
  const urls = [...new Set([...campaign.addresses.map(value => new URL(value).origin), location.origin])];
  const standalone = document.getElementById("desk").dataset.standalone === "true";
  const mobile = document.getElementById("desk").dataset.mobile === "true";
  const toggles = [
    ["track", "Initiative order"], ["names", "Combatant & token names"], ["health", "Health words (no numbers)"],
    ["conditions", "Non-private conditions"], ["treasury", "Shared treasury"],
  ];
  return stack(
    `<div class="section-head">${label("Player preview")}${chip(d.blank ? "Blank" : "Live", d.blank ? "" : "gold")}</div>`,
    `<div id="projection-preview" class="table-display"></div>`,
    d.blank ? "<small>The table is blank. Unblank to resume the previous display.</small>" : "",
    liveMap && fullyCovered(liveMap) ? row(
      `<small>Fog hides all of ${h(liveMap.name)}. Use Reveal fog to show specific squares.</small>`,
      button("fog", "Reveal all", liveMap.id, "small", "reveal")) : "",
    current && liveMap !== current ? button("map-show", "Show live map", current.id, "primary") : "",
    row(button("blank", d.blank ? "Unblank display" : "Blank screen", "", d.blank ? "primary" : "warn"),
      !mobile ? `<a href="${path}" target="_blank" rel="noopener" class="btn">Open display ↗</a>` : ""),
    `<small>Opening a display never reveals your DM screen. Double-click it for full screen.</small>`,
    !standalone ? group("Read-only projector link", stack(
      `<p>Anyone with this link can watch the display while it’s enabled. Members can also use View table from their campaign.</p>`,
      ...(link ? urls.map(url => copyField(`${url}${path}#${link}`, url === location.origin ? "This address" : "LAN link")) : []),
      row(button("link", link ? "Replace link" : "Enable link", "yes"),
        link ? button("link", "Revoke", "no", "warn") : "")), !!link) : "",
    title("Visible on the table"),
    `<div>${toggles.map(([key, caption]) => check(key, caption, d[key], "yes", 'data-change="display"')).join("")}</div>`,
    d.card || d.mapId ? button("clear-slide", "Remove current image or text") : "",
    d.rolls.length ? button("clear-public", `Clear ${d.rolls.length} public rolls`) : "",
    scene(app.s).read ? button("share-read", "Show read-aloud") : "",
    title("Handouts", tool("handout-edit", "plus", "New handout")),
    ...handouts.map(item => choice("reference", item.id, item.name, item.image ? "Image" : "Text")),
    !handouts.length ? button("handout-edit", "Create image or text handout") : "",
    button("invites", "Invite players", "", "quiet-button"));
}

export function renderHandout(app, id) {
  const handout = find(app.s.handouts, id);
  if (!handout) return empty("Handout unavailable.");
  return stack(title(handout.name, tool("handout-edit", "edit", "Edit handout", id)),
    handout.image ? `<img class="portrait" src="${h(app.store.asset(handout.image))}" alt="">` : "",
    `<p class="prose">${h(handout.body)}</p>`,
    button("share-handout", "Show to players", id, "primary"), button("handout-delete", "Delete", id, "warn"));
}

function show(app, title, body, image = "") {
  app.change("Published to the player display", s => {
    Object.assign(s.display, { blank: false, mapId: "", card: { title, body, image } });
  }, { immediate: true });
  app.toast("Showing on the player display");
}

export const sharingActions = {
  invites: app => app.panel("invites"),
  blank(app) {
    const blank = !app.s.display.blank;
    app.change(blank ? "Blanked display" : "Unblanked display", s => { s.display.blank = blank; }, { immediate: true });
    app.toast(blank ? "Player display blanked" : "Player display live");
  },
  "clear-slide"(app) {
    app.change("Cleared player image", s => Object.assign(s.display, { card: null, mapId: "" }), { immediate: true });
  },
  "clear-public"(app) {
    app.change("Cleared public rolls", s => { s.display.rolls = []; }, { immediate: true });
  },
  "share-read"(app) { show(app, "", scene(app.s).read); },
  "share-npc"(app, id) { show(app, "", "", find(app.s.npcs, id).portrait); },
  "share-handout"(app, id) {
    const item = find(app.s.handouts, id);
    show(app, item.name, item.body, item.image);
  },
  "handout-edit"(app, id) {
    const item = find(app.s.handouts, id);
    app.form("Handout", stack(
      input("name", "Public title", item?.name, "required autofocus"),
      area("body", "Text to share", item?.body, 5), assetInput("image", "Image"),
      item?.image ? check("remove", "Remove image") : "", `<small>Saving keeps this private until you select Show to players.</small>`),
    v => {
      const image = insertAsset(app.store, v.image) || (!v.remove && item?.image) || "";
      const record = { id: id || uid(), name: safeName(v.name), body: v.body, image };
      app.change("Saved handout", s => {
        if (item) Object.assign(find(s.handouts, id), record);
        else s.handouts.push(record);
      });
      app.panel("handout", record.id);
    });
  },
  "handout-delete"(app, id) {
    app.confirm("Delete handout", "Remove this handout and blank the current projection?", () => {
      app.change("Removed handout", s => {
        s.handouts = s.handouts.filter(item => item.id !== id);
        Object.assign(s.display, { card: null, blank: true, mapId: "" });
      });
      app.go("display");
    });
  },
  async link(app, id) {
    const result = await request(app.base + "/link", jsonRequest("POST", { enabled: id === "yes" }));
    app.store.link = result.token;
    app.renderDrawer();
    app.toast(result.token ? "Projector link enabled" : "Projector link revoked");
  },
  async copy(app, id, value, target) {
    const input = target.parentElement.querySelector("input");
    app.toast(await copyToClipboard(input) ? "Copied" : "Selected. Copy the text to share it.");
  },
};
