const PER_POINT = 5;
const LIMITS = [10, 15, 20, 30, 45, 60];
const LIVES = 3;
const SETTINGS_KEY = "nho-pi-diem-settings";
const HISTORY_KEY = "nho-pi-diem-history";

const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2, "0");
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const now = () => performance.now();
const clock = ms => {
    const t = Math.round(ms / 100);
    return `${Math.floor(t / 600)}:${((t % 600) / 10).toFixed(1).padStart(4, "0")}`;
};
const minSec = ms => `${Math.floor(ms / 60000)}:${pad2(Math.floor(ms / 1000) % 60)}`;
const secs = ms => (ms / 1000).toFixed(1) + "s";

const saved = loadJSON(SETTINGS_KEY, {});
const settings = {
    room: Number.isInteger(saved.room) && saved.room >= -1 && saved.room < KHU_VUC.length ? saved.room : 0,
    limit: LIMITS.includes(saved.limit) ? saved.limit : 20,
    chain: saved.chain === 1 ? 1 : 0,
};

let state = "idle", groups = [], g = 0, slot = 0, typed = "";
let groupErrors = 0;
let errors = 0, lives = LIVES, correct = 0, streak = 0, missed = [], groupTimes = [];
let elapsed = 0, runningSince = 0, groupStart = 0, timer = null;

const fx = createFxOverlay($("fx"));
const timeSpent = () => elapsed + (runningSince ? now() - runningSince : 0);
const firstPoint = () => settings.room < 0 ? 0 : settings.room * PER_POINT;
const chained = () => settings.room >= 0 && settings.chain === 1;
const pointCount = () => settings.room < 0 ? DIEM.length : chained() ? DIEM.length - firstPoint() : PER_POINT;
const configKey = () => `${settings.room}-${settings.limit}${chained() ? "-chain" : ""}`;
const betterRun = (a, b) => a.correct !== b.correct ? a.correct > b.correct : a.ms !== b.ms ? a.ms < b.ms : a.errors < b.errors;
const roomOf = i => Math.floor(pointOf(i) / PER_POINT);
const pointOf = i => firstPoint() + i;
const pointName = i => `Điểm ${pointOf(i) + 1} · ${DIEM[pointOf(i)]}`;
const digitRange = i => `${pointOf(i) * 10 + 1}–${pointOf(i) * 10 + 10}`;

function start() {
    clearTimeout(timer);
    groups = range(0, pointCount() - 1).map(i => {
        const digits = PI_DIGITS.slice(pointOf(i) * 10, pointOf(i) * 10 + 10);
        return range(0, PER_POINT - 1).map(k => +digits.slice(k * 2, k * 2 + 2));
    });
    g = 0;
    errors = 0;
    lives = LIVES;
    correct = 0;
    streak = 0;
    missed = [];
    groupTimes = [];
    elapsed = 0;
    runningSince = 0;
    $("done").hidden = true;
    $("paused").hidden = true;
    $("next").hidden = true;
    $("pause").textContent = "⏸";
    renderTrack();
    hud();
    state = "count";
    count(3);
}

const roomStart = i => i - pointOf(i) % PER_POINT;
const chipOf = i => $("track").children[i - roomStart(i)];

function renderTrack() {
    const from = roomStart(g);
    $("track").replaceChildren(...range(from, Math.min(from + PER_POINT, groups.length) - 1).map(i => {
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.innerHTML = "<small></small><b></b><i></i>";
        chip.querySelector("small").textContent = pointOf(i) + 1;
        chip.querySelector("b").textContent = DIEM[pointOf(i)];
        return chip;
    }));
}

function count(n) {
    const box = document.createElement("span");
    box.className = "count";
    box.textContent = n || "GO";
    $("group").replaceChildren(box);
    $("where").textContent = pointName(0);
    const scope = settings.room < 0 ? "Cả 50 điểm" : chained() ? `Từ ${KHU_VUC[settings.room]} · nối phòng` : KHU_VUC[settings.room];
    $("hint").textContent = `${scope} · ${pointCount()} điểm · ${settings.limit}s mỗi điểm`;
    setTimer(0);
    SFX.play("beep", !n);
    timer = setTimeout(() => {
        if (n) return count(n - 1);
        state = "play";
        runningSince = now();
        showGroup();
        pauseIfAway();
    }, n ? 600 : 350);
}

