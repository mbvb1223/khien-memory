// Codes are always 00–99; a level only changes speed and how many fall at once.
const speed = level => ({
    fall: Math.max(3, 9 - level * .7),
    max: Math.min(4, 1 + Math.floor((level + 1) / 2)),
    gap: Math.max(1.2, 2.8 - level * .2),
});
const PER_LEVEL = 20;
const LIVES = 3;
const GROUND = 16;
const STATS_KEY = "ma-so-rain-stats";
const BEST_KEY = "ma-so-rain-best";
const MODE_KEY = "ma-so-rain-mode";
const LEVEL_KEY = "ma-so-rain-level";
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
const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * .85, r: rand(.3, 1.7), t: rand(0, 6) }));

let stats = loadJSON(STATS_KEY, {});
let best = loadJSON(BEST_KEY, {});
let mode = loadJSON(MODE_KEY, "num");
let startLevel = Math.min(MAX_START_LEVEL - 1, Math.max(0, loadJSON(LEVEL_KEY, 0) | 0));
let state = "idle";
let meteors = [], particles = [], rings = [], floaters = [];
let score, streak, lives, level, levelHits, sinceSpawn, shakeT = 0, groundFlash = 0, sessionMiss, typed = "", targeted = null;

function resize() {
    const dpr = devicePixelRatio || 1;
    W = stage.clientWidth;
    H = stage.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
new ResizeObserver(resize).observe(stage);

const cfg = () => speed(level);
const multiplier = () => Math.min(5, 1 + Math.floor(streak / 3));
const labelFont = () => mode === "num" ? '800 26px "JetBrains Mono", Consolas, monospace' : "700 16px system-ui, sans-serif";

// Codes missed more often get picked up to 3× as often.
function weight(n) {
    const s = stats[pad2(n)];
    return s ? 1 + 2 * s.miss / (s.ok + s.miss + 1) : 1;
}

function pickCode() {
    const onScreen = new Set(meteors.map(m => m.code));
    const pool = range(0, 99).filter(n => !onScreen.has(n));
    let r = Math.random() * pool.reduce((sum, n) => sum + weight(n), 0);
    for (const n of pool) if ((r -= weight(n)) <= 0) return n;
    return pool[pool.length - 1];
}

function spawn() {
    const code = pickCode();
    const label = mode === "num" ? pad2(code) : MA_SO[code];
    ctx.font = labelFont();
    const w = mode === "num" ? 64 : Math.min(W - 20, ctx.measureText(label).width + 32);
    const h = mode === "num" ? 64 : 40;
    let x;
    for (let i = 0; i < 10; i++) {
        x = w / 2 + 10 + Math.random() * Math.max(0, W - w - 20);
        if (meteors.every(m => Math.abs(m.x - x) > (m.w + w) / 2 + 12)) break;
    }
    meteors.push({ code, label, x, y: -h, w, h, wobble: rand(0, 6) });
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
    streak++;
    const gained = 10 * multiplier();
    score += gained;
    record(m.code, true);
    explode(m.x, m.y, reduced ? 8 : 30);
    floaters.push({ x: m.x, y: m.y, text: "+" + gained, life: 1 });
    if (streak % 3 === 0 && multiplier() > 1) bump($("combo"));
    if (++levelHits >= PER_LEVEL) {
        level++;
        levelHits = 0;
        showBanner(`Level ${level + 1}`);
    }
    hud();
}

function miss(m) {
    streak = 0;
    record(m.code, false);
    shakeT = .35;
    hud();
}

function land(m) {
    remove(m);
    miss(m);
    lives--;
    groundFlash = 1;
    explode(m.x, H - GROUND, reduced ? 4 : 14, ["#94a3b8", "#64748b", "#f43f5e"]);
    reveal(m.code);
    bump($("lives"), "hit");
    hud();
    if (lives <= 0) gameOver();
}

function explode(x, y, n, colors = ["#fde68a", "#fb923c", "#f43f5e", "#ffffff", "#c084fc"]) {
    for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), v = rand(80, 340);
        particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: rand(2, 5), life: 1, decay: rand(.9, 1.6), color: colors[i % colors.length] });
    }
    if (!reduced) rings.push({ x, y, r: 8, life: 1 });
}

