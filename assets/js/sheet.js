const CONFIRM_MS = 3000;
const MIN_LINES = 3, MAX_LINES = 5;

const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2, "0");
const now = () => performance.now();
const minSec = ms => `${Math.floor(ms / 60000)}:${pad2(Math.floor(ms / 1000) % 60)}`;
const overlayOpen = () => [...document.querySelectorAll(".overlay")].some(el => !el.hidden);

function createClock(format = minSec) {
    let elapsed = 0, since = 0, resume = false;
    const spent = () => elapsed + (since ? now() - since : 0);
    const show = () => {
        const text = format(spent());
        if ($("time").textContent !== text) $("time").textContent = text;
    };
    const clock = {
        spent,
        start() {
            if (!since) since = now();
        },
        pause() {
            elapsed = spent();
            since = 0;
            resume = false;
            show();
        },
        set(ms) {
            elapsed = ms;
            since = 0;
            resume = false;
            show();
        },
    };
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            const running = !!since;
            clock.pause();
            resume = running;
        } else if (resume) clock.start();
    });
    setInterval(show, 200);
    return clock;
}

function createSheet({ limit, canType, canSubmit, onInput = () => {}, onSubmit, confirmShort = () => false }) {
    let typed = "", label = "Hoàn thành", confirmTimer = 0, heardAt = 0;

    const addPair = text => {
        const el = document.createElement("span");
        el.textContent = text;
        $("digits").insertBefore(el, $("caret"));
    };
    const refresh = () => {
        $("digits").classList.toggle("odd", typed.length % 2 === 1);
        $("digits").classList.toggle("full", typed.length >= limit());
        $("sheet").scrollTop = $("sheet").scrollHeight;
    };
    const press = key => {
        key.classList.remove("press");
        void key.offsetWidth;
        key.classList.add("press");
    };
    const disarm = () => {
        clearTimeout(confirmTimer);
        confirmTimer = 0;
        submitKey.textContent = label;
        submitKey.classList.remove("armed");
    };
    const makeKey = (text, cls, onPress) => {
        const btn = document.createElement("button");
        btn.className = "key" + cls;
        btn.textContent = text;
        btn.onclick = () => {
            btn.blur();
            onPress();
        };
        $("keys").append(btn);
        return btn;
    };

    function type(d) {
        if (!canType() || typed.length >= limit()) return;
        disarm();
        typed += d;
        if (typed.length % 2) addPair(d);
        else $("caret").previousElementSibling.textContent += d;
        press(keys[d]);
        SFX.play("key");
        refresh();
        onInput(typed);
    }

    function erase() {
        if (!canType() || !typed) return;
        disarm();
        const pair = $("caret").previousElementSibling;
        typed = typed.slice(0, -1);
        if (typed.length % 2) pair.textContent = pair.textContent.slice(0, -1);
        else pair.remove();
        press(del);
        refresh();
        onInput(typed);
    }

    function submit() {
        if (!canSubmit(typed)) return;
        if (confirmShort() && typed.length < limit() && !confirmTimer) {
            submitKey.textContent = "Nhấn lần nữa";
            submitKey.classList.add("armed");
            confirmTimer = setTimeout(disarm, CONFIRM_MS);
            return;
        }
        disarm();
        onSubmit(typed);
    }

    const keys = {};
    for (const d of "1234567890") keys[d] = makeKey(d, "", () => type(d));
    const del = makeKey("⌫", " del", erase);
    del.setAttribute("aria-label", "Xóa");
    const submitKey = makeKey(label, " submit", submit);

    const voice = createVoice({
        host: $("keys"),
        onDigit: type,
        onCommit: () => voice.settle(),
        gate: () => canType() && !overlayOpen() ? "play" : "drop",
        onText: text => {
            if (!text.startsWith("↺")) return;
            $("heard").textContent = text;
            $("heard").hidden = false;
            clearTimeout(heardAt);
            heardAt = setTimeout(() => ($("heard").hidden = true), 2500);
        },
        maxBurst: Infinity,
    });
    $("keys").classList.toggle("voiced", voice.supported);

    $("mute").textContent = SFX.muted ? "🔇" : "🔊";
    $("mute").onclick = () => {
        $("mute").textContent = SFX.toggle() ? "🔇" : "🔊";
        $("mute").blur();
    };

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && !voice.settling()) voice.set(false);
    });
    addEventListener("keydown", e => {
        if (e.ctrlKey || e.metaKey || e.altKey || overlayOpen() || e.target.tagName === "SELECT") return;
        if (/^\d$/.test(e.key) && !e.repeat) {
            e.preventDefault();
            document.activeElement.blur();
            type(e.key);
        } else if (e.key === "Backspace") {
            e.preventDefault();
            erase();
        } else if (/^v$/i.test(e.key) && !e.repeat) {
            if (canType()) voice.toggle();
        } else if (e.key === "Enter" && !e.repeat && document.activeElement === document.body) {
            e.preventDefault();
            submit();
        }
    });

    new ResizeObserver(() => {
        const row = parseFloat(getComputedStyle($("sheet")).getPropertyValue("--row"));
        const lines = Math.floor(($("stage").clientHeight - 16) / row);
        $("sheet").style.setProperty("--lines", Math.min(MAX_LINES, Math.max(MIN_LINES, lines)));
        $("sheet").scrollTop = $("sheet").scrollHeight;
    }).observe($("stage"));

    return {
        voice,
        submit,
        set(text) {
            typed = text;
            document.body.classList.remove("finished");
            for (const el of $("digits").querySelectorAll("span")) el.remove();
            for (let i = 0; i < text.length; i += 2) addPair(text.slice(i, i + 2));
            refresh();
            disarm();
        },
        relabel(text) {
            label = text;
            disarm();
        },
    };
}

