// Codes are always 00–99; a level only changes speed and how many fall at once.
const speed = level => ({
    fall: Math.max(3, 9 - level * .7),
    max: Math.min(4, 1 + Math.floor((level + 1) / 2)),
    gap: Math.max(1.2, 2.8 - level * .2),
});
const PER_LEVEL = 20;
const LIVES = 3;
const GROUND = 46;
const STATS_KEY = "ma-so-rain-stats";
const BEST_KEY = "ma-so-rain-best";
const MODE_KEY = "ma-so-rain-mode";
const LEVEL_KEY = "ma-so-rain-level";
const RANGE_KEY = "ma-so-rain-range";
const MAX_START_LEVEL = 10;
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

const stage = $("stage");
const canvas = $("sky");
const ctx = canvas.getContext("2d");
let W = 0, H = 0;

let stats = loadJSON(STATS_KEY, {});
let best = loadJSON(BEST_KEY, {});
addEventListener("store-sync", () => {
    stats = loadJSON(STATS_KEY, {});
    best = loadJSON(BEST_KEY, {});
});
let mode = loadJSON(MODE_KEY, "num");
// -1 = all 00–99, otherwise the tens digit (0 → 00–09).
let tens = Math.min(9, Math.max(-1, loadJSON(RANGE_KEY, -1) | 0));
let startLevel = Math.min(MAX_START_LEVEL - 1, Math.max(0, loadJSON(LEVEL_KEY, 0) | 0));
let state = "idle";
let meteors = [];
let score, shownScore = 0, streak, lives, level, levelHits, sinceSpawn, sessionMiss, typed = "", targeted = null, overTimer, heartT = 0;

function resize() {
    // Cap at 2×: a full-screen 3× canvas redrawn every frame is too heavy for phones.
    const dpr = Math.min(2, devicePixelRatio || 1);
    const oldH = H;
    W = stage.clientWidth;
    H = stage.clientHeight;
    // Keep meteors at the same relative height when rotating, so a shorter stage doesn't land them all at once.
    if (oldH && H) for (const m of meteors) m.y *= H / oldH;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const m of meteors) m.x = Math.min(Math.max(m.x, m.w / 2 + 10), W - m.w / 2 - 10);
    if (W && H) buildBackground(dpr);
}
resize();
new ResizeObserver(resize).observe(stage);

const cfg = () => speed(level);
const panOf = m => W ? (m.x / W) * 1.4 - .7 : 0;
const multiplier = () => Math.min(5, 1 + Math.floor(streak / 3));

// Codes missed more often get picked up to 3× as often.
function weight(n) {
    const s = stats[pad2(n)];
    return s ? 1 + 2 * s.miss / (s.ok + s.miss + 1) : 1;
}

const codesInRange = () => tens < 0 ? range(0, 99) : range(tens * 10, tens * 10 + 9);
const rangeName = t => t < 0 ? "00–99" : `${t}0–${t}9`;
// Records are kept per mode and range; the full range keeps the original key.
const bestKey = () => tens < 0 ? mode : `${mode}-${tens}`;

function pickCode() {
    const onScreen = new Set(meteors.map(m => m.code));
    const pool = codesInRange().filter(n => !onScreen.has(n));
    let r = Math.random() * pool.reduce((sum, n) => sum + weight(n), 0);
    for (const n of pool) if ((r -= weight(n)) <= 0) return n;
    return pool[pool.length - 1];
}

function spawn() {
    const code = pickCode();
    const m = { code };
    if (mode === "num") {
        Object.assign(m, { label: pad2(code), r: 32, rockDy: 0, top: -32, bottom: 32, pw: 0 });
    } else {
        ctx.font = "700 15px system-ui, sans-serif";
        const pw = Math.min(W - 20, ctx.measureText(MA_SO[code]).width + 28);
        // Small rock on top, name plate hanging below it.
        Object.assign(m, { label: MA_SO[code], r: 20, rockDy: -14, top: -34, bottom: 26, pw });
    }
    m.w = Math.max(m.r * 2, m.pw);
    for (let i = 0; i < 10; i++) {
        m.x = m.w / 2 + 10 + Math.random() * Math.max(0, W - m.w - 20);
        if (meteors.every(o => Math.abs(o.x - m.x) > (o.w + m.w) / 2 + 12)) break;
    }
    m.y = -m.bottom - 6;
    shapeRock(m);
    meteors.push(m);
    sinceSpawn = 0;
}