function showGroup() {
    slot = 0;
    typed = "";
    groupErrors = errors;
    $("where").textContent = pointName(g);
    $("hint").textContent = `${KHU_VUC[roomOf(g)]} · chữ số ${digitRange(g)}`;
    $("group").replaceChildren(...groups[g].map(() => {
        const el = document.createElement("span");
        el.className = "slot";
        el.innerHTML = "<b></b><i></i>";
        return el;
    }));
    renderSlot();
    for (const el of $("track").querySelectorAll(".current")) el.classList.remove("current");
    const chip = chipOf(g);
    chip.classList.add("current");
    chip.scrollIntoView({ block: "nearest", behavior: "smooth" });
    groupStart = timeSpent();
}

function renderSlot() {
    [...$("group").children].forEach((el, k) => {
        if (el.classList.contains("ok") || el.classList.contains("miss")) return el.classList.remove("current");
        const live = state === "play" || state === "count";
        el.classList.toggle("current", k === slot && live);
        if (k === slot && live) el.querySelector("b").textContent = typed.padEnd(2, "·");
        else if (k > slot) el.querySelector("b").textContent = "··";
    });
}

function setTimer(p) {
    $("timer").style.setProperty("--p", Math.min(1, p));
    setText($("left"), secs(Math.max(0, (1 - p) * settings.limit * 1000)));
}

const press = label => {
    const key = [...$("keys").children].find(k => k.textContent === label);
    if (key) restartAnimation(key, "press");
};

function typeDigit(d) {
    if (state !== "play") return;
    press(d);
    typed += d;
    $("group").children[slot].classList.remove("wrong");
    SFX.play("key");
    renderSlot();
    if (typed.length < 2) return;
    const el = $("group").children[slot];
    voice.settle();
    if (+typed !== groups[g][slot]) {
        errors++;
        streak = 0;
        typed = "";
        bump(el, "wrong");
        bump($("errors").parentElement, "hit");
        SFX.play("wrong");
        navigator.vibrate?.(25);
        setTimeout(renderSlot, 250);
        return hud();
    }
    reveal(el, groups[g][slot], true);
    streak++;
    const p = fx.at(el);
    fx.burst(p.x, p.y, p.w);
    SFX.play("hit", streak);
    slot++;
    typed = "";
    if (slot < PER_POINT) return renderSlot();
    groupDone(true);
}

function backspace() {
    if (state !== "play" || !typed) return;
    press("⌫");
    typed = typed.slice(0, -1);
    renderSlot();
}

function reveal(el, code, ok) {
    el.classList.remove("current");
    el.classList.add(ok ? "ok" : "miss");
    el.querySelector("b").textContent = pad2(code);
    el.querySelector("i").textContent = MA_SO[code];
}

function groupDone(ok) {
    recordPoints([[pointOf(g), ok && errors === groupErrors]]);
    typed = "";
    const spent = timeSpent() - groupStart;
    const chip = chipOf(g);
    chip.classList.remove("current");
    chip.classList.add(ok ? "ok" : "miss");
    chip.querySelector("i").textContent = ok ? secs(spent) : "hết giờ";
    const p = fx.at($("group"));
    state = "reveal";
    if (ok) {
        correct++;
        groupTimes[g] = spent;
        fx.floater(secs(spent), p.x, p.y - p.h / 2 - 10, "#bbf7d0", "#22c55e", 24);
        SFX.play("combo", Math.min(5, correct));
    } else {
        for (let k = slot; k < PER_POINT; k++) reveal($("group").children[k], groups[g][k], false);
        lives--;
        streak = 0;
        missed.push(g);
        fx.floater("Hết giờ", p.x, p.y - p.h / 2 - 10, "#fecdd3", "#f43f5e", 24);
        bump($("lives"), "hit");
        SFX.play("crash");
        navigator.vibrate?.(80);
    }
    hud();
    renderSlot();
    if (ok) {
        elapsed = timeSpent();
        runningSince = 0;
        timer = setTimeout(advance, 2000);
        return;
    }
    elapsed = timeSpent();
    runningSince = 0;
    state = "review";
    $("next").textContent = lives > 0 && g + 1 < groups.length ? "Tiếp tục ▸" : "Xem kết quả ▸";
    $("next").hidden = false;
    $("next").focus({ preventScroll: true });
}

function advance() {
    if (state === "review") $("next").hidden = true;
    if (!runningSince) runningSince = now();
    state = "play";
    g++;
    hud();
    if (g === groups.length || lives <= 0) finish();
    else if (roomOf(g) !== roomOf(g - 1)) enterRoom();
    else {
        showGroup();
        pauseIfAway();
    }
}

