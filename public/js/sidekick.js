// Only load the bestiary when someone creates or resumes a sidekick.
function createSidekickPicker(onChange) {
  const field = id => document.getElementById(id);
  const enabled = field("use-sidekick");
  const search = field("creature-filter");
  const select = field("sidekick-creature");
  const panel = field("creature-profile");
  const count = field("creature-count");
  const key = row => row.name + "|" + row.source;
  const label = row => row.name + " · " + row.source + " · CR " + row.cr;
  let catalog, pending, selected, locked, speech;
  function describe() {
    panel.replaceChildren();
    const show = (tag, text) => {
      const line = document.createElement(tag);
      line.textContent = text;
      panel.append(line);
    };
    if (!selected) {
      show("p", speech ? "Choose a creature that can speak a language." : "Choose a creature to see its starting statistics.");
      return;
    }
    const b = selected;
    show("strong", label(b) + " · " + b.type);
    show("p", b.hp + " HP · AC " + b.ac + " · " + b.dice + "d" + b.faces + " Hit Dice · " +
      Object.entries(b.speed).map(([mode,n]) => mode + " " + n + " ft").join(" · "));
    show("p", Object.entries(b.scores).map(([k,n]) => k.slice(0,3).toUpperCase() + " " + n).join(" · "));
    show("p", "Languages · " + (b.languages.join(", ") || "None"));
    show("p", "Actions · " + (b.actions.join(", ") || "None"));
    for (const magic of b.magic || []) {
      show("p", magic.name + " · " + (magic.names.join(", ") || "Random 1st-level Wizard spell rolled at creation"));
      if (magic.replaced) show("small", "The Spellcaster class replaces this spell list.");
    }
    show("small", b.canSpeak ? "Eligible for Expert, Spellcaster and Warrior." : "Eligible for Warrior. Expert and Spellcaster require speech.");
  }

  function filter() {
    if (!catalog) return;
    const query = search.value.trim().toLowerCase();
    const valid = catalog.filter(b => !speech || b.canSpeak);
    const choices = query ? valid.filter(b => [b.name, b.source, b.type, b.cr, ...(b.magic || []).flatMap(m => m.names)].join(" ").toLowerCase().includes(query)) : valid;
    count.textContent = choices.length + " of " + valid.length + " eligible creatures";
    const options = document.createDocumentFragment();
    options.append(new Option("Choose a creature", ""));
    if (selected && !choices.includes(selected)) options.append(new Option(label(selected), key(selected)));
    for (const row of choices) options.append(new Option(label(row), key(row)));
    select.replaceChildren(options);
    select.value = selected ? key(selected) : "";
  }
  async function load() {
    if (catalog) return;
    count.textContent = "Loading creatures…";
    pending ??= fetch("/api/sidekicks").then(async r => {
      if (!r.ok) throw new Error("Unable to load creatures.");
      catalog = await r.json();
    }).finally(() => { pending = null; });
    await pending;
  }
  async function show(saved) {
    const retry = field("creature-retry");
    retry.hidden = true;
    try {
      await load();
      if (saved) {
        selected = catalog.find(row => key(row) === key(saved));
        if (!selected) throw new Error("The original creature is unavailable.");
        locked = true;
        enabled.disabled = select.disabled = search.disabled = true;
      }
      filter();
      describe();
      if (saved) onChange(selected);
    } catch (error) {
      count.textContent = error.message;
      retry.hidden = false;
      retry.onclick = () => show(saved);
      if (saved) throw error;
    }
  }
  search.addEventListener("input", filter);
  select.addEventListener("change", () => {
    selected = catalog.find(row => key(row) === select.value);
    describe();
    onChange(selected);
  });
  return {
    show,
    get active() { return enabled.checked; },
    get selected() { return enabled.checked && selected; },
    get locked() { return locked; },
    forClass(name) {
      speech = ["Expert Sidekick", "Spellcaster Sidekick"].includes(name);
      if (speech && selected && !selected.canSpeak) {
        selected = null;
        onChange(null);
      }
      search.value = "";
      filter();
      describe();
    },
  };
}
