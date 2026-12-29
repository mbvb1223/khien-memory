const HISTORY_LIMIT = 10000;
const HISTORY_SHOWN = 10;

function saveRun(key, run) {
    const list = loadJSON(key, []);
    list.push({ at: new Date().toISOString(), ...run });
    saveJSON(key, list.slice(-HISTORY_LIMIT));
}

function runStamp(at) {
    const d = new Date(at);
    const p = n => String(n).padStart(2, "0");
    return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function mountHistory({ key, columns, onOpen, group, better, filter = () => true, title = () => "Lịch sử chơi" }) {
    const btn = document.createElement("button");
    btn.className = "modebtn icon";
    btn.textContent = "📜";
    btn.title = "Lịch sử chơi (L)";
    btn.setAttribute("aria-label", "Lịch sử chơi");
    document.querySelector(".tools").insertBefore(btn, document.getElementById("pause"));

    const box = document.createElement("div");
    box.className = "overlay";
    box.hidden = true;
    box.innerHTML =
        '<div class="panel wide"><h1></h1>' +
        '<div class="records" hidden><h2>🏆 Kỷ lục</h2><div class="runs"></div></div>' +
        `<h2 class="all" hidden>${HISTORY_SHOWN} lượt gần nhất</h2><div class="runs"></div>` +
        '<div class="actions"><button class="btn ghost">Đóng</button></div></div>';
    document.getElementById("stage").append(box);

    const heads = [{ head: "Lúc", cell: r => runStamp(r.at) }, ...columns];
    const fill = (host, runs, tops) => {
        host.innerHTML = runs.length
            ? `<table><thead><tr>${heads.map(c => `<th>${c.head}</th>`).join("")}</tr></thead><tbody></tbody></table>`
            : "<p class='empty'>Chưa có lượt chơi nào.</p>";
        for (const run of runs) {
            const tr = document.createElement("tr");
            if (tops?.has(run)) tr.className = "top";
            for (const c of heads) {
                const td = document.createElement("td");
                td.textContent = c.cell(run);
                tr.append(td);
            }
            host.querySelector("tbody").append(tr);
        }
    };
    const render = () => {
        box.querySelector("h1").textContent = title();
        const runs = loadJSON(key, []).filter(filter).reverse();
        const bests = new Map();
        if (better) for (const run of runs) {
            const g = group ? group(run) : "";
            if (!bests.has(g) || better(run, bests.get(g))) bests.set(g, run);
        }
        const tops = new Set(bests.values());
        box.querySelector(".records").hidden = !tops.size;
        box.querySelector("h2.all").hidden = !tops.size;
        fill(box.querySelector(".records .runs"), [...tops], null);
        fill(box.querySelectorAll(".runs")[1], runs.slice(0, HISTORY_SHOWN), tops);
    };
    const show = on => {
        if (on) {
            onOpen?.();
            render();
        }
        box.hidden = !on;
        btn.blur();
    };

    btn.onclick = () => show(box.hidden);
    box.querySelector(".btn").onclick = () => show(false);
    addEventListener("keydown", e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.tagName === "SELECT") return;
        if (box.hidden) return void ((e.key === "l" || e.key === "L") && show(true));
        if (/^(Escape|l|L)$/.test(e.key)) {
            e.stopImmediatePropagation();
            show(false);
        }
    }, true);
    addEventListener("store-sync", () => box.hidden || render());
}