const target = () => meteors.reduce((low, m) => !low || m.y > low.y ? m : low, null);

function record(code, ok) {
    const s = stats[pad2(code)] ||= { ok: 0, miss: 0 };
    ok ? s.ok++ : s.miss++;
    if (!ok) sessionMiss[code] = (sessionMiss[code] || 0) + 1;
    saveJSON(STATS_KEY, stats);
}

function remove(m) {
    meteors = meteors.filter(x => x !== m);
    syncTarget();
}

function hit(m) {
    remove(m);
    const before = multiplier();
    streak++;
    const mult = multiplier();
    const gained = 10 * mult;
    score += gained;
    record(m.code, true);
    hitFx(m, gained, mult);
    const pan = panOf(m);
    SFX.play("laser", pan);
    SFX.play("boom", pan);
    SFX.play("hit", streak, pan);
    if (mult > before) {
        comboFx(mult);
        SFX.play("combo", mult);
        bump($("combo"));
    }
    if (++levelHits >= PER_LEVEL) {
        level++;
        levelHits = 0;
        levelUpFx();
        SFX.play("level");
        showBanner(`Level ${level + 1}`, "Tăng tốc");
    }
    hud();
}

// At most one recorded miss per meteor, so 3 wrong clicks + landing don't count 4 times.
function miss(m) {
    streak = 0;
    if (!m.missed) {
        m.missed = true;
        record(m.code, false);
    }
    hud();
}

function wrong(m) {
    if (m) miss(m);
    else {
        streak = 0;
        hud();
    }
    wrongFx();
    SFX.play("wrong");
    navigator.vibrate?.(30);
}

function land(m) {
    remove(m);
    miss(m);
    lives--;
    landFx(m);
    SFX.play("crash", panOf(m));
    navigator.vibrate?.(90);
    reveal(m.code);
    bump($("lives"), "hit");
    hud();
    if (lives <= 0) gameOver();
}

function answerChoice(code, btn) {
    if (state !== "play") return;
    const t = target();
    if (!t) return;
    if (code === t.code) {
        bump($("choices"), "good");
        return hit(t);
    }
    btn.classList.add("wrong");
    btn.disabled = true;
    wrong(t);
}

function typeDigit(d) {
    if (state !== "play") return;
    typed += d;
    SFX.play("key");
    if (typed.length < 2) return renderTyped();
    const n = +typed;
    typed = "";
    // Any meteor on screen counts, not just the lowest one.
    const m = meteors.find(x => x.code === n);
    if (m) hit(m);
    else {
        // Unknown which meteor the typo was aimed at, so don't blame any code.
        wrong(null);
        bump($("typed"), "wrong");
    }
    renderTyped();
}

function renderTyped() {
    $("typed").textContent = typed.padEnd(2, "_");
}

function distractors(code) {
    const picks = new Set([code]);
    const add = list => {
        const left = list.filter(n => !picks.has(n));
        if (left.length) picks.add(left[Math.random() * left.length | 0]);
    };
    const tens = code - code % 10;
    add(range(tens, tens + 9));
    add(codesInRange());
    while (picks.size < 4) add(range(0, 99));
    return shuffle([...picks]);
}

function renderChoices() {
    const box = $("choices");
    const t = target();
    const codes = t ? distractors(t.code) : [null, null, null, null];
    box.replaceChildren(...codes.map((code, i) => {
        const btn = document.createElement("button");
        btn.className = "choice";
        btn.innerHTML = `<kbd>${i + 1}</kbd>`;
        btn.append(code === null ? "" : MA_SO[code]);
        btn.disabled = code === null;
        btn.onclick = () => answerChoice(code, btn);
        return btn;
    }));
}

