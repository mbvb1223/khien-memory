const PAIR_OPTIONS = [6, 8, 10];
const BEST_KEY = "lat-the-best";
const HISTORY_KEY = "lat-the-history";
const SETTINGS_KEY = "lat-the-settings";
const MISMATCH_MS = 850;
const CARD_RATIO = .78;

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
const clock = ms => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
};

const saved = loadJSON(SETTINGS_KEY, {});
let tens = Number.isInteger(saved.tens) && saved.tens >= -1 && saved.tens <= 9 ? saved.tens : -1;
let pairs = PAIR_OPTIONS.includes(saved.pairs) ? saved.pairs : 8;
let best = loadJSON(BEST_KEY, {});
addEventListener("store-sync", () => { best = loadJSON(BEST_KEY, {}); });

let cards = [], opened = [], state = "play";
let moves, matched, streak, elapsed, runningSince, mismatchTimer, winTimer, pendingWrong;

const rangeName = t => t < 0 ? "00–99" : `${t}0–${t}9`;
const codesInRange = () => tens < 0 ? range(0, 99) : range(tens * 10, tens * 10 + 9);
const bestKey = () => `${tens < 0 ? "all" : tens}-${pairs}`;
const now = () => performance.now();
const timeSpent = () => elapsed + (runningSince ? now() - runningSince : 0);

function deal() {
    clearTimeout(mismatchTimer);
    clearTimeout(winTimer);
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

function layout() {
    const board = $("board");
    const n = cards.length;
    const gap = board.clientWidth < 500 ? 8 : 12;
    const pad = board.clientWidth < 500 ? 10 : 20;
    const W = board.clientWidth - pad * 2, H = board.clientHeight - pad * 2;
    let pick = null;
    for (let cols = 2; cols <= n; cols++) {
        const rows = Math.ceil(n / cols);
        const w = Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows * CARD_RATIO, 150);
        const score = w * (n / (cols * rows)) ** .3;
        if (!pick || score > pick.score) pick = { cols, w, score };
    }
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
    if (pendingWrong) closeWrongPair();
    if (!runningSince) runningSince = now();
    card.el.classList.add("flipped");
    card.el.setAttribute("aria-label", `${card.kind === "num" ? "Số" : "Hình"} ${card.el.querySelector("b").textContent}`);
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
        const p = fx.at(c.el);
        fx.burst(p.x, p.y, p.w);
    }
    SFX.play("match", streak - 1);
    if (streak >= 2) {
        const p = fx.at(b.el);
        fx.floater(`COMBO ×${streak}`, p.x, p.y - p.h / 2);
        bump($("combo"));
    }
    for (const c of [a, b]) {
        c.el.setAttribute("aria-label", `${c.el.querySelector("b").textContent} = ${c.el.querySelector("em").textContent} (đã ghép)`);
        c.el.setAttribute("aria-disabled", "true");
    }
    if (matched === pairs) {
        elapsed = timeSpent();
        runningSince = 0;
        state = "won";
        winTimer = setTimeout(win, 650);
    }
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
    const ms = Math.round(elapsed);
    const prev = best[bestKey()];
    const isRecord = !prev || moves < prev.moves || (moves === prev.moves && ms < prev.ms);
    if (isRecord) {
        best[bestKey()] = { moves, ms };
        saveJSON(BEST_KEY, best);
    }
    saveRun(HISTORY_KEY, { mode: `${rangeName(tens)} · ${pairs} cặp`, moves, ms });
    const top = best[bestKey()];
    $("w-moves").textContent = moves;
    $("w-time").textContent = clock(ms);
    $("w-best").textContent = `${top.moves}`;
    $("w-best").title = `${top.moves} lượt · ${clock(top.ms)}`;
    $("w-record").hidden = !isRecord;
    $("win").hidden = false;
    $("again").focus({ preventScroll: true });
    SFX.play("level");
    fx.confetti();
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
    if (on) $("resume").focus({ preventScroll: true });
}

function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
}

function restartAnimation(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
const bump = (el, cls = "up") => restartAnimation(el, cls);

const fx = createFxOverlay($("fx"));

function resize() {
    fx.resize();
    if (cards.length) layout();
}

let last = now();
function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000);
    last = t;
    fx.step(dt);
    fx.draw();
    setText($("time"), clock(timeSpent()));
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
addEventListener("blur", () => setPaused(true));
document.addEventListener("visibilitychange", () => document.hidden && setPaused(true));
addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape") setPaused(state === "play");
    else if ((e.key === "n" || e.key === "N") && e.target.tagName !== "SELECT") deal();
    else if (e.key === "Enter" && state === "won" && e.target.tagName !== "BUTTON") deal();
});

mountHistory({
    key: HISTORY_KEY,
    onOpen: () => setPaused(true),
    group: h => h.mode,
    better: (a, b) => a.moves < b.moves || (a.moves === b.moves && a.ms < b.ms),
    columns: [
        { head: "Chế độ", cell: h => h.mode },
        { head: "Lượt", cell: h => h.moves },
        { head: "Thời gian", cell: h => clock(h.ms) },
    ],
});

resize();
new ResizeObserver(resize).observe($("stage"));
deal();
requestAnimationFrame(frame);
