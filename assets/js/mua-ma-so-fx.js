// Rendering and visual effects for mua-ma-so.js. Reads its globals: ctx, W, H, GROUND, meteors, mode, level, state, target().
const bg = document.createElement("canvas");
const bgCtx = bg.getContext("2d");
const glowCache = {};
const HOT = ["255,214,120", "255,150,60", "255,96,64", "255,255,255"];
const RED = ["255,99,132", "255,160,90", "255,255,255"];
let fx = [], beams = [], floaters = [], shooting = [], nearStars = [];
let shakeT = 0, damageT = 0, flashT = 0, flashColor = "255,255,255", warpT = 0, muzzleT = 0;
let shieldHit = null, turretAngle = -Math.PI / 2;

function resetFx() {
    fx = [];
    beams = [];
    floaters = [];
    shieldHit = null;
    shakeT = damageT = flashT = warpT = muzzleT = 0;
}

function glow(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${color},1)`);
    grad.addColorStop(.25, `rgba(${color},.55)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return glowCache[color] = c;
}

function drawGlow(color, x, y, r, a = 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
}

function buildBackground(dpr) {
    bg.width = W * dpr;
    bg.height = H * dpr;
    const g = bgCtx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#03050f");
    sky.addColorStop(.55, "#0a0a29");
    sky.addColorStop(1, "#26103b");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    g.globalCompositeOperation = "lighter";
    for (const [x, y, r, c, a] of [[.18, .22, .6, "124,58,237", .2], [.88, .12, .5, "14,165,233", .16], [.62, .62, .7, "236,72,153", .1], [.08, .78, .45, "34,211,238", .08]]) {
        const grad = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * Math.max(W, H));
        grad.addColorStop(0, `rgba(${c},${a})`);
        grad.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, W, H);
    }
    g.globalCompositeOperation = "source-over";

    g.fillStyle = "#fff";
    for (let i = 0; i < W * H / 2200; i++) {
        g.globalAlpha = rand(.15, .6);
        const s = rand(.5, 1.4);
        g.fillRect(Math.random() * W, Math.random() * H * .9, s, s);
    }
    g.globalAlpha = 1;

    const city = g.createLinearGradient(0, H - GROUND, 0, H);
    city.addColorStop(0, "#161035");
    city.addColorStop(1, "#06040e");
    for (let x = -4; x < W;) {
        const bw = rand(16, 44), bh = rand(12, GROUND - 8);
        g.fillStyle = city;
        g.fillRect(x, H - bh, bw - 2, bh);
        g.fillStyle = "rgba(253,224,71,.5)";
        for (let wy = H - bh + 5; wy < H - 4; wy += 6)
            for (let wx = x + 4; wx < x + bw - 6; wx += 6)
                if (Math.random() < .2) g.fillRect(wx, wy, 2, 2);
        x += bw;
    }
    if (!nearStars.length)
        nearStars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: rand(.2, 1), t: rand(0, 6) }));
}

// Meteor look: irregular rock outline + craters, generated once per meteor.
function shapeRock(m) {
    m.verts = Array.from({ length: 11 }, () => rand(.78, 1.08));
    m.craters = Array.from({ length: 3 }, () => ({ a: rand(0, Math.PI * 2), d: rand(0, .55), r: rand(.12, .22) }));
    m.rot = rand(0, Math.PI * 2);
    m.spin = rand(-1.2, 1.2);
    m.seed = rand(0, 100);
    m.emit = 0;
}

const turretBase = () => ({ x: W / 2, y: H - 14 });
function turretTip() {
    const b = turretBase();
    return { x: b.x + Math.cos(turretAngle) * 30, y: b.y + Math.sin(turretAngle) * 30 };
}

