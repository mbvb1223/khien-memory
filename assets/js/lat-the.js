const PAIR_OPTIONS = [6, 8, 10];
const BEST_KEY = "lat-the-best";
const SETTINGS_KEY = "lat-the-settings";
const MISMATCH_MS = 850;
const CARD_RATIO = .78;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2, "0");
const rand = (a, b) => a + Math.random() * (b - a);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.random() * (i + 1) | 0;
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
};
const clock = ms => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
};

const saved = loadJSON(SETTINGS_KEY, {});
// tens: -1 = all 00–99, otherwise the tens digit (0 → 00–09).
let tens = Number.isInteger(saved.tens) && saved.tens >= -1 && saved.tens <= 9 ? saved.tens : -1;
let pairs = PAIR_OPTIONS.includes(saved.pairs) ? saved.pairs : 8;
let best = loadJSON(BEST_KEY, {});

let cards = [], opened = [], state = "play";
let moves, matched, streak, elapsed, runningSince, mismatchTimer, pendingWrong;

const rangeName = t => t < 0 ? "00–99" : `${t}0–${t}9`;
const codesInRange = () => tens < 0 ? range(0, 99) : range(tens * 10, tens * 10 + 9);
const bestKey = () => `${tens < 0 ? "all" : tens}-${pairs}`;
const now = () => performance.now();
const timeSpent = () => elapsed + (runningSince ? now() - runningSince : 0);

function deal() {
    clearTimeout(mismatchTimer);
    pendingWrong = null;
    const codes = shuffle(codesInRange()).slice(0, pairs);
    cards = shuffle(codes.flatMap(code => [{ code, kind: "num" }, { code, kind: "img" }]));
    opened = [];
    moves = 0;
    matched = 0;
    streak = 0;
    elapsed = 0;
    runningSince = 0;
    state = "play";
    $("win").hidden = true;
    $("paused").hidden = true;
    $("pause").textContent = "⏸";
    $("board").replaceChildren(...cards.map(cardEl));
    layout();
    hud();
}

function cardEl(card, i) {
    const el = document.createElement("button");
    el.className = "card";
    el.style.setProperty("--i", i);
    el.setAttribute("aria-label", "Thẻ úp");
    el.innerHTML = `<span class="inner"><span class="face back"><i></i></span><span class="face front ${card.kind}"><small></small><b></b><em></em></span></span>`;
    const isNum = card.kind === "num";
    el.querySelector("small").textContent = isNum ? "Số" : "Hình";
    el.querySelector("b").textContent = isNum ? pad2(card.code) : MA_SO[card.code];
    el.querySelector("em").textContent = isNum ? MA_SO[card.code] : pad2(card.code);
    el.onclick = () => flip(card);
    card.el = el;
    return el;
}

// Pick the column count that gives the biggest cards while keeping rows mostly full.
function layout() {
    const stage = $("stage");
    const n = cards.length;
    const gap = stage.clientWidth < 500 ? 8 : 12;
    const pad = stage.clientWidth < 500 ? 10 : 20;
    const W = stage.clientWidth - pad * 2, H = stage.clientHeight - pad * 2;
    let pick = null;
    for (let cols = 2; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        const w = Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows * CARD_RATIO, 150);
        const score = w * (n / (cols * rows)) ** .3;
        if (!pick || score > pick.score) pick = { cols, w, score };
    }
    const board = $("board");
    board.style.setProperty("--cols", pick.cols);
    board.style.setProperty("--w", Math.max(40, pick.w) + "px");
    board.style.setProperty("--gap", gap + "px");
}

function closeWrongPair() {
    clearTimeout(mismatchTimer);
    if (!pendingWrong) return;
    for (const c of pendingWrong) c.el.classList.remove("flipped", "wrong");
    for (const c of pendingWrong) c.el.setAttribute("aria-label", "Thẻ úp");
    pendingWrong = null;
}

