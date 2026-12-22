const LENGTHS = [10, 50, 100];
const SETTINGS_KEY = "luyen-ma-so-settings";
const HISTORY_KEYS = { pi: "pi-chuoi-history", run: "ma-so-speedrun-history" };
const HISTORY_LIMIT = 500;
const RING_MS = 3000;

const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2, "0");
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.random() * (i + 1) | 0;
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
};
const now = () => performance.now();
// Round to tenths first so 59.96s shows 1:00.0, not 0:60.0.
const clock = ms => {
    const t = Math.round(ms / 100);
    return `${Math.floor(t / 600)}:${((t % 600) / 10).toFixed(1).padStart(4, "0")}`;
};
const secs = ms => (ms / 1000).toFixed(1) + "s";

const saved = loadJSON(SETTINGS_KEY, {});
const settings = {
    mode: saved.mode === "run" ? "run" : "pi",
    start: Number.isInteger(saved.start) && saved.start >= 0 && saved.start < 500 && saved.start % 10 === 0 ? saved.start : 0,
    len: LENGTHS.includes(saved.len) ? saved.len : 10,
    order: saved.order === "rand" ? "rand" : "seq",
};

let state = "idle", items = [], idx = 0, errors = 0, times = [], wrongs = [];
let elapsed = 0, runningSince = 0, itemStart = 0, countdown = null;

const fx = createFxOverlay($("fx"));
const timeSpent = () => elapsed + (runningSince ? now() - runningSince : 0);
const configKey = () => settings.mode === "pi" ? `${settings.start}-${piLength()}` : settings.order;
const piLength = () => Math.min(settings.len, 500 - settings.start);
const history = () => loadJSON(HISTORY_KEYS[settings.mode], []);

function buildItems() {
    if (settings.mode === "run") return settings.order === "rand" ? shuffle(range(0, 99)) : range(0, 99);
    const digits = PI_DIGITS.slice(settings.start, settings.start + piLength());
    return range(0, digits.length / 2 - 1).map(i => +digits.slice(i * 2, i * 2 + 2));
}

function renderTrack() {
    const track = $("track");
    track.className = "track " + settings.mode;
    if (settings.mode === "run") {
        track.replaceChildren(...range(0, 99).map(n => {
            const cell = document.createElement("span");
            cell.className = "cell";
            cell.textContent = pad2(n);
            return cell;
        }));
    } else {
        track.replaceChildren(...items.map(n => {
            const chip = document.createElement("span");
            chip.className = "chip";
            chip.innerHTML = "<b></b><i></i>";
            chip.querySelector("b").textContent = pad2(n);
            return chip;
        }));
    }
}

// Track element for item i: Pi chips follow the sequence, speed-run cells are laid out by number.
const trackEl = i => $("track").children[settings.mode === "run" ? items[i] : i];

function start() {
    clearTimeout(countdown);
    items = buildItems();
    idx = 0;
    errors = 0;
    times = [];
    wrongs = items.map(() => 0);
    elapsed = 0;
    runningSince = 0;
    $("done").hidden = true;
    $("paused").hidden = true;
    $("pause").textContent = "⏸";
    renderTrack();
    renderChoices(null);
    hud();
    state = "count";
    count(3);
}

function count(n) {
    const ring = $("ring");
    ring.classList.add("count");
    ring.style.setProperty("--p", 0);
    $("current").textContent = n || "GO";
    $("hint").textContent = settings.mode === "pi" ? `π · chữ số ${settings.start + 1}–${settings.start + piLength()}` : `Speed run · ${settings.order === "rand" ? "ngẫu nhiên" : "00 → 99"}`;
    restartAnimation($("current"), "tick");
    SFX.play("beep", !n);
    if (!n) {
        countdown = setTimeout(() => {
            ring.classList.remove("count");
            state = "play";
            runningSince = now();
            showItem();
            if (document.hidden) setPaused(true);
        }, 350);
        return;
    }
    countdown = setTimeout(() => count(n - 1), 600);
}

