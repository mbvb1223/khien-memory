const PER_ROOM = 50;
const PER_POINT = 10;
const SETTINGS_KEY = "thi-pi-settings";
const DRAFTS_KEY = "thi-pi-drafts";
const HISTORY_KEY = "thi-pi-history";
const CONFIRM_MS = 3000;
const ORDERS = {
    forward: { mark: "", label: "Xuôi", apply: s => s },
    pairs: { mark: "‹", label: "‹ Ngược cặp", apply: s => s.match(/../g).reverse().join("") },
    digits: { mark: "«", label: "« Ngược số", apply: s => [...s].reverse().join("") },
};

const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2, "0");
const now = () => performance.now();
const minSec = ms => `${Math.floor(ms / 60000)}:${pad2(Math.floor(ms / 1000) % 60)}`;
const betterRun = (a, b) => a.correct !== b.correct ? a.correct > b.correct : a.ms < b.ms;

const saved = loadJSON(SETTINGS_KEY, {});
const savedRoom = saved.room;
let order = Object.hasOwn(ORDERS, saved.order) ? saved.order : "forward";
let room = Number.isInteger(savedRoom) && savedRoom >= -1 && savedRoom < KHU_VUC.length ? savedRoom : -1;
let answer = "", typed = "", state = "play", elapsed = 0, runningSince = 0, confirmTimer = 0;

const orderOf = run => run.order ?? "forward";
const draftKey = () => order === "forward" ? String(room) : `${room}-${order}`;
const firstDigit = () => room < 0 ? 0 : room * PER_ROOM;
const timeSpent = () => elapsed + (runningSince ? now() - runningSince : 0);

function showTime() {
    const text = minSec(timeSpent());
    if ($("time").textContent !== text) $("time").textContent = text;
}

function pauseClock() {
    elapsed = timeSpent();
    runningSince = 0;
}

function saveDraft() {
    const drafts = loadJSON(DRAFTS_KEY, {});
    if (typed) drafts[draftKey()] = { typed, ms: Math.round(timeSpent()) };
    else delete drafts[draftKey()];
    saveJSON(DRAFTS_KEY, drafts);
}

function openSheet() {
    answer = ORDERS[order].apply(room < 0 ? PI_DIGITS : PI_DIGITS.slice(firstDigit(), firstDigit() + PER_ROOM));
    const draft = loadJSON(DRAFTS_KEY, {})[draftKey()];
    typed = draft?.typed ?? "";
    elapsed = draft?.ms ?? 0;
    runningSince = 0;
    state = "play";
    $("done").hidden = true;
    showTime();
    disarm();
    for (const el of $("digits").querySelectorAll("span")) el.remove();
    for (let i = 0; i < typed.length; i += 2) addPair(typed.slice(i, i + 2));
    scrollToEnd();
}

function addPair(text) {
    const el = document.createElement("span");
    el.textContent = text;
    $("digits").insertBefore(el, $("caret"));
}

function scrollToEnd() {
    $("sheet").scrollTop = $("sheet").scrollHeight;
}

function press(key) {
    key.classList.remove("press");
    void key.offsetWidth;
    key.classList.add("press");
}

function typeDigit(d) {
    if (state !== "play" || typed.length >= answer.length) return;
    disarm();
    if (!runningSince) runningSince = now();
    typed += d;
    if (typed.length % 2) addPair(d);
    else $("caret").previousElementSibling.textContent += d;
    press(keys[d]);
    SFX.play("key");
    scrollToEnd();
    saveDraft();
}

function backspace() {
    if (state !== "play" || !typed) return;
    disarm();
    const pair = $("caret").previousElementSibling;
    typed = typed.slice(0, -1);
    if (typed.length % 2) pair.textContent = pair.textContent.slice(0, -1);
    else pair.remove();
    press(del);
    saveDraft();
}

function disarm() {
    clearTimeout(confirmTimer);
    confirmTimer = 0;
    submit.textContent = "Hoàn thành";
    submit.classList.remove("armed");
}

function complete() {
    if (state !== "play" || !typed) return;
    if (typed.length < answer.length && !confirmTimer) {
        submit.textContent = "Nhấn lần nữa";
        submit.classList.add("armed");
        confirmTimer = setTimeout(disarm, CONFIRM_MS);
        return;
    }
    finish();
}

function finish() {
    disarm();
    pauseClock();
    showTime();
    state = "done";
    voice.set(false);
    const ms = Math.round(elapsed), total = answer.length;
    const correct = [...typed].filter((d, i) => d === answer[i]).length;
    const errors = typed.length - correct;
    const past = loadJSON(HISTORY_KEY, []).filter(h => h.total === total && orderOf(h) === order);
    const isRecord = past.length > 0 && past.every(h => betterRun({ correct, ms }, h));
    const perfect = correct === total;
    saveRun(HISTORY_KEY, { key: draftKey(), order, correct, total, ms, errors });
    renderReview();
    typed = "";
    saveDraft();

    $("d-icon").textContent = perfect ? "🌟" : "🏁";
    $("d-title").textContent = perfect ? "Hoàn hảo!" : "Kết quả";
    $("d-correct").textContent = `${correct}/${total}`;
    $("d-time").textContent = minSec(ms);
    $("d-errors").textContent = errors;
    $("d-record").hidden = !isRecord;
    $("done").hidden = false;
    $("done").scrollTop = 0;
    $("again").focus({ preventScroll: true });
    SFX.play(isRecord || perfect ? "record" : "level");
}