// Compare meteor objects, not codes: a fresh meteor may reuse the code that just landed.
function syncTarget() {
    const t = target();
    if (t === targeted) return;
    targeted = t;
    if (mode === "num") renderChoices();
}

function update(dt) {
    const v = (H + 80) / cfg().fall;
    for (const m of meteors) m.y += v * dt;
    for (const m of meteors.filter(m => m.y + m.bottom >= H - GROUND)) {
        land(m);
        if (state !== "play") return;
    }
    sinceSpawn += dt;
    if (!meteors.length || (meteors.length < cfg().max && sinceSpawn >= cfg().gap)) spawn();
    syncTarget();
    const t = target();
    heartT -= dt;
    if (t && t.y + t.bottom > H - GROUND - H * .22 && heartT <= 0) {
        SFX.play("heart");
        heartT = .7;
    }
}

let last = performance.now();
function frame(now) {
    // Clamping dt also pauses the game while the tab is hidden.
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    requestAnimationFrame(frame);
    // A squashed stage (e.g. short landscape phone) would land meteors instantly and break drawImage.
    const tooSmall = W < 120 || H < 120;
    $("rotate").hidden = !tooSmall;
    if (tooSmall || state === "paused") return;
    if (state === "play") update(dt);
    stepFx(dt);
    renderFrame(now / 1000);
    if (shownScore !== score) {
        shownScore += Math.ceil((score - shownScore) * .25);
        if (shownScore > score) shownScore = score;
        $("score").textContent = shownScore;
    }
}

function hud() {
    $("combo").textContent = "×" + multiplier();
    $("combo").classList.toggle("hot", multiplier() > 1);
    $("level").textContent = `Level ${level + 1}`;
    $("bar").style.width = levelHits / PER_LEVEL * 100 + "%";
    [...$("lives").children].forEach((el, i) => el.classList.toggle("lost", i >= lives));
}

