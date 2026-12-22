// Syncs game progress to Firestore for the signed-in user; localStorage stays the offline cache.
// Loaded as a module, so under file:// it just fails and the games keep working locally.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js";
import { doc, getDoc, getFirestore, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";

const app = initializeApp({
    apiKey: "AIzaSyA2GpFBQlDgbE6iOHHcVdqp_j_qeR2-pfg",
    authDomain: "auth.khien.io.vn",
    projectId: "flashcards-6f2ca",
    storageBucket: "flashcards-6f2ca.firebasestorage.app",
    messagingSenderId: "1031702403413",
    appId: "1:1031702403413:web:0d68d29293d4bb7a5a37dc",
});
const auth = getAuth(app), db = getFirestore(app, "flashcards");

const better = (a, b, isBetter) => !a ? b : !b ? a : isBetter(b, a) ? b : a;
const mergeEach = (a = {}, b = {}, pick) =>
    Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, pick(a[k], b[k])]));

// Only progress is synced; settings and mute stay per device.
// Merges must be idempotent: local and cloud are merged on every sign-in.
const MERGE = {
    "lat-the-best": (a, b) => mergeEach(a, b, (x, y) =>
        better(x, y, (p, q) => p.moves < q.moves || (p.moves === q.moves && p.ms < q.ms))),
    "ma-so-rain-best": (a, b) => mergeEach(a, b, (x, y) => Math.max(x || 0, y || 0)),
    // Per-device counts can't be told apart, so take the larger tally rather than double-count.
    "ma-so-rain-stats": (a, b) => mergeEach(a, b, (x = {}, y = {}) =>
        ({ ok: Math.max(x.ok || 0, y.ok || 0), miss: Math.max(x.miss || 0, y.miss || 0) })),
    "nho-pi-diem-history": (a = [], b = []) =>
        [...new Map([...a, ...b].map(h => [h.at + h.key, h])).values()]
            .sort((p, q) => p.at.localeCompare(q.at)).slice(-500),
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
    timer = setTimeout(flush, 1000);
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