function enterRoom() {
    state = "room";
    elapsed = timeSpent();
    runningSince = 0;
    const box = document.createElement("span");
    box.className = "count room";
    box.innerHTML = "<small></small><b></b>";
    box.querySelector("small").textContent = `Phòng ${roomOf(g) + 1}`;
    box.querySelector("b").textContent = KHU_VUC[roomOf(g)];
    $("group").replaceChildren(box);
    $("where").textContent = pointName(g);
    $("hint").textContent = `${KHU_VUC[roomOf(g)]} · chữ số ${digitRange(g)}`;
    setTimer(0);
    renderTrack();
    SFX.play("level");
    timer = setTimeout(() => {
        state = "play";
        runningSince = now();
        showGroup();
        pauseIfAway();
    }, 4000);
}

function finish() {
    state = "done";
    elapsed = timeSpent();
    runningSince = 0;
    const ms = Math.round(elapsed);
    const total = groups.length;
    const complete = g >= total && lives > 0;
    const best = loadJSON(HISTORY_KEY, []).reduce((b, h) => !b || betterRun(h, b) ? h : b, null);
    const isRecord = !!best && betterRun({ correct, ms, errors }, best);
    saveRun(HISTORY_KEY, { key: configKey(), correct, total, ms, errors });

    for (const el of $("track").querySelectorAll(".current")) el.classList.remove("current");
    const perfect = complete && !errors && !missed.length;
    $("d-icon").textContent = complete ? (perfect ? "🌟" : "🏁") : "💔";
    $("d-title").textContent = complete ? (perfect ? "Hoàn hảo!" : "Về đích!") : "Hết mạng";
    $("d-points").textContent = `${correct}/${total}`;
    $("d-time").textContent = clock(ms);
    $("d-errors").textContent = errors;
    const top = isRecord || !best ? { correct, ms, total } : best;
    $("d-best").textContent = `${top.correct}/${top.total}`;
    $("d-best").title = clock(top.ms);
    $("d-record").hidden = !isRecord;

    const slow = groupTimes.map((t, i) => [i, t]).filter(([, t]) => t !== undefined).sort((a, b) => b[1] - a[1]);
    const review = [...missed, ...range(g, total - 1), ...slow.map(([i]) => i)].filter((v, k, a) => a.indexOf(v) === k).slice(0, 6);
    $("d-miss").innerHTML = review.length ? "Cần ôn lại:<ul></ul>" : "";
    for (const i of review) {
        const li = document.createElement("li");
        li.innerHTML = `<b>${pointOf(i) + 1}</b> `;
        li.append(`${DIEM[pointOf(i)]} · ${groups[i].map(pad2).join(" ")}${groupTimes[i] !== undefined ? ` · ${secs(groupTimes[i])}` : ""}`);
        $("d-miss").querySelector("ul").append(li);
    }
    renderHistory();

    SFX.play(isRecord || perfect ? "record" : complete ? "level" : "over");
    if (isRecord || perfect) fx.confetti();
    timer = setTimeout(() => {
        $("done").hidden = false;
        $("again").focus({ preventScroll: true });
    }, 600);
}

function renderHistory() {
    const days = new Map();
    for (const h of loadJSON(HISTORY_KEY, [])) {
        const day = new Date(h.at).toLocaleDateString("sv");
        const d = days.get(day) || { best: null, runs: 0 };
        d.runs++;
        if (!d.best || betterRun(h, d.best)) d.best = h;
        days.set(day, d);
    }
    const rows = [...days].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5);
    const box = $("d-history");
    box.innerHTML = rows.length ? "<table><thead><tr><th>Ngày</th><th>Tốt nhất</th><th>Thời gian</th><th>Lượt</th></tr></thead><tbody></tbody></table>" : "";
    for (const [day, d] of rows) {
        const tr = document.createElement("tr");
        for (const text of [day.slice(8) + "/" + day.slice(5, 7), `${d.best.correct}/${d.best.total}`, minSec(d.best.ms), d.runs]) {
            const td = document.createElement("td");
            td.textContent = text;
            tr.append(td);
        }
        box.querySelector("tbody").append(tr);
    }
}

function hud() {
    $("errors").textContent = errors;
    $("progress").textContent = `${g}/${groups.length} điểm`;
    $("bar").style.width = g / groups.length * 100 + "%";
    [...$("lives").children].forEach((el, i) => el.classList.toggle("lost", i >= lives));
}