function renderReview() {
    const rows = [];
    for (let i = 0; i < typed.length; i += PER_POINT) {
        const mine = typed.slice(i, i + PER_POINT), right = answer.slice(i, i + PER_POINT);
        if (right.startsWith(mine)) continue;
        const step = i / PER_POINT, points = answer.length / PER_POINT;
        const point = firstDigit() / PER_POINT + (order === "forward" ? step : points - 1 - step);
        const row = document.createElement("div");
        row.className = "row";
        const name = document.createElement("small");
        name.textContent = `${point + 1} · ${DIEM[point]}`;
        row.append(name, digitLine("Bạn gõ", mine, right), digitLine("Đáp án", right, mine));
        rows.push(row);
    }
    $("d-review").replaceChildren(...rows);
}

function digitLine(label, digits, other) {
    const line = document.createElement("p");
    const tag = document.createElement("span");
    tag.textContent = label;
    line.append(tag);
    for (let i = 0; i < digits.length; i += 2) {
        const pair = document.createElement("b");
        for (let k = i; k < Math.min(i + 2, digits.length); k++) {
            const el = document.createElement("i");
            el.textContent = digits[k];
            if (k < other.length && digits[k] !== other[k]) el.className = "diff";
            pair.append(el);
        }
        line.append(pair);
    }
    return line;
}

function makeKey(text, cls, onPress) {
    const btn = document.createElement("button");
    btn.className = "key" + cls;
    btn.textContent = text;
    btn.onclick = () => {
        btn.blur();
        onPress();
    };
    $("keys").append(btn);
    return btn;
}

const keys = {};
for (const d of "1234567890") keys[d] = makeKey(d, "", () => typeDigit(d));
const del = makeKey("⌫", " del", backspace);
del.setAttribute("aria-label", "Xóa");
const submit = makeKey("Hoàn thành", " submit", complete);
const overlayOpen = () => [...document.querySelectorAll(".overlay")].some(el => !el.hidden);
let heardAt = 0;
const voice = createVoice({
    host: $("keys"),
    onDigit: typeDigit,
    onCommit: () => voice.settle(),
    gate: () => state === "play" && !overlayOpen() ? "play" : "drop",
    onText: showRetry,
    maxBurst: Infinity,
});
$("keys").classList.toggle("voiced", voice.supported);

function showRetry(text) {
    if (!text.startsWith("↺")) return;
    $("heard").textContent = text;
    $("heard").hidden = false;
    clearTimeout(heardAt);
    heardAt = setTimeout(() => ($("heard").hidden = true), 2500);
}

$("room").append(...[-1, ...KHU_VUC.keys()].map(r =>
    new Option(r < 0 ? "500 số" : `${pad2(r + 1)} · ${KHU_VUC[r]}`, r, false, r === room)));
$("order").append(...Object.entries(ORDERS).map(([key, o]) => new Option(o.label, key, false, key === order)));
for (const id of ["room", "order"]) $(id).onchange = e => {
    if (state === "play") {
        pauseClock();
        saveDraft();
    }
    room = +$("room").value;
    order = $("order").value;
    saveJSON(SETTINGS_KEY, { room, order });
    e.target.blur();
    openSheet();
};
$("again").onclick = openSheet;
$("mute").textContent = SFX.muted ? "🔇" : "🔊";
$("mute").onclick = () => {
    $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
    $("mute").blur();
};
mountHistory({
    key: HISTORY_KEY,
    onOpen: () => {
        if (state !== "play") return;
        pauseClock();
        saveDraft();
    },
    group: h => `${h.total}-${orderOf(h)}`,
    better: betterRun,
    columns: [
        { head: "Đúng", cell: h => `${h.correct}/${h.total} ${ORDERS[orderOf(h)].mark}`.trim() },
        { head: "Thời gian", cell: h => minSec(h.ms) },
        { head: "Sai", cell: h => h.errors },
    ],
});

document.addEventListener("visibilitychange", () => {
    if (state !== "play") return;
    if (document.hidden) {
        if (!voice.settling()) voice.set(false);
        pauseClock();
        saveDraft();
    } else if (typed) runningSince = now();
});
addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || state !== "play") return;
    if (overlayOpen() || e.target.tagName === "SELECT") return;
    if (/^\d$/.test(e.key) && !e.repeat) {
        e.preventDefault();
        document.activeElement.blur();
        typeDigit(e.key);
    } else if (e.key === "Backspace") {
        e.preventDefault();
        backspace();
    } else if (/^v$/i.test(e.key) && !e.repeat) voice.toggle();
    else if (e.key === "Enter" && !e.repeat && document.activeElement === document.body) {
        e.preventDefault();
        complete();
    }
});
openSheet();
setInterval(showTime, 200);
