const CONFIRM_MS = 3000;
const MIN_FONT = 12;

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

function createSheet({ limit, canType, canSubmit, onInput = () => {}, onSubmit, confirmShort = () => false, fitAll = false }) {
    let typed = "", label = "Hoàn thành", confirmTimer = 0, heardAt = 0;

    const addPair = text => {
        const el = document.createElement("span");
        el.textContent = text;
        $("digits").insertBefore(el, $("caret"));
    };
    const shrink = () => {
        const box = $("sheet"), digits = $("digits");
        let size = parseFloat(getComputedStyle(digits).fontSize);
        while (fitAll && size > MIN_FONT && box.scrollHeight > box.clientHeight) digits.style.fontSize = `${size = Math.max(MIN_FONT, size - 1)}px`;
        box.scrollTop = box.scrollHeight;
    };
    const refit = () => {
        $("digits").style.fontSize = "";
        shrink();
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
        shrink();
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
        refit();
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

    if (fitAll) new ResizeObserver(refit).observe($("sheet"));

    return {
        voice,
        submit,
        set(text) {
            typed = text;
            document.body.classList.remove("finished");
            for (const el of $("digits").querySelectorAll("span")) el.remove();
            for (let i = 0; i < text.length; i += 2) addPair(text.slice(i, i + 2));
            refit();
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

function typedRow(typed, answer) {
    const row = document.createElement("div"), name = document.createElement("small"), all = document.createElement("p");
    row.className = "row";
    name.textContent = `Tất cả ${typed.length} số bạn đã gõ`;
    all.className = "all";
    all.append(...digitPairs(typed, answer));
    row.append(name, all);
    return row;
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
