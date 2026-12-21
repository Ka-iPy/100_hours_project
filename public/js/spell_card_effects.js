// One short-lived animation per interaction. All drawing is in card-local CSS pixels.
const tau = 2 * Math.PI;
const clamp = value => Math.max(0, Math.min(1, value));
const fade = t => clamp(t * 6) * clamp((1 - t) * 4);

// Reuse the same tiny glow sprite for every ember, rune or spirit of a given color.
const lights = new Map();
function glow(ctx, x, y, radius, color) {
    if (!lights.has(color)) {
        const sprite = document.createElement("canvas");
        sprite.width = sprite.height = 48;
        const layer = sprite.getContext("2d");
        const light = layer.createRadialGradient(24, 24, 0, 24, 24, 24);
        light.addColorStop(0, color);
        light.addColorStop(1, "transparent");
        layer.fillStyle = light;
        layer.fillRect(0, 0, 48, 48);
        lights.set(color, sprite);
    }
    ctx.drawImage(lights.get(color), x - radius, y - radius, radius * 2, radius * 2);
}

// Each rune ignites as the wave from the entry point reaches it.
function divination(w, h, x, y) {
    const letters = [
        "M-5 7V-7L5 0H-5", "M0-8V8M-5-1L0-6 5-1M-5 4H5",
        "M-5-7L5 7M-5 7L5-7M0-8V8", "M0-8L6 2 0 8-6 2ZM0 0V4",
        "M-4-7V7L5 0ZM-4 0H4", "M-5 6L0-7 5 6M-5 2H5",
        "M-5-7L5 0-5 7M0-3V3", "M-5-7V7M-5 0L5-6V7"
    ].map(d => new Path2D(d));
    const runes = [];
    const reach = Math.hypot(Math.max(w - x, x), Math.max(h - y, y));
    for (let i = -Math.ceil(x / 26); i * 26 < w - x + 10; i++) {
        for (let j = -Math.ceil(y / 25); j * 25 < h - y + 10; j++) {
            const dx = i * 26 + (j % 2) * 9;
            const dy = j * 25;
            runes.push({ x: x + dx, y: y + dy, delay: .7 * Math.hypot(dx, dy) / reach,
                path: letters[Math.floor(Math.random() * letters.length)] });
        }
    }
    return (ctx, t) => {
        ctx.strokeStyle = "#ffe7a8";
        ctx.lineWidth = 1.65;
        ctx.lineCap = "round";
        for (const rune of runes) {
            const age = (t - rune.delay) / .3;
            if (age < 0 || age > 1) continue;
            ctx.save();
            ctx.translate(rune.x, rune.y - 5 * age);
            ctx.globalAlpha = clamp(age * 10 + .1) * (1 - age);
            glow(ctx, 0, 0, 14, "#ffa52766");
            ctx.stroke(rune.path);
            ctx.restore();
        }
    };
}

function evocation(w, h) {
    const sparks = Array.from({ length: 58 }, () => ({
        x: Math.random() * w, delay: Math.random() * .56 - .06,
        life: .28 + Math.random() * .28, size: .7 + Math.random() ** 2 * 2.2,
        drift: Math.random() * 54 - 20, phase: Math.random() * tau
    }));
    return (ctx, t) => {
        ctx.globalAlpha = fade(t);
        const heat = ctx.createLinearGradient(0, h, 0, h * .45);
        heat.addColorStop(0, "#ff541090");
        heat.addColorStop(1, "transparent");
        ctx.fillStyle = heat;
        ctx.fillRect(0, 0, w, h);
        for (const s of sparks) {
            const age = (t - s.delay) / s.life;
            if (age < 0 || age > 1) continue;
            const phase = s.phase + age * 8;
            const x = s.x + age * s.drift + 6 * Math.sin(phase);
            const y = h * (1 - age ** .84);
            ctx.globalAlpha = fade(age) * fade(t) * (.85 + .15 * Math.cos(phase * 2));
            glow(ctx, x, y, 5 * s.size, "#ff4100da");
            ctx.fillStyle = age < .5 ? "#fff1a4" : "#ff9945";
            ctx.beginPath();
            ctx.ellipse(x, y, s.size * .56, s.size * 1.35, Math.cos(phase) * .7, 0, tau);
            ctx.fill();
        }
    };
}

