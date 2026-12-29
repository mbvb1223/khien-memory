const COUNTS = [5, 10, 20, 50];
const SETTINGS_KEY = "on-diem-settings";
const HISTORY_KEY = "on-diem-history";
const NOTES_KEY = "pi-house-yard-notes";
const NEXT_MS = 1200;

const savedCount = loadJSON(SETTINGS_KEY, {}).count;
let count = COUNTS.includes(savedCount) ? savedCount : 10;
let queue = [], step = 0, missed = [], state = "play", timer = 0;

const clock = createClock();
const sheet = createSheet({
    limit: () => 10,
    canType: () => state === "play",
    canSubmit: () => state === "play" || state === "shown",
    onInput: typed => {
        clock.start();
        if (typed.length === 10) grade(typed);
    },
    onSubmit: typed => state === "shown" ? next() : grade(typed),
});
const pointTitle = p => `${p + 1} · ${DIEM[p]}`;

function start() {
    clearTimeout(timer);
    queue = pickPoints(count);
    step = 0;
    missed = [];
    clock.set(0);
    $("done").hidden = true;
    ask();
}

function ask() {
    const p = queue[step];
    state = "play";
    $("where").textContent = step < count ? `${KHU_VUC[Math.floor(p / 5)]} · ${step + 1}/${count}` : `${KHU_VUC[Math.floor(p / 5)]} · nhắc lại`;
    $("point").textContent = pointTitle(p);
    $("answer").replaceChildren();
    $("digits").className = "digits";
    document.body.classList.remove("solo");
    sheet.set("");
    sheet.relabel("Chưa nhớ");
}

function grade(typed) {
    const p = queue[step], right = pointDigits(p), ok = typed === right;
    clock.pause();
    if (step < count) {
        recordPoints([[p, ok]]);
        if (!ok) {
            missed.push(p);
            queue.push(p);
        }
    }
    $("digits").classList.add(ok ? "ok" : "graded");
    if (ok) {
        state = "right";
        SFX.play("combo", Math.min(5, step + 1));
        timer = setTimeout(next, NEXT_MS);
        return;
    }
    state = "shown";
    document.body.classList.add("solo");
    SFX.play("wrong");
    showAnswer(p, typed);
    sheet.relabel("Tiếp tục");
}

function showAnswer(p, typed) {
    const right = pointDigits(p);
    const row = reviewRow("", typed, right);
    const images = document.createElement("ul");
    images.className = "images";
    images.append(...right.match(/../g).map((pair, k) => {
        const li = document.createElement("li"), b = document.createElement("b");
        b.textContent = pair;
        li.append(b, MA_SO[+pair]);
        if (typed.slice(k * 2, k * 2 + 2) !== pair) li.className = "miss";
        return li;
    }));
    row.append(images);
    const story = loadJSON(NOTES_KEY, {})[p];
    if (story) {
        const note = document.createElement("blockquote");
        note.textContent = story;
        row.append(note);
    }
    $("answer").replaceChildren(row);
    $("sheet").scrollTop = 0;
}

function next() {
    clearTimeout(timer);
    step++;
    if (step >= queue.length) return finish();
    ask();
    clock.start();
}

function finish() {
    state = "done";
    sheet.voice.set(false);
    const run = { correct: count - missed.length, total: count, ms: Math.floor(clock.spent()), errors: missed.length };
    const isRecord = isNewRecord(run, loadJSON(HISTORY_KEY, []).filter(h => h.total === count));
    saveRun(HISTORY_KEY, run);
    showResult({ ...run, isRecord, rows: missed.map(p => reviewRow(pointTitle(p), "", pointDigits(p))) });
    renderMap();
}

function renderMap() {
    const stats = loadJSON(POINT_STATS_KEY, {});
    $("map").replaceChildren(...DIEM.map((name, p) => {
        const el = document.createElement("i");
        el.textContent = p + 1;
        el.title = name;
        el.className = pointLevel(stats[p]);
        return el;
    }));
}

$("count").append(...COUNTS.map(n => new Option(`${n} điểm`, n, false, n === count)));
$("count").onchange = e => {
    count = +e.target.value;
    saveJSON(SETTINGS_KEY, { count });
    e.target.blur();
    start();
};
$("again").onclick = start;
mountHistory({
    key: HISTORY_KEY,
    onOpen: () => state === "play" && clock.pause(),
    group: h => h.total,
    better: betterRun,
    columns: RUN_COLUMNS,
});
addEventListener("store-sync", () => state === "done" && renderMap());
start();