function setPaused(on) {
    if (on ? state !== "play" : state !== "paused") return;
    if (on) {
        elapsed = timeSpent();
        runningSince = 0;
    } else {
        runningSince = now();
    }
    if (on) typed = "";
    state = on ? "paused" : "play";
    $("paused").hidden = !on;
    $("pause").textContent = on ? "▶" : "⏸";
    $("pause").blur();
    renderSlot();
    if (on) $("resume").focus({ preventScroll: true });
}

const pauseIfAway = () => !voice.settling() && (document.hidden || !document.hasFocus()) && setPaused(true);

function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
}

function restartAnimation(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
const bump = (el, cls = "up") => restartAnimation(el, cls);

let last = now();
function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - last) / 1000);
    last = t;
    fx.step(dt);
    fx.draw();
    setText($("time"), clock(timeSpent()));
    if (state !== "play") return;
    const p = (timeSpent() - groupStart) / (settings.limit * 1000);
    setTimer(p);
    if (p >= 1) groupDone(false);
}

$("room").append(...range(-1, KHU_VUC.length - 1).map(r => new Option(r < 0 ? "Cả 50 điểm" : `${pad2(r + 1)} · ${KHU_VUC[r]}`, r, false, r === settings.room)));
$("limit").append(...LIMITS.map(s => new Option(`${s}s`, s, false, s === settings.limit)));
$("chain").append(new Option("1 phòng", 0, false, !settings.chain), new Option("Nối phòng", 1, false, !!settings.chain));
const syncChain = () => $("chain").disabled = settings.room < 0;
syncChain();
for (const id of ["room", "limit", "chain"]) $(id).onchange = e => {
    settings[id] = +e.target.value;
    saveJSON(SETTINGS_KEY, settings);
    syncChain();
    e.target.blur();
    start();
};
$("keys").append(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => {
    const btn = document.createElement("button");
    btn.className = "key";
    btn.textContent = d;
    btn.onclick = () => typeDigit(String(d));
    return btn;
}));
const del = document.createElement("button");
del.className = "key del";
del.textContent = "⌫";
del.setAttribute("aria-label", "Xóa");
del.onclick = backspace;
$("keys").append(del);
const HOLD_STATES = { count: 1, reveal: 1, room: 1 };
let heardAt = 0;
const voice = createVoice({
    host: $("keys"),
    onDigit: typeDigit,
    gate: () => (state === "play" ? "play" : HOLD_STATES[state] ? "hold" : "drop"),
    onText: showHeard,
});

function showHeard(text) {
    const el = $("heard");
    el.textContent = text;
    el.hidden = !text;
    clearTimeout(heardAt);
    if (text) heardAt = setTimeout(() => (el.hidden = true), 2500);
}

$("lives").append(...range(1, LIVES).map(() => Object.assign(document.createElement("i"), { className: "life", textContent: "♥" })));
$("again").onclick = start;
$("next").onclick = () => state === "review" && advance();
$("pause").onclick = () => setPaused(state === "play");
mountHistory({
    key: HISTORY_KEY,
    onOpen: () => setPaused(true),
    better: betterRun,
    columns: [
        { head: "Đúng", cell: h => `${h.correct}/${h.total}` },
        { head: "Thời gian", cell: h => minSec(h.ms) },
        { head: "Sai", cell: h => h.errors },
    ],
});
$("resume").onclick = () => setPaused(false);
$("mute").textContent = SFX.muted ? "🔇" : "🔊";
$("mute").onclick = () => {
    $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
    $("mute").blur();
};
addEventListener("blur", () => voice.settling() || setPaused(true));
document.addEventListener("visibilitychange", () => document.hidden && setPaused(true));
addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.tagName === "SELECT") {
        if (!/^([0-9pPrRvVlL]|Escape|Backspace)$/.test(e.key)) return;
        e.preventDefault();
        e.target.blur();
    }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") setPaused(state === "play");
    else if (e.key === "r" || e.key === "R") start();
    else if (e.key === "v" || e.key === "V") voice.toggle();
    else if (e.key === "Enter" && state === "done" && e.target.tagName !== "BUTTON") start();
    else if ((e.key === "Enter" || e.key === " ") && state === "review") {
        e.preventDefault();
        advance();
    }
    else if (/^\d$/.test(e.key)) typeDigit(e.key);
    else if (e.key === "Backspace") backspace();
});

addEventListener("store-sync", () => { if (state === "done") renderHistory(); });
fx.resize();
new ResizeObserver(() => fx.resize()).observe($("stage"));
start();
requestAnimationFrame(frame);
