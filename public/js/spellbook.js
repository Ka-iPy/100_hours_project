import { setupCardEffects } from "./spell_card_effects.js";
import { schoolSigil } from "./school_sigils.js";
import { findSpellPrinting, searchSpells } from "./spell_search.js";
import { Tags, Parser } from "/utils/parser.js";
import { formatEntries } from "/utils/featureSelectability.js";

const byId = id => document.getElementById("sb-" + id);
const book = document.getElementById("spellbook-overlay");
const tools = book.querySelector(".sb-tools");
const search = byId("search");
const edition = byId("filter-edition");
const school = byId("filter-school");
const level = byId("filter-level");
const source = byId("filter-source");
const profession = byId("filter-class");
const stage = byId("stage");
const reader = byId("reader");
const reference = byId("reference");
const mobile = matchMedia("(max-width: 760px)");
const pageSize = 4;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const stopCardEffects = setupCardEffects(stage, reducedMotion);
book.addEventListener("close", stopCardEffects);
let catalog;
let loading = false;
let results = [];
let flipbook;
let page = 1;
let highlighted;
let bookmark = 2;
let filteredView = false;
let filterTimer;

window.openSpellbook = () => {
    book.showModal();
    if (!catalog && !loading) load();
    else if (results.length) resizeBook();
};
window.closeSpellbook = () => book.close();

function toggleFilters(expanded) {
    byId("toggle").setAttribute("aria-expanded", String(expanded));
}
for (const modal of [reference, reader]) {
    modal.addEventListener("click", event => {
        if (event.target !== modal) return;
        const rect = modal.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
    });
}
byId("toggle").onclick = () => toggleFilters(byId("toggle").getAttribute("aria-expanded") !== "true");
byId("retry").onclick = load;
byId("clear").onclick = () => tools.reset();
tools.onsubmit = event => event.preventDefault();
tools.onreset = () => {
    // Restore selections synchronously before recomputing edition-specific sources.
    for (const control of tools.querySelectorAll("input,select")) control.value = "";
    filter();
    search.focus();
};
search.oninput = () => {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(filter, 90);
};
tools.onchange = event => {
    if (event.target !== search) filter();
};

function options(select, heading, values, label = String) {
    const previous = select.value;
    select.replaceChildren(new Option(heading, ""), ...values.map(v => new Option(label(v), v)));
    if (values.some(v => String(v) === previous)) select.value = previous;
}

function status(message, retry = false) {
    byId("book").hidden = !!message;
    byId("status").hidden = !message;
    byId("message").textContent = message;
    byId("retry").hidden = !retry;
    byId("clear").hidden = !message || retry || loading;
}

async function load() {
    loading = true;
    status("Loading spells…");
    try {
        const response = await fetch("/api/spellbook");
        if (!response.ok) throw new Error(response.statusText);
        const { spells, meta } = await response.json();
        options(school, "All schools", meta.schools);
        options(level, "All levels", meta.levels, levelLabel);
        options(profession, "All classes", meta.classes, capitalize);
        catalog = spells;
    } catch (error) {
        console.error("Failed to load spellbook", error);
        status("Couldn’t load the spellbook.", true);
    } finally {
        loading = false;
    }
    if (catalog) filter(true);
}

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}
function levelLabel(value) {
    return value === 0 ? "Cantrip" : "Level " + value;
}
function classes(spell) {
    return edition.value ? spell.editions[edition.value] : spell.classes;
}
function filter(initial = false) {
    clearTimeout(filterTimer);
    if (!catalog) return;
    highlighted = undefined;
    const eligible = catalog.filter(spell => !edition.value || spell.editions[edition.value]);
    if (source.dataset.edition !== edition.value) {
        options(source, "All sources", [...new Set(eligible.map(s => s.source))].sort());
        source.dataset.edition = edition.value;
    }
    const filtered = eligible.filter(s =>
        (!school.value || s.school === school.value) &&
        (!profession.value || classes(s).includes(profession.value)) &&
        (!level.value || s.level === Number(level.value)) &&
        (!source.value || s.source === source.value)
    );
    results = searchSpells(filtered, search.value);
    const count = [...byId("filters").querySelectorAll("select")].filter(s => s.value).length;
    byId("toggle").textContent = count ? "Filters (" + count + ")" : "Filters";
    status(results.length ? "" : "No spells match these filters.");
    byId("spell-count").textContent = results.length + (results.length === 1 ? " spell" : " spells");
    const filtering = !!(count || edition.value || search.value.trim());
    if (filtering && !filteredView) bookmark = Math.max(2, page);
    page = filtering ? 2 : initial ? 1 : bookmark;
    filteredView = filtering;
    buildBook();
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}
function glyph(schoolName) {
    const icon = element("span", null, "sb-glyph");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = schoolSigil(schoolName?.toLowerCase());
    return icon;
}

