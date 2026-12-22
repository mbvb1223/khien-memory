// Synthesized sound effects (Web Audio), no audio files needed.
const SFX = (() => {
    const KEY = "sfx-muted";
    let ac = null, master = null, reverb = null, noise = null;
    let muted = loadJSON(KEY, false);

    const midi = n => 440 * 2 ** ((n - 69) / 12);

    function impulse(seconds, decay) {
        const len = ac.sampleRate * seconds;
        const buf = ac.createBuffer(2, len, ac.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const d = buf.getChannelData(ch);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
        }
        return buf;
    }

    function ensure() {
        if (!ac) {
            // iOS: play through the ringer/silent switch like a media app.
            if (navigator.audioSession) navigator.audioSession.type = "playback";
            ac = new (window.AudioContext || window.webkitAudioContext)();
            const comp = ac.createDynamicsCompressor();
            comp.threshold.value = -14;
            comp.ratio.value = 4;
            comp.connect(ac.destination);
            master = ac.createGain();
            master.gain.value = .55;
            master.connect(comp);
            reverb = ac.createConvolver();
            reverb.buffer = impulse(2.4, 3);
            const wet = ac.createGain();
            wet.gain.value = .5;
            reverb.connect(wet).connect(master);
            noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
            const data = noise.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        // iOS leaves the context "interrupted" after a call or app switch, not just "suspended".
        if (ac.state !== "running") ac.resume();
    }

    // Route a node to the dry bus (with stereo pan) and a reverb send.
    function out(node, { pan = 0, wet = .15 }) {
        const p = ac.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        node.connect(p).connect(master);
        if (wet) {
            const send = ac.createGain();
            send.gain.value = wet;
            p.connect(send).connect(reverb);
        }
    }

    function tone({ type = "sine", from, to = from, dur = .2, vol = .3, delay = 0, attack = .005, at, filter, detune = 0, ...route }) {
        const t = at ?? ac.currentTime + delay;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.detune.value = detune;
        osc.frequency.setValueAtTime(from, t);
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        gain.gain.setValueAtTime(.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + attack);
        gain.gain.exponentialRampToValueAtTime(.0001, t + dur);
        let node = osc;
        if (filter) {
            const f = ac.createBiquadFilter();
            f.type = "lowpass";
            f.frequency.value = filter;
            node = node.connect(f);
        }
        node.connect(gain);
        out(gain, route);
        osc.start(t);
        osc.stop(t + dur + .05);
    }

    function hiss({ dur = .4, vol = .5, type = "lowpass", from = 2000, to = 60, q = 1, delay = 0, at, ...route }) {
        const t = at ?? ac.currentTime + delay;
        const src = ac.createBufferSource();
        const filter = ac.createBiquadFilter();
        const gain = ac.createGain();
        src.buffer = noise;
        filter.type = type;
        filter.Q.value = q;
        filter.frequency.setValueAtTime(from, t);
        filter.frequency.exponentialRampToValueAtTime(to, t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(.0001, t + dur);
        src.connect(filter).connect(gain);
        out(gain, route);
        src.start(t, Math.random());
        src.stop(t + dur);
    }

    // A minor pentatonic, climbing with each consecutive hit.
    const PENTA = [69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];

    const sounds = {
        laser: (pan = 0) => {
            tone({ type: "sawtooth", from: 1900, to: 240, dur: .17, vol: .07, pan, wet: .2 });
            tone({ type: "square", from: 1910, to: 250, dur: .15, vol: .035, detune: 18, pan, wet: 0 });
            hiss({ dur: .04, vol: .2, type: "highpass", from: 6000, to: 3000, pan, wet: 0 });
        },
        boom: (pan = 0) => {
            hiss({ dur: .8, vol: .55, from: 3500, to: 70, pan, wet: .35 });
            tone({ from: 170, to: 34, dur: .5, vol: .55, pan: pan * .5, wet: 0 });
            tone({ type: "triangle", from: 95, to: 40, dur: .35, vol: .2, pan, wet: .2 });
            hiss({ dur: .3, vol: .12, type: "bandpass", from: 1800, to: 900, q: 2, delay: .06, pan: -pan, wet: .3 });
        },
        hit: (streak = 1, pan = 0) => {
            const n = PENTA[Math.min(streak - 1, PENTA.length - 1)];
            tone({ type: "triangle", from: midi(n), dur: .45, vol: .14, pan, wet: .5 });
            tone({ from: midi(n + 12), dur: .3, vol: .05, pan, wet: .5 });
        },
        crash: (pan = 0) => {
            hiss({ dur: 1.2, vol: .8, from: 1400, to: 40, pan, wet: .5 });
            tone({ from: 80, to: 24, dur: 1, vol: .7, wet: 0 });
            tone({ type: "sawtooth", from: 233, dur: .7, vol: .05, filter: 900, attack: .02, wet: .7 });
            tone({ type: "sawtooth", from: 247, dur: .7, vol: .05, filter: 900, attack: .02, wet: .7 });
        },
        heart: () => {
            tone({ from: 70, to: 45, dur: .14, vol: .5, wet: .1 });
            tone({ from: 62, to: 40, dur: .18, vol: .38, delay: .17, wet: .1 });
        },
        wrong: () => {
            tone({ type: "square", from: 190, to: 170, dur: .1, vol: .07, filter: 1400 });
            tone({ type: "square", from: 127, to: 115, dur: .22, vol: .07, filter: 1400, delay: .09 });
        },
        combo: step => [0, 4, 7, 12].forEach((n, i) => tone({ type: "triangle", from: midi(76 + Math.min(step, 5) * 2 + n), dur: .3, vol: .09, delay: i * .045, pan: -.6 + i * .4, wet: .55 })),
        level: () => {
            hiss({ dur: 1, vol: .25, type: "bandpass", from: 200, to: 5000, q: 1.5, wet: .4 });
            [60, 64, 67, 72].forEach((n, i) => tone({ type: "triangle", from: midi(n + 12), dur: .5, vol: .12, delay: i * .09, wet: .5 }));
            for (const n of [60, 64, 67, 72])
                tone({ type: "sawtooth", from: midi(n), dur: 1.4, vol: .035, attack: .08, filter: 2200, delay: .36, wet: .7 });
        },
        record: () => [67, 72, 76, 79, 84].forEach((n, i) => tone({ type: "triangle", from: midi(n), dur: .6, vol: .12, delay: i * .11, wet: .6, pan: -.5 + i * .25 })),
        flip: () => hiss({ dur: .09, vol: .18, from: 4000, wet: .05 }),
        match: step => [0, 4, 7].forEach((n, i) => tone({ type: "triangle", from: 523 * 2 ** ((n + Math.min(step, 8) * 2) / 12), dur: .22, vol: .13, delay: i * .06, wet: .3 })),
        ok: () => tone({ type: "sine", from: 880, to: 1320, dur: .09, vol: .12, wet: .2 }),
        beep: high => tone({ type: "square", from: high ? 1320 : 660, dur: high ? .3 : .12, vol: .07, wet: .2 }),
        key: () => tone({ type: "square", from: 900, to: 700, dur: .03, vol: .03, wet: 0 }),
        over: () => {
            [69, 65, 62, 57].forEach((n, i) => tone({ type: "triangle", from: midi(n), to: midi(n) * .98, dur: .6, vol: .13, delay: i * .22, wet: .7 }));
            for (const n of [45, 52, 57])
                tone({ type: "sawtooth", from: midi(n), dur: 2.2, vol: .04, attack: .3, filter: 700, delay: .7, wet: .8 });
        },
    };

    // Audio may only start inside a trusted gesture; touch pointerdown doesn't count, touchend/click do.
    // The empty touchstart listener also makes :active styles work on iOS.
    let gestureAt = -1e9;
    const unlock = () => {
        gestureAt = performance.now();
        if (!muted) try { ensure(); } catch {}
    };
    for (const ev of ["pointerup", "touchend", "click", "keydown"]) addEventListener(ev, unlock, { passive: true });
    addEventListener("touchstart", () => {}, { passive: true });

    return {
        play(name, ...args) {
            if (muted) return;
            try {
                ensure();
                if (ac.state === "running") sounds[name](...args);
                // resume() is async: play the sound of the tap that is unlocking audio once it's ready, but
                // don't queue sounds from long before a gesture, or they'd all fire at once on resume.
                else if (performance.now() - gestureAt < 1000) ac.resume().then(() => sounds[name](...args)).catch(() => {});
            } catch {}
        },
        unlock,
        get muted() { return muted; },
        toggle() {
            muted = !muted;
            saveJSON(KEY, muted);
            if (!muted) this.unlock();
            return muted;
        },
    };
})();