function explosion(x, y, r, palette = HOT) {
    const k = reduced ? .3 : 1;
    const pick = () => palette[Math.random() * palette.length | 0];
    fx.push({ kind: "flash", x, y, size: r * 3.4, life: 1, decay: 5, color: palette[0] });
    fx.push({ kind: "ring", x, y, r: r * .6, vr: 400, life: 1, decay: 2.4, color: "34,211,238" });
    fx.push({ kind: "ring", x, y, r: r * .4, vr: 230, life: 1, decay: 2, color: palette[1] });
    for (let i = 0; i < 28 * k; i++) {
        const a = rand(0, Math.PI * 2), v = rand(220, 640);
        fx.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .9, grav: 300, life: 1, decay: rand(1.6, 2.6), color: pick() });
    }
    for (let i = 0; i < 9 * k; i++) {
        const a = rand(0, Math.PI * 2), v = rand(80, 260);
        fx.push({ kind: "chunk", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, grav: 520, rot: rand(0, 6), vrot: rand(-9, 9), size: rand(3, 7), life: 1, decay: rand(.8, 1.3) });
    }
    for (let i = 0; i < 6 * k; i++) {
        const a = rand(0, Math.PI * 2), v = rand(10, 50);
        fx.push({ kind: "smoke", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, size: rand(r * .6, r), life: 1, decay: rand(.7, 1.1) });
    }
    for (let i = 0; i < 14 * k; i++) {
        const a = rand(0, Math.PI * 2), v = rand(40, 170);
        fx.push({ kind: "ember", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .96, grav: 80, size: rand(2, 4), life: 1, decay: rand(.8, 1.5), color: pick() });
    }
}

function hitFx(m, gained, mult) {
    const x = m.x, y = m.y + m.rockDy;
    const tip = turretTip();
    beams.push({ x1: tip.x, y1: tip.y, x2: x, y2: y, life: 1 });
    muzzleT = 1;
    explosion(x, y, m.r);
    floaters.push({ text: "+" + gained, x, y: y - m.r - 8, life: 1, life0: 1, color: mult > 1 ? "#fbbf24" : "#f8fafc", size: 22 + mult * 2 });
}

function landFx(m) {
    const x = m.x, y = H - GROUND;
    shieldHit = { x, t: 1 };
    damageT = 1;
    shakeT = .45;
    explosion(x, y, m.r, RED);
}

function wrongFx() {
    shakeT = Math.max(shakeT, .22);
    damageT = Math.max(damageT, .35);
}

function levelUpFx() {
    warpT = 1.3;
    flashT = 1;
    flashColor = "34,211,238";
}

function comboFx(mult) {
    floaters.push({ text: `COMBO ×${mult}`, x: W / 2, y: H * .3, life: 1.4, life0: 1.4, color: "#fb923c", size: 34 });
}

function recordFx() {
    const k = reduced ? .3 : 1;
    for (let i = 0; i < 110 * k; i++)
        fx.push({ kind: "confetti", x: rand(0, W), y: rand(-H * .4, 0), vx: rand(-60, 60), vy: rand(80, 220), drag: .995, grav: 60, rot: rand(0, 6), vrot: rand(-10, 10), size: rand(5, 9), life: 3, decay: rand(.5, .8), css: `hsl(${rand(0, 360) | 0} 95% 62%)` });
}

