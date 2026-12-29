import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js";
import { doc, getDoc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";

const better = (a, b, isBetter) => !a ? b : !b ? a : isBetter(b, a) ? b : a;
const mergeEach = (a = {}, b = {}, pick) =>
    Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, pick(a[k], b[k])]));
const RUNS_KEPT = 500;
const all = () => "";
const mergeRuns = ({ isBetter, recordOf = all, listOf = all }) => (a = [], b = []) => {
    const runs = [...new Map([...a, ...b].map(h => [h.at + (h.key ?? h.mode), h])).values()]
        .sort((p, q) => p.at.localeCompare(q.at));
    const records = new Map(), counts = new Map();
    for (const h of runs) records.set(recordOf(h), better(records.get(recordOf(h)), h, isBetter));
    const kept = new Set(records.values());
    for (const h of [...runs].reverse()) {
        const n = counts.get(listOf(h)) ?? 0;
        if (n < RUNS_KEPT) kept.add(h);
        counts.set(listOf(h), n + 1);
    }
    return runs.filter(h => kept.has(h));
};

const fewerMoves = (p, q) => p.moves < q.moves || (p.moves === q.moves && p.ms < q.ms);
const higherScore = (p, q) => p.score !== q.score ? p.score > q.score : p.level > q.level;
const moreCorrect = (p, q) => p.correct !== q.correct ? p.correct > q.correct
    : p.ms !== q.ms ? p.ms < q.ms : p.errors < q.errors;
const orderOf = h => h.order ?? "forward";

const MERGE = {
    "lat-the-best": (a, b) => mergeEach(a, b, (x, y) => better(x, y, fewerMoves)),
    "lat-the-history": mergeRuns({ isBetter: fewerMoves, recordOf: h => h.mode }),
    "ma-so-rain-best": (a, b) => mergeEach(a, b, (x, y) => Math.max(x || 0, y || 0)),
    "ma-so-rain-stats": (a, b) => mergeEach(a, b, (x = {}, y = {}) =>
        ({ ok: Math.max(x.ok || 0, y.ok || 0), miss: Math.max(x.miss || 0, y.miss || 0) })),
    "ma-so-rain-history": mergeRuns({ isBetter: higherScore }),
    "nho-pi-diem-history": mergeRuns({ isBetter: moreCorrect }),
    "on-diem-history": mergeRuns({ isBetter: moreCorrect, recordOf: h => h.total }),
    "so-ngau-nhien-history": mergeRuns({ isBetter: moreCorrect, recordOf: h => h.total }),
    "pi-diem-stats": (a, b) => mergeEach(a, b, (x, y) => better(x, y, (p, q) => p.at > q.at)),
    "thi-pi-history": mergeRuns({ isBetter: moreCorrect, recordOf: h => `${orderOf(h)}-${h.total}`, listOf: orderOf }),
};
const KEYS = Object.keys(MERGE);

let ref = null, timer = 0;

function snapshot() {
    return Object.fromEntries(KEYS.map(k => [k, loadJSON(k, null)]).filter(([, v]) => v != null));
}

async function flush() {
    clearTimeout(timer);
    timer = 0;
    if (!ref) return;
    try {
        await setDoc(ref, { ...snapshot(), updatedAt: serverTimestamp() });
    } catch (e) {
        console.error("Sync game progress failed", e);
    }
}

window.cloudSave = key => {
    if (!ref || !KEYS.includes(key)) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 8000);
};
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && timer) flush();
});

async function load(user) {
    const r = doc(db, "users", user.uid, "memory", "games");
    try {
        const cloud = (await getDoc(r)).data() ?? {};
        if (auth.currentUser !== user) return;
        let localChanged = false, cloudStale = false;
        for (const k of KEYS) {
            const local = loadJSON(k, null);
            if (local == null && cloud[k] == null) continue;
            const merged = MERGE[k](local ?? undefined, cloud[k]);
            const json = JSON.stringify(merged);
            if (json !== JSON.stringify(local)) { saveJSON(k, merged); localChanged = true; }
            if (json !== JSON.stringify(cloud[k])) cloudStale = true;
        }
        ref = r;
        if (localChanged) dispatchEvent(new Event("store-sync"));
        if (cloudStale) flush();
    } catch (e) {
        console.error("Load game progress failed", e);
    }
}

onAuthStateChanged(auth, user => {
    ref = null;
    if (user) load(user);
});
addEventListener("online", () => {
    if (auth.currentUser && !ref) load(auth.currentUser);
});
