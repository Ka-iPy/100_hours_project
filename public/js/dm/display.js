// Both the DM preview and the projector render exactly this restricted shape.
const cards = new WeakMap();

export function followTurn(root) {
  const current = root.querySelector(".public-turn.current");
  if (!current) return;
  const column = current.parentElement;
  const header = column.querySelector(".round-heading").offsetHeight;
  column.scrollTop = current.offsetTop - Math.max(header, column.clientHeight / 3);
}

export function renderDisplay(root, view, imageUrl = "") {
  root.classList.toggle("blank", !!view.blank);
  const previous = cards.get(root);
  const sameCard = !view.blank && view.card && previous && previous.image === imageUrl &&
    previous.title === view.card.title && previous.body === view.card.body;
  // Preserve the image element and its decoded bitmap during initiative and
  // dice updates. A changed or blanked card is always removed immediately.
  if (sameCard) root.querySelector("aside")?.remove();
  else {
    root.replaceChildren();
    cards.delete(root);
  }
  if (view.blank) return;
  function append(parent, tag, text = "", className = "") {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = className;
    parent.append(el);
    return el;
  }
  if (view.card && !sameCard) {
    const card = append(root, "article", "", "public-card");
    cards.set(root, { image: imageUrl, title: view.card.title, body: view.card.body });
    if (view.card.title) append(card, "h2", view.card.title);
    if (imageUrl) {
      const image = append(card, "img");
      image.alt = view.card.title || "Table image";
      image.src = imageUrl;
    }
    if (view.card.body) append(card, "p", view.card.body);
  }
  const column = append(root, "aside");
  if (view.order?.length) {
    append(column, "h2", "Round " + view.round, "round-heading");
    for (const a of view.order) {
      const line = append(column, "div", "", "public-turn" + (a.active ? " current" : ""));
      if (a.active) line.setAttribute("aria-current", "step");
      append(line, "b", a.initiative ?? "—");
      append(line, "strong", (a.active ? "▸ " : "") + a.name);
      const tags = [a.health, ...(a.conditions || [])].filter(Boolean).join(" · ");
      if (tags) append(line, "small", tags);
    }
  }
  if (view.treasury) {
    append(column, "h2", `Treasury · ${view.treasury.gold} gp`);
    for (const row of view.treasury.items) append(column, "p",
      `${row.quantity} × ${row.name}${row.identity ? " · " + row.identity : ""}`);
  }
  if (view.rolls?.length) {
    append(column, "h2", "Table rolls");
    for (const r of view.rolls) {
      const line = append(column, "div", "", "public-turn");
      append(line, "b", r.total);
      append(line, "strong", r.label);
      append(line, "small", `${r.formula} · ${r.detail}`);
    }
  }
  if (!column.childElementCount) column.remove();
  if (view.order && root.id === "table-display") followTurn(root);
  if (!root.childElementCount) append(root, "p", "Waiting for the DM…", "table-message");
}
