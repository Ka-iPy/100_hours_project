// Links must resolve an exact printing, independently of the current search results.
export function findSpellPrinting(catalog, { name, source, ruleset }) {
    const title = name.trim().toLowerCase();
    const book = source?.trim().toUpperCase() || (ruleset === "2024" ? "XPHB" : "PHB");
    return catalog.find(spell => spell.name.toLowerCase() === title && spell.source?.toUpperCase() === book);
}

// Keep different printings separate and preserve catalog order for equally good matches.
function words(text) {
    return text.normalize("NFKD").toLowerCase().replace(/\p{M}|['’]/gu, "")
        .match(/[\p{L}\p{N}]+/gu) || [];
}

// Count adjacent transpositions as one typo, e.g. "fierball".
function distance(query, text, limit) {
    if (Math.abs(query.length - text.length) > limit) return Infinity;
    let previous = Array.from({ length: text.length + 1 }, (_, i) => i);
    let older;
    for (let i = 1; i <= query.length; i++) {
        const row = [i];
        for (let j = 1; j <= text.length; j++) {
            const substitution = query[i - 1] === text[j - 1] ? 0 : 1;
            row[j] = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + substitution);
            if (i > 1 && j > 1 && query[i - 1] === text[j - 2] && query[i - 2] === text[j - 1]) {
                row[j] = Math.min(row[j], older[j - 2] + 1);
            }
        }
        older = previous;
        previous = row;
    }
    return previous[text.length];
}

function rank(name, terms, query) {
    const tokens = words(name);
    const full = tokens.join("");
    if (full === query) return 0;
    if (full.startsWith(query)) return 1;
    if (tokens.includes(query)) return 2;
    if (full.includes(query)) return 3;
    if (terms.length > 1 && terms.every(term => tokens.some(token => token.startsWith(term)))) return 4;
    if (query.length < 3) return Infinity;

    // Allow a few skipped letters for abbreviated queries such as "frbl".
    let at = 0;
    for (const letter of full) {
        if (letter === query[at]) at++;
    }
    const abbreviated = at === query.length && full.length <= 2 * query.length;
    const limit = query.length >= 7 ? 2 : query.length >= 4 ? 1 : 0;
    if (limit) {
        const whole = distance(query, full, limit);
        const part = tokens.length > 1 ? Math.min(...tokens.map(token => distance(query, token, limit))) : Infinity;
        // Prefer a correction of the entire name over one word of a longer title.
        if (Math.min(whole, part) <= limit) return 4 + Math.min(whole, part + 0.5);
    }
    return abbreviated ? 7 : Infinity;
}

export function searchSpells(spells, text) {
    const terms = words(text);
    if (!terms.length) return spells;
    const query = terms.join("");
    return spells.map(spell => ({ spell, rank: rank(spell.name, terms, query) }))
        .filter(match => Number.isFinite(match.rank))
        .sort((a, b) => a.rank - b.rank)
        .map(match => match.spell);
}
