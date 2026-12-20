// All shapes use a 100-unit viewBox. Mirroring keeps paired wings and antlers in sync.
function pair(shape) {
    return shape + '<g transform="translate(100 0) scale(-1 1)">' + shape + '</g>';
}

const sigils = {
    abjuration: `
        ${pair(`<g class="sb-rune">
            <path class="sb-metal" d="M30 38 4 21Q5 38 26 47L9 42Q14 55 30 55L18 57Q23 66 33 64Z"/>
            <path class="sb-cut" d="M11 31 28 43M16 48 27 52"/>
        </g>`)}
        <path class="sb-glass" d="M50 10Q62 22 78 24L74 55Q71 75 50 90 29 75 26 55L22 24Q38 22 50 10Z"/>
        <path d="M50 18Q60 27 71 29L68 54Q66 70 50 82 34 70 32 54L29 29Q40 27 50 18Z"/>
        <path class="sb-metal" d="M50 27 55 44 67 48 55 52 50 72 45 52 33 48 45 44Z"/>
        <path class="sb-cut" d="m50 39 3 9-3 9-3-9Z"/>`,

    conjuration: `
        <path d="M13 86H87M20 79H80M26 72V41Q26 21 50 8 74 21 74 41V72"/>
        <path class="sb-glass" d="M34 72V41Q34 25 50 18 66 25 66 41V72Z"/>
        ${pair(`<path class="sb-metal" d="M17 72H31L27 65V44L32 37H16L21 44V65ZM14 26 18 18 22 26 18 33Z"/>`)}
        <g class="sb-rune">
            <path d="M29 55C7 69 84 51 76 43Q74 40 64 41"/>
            <path class="sb-metal" d="M50 30 60 46 50 62 40 46Z"/>
            <path class="sb-cut" d="M40 46 50 42 60 46M50 42V62"/>
        </g>
        <path d="M31 93H69"/>`,

    divination: `
        <path class="sb-metal" d="M67 12A40 40 0 1 0 86 67 35 35 0 1 1 67 12Z"/>
        <path d="M13 53Q46 17 85 53 46 89 13 53Z" class="sb-glass"/>
        <g class="sb-rune">
            <circle cx="49" cy="53" r="14"/>
            <path class="sb-metal" d="M49 39 53 49 63 53 53 57 49 67 45 57 35 53 45 49Z"/>
        </g>
        <path class="sb-metal" d="M76 7 79 19 89 22 79 25 76 36 73 25 63 22 73 19Z"/>
        <path d="M37 35 33 28M49 33V24M60 35 63 30M88 34V42M84 38H92"/>`,

    enchantment: `
        ${pair(`<g class="sb-rune">
            <path class="sb-glass" d="M48 49Q33 22 5 19 7 51 25 54 11 67 24 82L33 72Q32 83 27 90 46 84 49 58Z"/>
            <path d="M47 54Q26 53 13 29M25 54Q37 52 47 55L23 75"/>
            <path class="sb-metal" d="M17 32Q38 37 40 50 25 47 17 32ZM38 59Q41 67 34 72 30 64 38 59Z"/>
            <circle cx="24" cy="64" r="2"/>
        </g>
        <path d="M50 39Q44 20 33 18"/>`)}
        <path class="sb-metal" d="M50 34 56 51 50 80 44 51ZM50 6 53 14 59 17 53 20 50 28 47 20 41 17 47 14Z"/>`,

    evocation: `
        <path class="sb-glass" d="M50 92C12 84 9 58 25 38Q24 55 33 56C22 30 52 26 43 5Q72 20 64 49 75 43 74 32C96 61 79 87 50 92Z"/>
        <g class="sb-rune">
            <path class="sb-metal" d="M50 88Q29 78 37 60L42 68Q40 51 56 31 52 55 63 65L68 57Q74 77 50 88Z"/>
            <path class="sb-cut" d="M50 87Q42 76 51 64L57 78Z"/>
        </g>
        <path class="sb-sparks" d="M25 26 29 18M77 21 74 14M13 46 10 39M87 37 90 30M34 15 33 11"/>`,

    illusion: `
        <g class="sb-rune">
            <path class="sb-glass" d="M40 16Q69 27 91 12 98 56 75 70 47 66 40 16Z"/>
            <path class="sb-metal" d="M54 32 67 37Q56 44 54 32ZM73 37 85 29Q85 42 73 37Z"/>
            <path d="M66 57Q72 47 81 52"/>
        </g>
        <path class="sb-glass" d="M7 33Q33 46 62 28 65 77 30 90 6 78 7 33Z"/>
        <path class="sb-metal" d="M15 48 28 54Q16 61 15 48ZM37 53 53 43Q49 58 37 53ZM21 66Q31 71 44 62 34 83 21 66Z"/>
        <path d="M32 53 29 61 34 61M23 8V26M15 17H31M76 78V92M70 85H82"/>`,

    necromancy: `
        ${pair(`<path class="sb-metal" d="M35 40Q7 39 8 13L19 28 22 8 26 28 36 18 30 32 43 34Z"/>
        <path d="M21 89 78 62M18 84 23 94M76 57 81 67"/>`)}
        <path class="sb-glass" d="M29 65Q16 61 22 49C20 12 80 12 78 49Q84 61 71 65L65 66 62 80 38 80 35 66Z"/>
        <g class="sb-rune">
            ${pair('<path class="sb-metal" d="M28 44 44 49C46 61 26 65 28 44Z"/>')}
        </g>
        <path d="M46 65 50 58 54 65M44 73V80M50 71V80M56 73V80M49 25 45 32 51 35 48 41"/>`,

    transmutation: `
        <path class="sb-glass" d="M37 11H63V20H59V39L86 79Q90 89 78 89H22Q10 89 14 79L41 39V20H37Z"/>
        <path d="M39 20H61M21 79 32 62M79 79 68 62"/>
        <path class="sb-metal" d="M22 81 32 62Q42 56 51 63T69 63L80 81Z"/>
        <g class="sb-rune">
            <path class="sb-glass" d="M34 51 43 42H57L66 51 50 73Z"/>
            <path d="M34 51H66M43 42 46 51 50 73 54 51 57 42"/>
        </g>
        <circle cx="28" cy="32" r="4"/><circle cx="74" cy="42" r="3"/>
        <path d="M79 11V29M71 20H87M17 44V54M12 49H22"/>`
};

export function schoolSigil(name) {
    const shape = Object.hasOwn(sigils, name) ? sigils[name] : '<path d="M50 8 60 40 92 50 60 60 50 92 40 60 8 50 40 40Z"/>';
    return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
}
