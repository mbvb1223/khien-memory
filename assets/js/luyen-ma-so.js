const PER_POINT = 5;
const LIMITS = [10, 15, 20, 30, 45, 60];
const LIVES = 3;
const SETTINGS_KEY = "nho-pi-diem-settings";
const HISTORY_KEY = "nho-pi-diem-history";
const HISTORY_LIMIT = 500;

const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2, "0");
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const now = () => performance.now();
const clock = ms => {
    const t = Math.round(ms / 100);
    return `${Math.floor(t / 600)}:${((t % 600) / 10).toFixed(1).padStart(4, "0")}`;
};
const secs = ms => (ms / 1000).toFixed(1) + "s";

const saved = loadJSON(SETTINGS_KEY, {});
const settings = {
    room: Number.isInteger(saved.room) && saved.room >= -1 && saved.room < KHU_VUC.length ? saved.room : 0,
    limit: LIMITS.includes(saved.limit) ? saved.limit : 20,
    chain: saved.chain === 1 ? 1 : 0,
};

let state = "idle", groups = [], g = 0, slot = 0, typed = "";
let errors = 0, lives = LIVES, correct = 0, streak = 0, missed = [], groupTimes = [];
let elapsed = 0, runningSince = 0, groupStart = 0, timer = null;

const fx = createFxOverlay($("fx"));
const timeSpent = () => elapsed + (runningSince ? now() - runningSince : 0);
const firstPoint = () => settings.room < 0 ? 0 : settings.room * PER_POINT;
const chained = () => settings.room >= 0 && settings.chain === 1;
const pointCount = () => settings.room < 0 ? DIEM.length : chained() ? DIEM.length - firstPoint() : PER_POINT;
const configKey = () => `${settings.room}-${settings.limit}${chained() ? "-chain" : ""}`;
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
    const scope = settings.room < 0 ? "Cả nhà" : chained() ? `Từ ${KHU_VUC[settings.room]} · nối phòng` : KHU_VUC[settings.room];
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

let voiceSettle = () => {};

