const COUNTS = [10, 20, 40, 60, 80, 100];
const LIMITS = [0, 1, 2, 5];
const SETTINGS_KEY = "so-ngau-nhien-settings";
const HISTORY_KEY = "so-ngau-nhien-history";

const saved = loadJSON(SETTINGS_KEY, {});
const settings = {
    count: COUNTS.includes(saved.count) ? saved.count : 20,
    limit: LIMITS.includes(saved.limit) ? saved.limit : 0,
};
let answer = "", state = "ready";

const clock = createClock(ms => settings.limit ? `${minSec(ms)} / ${settings.limit}:00` : minSec(ms));
const sheet = createSheet({
    limit: () => settings.count,
    canType: () => state === "recall",
    canSubmit: typed => state === "recall" ? !!typed : state !== "done",
    confirmShort: () => state === "recall",
    fitAll: true,
    onSubmit: typed => state === "ready" ? memorize() : state === "memorize" ? recall() : finish(typed),
});

function setState(next, label) {
    state = next;
    document.body.classList.toggle("solo", next === "ready" || next === "memorize");
    $("digits").classList.toggle("fixed", next === "memorize");
    $("intro").hidden = next !== "ready";
    sheet.relabel(label);
}

function ready() {
    $("done").hidden = true;
    clock.set(0);
    sheet.set("");
    $("intro").textContent = `Nhớ ${settings.count} số, rồi tự gõ lại.`;
    setState("ready", "Bắt đầu");
}

function memorize() {
    answer = Array.from({ length: settings.count }, () => Math.floor(Math.random() * 10)).join("");
    sheet.set(answer);
    setState("memorize", "Đã nhớ");
    $("sheet").scrollTop = 0;
    clock.start();
}

function recall() {
    clock.pause();
    sheet.set("");
    setState("recall", "Hoàn thành");
}

function finish(typed) {
    state = "done";
    sheet.voice.set(false);
    const correct = [...typed].filter((d, i) => d === answer[i]).length;
    const run = { correct, total: answer.length, ms: Math.floor(clock.spent()), errors: typed.length - correct };
    const isRecord = isNewRecord(run, loadJSON(HISTORY_KEY, []).filter(h => h.total === run.total));
    saveRun(HISTORY_KEY, run);
    const rows = [];
    for (let i = 0; i < answer.length; i += 10) {
        const mine = typed.slice(i, i + 10), right = answer.slice(i, i + 10);
        if (mine !== right) rows.push(reviewRow(`Số ${i + 1}–${i + 10}`, mine, right));
    }
    showResult({ ...run, isRecord, rows });
}

$("count").append(...COUNTS.map(n => new Option(`${n} số`, n, false, n === settings.count)));
$("limit").append(...LIMITS.map(m => new Option(m ? `${m} phút` : "Tự do", m, false, m === settings.limit)));
for (const id of ["count", "limit"]) $(id).onchange = e => {
    settings[id] = +e.target.value;
    saveJSON(SETTINGS_KEY, settings);
    e.target.blur();
    ready();
};
$("again").onclick = ready;
mountHistory({
    key: HISTORY_KEY,
    group: h => h.total,
    better: betterRun,
    columns: RUN_COLUMNS,
});
setInterval(() => {
    if (state === "memorize" && settings.limit && clock.spent() >= settings.limit * 60000) recall();
}, 100);
ready();
