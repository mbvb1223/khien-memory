const POINT_STATS_KEY = "pi-diem-stats";
const HOUR_MS = 3600e3;
const REST_DAYS = [0, 1, 3, 7, 14, 30];
const MAX_SHIFT = 4;

const pointDigits = p => PI_DIGITS.slice(p * 10, p * 10 + 10);

function recordPoints(results) {
    const stats = loadJSON(POINT_STATS_KEY, {}), at = Date.now();
    for (const [point, ok] of results) {
        const old = stats[point];
        if (!ok) stats[point] = { at, box: 0, due: at };
        else if (!old || old.due <= at) {
            const box = Math.min((old?.box ?? 0) + 1, REST_DAYS.length - 1);
            stats[point] = { at, box, due: at + (REST_DAYS[box] * 24 - 4) * HOUR_MS };
        }
    }
    saveJSON(POINT_STATS_KEY, stats);
}

function gradePoints(typed, answer, pointAt) {
    const results = [];
    for (let i = 0; i + 10 <= typed.length; i += 10) {
        const right = answer.slice(i, i + 10);
        let ok = false;
        for (let k = Math.max(0, i - MAX_SHIFT); k <= i + MAX_SHIFT; k++) ok ||= typed.startsWith(right, k);
        results.push([pointAt(i / 10), ok]);
    }
    return results;
}

function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [list[i], list[k]] = [list[k], list[i]];
    }
    return list;
}

function pickPoints(count) {
    const stats = loadJSON(POINT_STATS_KEY, {}), at = Date.now();
    const rank = s => !s ? 2 : !s.box ? 0 : s.due <= at ? 1 : 3;
    const order = shuffle([...DIEM.keys()]).sort((a, b) => {
        const x = stats[a], y = stats[b];
        return rank(x) - rank(y) || (x && y ? x.due - y.due : 0);
    });
    return shuffle(order.slice(0, count));
}

function pointLevel(stat) {
    return !stat ? "" : !stat.box ? "weak" : stat.box < 3 ? "learning" : "solid";
}