function digitPairs(digits, other) {
    const pairs = [];
    for (let i = 0; i < digits.length; i += 2) {
        const pair = document.createElement("b");
        for (let k = i; k < Math.min(i + 2, digits.length); k++) {
            const el = document.createElement("i");
            el.textContent = digits[k];
            if (k < other.length && digits[k] !== other[k]) el.className = "diff";
            pair.append(el);
        }
        pairs.push(pair);
    }
    return pairs;
}

function digitLine(label, digits, other) {
    const line = document.createElement("p"), tag = document.createElement("span");
    tag.textContent = label;
    line.append(tag, ...digitPairs(digits, other));
    return line;
}

function compareLines(typed, answer) {
    const box = document.createElement("div"), legend = document.createElement("small");
    box.className = "compare";
    legend.textContent = "Trên: bạn gõ · Dưới: đáp án";
    box.append(legend);
    for (let i = 0; i < answer.length; i += 10) {
        const mine = typed.slice(i, i + 10), right = answer.slice(i, i + 10);
        const group = document.createElement("div");
        for (const [name, digits, other] of [["mine", mine, right], ["right", right, mine]]) {
            if (!digits) continue;
            const line = document.createElement("p");
            line.className = name;
            line.append(...digitPairs(digits, other));
            group.append(line);
        }
        box.append(group);
    }
    return box;
}

function reviewRow(title, mine, right) {
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("small");
    name.textContent = title;
    row.append(name);
    if (mine) row.append(digitLine("Bạn gõ", mine, right));
    row.append(digitLine("Đáp án", right, mine));
    return row;
}

function showResult({ correct, total, ms, errors, isRecord, rows }) {
    const perfect = correct === total;
    $("d-icon").textContent = perfect ? "🌟" : "🏁";
    $("d-title").textContent = perfect ? "Hoàn hảo!" : "Kết quả";
    $("d-correct").textContent = `${correct}/${total}`;
    $("d-time").textContent = minSec(ms);
    $("d-errors").textContent = errors;
    $("d-record").hidden = !isRecord;
    $("d-review").replaceChildren(...rows);
    document.body.classList.add("finished");
    $("done").hidden = false;
    $("done").scrollTop = 0;
    $("again").focus({ preventScroll: true });
    SFX.play(isRecord || perfect ? "record" : "level");
}

const betterRun = (a, b) => a.correct !== b.correct ? a.correct > b.correct : a.ms < b.ms;
const isNewRecord = (run, past) => past.length > 0 && past.every(h => betterRun(run, h));
const RUN_COLUMNS = [
    { head: "Đúng", cell: h => `${h.correct}/${h.total}` },
    { head: "Thời gian", cell: h => minSec(h.ms) },
    { head: "Sai", cell: h => h.errors },
];
