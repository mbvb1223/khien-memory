const VOICE_WORDS = {
    khong: 0, hong: 0, ko: 0, linh: 0,
    mot: 1, hai: 2, ba: 3, bon: 4, tu: 4,
    nam: 5, nay: 5, lam: 5, nham: 5, sau: 6, bay: 7, tam: 8, chin: 9, chinh: 9,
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

const STABLE_MS = 330, FLUSH_MS = 140, RESYNC_MS = 1500, HOLD_MS = 250;

function createVoiceInput({ onDigit, onCommit, gate, onText, maxBurst }) {
    let emitted = "", pending = "", timerId = 0;
    const arm = (fn, ms) => {
        clearTimeout(timerId);
        timerId = setTimeout(fn, ms);
    };
    const disarm = () => {
        clearTimeout(timerId);
        timerId = 0;
    };
    const sync = () => {
        disarm();
        emitted = pending;
    };
    const commit = () => {
        timerId = 0;
        const suffix = pending.slice(emitted.length);
        if (!suffix || suffix.length % 2) return;
        const where = gate();
        if (where === "drop") return sync();
        if (where === "hold") {
            onText("⏸ " + suffix);
            return arm(commit, HOLD_MS);
        }
        emitted = pending;
        if (suffix.length > maxBurst) return onText("↺ nói lại");
        for (const d of suffix) onDigit(d);
        onCommit();
    };
    return {
        push(e) {
            const rs = e.results, n = rs.length;
            if (!n) return;
            let digits = "";
            for (let i = 0; i < n; i++) digits += voiceDigits(rs[i][0].transcript);
            const final = rs[n - 1].isFinal;
            onText(rs[n - 1][0].transcript.trim());
            if (digits === pending && !final) return;
            pending = digits;
            disarm();
            if (!digits.startsWith(emitted)) {
                if (emitted.startsWith(digits)) return;
                emitted = digits;
                return onText("↺ nói lại");
            }
            const suffix = digits.slice(emitted.length);
            if (!suffix) return;
            if (suffix.length % 2) return arm(() => {
                sync();
                onText("↺ nghe thiếu, nói lại");
            }, RESYNC_MS);
            if (final) return commit();
            arm(commit, STABLE_MS);
        },
        flush() {
            if (timerId) arm(commit, FLUSH_MS);
        },
        settle() {
            sync();
            onText("");
        },
        reset() {
            disarm();
            emitted = pending = "";
        },
    };
}

function createVoice({ host, onDigit, gate, onText, onCommit = () => {}, maxBurst = 4 }) {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) return { supported: false, set() {}, toggle() {}, settle() {}, settling: () => false };

    let rec = null, listening = false, startedAt = 0, restarts = 0;
    const age = () => performance.now() - startedAt;
    const input = createVoiceInput({ onDigit, onCommit, gate, onText, maxBurst });

    const mic = document.createElement("button");
    mic.className = "key voice";
    mic.id = "voice";
    mic.textContent = "🎤";
    mic.title = "Nhập bằng giọng nói (V)";
    mic.setAttribute("aria-label", "Nhập bằng giọng nói");
    mic.setAttribute("aria-pressed", "false");
    mic.onclick = () => set(!listening);
    host.append(mic);

    function startRec() {
        startedAt = performance.now();
        input.reset();
        try {
            rec.start();
        } catch {
            set(false);
        }
    }

    function set(on) {
        if (on === listening) return;
        listening = on;
        mic.classList.toggle("on", on);
        mic.setAttribute("aria-pressed", String(on));
        mic.blur();
        if (!on) {
            rec.onresult = rec.onspeechend = rec.onend = rec.onerror = null;
            rec.abort();
            rec = null;
            input.reset();
            return onText("");
        }
        restarts = 0;
        rec = new Rec();
        rec.lang = "vi-VN";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = e => input.push(e);
        rec.onspeechend = () => input.flush();
        rec.onend = () => {
            if (!listening) return;
            restarts = age() < 400 ? restarts + 1 : 0;
            if (restarts > 5) return set(false);
            startRec();
        };
        rec.onerror = e => {
            if (e.error === "not-allowed" || e.error === "service-not-allowed") set(false);
        };
        startRec();
    }

    return {
        supported: true,
        set,
        toggle: () => set(!listening),
        settle() {
            input.settle();
            if (listening && age() > 800) rec.abort();
        },
        settling: () => listening && age() < 2000,
    };
}