// Blink between three points. Keep the arrival flash local to the star.
function conjuration(w, h) {
    const stops = [[.7, .25], [.32, .67], [.76, .56]];
    const star = new Path2D("M0-13Q1-1 10 0Q1 1 0 13Q-1 1-10 0Q-1-1 0-13Z");
    return (ctx, t) => {
        const jump = t * stops.length;
        const index = Math.floor(jump);
        const age = jump - index;
        const [x, y] = stops[index];
        const impact = (1 - clamp(age * 4)) ** 2;
        const flicker = .82 + .12 * Math.sin(t * 69) + .06 * Math.cos(t * 124);
        ctx.translate(w * x, h * y);
        ctx.globalAlpha = clamp((1 - age) * 6);
        glow(ctx, 0, 0, 18 + impact * 26, "#3efbecb0");

        // An echo at the previous position dissolves as the new star appears.
        if (index && age < .36) {
            const [px, py] = stops[index - 1];
            ctx.globalAlpha = 1 - age / .36;
            glow(ctx, (px - x) * w, (py - y) * h, 9 + age * 42, "#82fffba0");
        }
        if (age < .5) {
            ctx.globalAlpha = (1 - 2 * age) ** 2;
            ctx.fillStyle = "#a7fff2";
            for (let i = 0; i < 8; i++) {
                ctx.rotate(tau / 8);
                ctx.fillRect(7 + age * (i % 2 ? 34 : 50), -.7, 2 + 8 * impact, 1.4);
            }
        }
        const size = (flicker + impact * .8) * clamp((1 - age) * 6);
        ctx.globalAlpha = flicker;
        ctx.scale(size, size);
        ctx.fillStyle = "#edffff";
        ctx.fill(star);
    };
}

// The same pair of pulses travels through a trunk and progressively thinner branches.
function enchantment(w, h) {
    const trunk = new Path2D("M-5 71C56 14 89 80 153 51S250 81 305 46S371 54 425 16");
    const branches = new Path2D(`
        M40 48Q62 24 84 26T130 -4M95 56Q134 66 151 91T190 115
        M160 48Q201 14 237 20T285 -4M216 46Q249 62 262 81T320 115
        M297 51Q325 49 347 76T421 91M331 34C353 30 345 12 374 -5`);
    const tips = new Path2D(`
        M62 30Q72 27 76 3M81 26Q101 20 117 36M116 64Q134 76 134 111
        M143 80Q178 70 204 99M190 28Q191 9 200 0M222 19Q259 55 300 1
        M242 61Q256 90 249 110M265 85Q313 75 351 105M339 66Q386 44 411 63
        M380 94Q391 100 395 114M351 16Q367 21 401 8`);
    return (ctx, t) => {
        ctx.scale(w / 420, h / 110);
        ctx.globalAlpha = fade(t);
        const pulse = ctx.createLinearGradient(t * 660 - 230, 0, t * 660, 0);
        for (const offset of [0, .46, 1]) pulse.addColorStop(offset, "#fa4d9566");
        pulse.addColorStop(.26, "#ff81c2");
        pulse.addColorStop(.34, "#ffd8ee");
        pulse.addColorStop(.73, "#ff6cbc");
        pulse.addColorStop(.87, "#fff0f9");
        ctx.strokeStyle = pulse;
        for (const [path, width] of [[trunk, 3], [branches, 1.9], [tips, 1]]) {
            ctx.globalAlpha = fade(t) * .28;
            ctx.lineWidth = width * 4;
            ctx.stroke(path);
            ctx.globalAlpha = fade(t);
            ctx.lineWidth = width;
            ctx.stroke(path);
        }
    };
}