function typeDigit(d) {
    if (state !== "play") return;
    press(d);
    typed += d;
    $("group").children[slot].classList.remove("wrong");
    SFX.play("key");
    renderSlot();
    if (typed.length < 2) return;
    const el = $("group").children[slot];
    voiceSettle();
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
    const history = loadJSON(HISTORY_KEY, []);
    const best = history.filter(h => h.key === configKey())
        .reduce((b, h) => !b || h.correct > b.correct || (h.correct === b.correct && h.ms < b.ms) ? h : b, null);
    const isRecord = !!best && (correct > best.correct || (correct === best.correct && ms < best.ms));
    history.push({ at: new Date().toISOString(), key: configKey(), correct, total, ms, errors });
    saveJSON(HISTORY_KEY, history.slice(-HISTORY_LIMIT));

    for (const el of $("track").querySelectorAll(".current")) el.classList.remove("current");
    const perfect = complete && !errors && !missed.length;
    $("d-icon").textContent = complete ? (perfect ? "🌟" : "🏁") : "💔";
    $("d-title").textContent = complete ? (perfect ? "Hoàn hảo!" : "Về đích!") : "Hết mạng";
    $("d-points").textContent = `${correct}/${total}`;
    $("d-time").textContent = clock(ms);
    $("d-errors").textContent = errors;
    const top = isRecord || !best ? { correct, ms } : best;
    $("d-best").textContent = `${top.correct}/${total}`;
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
    for (const h of loadJSON(HISTORY_KEY, []).filter(h => h.key === configKey())) {
        const day = new Date(h.at).toLocaleDateString("sv");
        const d = days.get(day) || { best: null, runs: 0 };
        d.runs++;
        if (!d.best || h.correct > d.best.correct || (h.correct === d.best.correct && h.ms < d.best.ms)) d.best = h;
        days.set(day, d);
    }
    const rows = [...days].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5);
    const box = $("d-history");
    box.innerHTML = rows.length ? "<table><thead><tr><th>Ngày</th><th>Tốt nhất</th><th>Thời gian</th><th>Lượt</th></tr></thead><tbody></tbody></table>" : "";
    for (const [day, d] of rows) {
        const tr = document.createElement("tr");
        for (const text of [day.slice(8) + "/" + day.slice(5, 7), `${d.best.correct}/${d.best.total}`, clock(d.best.ms), d.runs]) {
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

const pauseIfAway = () => !micArming && (document.hidden || !document.hasFocus()) && setPaused(true);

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

$("room").append(...range(-1, KHU_VUC.length - 1).map(r => new Option(r < 0 ? "Cả nhà (50 điểm)" : `${pad2(r + 1)} · ${KHU_VUC[r]}`, r, false, r === settings.room)));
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
const VOICE_WORDS = {
    khong: 0, hong: 0, ko: 0, linh: 0,
    mot: 1, hai: 2, ba: 3, bon: 4, tu: 4,
    nam: 5, lam: 5, nham: 5, sau: 6, bay: 7, tam: 8, chin: 9,
};
const bare = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

const isDigitWord = w => w !== undefined && (VOICE_WORDS[w] !== undefined || /^\d+$/.test(w));

function voiceDigits(text) {
    const words = bare(text.toLowerCase()).replace(/[^a-z0-9\s]/g, " ").split(/\s+/);
    let out = "";
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (/^\d{1,2}$/.test(w)) out += w;
        else if (VOICE_WORDS[w] !== undefined) out += VOICE_WORDS[w];
        else if (w === "muoi" || w === "mui") {
            if (!isDigitWord(words[i - 1])) out += "1";
            if (!isDigitWord(words[i + 1])) out += "0";
        }
    }
    return out;
}

const STABLE_MS = 330, FLUSH_MS = 140, RESYNC_MS = 1500, HOLD_MS = 250, MAX_BURST = 4;
const txOf = r => (r[0] ? r[0].transcript : r.transcript);

function createVoiceInput({ onDigit, gate, onText, setTimer, clearTimer }) {
    let emitted = "", pending = "", settled = false, timerId = 0, typing = false, settleWanted = false;
    const disarm = () => {
        if (timerId) {
            clearTimer(timerId);
            timerId = 0;
        }
    };
    const reset = () => {
        emitted = "";
        pending = "";
        settled = false;
        disarm();
    };
    const absorb = () => {
        timerId = 0;
        emitted = pending;
    };
    const applySettle = () => {
        settleWanted = false;
        disarm();
        if (pending.length > emitted.length) emitted = pending;
        onText("");
    };
    const settle = () => (typing ? (settleWanted = true) : applySettle());
    const commit = () => {
        timerId = 0;
        const suffix = pending.slice(emitted.length);
        if (!suffix || suffix.length % 2) return;
        const where = gate();
        if (where === "drop") return absorb();
        if (where === "hold") {
            onText("⏸ " + suffix);
            timerId = setTimer(commit, HOLD_MS);
            return;
        }
        if (suffix.length > MAX_BURST) {
            absorb();
            return onText("↺ nói lại");
        }
        let k = 0;
        typing = true;
        while (k < suffix.length && gate() === "play") {
            onDigit(suffix[k]);
            k++;
        }
        typing = false;
        emitted += suffix.slice(0, k);
        if (k < suffix.length) timerId = setTimer(commit, HOLD_MS);
        if (settleWanted) applySettle();
    };
    const push = e => {
        const rs = e.results, n = rs.length;
        if (!n) return;
        let digits = "", allFinal = true;
        for (let i = 0; i < n; i++) {
            digits += voiceDigits(txOf(rs[i]).trim());
            if (!rs[i].isFinal) allFinal = false;
        }
        onText(txOf(rs[n - 1]).trim());
        if (digits === pending && allFinal === settled) return;
        settled = allFinal;
        disarm();
        if (!digits.startsWith(emitted)) {
            pending = digits;
            if (emitted.startsWith(digits)) return;
            emitted = digits;
            return onText("↺ nói lại");
        }
        pending = digits;
        const suffix = digits.slice(emitted.length);
        if (!suffix) return;
        if (suffix.length % 2) {
            if (allFinal) timerId = setTimer(absorb, RESYNC_MS);
            return;
        }
        if (allFinal) return commit();
        timerId = setTimer(commit, STABLE_MS);
    };
    const flush = () => {
        if (!timerId || pending.length - emitted.length < 2 || (pending.length - emitted.length) % 2) return;
        clearTimer(timerId);
        timerId = setTimer(commit, FLUSH_MS);
    };
    return { push, reset, flush, settle };
}

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false, heardAt = 0, restartAt = 0, restarts = 0, startedAt = 0, micArming = false;
const HOLD_STATES = { count: 1, reveal: 1, room: 1 };
const voiceIn = createVoiceInput({
    onDigit: typeDigit,
    gate: () => (state === "play" ? "play" : HOLD_STATES[state] ? "hold" : "drop"),
    onText: showHeard,
    setTimer: (f, ms) => setTimeout(f, ms),
    clearTimer: clearTimeout,
});
voiceSettle = () => {
    voiceIn.settle();
    if (listening && rec && !micArming && now() - startedAt > 800) rec.abort();
};

function startRec() {
    startedAt = now();
    voiceIn.reset();
    rec.start();
}

function restartRec() {
    if (!listening || !rec) return;
    restarts = now() - startedAt < 500 ? restarts + 1 : 0;
    if (restarts > 5) return setVoice(false);
    const mine = rec;
    try {
        startRec();
    } catch {
        restartAt = setTimeout(() => {
            restartAt = 0;
            if (!listening || rec !== mine) return;
            try {
                startRec();
            } catch {
                setVoice(false);
            }
        }, 0);
    }
}

function setVoice(on) {
    if (!Rec || on === listening) return;
    clearTimeout(restartAt);
    restartAt = 0;
    if (!on) {
        listening = false;
        micArming = false;
        if (rec) {
            rec.onstart = rec.onresult = rec.onspeechend = rec.onend = rec.onerror = null;
            rec.abort();
        }
        rec = null;
        voiceIn.reset();
        $("voice").classList.remove("on");
        $("voice").setAttribute("aria-pressed", "false");
        $("voice").blur();
        showHeard("");
        return;
    }
    listening = true;
    restarts = 0;
    micArming = true;
    rec = new Rec();
    rec.lang = "vi-VN";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => {
        micArming = false;
        voiceIn.reset();
    };
    rec.onresult = e => voiceIn.push(e);
    rec.onspeechend = () => voiceIn.flush();
    rec.onend = () => {
        micArming = false;
        restartRec();
    };
    rec.onerror = e => {
        micArming = false;
        if (e.error === "not-allowed" || e.error === "service-not-allowed") setVoice(false);
    };
    try {
        startRec();
    } catch {
        listening = false;
        micArming = false;
        rec = null;
        return;
    }
    $("voice").classList.add("on");
    $("voice").setAttribute("aria-pressed", "true");
    $("voice").blur();
}

function showHeard(text) {
    const el = $("heard");
    el.textContent = text;
    el.hidden = !text;
    clearTimeout(heardAt);
    if (text) heardAt = setTimeout(() => (el.hidden = true), 2500);
}

if (Rec) {
    const mic = document.createElement("button");
    mic.className = "key voice";
    mic.id = "voice";
    mic.textContent = "🎤";
    mic.title = "Nhập bằng giọng nói (V)";
    mic.setAttribute("aria-label", "Nhập bằng giọng nói");
    mic.setAttribute("aria-pressed", "false");
    mic.onclick = () => setVoice(!listening);
    $("keys").append(mic);
}

$("lives").append(...range(1, LIVES).map(() => Object.assign(document.createElement("i"), { className: "life", textContent: "♥" })));
$("again").onclick = start;
$("next").onclick = () => state === "review" && advance();
$("pause").onclick = () => setPaused(state === "play");
$("resume").onclick = () => setPaused(false);
$("mute").textContent = SFX.muted ? "🔇" : "🔊";
$("mute").onclick = () => {
    $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
    $("mute").blur();
};
addEventListener("blur", () => micArming || setPaused(true));
document.addEventListener("visibilitychange", () => document.hidden && setPaused(true));
addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target.tagName === "SELECT") {
        if (!/^([0-9pPrRvV]|Escape|Backspace)$/.test(e.key)) return;
        e.preventDefault();
        e.target.blur();
    }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") setPaused(state === "play");
    else if (e.key === "r" || e.key === "R") start();
    else if (e.key === "v" || e.key === "V") setVoice(!listening);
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