function stepFx(dt) {
    const k = reduced ? .25 : 1;
    if (state === "play") for (const m of meteors) {
        m.rot += m.spin * dt;
        m.emit += dt * 45 * k;
        for (; m.emit >= 1; m.emit--)
            fx.push({ kind: "ember", x: m.x + rand(-.6, .6) * m.r, y: m.y + m.rockDy - rand(0, m.r * .6), vx: rand(-14, 14), vy: rand(-50, -15), size: rand(2, 4.5), life: 1, decay: rand(1.6, 2.6), color: HOT[Math.random() * 3 | 0] });
    }
    for (const p of fx) {
        if (p.drag) {
            const d = p.drag ** (dt * 60);
            p.vx *= d;
            p.vy *= d;
        }
        p.vy += (p.grav || 0) * dt;
        p.x += (p.vx || 0) * dt;
        p.y += (p.vy || 0) * dt;
        if (p.vrot) p.rot += p.vrot * dt;
        if (p.kind === "ring") p.r += p.vr * dt;
        if (p.kind === "smoke") p.size += 34 * dt;
        p.life -= p.decay * dt;
    }
    fx = fx.filter(p => p.life > 0);
    for (const b of beams) b.life -= 7 * dt;
    beams = beams.filter(b => b.life > 0);
    for (const f of floaters) {
        f.y -= 42 * dt;
        f.life -= 1.1 * dt;
    }
    floaters = floaters.filter(f => f.life > 0);

    const drift = (.012 + level * .004) * (1 + warpT * 10);
    for (const s of nearStars) {
        s.y += s.z * drift * dt;
        if (s.y > 1) { s.y -= 1; s.x = Math.random(); }
    }
    if (!reduced && Math.random() < dt * .15)
        shooting.push({ x: rand(.3, 1.1) * W, y: rand(0, .35) * H, vx: -rand(500, 800), vy: rand(180, 320), life: 1 });
    for (const s of shooting) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= 1.3 * dt;
    }
    shooting = shooting.filter(s => s.life > 0);

    const t = state === "play" ? target() : null;
    const b = turretBase();
    const aim = t ? Math.atan2(t.y + t.rockDy - b.y, t.x - b.x) : -Math.PI / 2;
    turretAngle += (aim - turretAngle) * Math.min(1, dt * 12);

    shakeT = Math.max(0, shakeT - dt);
    damageT = Math.max(0, damageT - dt * 1.6);
    flashT = Math.max(0, flashT - dt * 2.5);
    warpT = Math.max(0, warpT - dt);
    muzzleT = Math.max(0, muzzleT - dt * 8);
    if (shieldHit && (shieldHit.t -= dt * 1.4) <= 0) shieldHit = null;
}

function vignette(color, a) {
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    v.addColorStop(0, `rgba(${color},0)`);
    v.addColorStop(1, `rgba(${color},${a})`);
    ctx.fillStyle = v;
    ctx.fillRect(-30, -30, W + 60, H + 60);
}

function drawStars(now) {
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#e0f2fe";
    for (const s of nearStars) {
        const x = s.x * W, y = s.y * H;
        ctx.globalAlpha = (.3 + .7 * Math.abs(Math.sin(now * .8 + s.t))) * s.z;
        if (warpT > 0 && !reduced) {
            ctx.lineWidth = s.z * 1.6;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y - s.z * warpT * 90);
            ctx.stroke();
        } else {
            ctx.fillRect(x, y, s.z * 1.8, s.z * 1.8);
        }
    }
    for (const s of shooting) {
        const tail = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * .12, s.y - s.vy * .12);
        tail.addColorStop(0, `rgba(255,255,255,${s.life})`);
        tail.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = tail;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * .12, s.y - s.vy * .12);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