function showItem() {
    const code = items[idx];
    $("current").textContent = pad2(code);
    restartAnimation($("current"), "tick");
    $("hint").textContent = settings.mode === "pi"
        ? `Cặp ${idx + 1}/${items.length} · chữ số ${settings.start + idx * 2 + 1}–${settings.start + idx * 2 + 2}`
        : `Mã ${idx + 1}/100`;
    for (const el of $("track").querySelectorAll(".current")) el.classList.remove("current");
    const el = trackEl(idx);
    el.classList.add("current");
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    itemStart = timeSpent();
    renderChoices(code);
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

function renderChoices(code) {
    const codes = code === null ? [null, null, null, null] : distractors(code);
    $("choices").replaceChildren(...codes.map((c, i) => {
        const btn = document.createElement("button");
        btn.className = "choice";
        btn.innerHTML = `<kbd>${i + 1}</kbd>`;
        btn.append(c === null ? "" : MA_SO[c]);
        btn.disabled = c === null;
        btn.onclick = () => answer(c, btn);
        return btn;
    }));
}

function answer(code, btn) {
    if (state !== "play") return;
    if (code !== items[idx]) {
        errors++;
        wrongs[idx]++;
        btn.classList.add("wrong");
        btn.disabled = true;
        trackEl(idx).classList.add("err");
        bump($("errors").parentElement, "hit");
        SFX.play("wrong");
        navigator.vibrate?.(25);
        hud();
        return;
    }
    const spent = timeSpent() - itemStart;
    times[idx] = spent;
    const el = trackEl(idx);
    el.classList.remove("current");
    el.classList.add("done", spent < 1500 ? "fast" : spent < 3000 ? "ok" : "slow");
    if (settings.mode === "pi") el.querySelector("i").textContent = MA_SO[code];
    const p = fx.at($("ring"));
    fx.burst(p.x, p.y, p.w * .8);
    fx.floater(MA_SO[code], p.x, p.y - p.h / 2 - 8, "#e0f2fe", "#22d3ee", 20);
    bump($("choices"), "good");
    SFX.play("ok");
    idx++;
    hud();
    if (idx === items.length) finish();
    else showItem();
}

function finish() {
    state = "done";
    elapsed = timeSpent();
    runningSince = 0;
    const ms = Math.round(elapsed);
    const list = history();
    const prevBest = Math.min(...list.filter(h => h.key === configKey()).map(h => h.ms));
    const isRecord = prevBest !== Infinity && ms < prevBest;
    list.push({ at: new Date().toISOString(), key: configKey(), ms, errors });
    saveJSON(HISTORY_KEYS[settings.mode], list.slice(-HISTORY_LIMIT));

    renderChoices(null);
    $("ring").style.setProperty("--p", 1);
    $("d-time").textContent = clock(ms);
    $("d-errors").textContent = errors;
    $("d-pace").textContent = (ms / items.length / 1000).toFixed(1);
    $("d-best").textContent = clock(Math.min(ms, prevBest));
    $("d-record").hidden = !isRecord;

    const slow = items.map((code, i) => ({ code, t: times[i], w: wrongs[i] })).sort((a, b) => b.t - a.t).slice(0, 5);
    $("d-slow").innerHTML = "Chậm nhất:<ul></ul>";
    for (const s of slow) {
        const li = document.createElement("li");
        li.innerHTML = `<b>${pad2(s.code)}</b> `;
        li.append(`${MA_SO[s.code]} · ${secs(s.t)}${s.w ? ` · sai ${s.w}` : ""}`);
        $("d-slow").querySelector("ul").append(li);
    }
    renderHistory();

    SFX.play("level");
    if (isRecord) fx.confetti();
    setTimeout(() => {
        if (state === "done") $("done").hidden = false;
    }, 500);
}

// One row per day for the current config: best time and number of runs.
function renderHistory() {
    const days = new Map();
    for (const h of history().filter(h => h.key === configKey())) {
        const day = new Date(h.at).toLocaleDateString("sv");
        const d = days.get(day) || { best: Infinity, runs: 0, errors: 0 };
        d.runs++;
        if (h.ms < d.best) {
            d.best = h.ms;
            d.errors = h.errors;
        }
        days.set(day, d);
    }
    const rows = [...days].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5);
    const box = $("d-history");
    box.innerHTML = rows.length ? "<table><thead><tr><th>Ngày</th><th>Tốt nhất</th><th>Lỗi</th><th>Lượt</th></tr></thead><tbody></tbody></table>" : "";
    for (const [day, d] of rows) {
        const tr = document.createElement("tr");
        for (const text of [day.slice(8) + "/" + day.slice(5, 7), clock(d.best), d.errors, d.runs]) {
            const td = document.createElement("td");
            td.textContent = text;
            tr.append(td);
        }
        box.querySelector("tbody").append(tr);
    }
}