function restartAnimation(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
const bump = (el, cls = "up") => restartAnimation(el, cls);

function showBanner(title, sub = "") {
    $("banner").innerHTML = `<b>${title}</b><small>${sub}</small>`;
    showBriefly($("banner"));
}

function reveal(code) {
    $("reveal").innerHTML = `<b>${pad2(code)}</b>`;
    $("reveal").append(MA_SO[code]);
    showBriefly($("reveal"));
}

// With reduced motion the fade-out animation is disabled, so hide it by timer instead.
function showBriefly(el) {
    restartAnimation(el, "show");
    clearTimeout(el.hideTimer);
    if (reduced) el.hideTimer = setTimeout(() => el.classList.remove("show"), 1800);
}

function setMode(next) {
    mode = next;
    saveJSON(MODE_KEY, mode);
    const name = mode === "num" ? "Số → Hình" : "Hình → Số";
    $("mode").innerHTML = `<span>${name}</span><b>${mode === "num" ? "Số" : "Hình"}</b> ⇄`;
    $("mode").setAttribute("aria-label", `Chế độ ${name}, bấm để đổi`);
    $("choices").hidden = mode !== "num";
    $("pad").hidden = mode !== "img";
}

function setPaused(on) {
    if (on ? state !== "play" : state !== "paused") return;
    state = on ? "paused" : "play";
    $("paused").hidden = !on;
    $("pause").textContent = on ? "▶" : "⏸";
    $("pause").blur();
    if (on) $("resume").focus({ preventScroll: true });
}

function switchMode() {
    setMode(mode === "num" ? "img" : "num");
    $("mode").blur();
    start();
}

function start() {
    clearTimeout(overTimer);
    meteors = [];
    score = 0;
    shownScore = 0;
    $("score").textContent = 0;
    streak = 0;
    lives = LIVES;
    level = startLevel;
    levelHits = 0;
    sinceSpawn = 0;
    sessionMiss = {};
    typed = "";
    targeted = undefined;
    resetFx();
    $("over").hidden = true;
    $("paused").hidden = true;
    $("pause").textContent = "⏸";
    renderTyped();
    hud();
    state = "play";
    showBanner(`Level ${level + 1}`, "Sẵn sàng");
}

function gameOver() {
    state = "over";
    const isRecord = score > (best[bestKey()] || 0);
    if (isRecord) {
        best[bestKey()] = score;
        saveJSON(BEST_KEY, best);
    }
    SFX.play(isRecord && score > 0 ? "record" : "over");
    if (isRecord && score > 0) recordFx();
    $("o-level").textContent = level + 1;
    $("o-best").textContent = best[bestKey()] || 0;
    $("o-record").hidden = !isRecord;
    const top = Object.entries(sessionMiss).sort((a, b) => b[1] - a[1]).slice(0, 5);
    $("o-miss").innerHTML = top.length ? "Cần ôn lại:<ul></ul>" : "";
    for (const [code, n] of top) {
        const li = document.createElement("li");
        li.innerHTML = `<b>${pad2(code)}</b> `;
        li.append(MA_SO[code] + (n > 1 ? ` ×${n}` : ""));
        $("o-miss").querySelector("ul").append(li);
    }
    // Let the last explosion play out before covering the stage.
    overTimer = setTimeout(() => {
        $("over").hidden = false;
        $("again").focus({ preventScroll: true });
        countUp($("o-score"), score);
    }, 700);
}

function countUp(el, to) {
    const t0 = performance.now();
    const step = now => {
        const k = Math.min(1, (now - t0) / 800);
        el.textContent = Math.round(to * (1 - (1 - k) ** 3));
        if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = 0;
    requestAnimationFrame(step);
}

$("mode").onclick = switchMode;
$("pause").onclick = () => setPaused(state === "play");
$("resume").onclick = () => setPaused(false);
addEventListener("blur", () => setPaused(true));
document.addEventListener("visibilitychange", () => document.hidden && setPaused(true));
$("mute").onclick = () => {
    $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
    $("mute").blur();
};
$("mute").textContent = SFX.muted ? "🔇" : "🔊";
$("lives").append(...range(1, LIVES).map(() => Object.assign(document.createElement("i"), { className: "life", textContent: "♥" })));
$("again").onclick = start;
$("menu").onclick = switchMode;
$("del").onclick = () => { typed = typed.slice(0, -1); renderTyped(); };
$("keys").append(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => {
    const btn = document.createElement("button");
    btn.className = "key";
    btn.textContent = d;
    btn.onclick = () => typeDigit(String(d));
    return btn;
}));

addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        if (state === "play" || state === "paused") setPaused(state === "play");
        return;
    }
    if (state === "paused") return;
    if (state !== "play") {
        if (e.key === "Enter" && e.target.tagName !== "BUTTON") start();
        return;
    }
    // preventDefault stops a focused select from jumping options by typeahead (and restarting the game).
    if (mode === "num" && e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        $("choices").children[+e.key - 1].click();
    } else if (mode === "img" && /^\d$/.test(e.key)) {
        e.preventDefault();
        typeDigit(e.key);
    }
    else if (mode === "img" && e.key === "Backspace") $("del").click();
});

setMode(mode === "img" ? "img" : "num");
$("range").append(...range(-1, 9).map(t => new Option(rangeName(t), t, false, t === tens)));
$("range").onchange = e => {
    tens = +e.target.value;
    saveJSON(RANGE_KEY, tens);
    e.target.blur();
    start();
};
$("startlevel").append(...range(0, MAX_START_LEVEL - 1).map(n => new Option(`Lv ${n + 1}`, n, false, n === startLevel)));
$("startlevel").onchange = e => {
    startLevel = +e.target.value;
    saveJSON(LEVEL_KEY, startLevel);
    e.target.blur();
    start();
};
start();
requestAnimationFrame(frame);