function flip(card) {
    if (state !== "play" || card.matched || card.el.classList.contains("flipped")) return;
    // Tapping a third card closes a mismatched pair right away instead of waiting.
    if (pendingWrong) closeWrongPair();
    if (!runningSince) runningSince = now();
    card.el.classList.add("flipped");
    card.el.setAttribute("aria-label", card.el.querySelector("b").textContent);
    SFX.play("flip");
    opened.push(card);
    if (opened.length < 2) return;

    const [a, b] = opened;
    opened = [];
    moves++;
    if (a.code === b.code) match(a, b);
    else mismatch(a, b);
    hud();
}

function match(a, b) {
    a.matched = b.matched = true;
    matched++;
    streak++;
    for (const c of [a, b]) {
        c.el.classList.add("matched");
        burst(c.el);
    }
    SFX.play("match", streak - 1);
    if (streak >= 2) {
        const r = b.el.getBoundingClientRect(), s = $("stage").getBoundingClientRect();
        floaters.push({ text: `COMBO ×${streak}`, x: r.left - s.left + r.width / 2, y: r.top - s.top, life: 1.3, life0: 1.3 });
        bump($("combo"));
    }
    if (matched === pairs) setTimeout(win, 650);
}

function mismatch(a, b) {
    streak = 0;
    for (const c of [a, b]) c.el.classList.add("wrong");
    pendingWrong = [a, b];
    mismatchTimer = setTimeout(closeWrongPair, MISMATCH_MS);
    SFX.play("wrong");
    navigator.vibrate?.(20);
}

function win() {
    state = "won";
    elapsed = timeSpent();
    runningSince = 0;
    const ms = Math.round(elapsed);
    const prev = best[bestKey()];
    const isRecord = !prev || moves < prev.moves || (moves === prev.moves && ms < prev.ms);
    if (isRecord) {
        best[bestKey()] = { moves, ms };
        saveJSON(BEST_KEY, best);
    }
    const top = best[bestKey()];
    $("w-moves").textContent = moves;
    $("w-time").textContent = clock(ms);
    $("w-best").textContent = `${top.moves}`;
    $("w-best").title = `${top.moves} lượt · ${clock(top.ms)}`;
    $("w-record").hidden = !isRecord;
    $("win").hidden = false;
    SFX.play("level");
    confetti();
    hud();
}

function hud() {
    $("moves").textContent = moves;
    $("combo").textContent = "×" + streak;
    $("combo").classList.toggle("hot", streak >= 2);
    $("progress").textContent = `${matched}/${pairs} cặp · ${rangeName(tens)}`;
    $("bar").style.width = matched / pairs * 100 + "%";
}

function setPaused(on) {
    if (on ? state !== "play" : state !== "paused") return;
    if (on) {
        elapsed = timeSpent();
        runningSince = 0;
    } else if (moves || opened.length) {
        runningSince = now();
    }
    state = on ? "paused" : "play";
    $("paused").hidden = !on;
    $("pause").textContent = on ? "▶" : "⏸";
    $("pause").blur();
}

function restartAnimation(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
const bump = (el, cls = "up") => restartAnimation(el, cls);

// Particle overlay for match bursts, combo text and confetti.
const canvas = $("fx");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, particles = [], floaters = [];
const glowCache = {};

function resize() {
    const dpr = devicePixelRatio || 1;
    W = $("stage").clientWidth;
    H = $("stage").clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cards.length) layout();
}

function glow(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${color},1)`);
    grad.addColorStop(.3, `rgba(${color},.5)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return glowCache[color] = c;
}

function burst(el) {
    const r = el.getBoundingClientRect(), s = $("stage").getBoundingClientRect();
    const x = r.left - s.left + r.width / 2, y = r.top - s.top + r.height / 2;
    const colors = ["103,232,249", "167,139,250", "134,239,172", "255,255,255"];
    particles.push({ kind: "ring", x, y, r: r.width * .3, life: 1 });
    particles.push({ kind: "glow", x, y, size: r.width, life: 1, color: "103,232,249" });
    for (let i = 0; i < (reduced ? 6 : 22); i++) {
        const a = rand(0, Math.PI * 2), v = rand(120, 380);
        particles.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: rand(1.4, 2.4), size: rand(2, 4), color: colors[i % colors.length] });
    }
}