function hud() {
    $("errors").textContent = errors;
    $("progress").textContent = `${idx}/${items.length} ${settings.mode === "pi" ? "cặp" : "mã"}`;
    $("bar").style.width = idx / items.length * 100 + "%";
    $("pace").textContent = idx ? (timeSpent() / idx / 1000).toFixed(1) : "–";
}

function setPaused(on) {
    if (on ? state !== "play" : state !== "paused") return;
    if (on) {
        elapsed = timeSpent();
        runningSince = 0;
    } else {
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

function syncTools() {
    const pi = settings.mode === "pi";
    $("mode").value = settings.mode;
    $("start").hidden = $("len").hidden = !pi;
    $("order").hidden = pi;
}

let last = now();
function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000);
    last = t;
    fx.step(dt);
    fx.draw();
    $("time").textContent = clock(timeSpent());
    if (state === "play") $("ring").style.setProperty("--p", Math.min(1, (timeSpent() - itemStart) / RING_MS));
    requestAnimationFrame(frame);
}

$("start").append(...range(0, 49).map(i => new Option(`Từ ${i * 10 + 1}`, i * 10, false, i * 10 === settings.start)));
$("len").append(...LENGTHS.map(n => new Option(`${n} số`, n, false, n === settings.len)));
$("order").value = settings.order;
for (const id of ["mode", "start", "len", "order"]) $(id).onchange = e => {
    settings[id] = id === "start" || id === "len" ? +e.target.value : e.target.value;
    saveJSON(SETTINGS_KEY, settings);
    e.target.blur();
    syncTools();
    start();
};
$("restart").onclick = () => { $("restart").blur(); start(); };
$("again").onclick = start;
$("pause").onclick = () => setPaused(state === "play");
$("resume").onclick = () => setPaused(false);
$("mute").textContent = SFX.muted ? "🔇" : "🔊";
$("mute").onclick = () => {
    $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
    $("mute").blur();
};
addEventListener("blur", () => setPaused(true));
document.addEventListener("visibilitychange", () => document.hidden && setPaused(true));
addEventListener("pointerdown", () => SFX.unlock());
addEventListener("keydown", e => {
    SFX.unlock();
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.tagName === "SELECT") {
        // A select keeps focus after closing without a change; let game keys through instead of picking options.
        if (!/^([1-4pPrR]|Escape)$/.test(e.key)) return;
        e.preventDefault();
        e.target.blur();
    }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") setPaused(state === "play");
    else if (e.key === "r" || e.key === "R") start();
    else if (e.key === "Enter" && state === "done" && e.target.tagName !== "BUTTON") start();
    else if (state === "play" && e.key >= "1" && e.key <= "4") $("choices").children[+e.key - 1].click();
});

fx.resize();
new ResizeObserver(() => fx.resize()).observe($("stage"));
syncTools();
start();
requestAnimationFrame(frame);