// Physical pages start at 1 (front cover). Each spread starts on an even page.
function makePage(number, last) {
    if (number === 1 || number === last) {
        const cover = element("div", null, "hard");
        const open = element("button", null, "sb-open");
        open.append(element("span", null, "sb-arcane-circle"),
            element("span", number === 1 ? "Spellbook" : "Finis", "sb-cover-title"),
            element("span", number === 1 ? "Open book →" : "← Return to first page", "sb-cover-subtitle"));
        open.onclick = () => goTo(2);
        cover.append(open);
        return cover;
    }
    const leaf = element("section", null, "sb-page");
    const start = (number - 2) * pageSize;
    const spells = results.slice(start, start + pageSize);
    if (!spells.length) {
        leaf.append(element("span", null, "sb-arcane-circle"), element("p", "Finis", "sb-end"));
        return leaf;
    }
    const letters = [...new Set(spells.map(s => s.name[0].toUpperCase()))];
    const header = element("header", null, "sb-page-header");
    header.append(element("span", letters.join(" · ")), element("span", "Spells"));
    const cards = element("div", null, "sb-spell-list");
    for (const spell of spells) {
        const card = element("button", null, "sb-spell-card");
        card.dataset.school = spell.school?.toLowerCase() || "";
        const title = element("span", spell.name, "sb-spell-name");
        title.append(element("small", spell.source));
        const meta = [levelLabel(spell.level), spell.school];
        if (spell.ritual) meta.push("Ritual");
        if (spell.concentration) meta.push("Concentration");
        const stats = element("span", null, "sb-spell-stats");
        for (const [label, value] of [["Cast", spell.castingTime], ["Range", spell.range], ["Duration", spell.duration]]) {
            const stat = element("span");
            const short = label === "Cast" && /reaction/i.test(value) ? "Reaction"
                : label === "Duration" ? value.replace(/^concentration,? (up to )?/i, "") : value;
            stat.append(element("b", label + " "), short);
            stats.append(stat);
        }
        card.append(glyph(spell.school), title, element("span", meta.join(" · "), "sb-spell-meta"),
            stats, element("span", Tags.stripTags(spell.description), "sb-spell-desc"));
        card.classList.toggle("highlighted", spell === highlighted);
        card.onclick = () => showSpellDetail(spell);
        cards.append(card);
    }
    leaf.append(header, cards, element("footer", "— " + (number - 1) + " —", "sb-page-number"));
    return leaf;
}

function dimensions() {
    const height = stage.clientHeight;
    const width = Math.min(stage.clientWidth, Math.max(420, height * .91) * (mobile.matches ? 1 : 2));
    return { width: Math.floor(width / 2) * 2, height, display: mobile.matches ? "single" : "double" };
}

function buildBook() {
    stopCardEffects();
    if (flipbook) {
        flipbook.turn("stop").turn("destroy");
        flipbook.remove();
        flipbook = null;
    }
    if (!book.open || !results.length) return;
    const sheet = element("div", null, "spellbook-flipbook");
    stage.append(sheet);
    stage.style.setProperty("--book-width", dimensions().width + "px");
    const pages = Math.ceil(results.length / pageSize);
    // A double spread needs an even back cover. Single-page mode skips the blank leaf.
    const last = 2 + pages + (mobile.matches ? 0 : pages % 2);
    page = Math.min(page, last);
    flipbook = window.jQuery(sheet);
    flipbook.turn({
        ...dimensions(), page, pages: last, autoCenter: true, gradients: false,
        duration: reducedMotion.matches ? 1 : 320,
        when: {
            start(event, options, corner) {
                // A hover preview has a proposed corner but no grab or active page turn.
                if (corner && !options.turn.turn("corner") && !window.jQuery(event.target).flip("isTurning")) {
                    event.preventDefault();
                }
            },
            turning: stopCardEffects,
            missing(event, numbers) {
                for (const number of numbers) flipbook.turn("addPage", makePage(number, last), number);
            },
            turned(event, number, view) {
                page = number;
                if (!filteredView && number > 1) bookmark = number;
                // Turn.js defaults to a 100px corner, which overlaps the spell buttons.
                for (const leaf of sheet.querySelectorAll(".sb-page, .hard")) {
                    const $leaf = window.jQuery(leaf);
                    if ($leaf.data("f")) $leaf.flip("options", { cornerSize: reducedMotion.matches ? 0 : 32 });
                }
                const shown = view.filter(n => n >= 2 && n <= pages + 1).map(n => n - 1);
                byId("page-count").textContent = shown.length
                    ? shown.join("–") + " of " + pages
                    : number === 1 ? "Front cover" : "Finis";
                byId("prev").disabled = number === 1;
                byId("next").disabled = number === last;
                for (const wrapper of sheet.querySelectorAll(".page-wrapper")) {
                    wrapper.inert = !view.includes(Number(wrapper.getAttribute("page")));
                }
            }
        }
    });
}

function resizeBook() {
    if (!book.open || !results.length || !stage.clientWidth) return;
    const { width, height, display } = dimensions();
    stage.style.setProperty("--book-width", width + "px");
    if (!flipbook || flipbook.turn("display") !== display) return buildBook();
    const size = flipbook.turn("size");
    if (size.width !== width || size.height !== height) {
        flipbook.turn("stop").turn("size", width, height).turn("center");
    }
}
new ResizeObserver(resizeBook).observe(stage);
reducedMotion.addEventListener("change", buildBook);

