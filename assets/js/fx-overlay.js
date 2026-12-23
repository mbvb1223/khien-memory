function createFxOverlay(canvas) {
    const ctx = canvas.getContext("2d");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const glowCache = {};
    let W = 0, H = 0, particles = [], floaters = [], dirty = true;

    function glow(color) {
        if (glowCache[color]) return glowCache[color];
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        const g = c.getContext("2d");
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, `rgba(${color},1)`);
        grad.addColorStop(.3, `rgba(${color},.5)`);
        grad.addColorStop(1, `rgba(${color},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        return glowCache[color] = c;
    }

    return {
        get size() { return { W, H }; },
        resize() {
            const dpr = Math.min(2, devicePixelRatio || 1);
            W = canvas.clientWidth;
            H = canvas.clientHeight;
            canvas.width = W * dpr;
            canvas.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            dirty = true;
        },
        at(el) {
            const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
            return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, w: r.width, h: r.height };
        },
        burst(x, y, size, colors = ["103,232,249", "167,139,250", "134,239,172", "255,255,255"]) {
            particles.push({ kind: "ring", x, y, r: size * .3, life: 1, color: colors[0] });
            particles.push({ kind: "glow", x, y, size, life: 1, color: colors[0] });
            for (let i = 0; i < (reduced ? 6 : 22); i++) {
                const a = rnd(0, Math.PI * 2), v = rnd(120, 380);
                particles.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: rnd(1.4, 2.4), size: rnd(2, 4), color: colors[i % colors.length] });
            }
        },
        floater(text, x, y, color = "#fbbf24", glowColor = "#fb923c", size = 26) {
            floaters.push({ text, x, y, color, glowColor, size, life: 1.3, life0: 1.3 });
        },
        confetti() {
            for (let i = 0; i < (reduced ? 30 : 120); i++)
                particles.push({ kind: "confetti", x: rnd(0, W), y: rnd(-H * .5, 0), vx: rnd(-50, 50), vy: rnd(90, 220), rot: rnd(0, 6), vrot: rnd(-9, 9), size: rnd(5, 9), life: 3, decay: rnd(.45, .7), css: `hsl(${rnd(0, 360) | 0} 95% 62%)` });
        },
        step(dt) {
            for (const p of particles) {
                if (p.kind === "spark") {
                    p.vx *= .93 ** (dt * 60);
                    p.vy = p.vy * .93 ** (dt * 60) + 200 * dt;
                }
                if (p.kind === "confetti") {
                    p.vy += 40 * dt;
                    p.rot += p.vrot * dt;
                }
                if (p.vx !== undefined) {
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                }
                if (p.kind === "ring") p.r += 260 * dt;
                p.life -= (p.decay || 2.4) * dt;
            }
            particles = particles.filter(p => p.life > 0);
            for (const f of floaters) {
                f.y -= 40 * dt;
                f.life -= dt;
            }
            floaters = floaters.filter(f => f.life > 0);
        },
        draw() {
            if (!particles.length && !floaters.length && !dirty) return;
            dirty = particles.length > 0 || floaters.length > 0;
            ctx.clearRect(0, 0, W, H);
            for (const p of particles) {
                if (p.kind !== "confetti") continue;
                ctx.globalAlpha = Math.min(1, p.life);
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.css;
                ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
                ctx.restore();
            }
            ctx.globalCompositeOperation = "lighter";
            for (const p of particles) {
                const a = Math.min(1, p.life);
                ctx.globalAlpha = a;
                if (p.kind === "spark") ctx.drawImage(glow(p.color), p.x - p.size * 2, p.y - p.size * 2, p.size * 4, p.size * 4);
                else if (p.kind === "glow") ctx.drawImage(glow(p.color), p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
                else if (p.kind === "ring") {
                    ctx.strokeStyle = `rgb(${p.color})`;
                    ctx.lineWidth = 1 + 3 * a;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
            ctx.globalCompositeOperation = "source-over";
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
                ctx.strokeStyle = "rgba(5,8,22,.85)";
                ctx.strokeText(f.text, 0, 0);
                ctx.shadowColor = f.glowColor;
                ctx.shadowBlur = 14;
                ctx.fillStyle = f.color;
                ctx.fillText(f.text, 0, 0);
                ctx.restore();
            }
            ctx.globalAlpha = 1;
        },
    };
}