function confetti() {
    for (let i = 0; i < (reduced ? 30 : 120); i++)
        particles.push({ kind: "confetti", x: rand(0, W), y: rand(-H * .5, 0), vx: rand(-50, 50), vy: rand(90, 220), rot: rand(0, 6), vrot: rand(-9, 9), size: rand(5, 9), life: 3, decay: rand(.45, .7), css: `hsl(${rand(0, 360) | 0} 95% 62%)` });
}

function step(dt) {
    for (const p of particles) {
        if (p.kind === "spark") {
            p.vx *= .93 ** (dt * 60);
            p.vy = p.vy * .93 ** (dt * 60) + 200 * dt;
        }
        if (p.kind === "confetti") {
            p.vy += 40 * dt;
            p.rot += p.vrot * dt;
        }
        if (p.vx !== undefined) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }
        if (p.kind === "ring") p.r += 260 * dt;
        p.life -= (p.decay || 2.4) * dt;
    }
    particles = particles.filter(p => p.life > 0);
    for (const f of floaters) {
        f.y -= 40 * dt;
        f.life -= dt;
    }
    floaters = floaters.filter(f => f.life > 0);
}

function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of particles) {
        const a = Math.min(1, p.life);
        if (p.kind !== "confetti") continue;
        ctx.globalAlpha = a;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.css;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
    }
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
        const a = Math.min(1, p.life);
        ctx.globalAlpha = a;
        if (p.kind === "spark") ctx.drawImage(glow(p.color), p.x - p.size * 2, p.y - p.size * 2, p.size * 4, p.size * 4);
        else if (p.kind === "glow") ctx.drawImage(glow(p.color), p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
        else if (p.kind === "ring") {
            ctx.strokeStyle = "rgb(103,232,249)";
            ctx.lineWidth = 1 + 3 * a;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const f of floaters) {
        const t = f.life0 - f.life;
        const scale = t < .12 ? .5 + t / .12 * .7 : t < .24 ? 1.2 - (t - .12) / .12 * .2 : 1;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.min(1, f.life * 1.5);
        ctx.font = "900 26px system-ui, sans-serif";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(5,8,22,.85)";
        ctx.strokeText(f.text, 0, 0);
        ctx.shadowColor = "#fb923c";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#fbbf24";
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
    }
    ctx.globalAlpha = 1;
}

let last = now();
function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000);
    last = t;
    step(dt);
    draw();
    $("time").textContent = clock(timeSpent());
    requestAnimationFrame(frame);
}

$("range").append(...range(-1, 9).map(t => new Option(rangeName(t), t, false, t === tens)));
$("pairs").append(...PAIR_OPTIONS.map(n => new Option(`${n} cặp`, n, false, n === pairs)));
for (const id of ["range", "pairs"]) $(id).onchange = e => {
    if (id === "range") tens = +e.target.value;
    else pairs = +e.target.value;
    saveJSON(SETTINGS_KEY, { tens, pairs });
    e.target.blur();
    deal();
};
$("new").onclick = () => { $("new").blur(); deal(); };
$("again").onclick = deal;
$("pause").onclick = () => setPaused(state === "play");
$("resume").onclick = () => setPaused(false);
$("mute").textContent = SFX.muted ? "🔇" : "🔊";
$("mute").onclick = () => {
    $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
    $("mute").blur();
};
document.addEventListener("visibilitychange", () => document.hidden && setPaused(true));
addEventListener("pointerdown", () => SFX.unlock());
addEventListener("keydown", e => {
    SFX.unlock();
    if (e.key === "p" || e.key === "P" || e.key === "Escape") setPaused(state === "play");
    else if ((e.key === "n" || e.key === "N") && e.target.tagName !== "SELECT") deal();
    else if (e.key === "Enter" && state === "won") deal();
});

resize();
new ResizeObserver(resize).observe($("stage"));
deal();
requestAnimationFrame(frame);