function goTo(number) {
    if (!flipbook || flipbook.turn("animating")) return;
    if (reducedMotion.matches) {
        page = number;
        buildBook();
    } else {
        flipbook.turn("stop").turn("page", number);
    }
}

function step(forward) {
    if (!flipbook) return;
    const view = flipbook.turn("view").filter(Boolean);
    const target = forward ? Math.max(...view) + 1 : Math.min(...view) - 1;
    if (target >= 1 && target <= flipbook.turn("pages")) goTo(target);
}
byId("prev").onclick = () => step(false);
byId("next").onclick = () => step(true);
book.addEventListener("keydown", event => {
    if (event.target.matches("input,select") || event.altKey || event.metaKey || event.ctrlKey) return;
    if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    step(event.key === "ArrowRight");
});

window.navigateToSpell = name => {
    highlighted = searchSpells(results, name)[0];
    if (!highlighted) return;
    page = 2 + Math.floor(results.indexOf(highlighted) / pageSize);
    buildBook();
};

function showSpellDetail(spell) {
    stopCardEffects();
    const ruleset = edition.value || (spell.editions["2024"] && !spell.editions["2014"] ? "2024" : "2014");
    renderSpell(reader, spell, ruleset);
    reader.showModal();
    reader.scrollTop = 0;
}

function renderSpell(dialog, spell, ruleset) {
    const detail = dialog.querySelector("article");
    dialog.dataset.school = spell.school?.toLowerCase() || "";
    const memberships = dialog === reader ? classes(spell) : spell.editions[ruleset] ?? spell.classes;
    const source = spell.source === "XPHB" ? "Player’s Handbook (2024)" : spell.sourceFull || spell.source;
    const info = element("dl");
    for (const [key, value] of [
        ["Casting time", spell.castingTime], ["Range", spell.range],
        ["Components", spell.components], ["Duration", spell.duration],
        ["Classes", memberships.map(capitalize).join(", ")], ["Source", source]
    ]) {
        if (value) info.append(element("dt", key), element("dd", Tags.stripTags(value)));
    }
    const title = element("h3", spell.name);
    title.id = dialog.getAttribute("aria-labelledby");
    detail.replaceChildren(glyph(spell.school), title, element("p", spell.type, "sb-type"), info);
    // Only the main reader opens references. Keep the secondary view a single step back.
    const links = dialog === reader ? ruleset : null;
    appendText(detail, spell.description, links);
    if (spell.higherLevels) {
        detail.append(element("h4", "At higher levels"));
        appendText(detail, spell.higherLevels, links);
    }
}

const references = new Set(["spell", "item", "feat", "condition", "class", "race", "action", "sense", "skill"]);
function appendText(parent, text, ruleset) {
    for (const line of (text || "").split("\n").filter(Boolean)) {
        const paragraph = element("p");
        let cursor = 0;
        for (const match of line.matchAll(Tags.TAG_REGEX)) {
            paragraph.append(line.slice(cursor, match.index));
            const type = match[1].toLowerCase();
            const [name, source = "", label] = match[2].split("|");
            if (ruleset && references.has(type)) {
                const button = element("button", label || name, "sb-link");
                button.onclick = () => lookup({ type, name, source, ruleset });
                paragraph.append(button);
            } else {
                paragraph.append(Tags.stripTags(match[0]));
            }
            cursor = match.index + match[0].length;
        }
        paragraph.append(line.slice(cursor));
        parent.append(paragraph);
    }
}

async function lookup(params) {
    // Use the specified printing, even if a search filter currently hides it.
    if (params.type === "spell") {
        const spell = findSpellPrinting(catalog, params);
        if (spell) {
            renderSpell(reference, spell, params.ruleset);
            reference.showModal();
            reference.scrollTop = 0;
            return;
        }
    }

    delete reference.dataset.school;
    const title = element("h3", params.name);
    title.id = "sb-reference-title";
    const content = element("div", "Loading…");
    reference.querySelector("article").replaceChildren(title, content);
    const controller = new AbortController();
    reference.addEventListener("close", () => controller.abort(), { once: true });
    reference.showModal();
    reference.scrollTop = 0;
    try {
        const response = await fetch("/api/lookup?" + new URLSearchParams(params), { signal: controller.signal });
        if (!response.ok) throw new Error(response.statusText);
        const data = await response.json();
        // An unqualified link can resolve to a supplement through the server's lookup.
        if (params.type === "spell") {
            const spell = findSpellPrinting(catalog, data);
            if (spell) {
                renderSpell(reference, spell, params.ruleset);
                return;
            }
        }
        const meta = params.type === "spell" ? [Parser.spTimeListToFull(data.time, data.meta),
            Parser.spRangeToFull(data.range), Parser.spDurationToFull(data.duration, { isPlainText: true })] : [];
        const description = data.description || formatEntries(data.entries);
        content.textContent = [...meta, data.sourceFull, Tags.stripTags(description)].filter(Boolean).join("\n");
    } catch (error) {
        if (!controller.signal.aborted) content.textContent = "No further details available.";
    }
}