function answerChoice(code, btn) {
    if (state !== "play") return;
    const t = target();
    if (!t) return;
    if (code === t.code) return hit(t);
    btn.classList.add("wrong");
    btn.disabled = true;
    miss(t);
}

function typeDigit(d) {
    if (state !== "play") return;
    typed += d;
    if (typed.length < 2) return renderTyped();
    const n = +typed;
    typed = "";
    // Any meteor on screen counts, not just the lowest one.
    const m = meteors.find(x => x.code === n);
    if (m) hit(m);
    else {
        const t = target();
        if (t) miss(t);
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
    for (const m of meteors.filter(m => m.y + m.h / 2 >= H - GROUND)) {
        land(m);
        if (state !== "play") return;
    }
    sinceSpawn += dt;
    if (!meteors.length || (meteors.length < cfg().max && sinceSpawn >= cfg().gap)) spawn();
    syncTarget();
}

function stepEffects(dt) {
    for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.life -= p.decay * dt;
    }
    particles = particles.filter(p => p.life > 0);
    for (const r of rings) {
        r.r += 260 * dt;
        r.life -= 2.2 * dt;
    }
    rings = rings.filter(r => r.life > 0);
    for (const f of floaters) {
        f.y -= 50 * dt;
        f.life -= 1.1 * dt;
    }
    floaters = floaters.filter(f => f.life > 0);
    shakeT = Math.max(0, shakeT - dt);
    groundFlash = Math.max(0, groundFlash - dt * 1.5);
}