function drawMeteor(m, now) {
    const x = m.x, y = m.y + m.rockDy, r = m.r;

    ctx.globalCompositeOperation = "lighter";
    const len = r * 4.2 + Math.sin(now * 20 + m.seed) * r * .3;
    const tail = ctx.createLinearGradient(x, y, x, y - len);
    tail.addColorStop(0, "rgba(255,170,80,.55)");
    tail.addColorStop(.4, "rgba(255,90,40,.22)");
    tail.addColorStop(1, "rgba(255,60,30,0)");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x - r * .95, y);
    ctx.quadraticCurveTo(x - r * .4, y - len * .5, x, y - len);
    ctx.quadraticCurveTo(x + r * .4, y - len * .5, x + r * .95, y);
    ctx.closePath();
    ctx.fill();
    drawGlow("255,120,40", x, y, r * 2.6, .5 + Math.sin(now * 17 + m.seed) * .1);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(m.rot);
    ctx.beginPath();
    m.verts.forEach((k, i) => {
        const a = i / m.verts.length * Math.PI * 2;
        i ? ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k) : ctx.moveTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
    });
    ctx.closePath();
    const body = ctx.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r * 1.1);
    body.addColorStop(0, "#a08068");
    body.addColorStop(.55, "#4a3426");
    body.addColorStop(1, "#1d130d");
    ctx.fillStyle = body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(18,10,6,.45)";
    for (const c of m.craters) {
        ctx.beginPath();
        ctx.arc(Math.cos(c.a) * c.d * r, Math.sin(c.a) * c.d * r, c.r * r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(255,150,70,.75)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.globalCompositeOperation = "lighter";
    drawGlow("255,200,120", x, y + r * .55, r * 1.1, .45);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    if (mode === "num") {
        ctx.font = '800 27px "JetBrains Mono", ui-monospace, Consolas, monospace';
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(10,6,4,.85)";
        ctx.strokeText(m.label, x, y + 1);
        ctx.fillStyle = "#fff";
        ctx.fillText(m.label, x, y + 1);
    } else {
        const py = m.y + 12;
        ctx.beginPath();
        ctx.roundRect(x - m.pw / 2, py - 14, m.pw, 28, 9);
        ctx.fillStyle = "rgba(10,12,34,.86)";
        ctx.fill();
        const edge = ctx.createLinearGradient(x - m.pw / 2, 0, x + m.pw / 2, 0);
        edge.addColorStop(0, "#fb923c");
        edge.addColorStop(1, "#f43f5e");
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = "700 15px system-ui, sans-serif";
        ctx.fillStyle = "#fff";
        ctx.fillText(m.label, x, py + 1);
    }
}

function drawLock(m, now, danger) {
    const x0 = m.x - m.w / 2 - 10, x1 = m.x + m.w / 2 + 10;
    const y0 = m.y + m.top - 8, y1 = m.y + m.bottom + 8;
    const p = 3 * Math.sin(now * (danger ? 16 : 6));
    const L = 11;
    const color = danger ? "251,113,133" : "34,211,238";
    ctx.strokeStyle = `rgba(${color},.95)`;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
        const ax = cx - sx * p, ay = cy - sy * p;
        ctx.moveTo(ax, ay + sy * L);
        ctx.lineTo(ax, ay);
        ctx.lineTo(ax + sx * L, ay);
    }
    ctx.stroke();
    ctx.lineCap = "butt";
}

