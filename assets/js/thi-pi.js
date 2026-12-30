const PER_ROOM = 50;
const PER_POINT = 10;
const SETTINGS_KEY = "thi-pi-settings";
const DRAFTS_KEY = "thi-pi-drafts";
const HISTORY_KEY = "thi-pi-history";
const ORDERS = {
    forward: { label: "Xuôi", apply: s => s },
    reverse: { label: "Ngược", apply: s => s.match(/../g).reverse().join("") },
};

const saved = loadJSON(SETTINGS_KEY, {});
const savedRoom = saved.room;
let order = Object.hasOwn(ORDERS, saved.order) ? saved.order : "forward";
let room = Number.isInteger(savedRoom) && savedRoom >= -1 && savedRoom < KHU_VUC.length ? savedRoom : -1;
let answer = "", state = "play";

const orderOf = run => run.order ?? "forward";
const draftKey = () => order === "forward" ? String(room) : `${room}-${order}`;
const firstDigit = () => room < 0 ? 0 : room * PER_ROOM;
const pointAt = step => firstDigit() / PER_POINT + (order === "forward" ? step : answer.length / PER_POINT - 1 - step);

const clock = createClock();
const sheet = createSheet({
    limit: () => answer.length,
    canType: () => state === "play",
    canSubmit: typed => state === "play" && !!typed,
    confirmShort: () => true,
    fitAll: true,
    onInput: typed => {
        if (typed) clock.start();
        saveDraft(typed);
    },
    onSubmit: finish,
});

function saveDraft(typed) {
    const drafts = loadJSON(DRAFTS_KEY, {});
    if (typed) drafts[draftKey()] = { typed, ms: Math.floor(clock.spent()) };
    else delete drafts[draftKey()];
    saveJSON(DRAFTS_KEY, drafts);
}

function pauseDraft() {
    if (state !== "play") return;
    clock.pause();
    saveDraftTime();
}

function saveDraftTime() {
    const drafts = loadJSON(DRAFTS_KEY, {}), draft = drafts[draftKey()];
    if (!draft) return;
    draft.ms = Math.floor(clock.spent());
    saveJSON(DRAFTS_KEY, drafts);
}

function openSheet() {
    answer = ORDERS[order].apply(room < 0 ? PI_DIGITS : PI_DIGITS.slice(firstDigit(), firstDigit() + PER_ROOM));
    const draft = loadJSON(DRAFTS_KEY, {})[draftKey()];
    state = "play";
    $("done").hidden = true;
    clock.set(draft?.ms ?? 0);
    sheet.set(draft?.typed ?? "");
}

function finish(typed) {
    clock.pause();
    state = "done";
    sheet.voice.set(false);
    const correct = [...typed].filter((d, i) => d === answer[i]).length;
    const run = { correct, total: answer.length, ms: Math.floor(clock.spent()), errors: typed.length - correct };
    const isRecord = isNewRecord(run, loadJSON(HISTORY_KEY, []).filter(h => h.total === run.total && orderOf(h) === order));
    saveRun(HISTORY_KEY, { key: draftKey(), order, ...run });
    recordPoints(gradePoints(typed, answer, pointAt));
    saveDraft("");
    showResult({ ...run, isRecord, rows: [...reviewRows(typed), typedRow(typed, answer)] });
}

function reviewRows(typed) {
    const rows = [];
    for (let i = 0; i < typed.length; i += PER_POINT) {
        const mine = typed.slice(i, i + PER_POINT), right = answer.slice(i, i + PER_POINT);
        const point = pointAt(i / PER_POINT);
        if (!right.startsWith(mine)) rows.push(reviewRow(`${point + 1} · ${DIEM[point]}`, mine, right));
    }
    return rows;
}

$("room").append(...[-1, ...KHU_VUC.keys()].map(r =>
    new Option(r < 0 ? "500 số" : `${pad2(r + 1)} · ${KHU_VUC[r]}`, r, false, r === room)));
$("order").append(...Object.entries(ORDERS).map(([key, o]) => new Option(o.label, key, false, key === order)));
for (const id of ["room", "order"]) $(id).onchange = e => {
    pauseDraft();
    room = +$("room").value;
    order = $("order").value;
    saveJSON(SETTINGS_KEY, { room, order });
    e.target.blur();
    openSheet();
};
$("again").onclick = openSheet;
mountHistory({
    key: HISTORY_KEY,
    onOpen: pauseDraft,
    title: () => `Lịch sử ${ORDERS[order].label.toLowerCase()}`,
    filter: h => orderOf(h) === order,
    group: h => h.total,
    better: betterRun,
    columns: RUN_COLUMNS,
});

document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "play") saveDraftTime();
});
openSheet();