// Siphon faint trails of light out of the card and into the skull emblem.
function necromancy(w, h) {
    const radius = Math.min(64, w * .15) / 2;
    const targetX = w - radius - 7;
    const targetY = radius + 6;
    const wisps = Array.from({ length: 22 }, (_, i) => ({
        start: Math.random() * .39,
        x: Math.random() * w * .65,
        y: Math.random() * h,
        bend: (i % 2 ? -1 : 1) * h * (.2 + Math.random() * .46),
        size: .6 + Math.random() * 1.25
    }));

    return (ctx, t) => {
        ctx.globalAlpha = fade(t);
        ctx.fillStyle = "#02090bbc";
        ctx.fillRect(0, 0, w, h);
        glow(ctx, targetX, targetY, radius * 1.8, "#8bff9899");
        for (const wisp of wisps) {
            const age = (t - wisp.start) / .61;
            if (age <= 0 || age >= 1) continue;
            // Unevenly spaced samples make a fine tail that accelerates into the mark.
            for (let i = 0; i < 12; i++) {
                const progress = Math.max(0, age - i * .009) ** 1.65;
                const x = wisp.x + progress * (targetX - wisp.x);
                const y = wisp.y + progress * (targetY - wisp.y)
                    + wisp.bend * Math.sin(progress * tau) * (1 - progress);
                const strength = (1 - i / 12) ** 2;
                ctx.globalAlpha = strength * fade(age) * .8;
                glow(ctx, x, y, wisp.size * (5 + i), "#68ff9c88");
                if (i === 0) {
                    ctx.fillStyle = "#dcffda";
                    ctx.fillRect(x, y, wisp.size, wisp.size);
                }
            }
        }
    };
}

const effects = new Map([
    ["divination", divination],
    ["evocation", evocation],
    ["conjuration", conjuration],
    ["enchantment", enchantment],
    ["necromancy", necromancy]
]);

export function setupCardEffects(stage, reducedMotion) {
    const duration = Number(getComputedStyle(stage).getPropertyValue("--sb-school-ms"));
    const canvas = document.createElement("canvas");
    canvas.className = "sb-card-effect";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    let frame;
    function stop() {
        cancelAnimationFrame(frame);
        canvas.remove();
    }

    function start(event) {
        const card = event.target.closest(".sb-spell-card");
        if (!card || card.contains(event.relatedTarget) || reducedMotion.matches || !ctx) return;
        const pointer = event.type === "pointerover";
        if (!pointer && !card.matches(":focus-visible")) return;
        stop();
        const createEffect = effects.get(card.dataset.school);
        if (!createEffect || !(duration > 0)) return;

        const rect = card.getBoundingClientRect();
        const w = card.clientWidth;
        const h = card.clientHeight;
        const ratio = Math.min(window.devicePixelRatio, 1.5);
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        ctx.scale(canvas.width / w, canvas.height / h);
        const paint = createEffect(w, h,
            pointer ? event.clientX - rect.left - card.clientLeft : w / 2,
            pointer ? event.clientY - rect.top - card.clientTop : h / 2);
        card.append(canvas);
        const begin = performance.now();
        function draw(now) {
            const t = clamp((now - begin) / duration);
            if (t >= 1 || !canvas.isConnected) return stop();
            ctx.clearRect(0, 0, w, h);
            ctx.save();
            paint(ctx, t);
            ctx.restore();
            frame = requestAnimationFrame(draw);
        }
        draw(begin);
    }

    function leave(event) {
        const card = canvas.parentElement;
        if (card?.contains(event.target) && !card.contains(event.relatedTarget)) stop();
    }
    stage.addEventListener("pointerover", start);
    stage.addEventListener("pointerout", leave);
    stage.addEventListener("focusin", start);
    stage.addEventListener("focusout", leave);
    reducedMotion.addEventListener("change", stop);
    return stop;
}