function drawMeteor(m, isTarget, now) {
    const { w, h } = m;
    const x = m.x + Math.sin(now * 2 + m.wobble) * 2;
    const y = m.y;
    const tailLen = 80 + Math.sin(now * 14 + m.wobble) * 10;
    const tail = ctx.createLinearGradient(x, y - tailLen, x, y);
    tail.addColorStop(0, "rgba(251,146,60,0)");
    tail.addColorStop(1, "rgba(251,146,60,.6)");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x - w * .38, y);
    ctx.lineTo(x, y - h / 2 - tailLen);
    ctx.lineTo(x + w * .38, y);
    ctx.fill();

    const body = ctx.createRadialGradient(x - w * .15, y - h * .25, 2, x, y, Math.max(w, h) * .7);
    body.addColorStop(0, "#fde68a");
    body.addColorStop(.45, "#f97316");
    body.addColorStop(1, "#b91c1c");
    ctx.fillStyle = body;
    ctx.shadowColor = "#f97316";
    ctx.shadowBlur = isTarget ? 30 : 14;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (isTarget) {
        ctx.strokeStyle = `rgba(255,255,255,${.55 + .45 * Math.sin(now * 8)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, h / 2 + 6);
        ctx.stroke();
    }

    ctx.font = labelFont();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "white";
    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = 4;
    ctx.fillText(m.label, x, y + 1);
    ctx.shadowBlur = 0;
}

function draw(now) {
    ctx.save();
    if (shakeT > 0 && !reduced) ctx.translate(rand(-1, 1) * 30 * shakeT, rand(-1, 1) * 30 * shakeT);

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0b1026");
    sky.addColorStop(.7, "#1e1b4b");
    sky.addColorStop(1, "#4c0519");
    ctx.fillStyle = sky;
    ctx.fillRect(-30, -30, W + 60, H + 60);

    ctx.fillStyle = "white";
    for (const s of stars) {
        ctx.globalAlpha = .25 + .75 * Math.abs(Math.sin(now * .7 + s.t));
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    const gy = H - GROUND;
    const ground = ctx.createLinearGradient(0, gy - 30, 0, H);
    ground.addColorStop(0, `rgba(244,63,94,${groundFlash * .5})`);
    ground.addColorStop(.6, groundFlash ? `rgba(244,63,94,${.4 + groundFlash * .5})` : "rgba(20,184,166,.35)");
    ground.addColorStop(1, groundFlash ? "#be123c" : "#0f766e");
    ctx.fillStyle = ground;
    ctx.fillRect(-30, gy - 30, W + 60, GROUND + 60);

    const t = target();
    for (const m of meteors) drawMeteor(m, m === t, now);

    for (const r of rings) {
        ctx.globalAlpha = r.life;
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
    }
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.font = '800 22px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = "center";
    for (const f of floaters) {
        ctx.globalAlpha = Math.max(0, f.life);
        ctx.fillStyle = "#fde68a";
        ctx.fillText(f.text, f.x, f.y - 30);
    }
    ctx.restore();
}

let last = performance.now();
function frame(now) {
    // Clamping dt also pauses the game while the tab is hidden.
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (state === "play") update(dt);
    stepEffects(dt);
    draw(now / 1000);
    requestAnimationFrame(frame);
}

function hud() {
    $("score").textContent = score;
    $("combo").textContent = "×" + multiplier();
    $("level").textContent = `Level ${level + 1}`;
    $("bar").style.width = levelHits / PER_LEVEL * 100 + "%";
    $("lives").textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(LIVES - Math.max(0, lives));
}

function restartAnimation(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
const bump = (el, cls = "up") => restartAnimation(el, cls);

function showBanner(text) {
    $("banner").textContent = text;
    restartAnimation($("banner"), "show");
}

function reveal(code) {
    $("reveal").innerHTML = `<b>${pad2(code)}</b>`;
    $("reveal").append(MA_SO[code]);
    restartAnimation($("reveal"), "show");
}

function setMode(next) {
    mode = next;
    saveJSON(MODE_KEY, mode);
    $("mode").textContent = mode === "num" ? "07 → hình ⇄" : "hình → 07 ⇄";
    $("choices").hidden = mode !== "num";
    $("pad").hidden = mode !== "img";
}

function switchMode() {
    setMode(mode === "num" ? "img" : "num");
    $("mode").blur();
    start();
}

function start() {
    meteors = [];
    score = 0;
    streak = 0;
    lives = LIVES;
    level = startLevel;
    levelHits = 0;
    sinceSpawn = 0;
    sessionMiss = {};
    typed = "";
    targeted = undefined;
    $("over").hidden = true;
    renderTyped();
    hud();
    state = "play";
    showBanner(`Level ${level + 1}`);
}

function gameOver() {
    state = "over";
    const isRecord = score > (best[mode] || 0);
    if (isRecord) {
        best[mode] = score;
        saveJSON(BEST_KEY, best);
    }
    $("o-score").textContent = score;
    $("o-level").textContent = level + 1;
    $("o-best").textContent = best[mode] || 0;
    $("o-record").hidden = !isRecord;
    const top = Object.entries(sessionMiss).sort((a, b) => b[1] - a[1]).slice(0, 5);
    $("o-miss").innerHTML = top.length ? "Cần ôn lại:<ul></ul>" : "";
    for (const [code, n] of top) {
        const li = document.createElement("li");
        li.innerHTML = `<b>${pad2(code)}</b> `;
        li.append(MA_SO[code] + (n > 1 ? ` ×${n}` : ""));
        $("o-miss").querySelector("ul").append(li);
    }
    $("over").hidden = false;
}

$("mode").onclick = switchMode;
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
    if (state !== "play") {
        if (e.key === "Enter" && e.target.tagName !== "BUTTON") start();
        return;
    }
    if (mode === "num" && e.key >= "1" && e.key <= "4") $("choices").children[+e.key - 1].click();
    else if (mode === "img" && /^\d$/.test(e.key)) typeDigit(e.key);
    else if (mode === "img" && e.key === "Backspace") $("del").click();
});

setMode(mode === "img" ? "img" : "num");
$("startlevel").append(...range(0, MAX_START_LEVEL - 1).map(n => new Option(`Lv ${n + 1}`, n, false, n === startLevel)));
$("startlevel").onchange = e => {
    startLevel = +e.target.value;
    saveJSON(LEVEL_KEY, startLevel);
    e.target.blur();
    start();
};
start();
requestAnimationFrame(frame);
