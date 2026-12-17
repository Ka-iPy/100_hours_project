document.addEventListener("DOMContentLoaded", () => {
  const get = key => document.getElementById("library-" + key);
  const panel = document.getElementById("rule-library");
  let offset = 0;
  let request;
  let delay;
  async function load(params, show) {
    request?.abort();
    request = new AbortController();
    try {
      const url = "/api/character/" + window.characterId + "/sources/catalog?" + new URLSearchParams(params);
      const response = await fetch(url, { signal: request.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      show(result);
    } catch (error) {
      if (error.name !== "AbortError") get("count").textContent = error.message;
    }
  }
  function open(id) {
    clearTimeout(delay);
    get("entry").hidden = true;
    load({ id }, data => {
      const saved = data.saved;
      get("entry").dataset.id = data.id;
      get("title").textContent = data.title;
      get("text").textContent = data.text;
      const proof = data.row.evidence;
      const scope = proof && [proof.trigger, proof.target, proof.formula, proof.restriction].filter(Boolean).join(" · ");
      get("check").textContent = [data.row.status, data.row.reason, scope, data.test.reason].filter(Boolean).join(" · ");
      get("item").hidden = !data.inventory;
      if (data.inventory) {
        const { weight, value, rarity, attunement, bases } = data.inventory;
        get("bases").hidden = !bases?.length;
        get("base").replaceChildren(...(bases || []).map(b => new Option(b.name + " · " + b.source, b.id)));
        get("properties").textContent = [rarity, weight != null && weight + " lb",
          value != null && value + " cp", attunement && "Requires attunement"].filter(Boolean).join(" · ");
        get("quantity").value = 1;
        get("buy").hidden = !Number.isSafeInteger(value) || value <= 0;
        get("quantity").oninput = () => {
          get("buy").textContent = "Buy for " + value * get("quantity").valueAsNumber + " cp";
        };
        get("quantity").oninput();
      }
      get("dice").replaceChildren();
      for (const expression of data.rolls) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.act = "rollRule";
        button.dataset.expression = expression;
        button.textContent = "Roll " + expression;
        get("dice").append(button);
      }
      data.tables.forEach((table, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.act = "rollRule";
        button.dataset.table = i;
        button.textContent = table.name + " · " + table.expression;
        get("dice").append(button);
      });
      get("choices").replaceChildren();
      data.options.forEach((group, i) => {
        const field = document.createElement("fieldset");
        field.textContent = group.count ? "Choose " + group.count : "Options";
        for (const name of group.names) {
          const label = document.createElement("label");
          const input = document.createElement("input");
          input.type = "checkbox";
          input.value = name;
          input.checked = !!saved?.choices[i]?.includes(name);
          label.append(input, " " + name);
          field.append(label);
        }
        get("choices").append(field);
      });
      get("approval").value = saved?.approval || "unknown";
      get("note").value = saved?.note || "";
      get("max").value = saved?.maximum || 0;
      get("recharge").value = saved?.recharge || "manual";
      panel.querySelector("[data-act=forgetRule]").hidden = !saved;
      get("entry").hidden = false;
    });
  }
  function search(page = 0) {
    clearTimeout(delay);
    offset = page;
    get("entry").hidden = true;
    load({ offset, q: get("q").value, collection: get("collection").value, status: get("status").value }, data => {
      get("count").textContent = data.total ? (offset + 1) + "–" + (offset + data.results.length) + " of " + data.total : "No matching entries";
      get("back").disabled = offset === 0;
      get("next").disabled = offset + data.results.length >= data.total;
      get("results").replaceChildren(...data.results.map(r => new Option(r.title, r.id)));
      if (data.results.length) {
        get("results").selectedIndex = 0;
        open(data.results[0].id);
      }
    });
  }
  panel.addEventListener("toggle", () => {
    if (panel.open && !get("results").length && get("entry").hidden) search();
  });
  panel.querySelectorAll("[data-open-rule]").forEach(button => {
    button.onclick = () => open(button.dataset.openRule);
  });
  get("q").oninput = () => {
    clearTimeout(delay);
    request?.abort();
    delay = setTimeout(search, 180);
  };
  get("q").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); search(); } };
  get("collection").onchange = get("status").onchange = () => search();
  get("results").onchange = () => open(get("results").value);
  get("back").onclick = () => search(Math.max(0, offset - 30));
  get("next").onclick = () => search(offset + 30);
  document.querySelectorAll("[data-find-rule]").forEach(button => {
    button.onclick = () => {
      get("q").value = button.dataset.findRule;
      get("collection").value = get("status").value = "";
      panel.open = true;
      search();
      panel.scrollIntoView({ block: "start" });
    };
  });
});