function drawShield(now) {
    const sy = H - GROUND;
    const hit = shieldHit ? shieldHit.t : 0;
    const color = hit ? "244,63,94" : "34,211,238";
    const band = ctx.createLinearGradient(0, sy - 28, 0, sy + 2);
    band.addColorStop(0, `rgba(${color},0)`);
    band.addColorStop(1, `rgba(${color},${.16 + hit * .4})`);
    ctx.fillStyle = band;
    ctx.fillRect(-30, sy - 28, W + 60, 30);

    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = `rgba(${color},${.5 + hit * .5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, sy);
    ctx.lineTo(W + 30, sy);
    ctx.stroke();
    const hx = (now * .22 % 1) * (W + 300) - 150;
    const shine = ctx.createLinearGradient(hx - 120, 0, hx + 120, 0);
    shine.addColorStop(0, "rgba(255,255,255,0)");
    shine.addColorStop(.5, "rgba(255,255,255,.8)");
    shine.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = shine;
    ctx.stroke();
    if (shieldHit) {
        const k = 1 - shieldHit.t;
        ctx.strokeStyle = `rgba(255,120,150,${shieldHit.t})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(shieldHit.x, sy, 10 + k * W * .45, 4 + k * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
}

function drawTurret(now, t) {
    const b = turretBase();
    const tip = turretTip();
    if (t) {
        ctx.save();
        ctx.setLineDash([4, 9]);
        ctx.lineDashOffset = -now * 40;
        ctx.strokeStyle = "rgba(34,211,238,.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(t.x, t.y + t.rockDy);
        ctx.stroke();
        ctx.restore();
    }
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(turretAngle + Math.PI / 2);
    const barrel = ctx.createLinearGradient(-5, 0, 5, 0);
    barrel.addColorStop(0, "#475569");
    barrel.addColorStop(.5, "#e2e8f0");
    barrel.addColorStop(1, "#334155");
    ctx.fillStyle = barrel;
    ctx.beginPath();
    ctx.roundRect(-4, -31, 8, 26, 2);
    ctx.fill();
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(-4, -31, 8, 3);
    ctx.restore();

    const dome = ctx.createLinearGradient(0, b.y - 16, 0, b.y);
    dome.addColorStop(0, "#64748b");
    dome.addColorStop(1, "#1e293b");
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 16, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(34,211,238,.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(b.x - 30, b.y, 60, 16, 4);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    drawGlow("34,211,238", b.x, b.y - 4, 6, .6 + .4 * Math.sin(now * 4));
    drawGlow("34,211,238", b.x, b.y + 4, 46, .25);
    if (muzzleT) drawGlow("190,250,255", tip.x, tip.y, 22, muzzleT);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
}

function drawParticles() {
    for (const p of fx) {
        const a = Math.min(1, p.life);
        if (p.kind === "smoke") {
            drawGlow("90,80,120", p.x, p.y, p.size, a * .45);
        } else if (p.kind === "chunk") {
            ctx.globalAlpha = a;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = "#5b4030";
            ctx.strokeStyle = "rgba(255,150,70,.8)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-p.size, -p.size * .4);
            ctx.lineTo(p.size * .2, -p.size);
            ctx.lineTo(p.size, p.size * .3);
            ctx.lineTo(-p.size * .3, p.size);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        } else if (p.kind === "confetti") {
            ctx.globalAlpha = a;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.css;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            ctx.restore();
        }
    }
    ctx.globalCompositeOperation = "lighter";
    for (const p of fx) {
        const a = Math.min(1, p.life);
        if (p.kind === "ember") drawGlow(p.color, p.x, p.y, p.size * 2.2, a);
        else if (p.kind === "flash") drawGlow(p.color, p.x, p.y, p.size * (1.3 - a * .3), a);
        else if (p.kind === "spark") {
            ctx.globalAlpha = a;
            ctx.strokeStyle = `rgb(${p.color})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(p.x - p.vx * .035, p.y - p.vy * .035);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
        } else if (p.kind === "ring") {
            ctx.globalAlpha = a * .85;
            ctx.strokeStyle = `rgb(${p.color})`;
            ctx.lineWidth = 1 + 3 * a;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    for (const b of beams) {
        ctx.globalAlpha = b.life;
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(34,211,238,.45)";
        ctx.lineWidth = 12 * b.life;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.strokeStyle = "#ecfeff";
        ctx.lineWidth = 3.5 * b.life;
        ctx.stroke();
        ctx.lineCap = "butt";
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
}

function drawFloaters() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const f of floaters) {
        const t = f.life0 - f.life;
        const scale = t < .12 ? .5 + t / .12 * .7 : t < .24 ? 1.2 - (t - .12) / .12 * .2 : 1;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.min(1, f.life * 1.5);
        ctx.font = `900 ${f.size}px system-ui, sans-serif`;
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(5,8,22,.8)";
        ctx.strokeText(f.text, 0, 0);
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
    }
}

function renderFrame(now) {
    ctx.save();
    if (shakeT > 0 && !reduced) {
        const s = 18 * shakeT;
        ctx.translate(rand(-s, s), rand(-s, s));
    }
    ctx.fillStyle = "#03050f";
    ctx.fillRect(-30, -30, W + 60, H + 60);
    ctx.drawImage(bg, 0, 0, W, H);
    drawStars(now);

    const t = state === "play" ? target() : null;
    for (const m of meteors) drawMeteor(m, now);
    const danger = t && t.y + t.bottom > (H - GROUND) - H * .22;
    if (t) drawLock(t, now, danger);
    drawShield(now);
    drawTurret(now, t);
    drawParticles();
    drawFloaters();

    vignette("0,0,0", .5);
    if (danger) vignette("244,63,94", .14 + .1 * Math.sin(now * 10));
    if (damageT) vignette("244,63,94", .6 * damageT);
    if (flashT) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(${flashColor},${flashT * .3})`;
        ctx.fillRect(-30, -30, W + 60, H + 60);
        ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
}
