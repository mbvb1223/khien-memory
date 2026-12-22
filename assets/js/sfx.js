// Synthesized sound effects (Web Audio), no audio files needed.
const SFX = (() => {
    const KEY = "sfx-muted";
    let ac = null, master = null, noise = null;
    let muted = loadJSON(KEY, false);

    function ensure() {
        if (!ac) {
            ac = new (window.AudioContext || window.webkitAudioContext)();
            master = ac.createGain();
            master.gain.value = .45;
            master.connect(ac.destination);
            noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
            const data = noise.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        if (ac.state === "suspended") ac.resume();
    }

    function tone({ type = "sine", from, to = from, dur = .2, vol = .3, delay = 0 }) {
        const t = ac.currentTime + delay;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(from, t);
        osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(.001, t + dur);
        osc.connect(gain).connect(master);
        osc.start(t);
        osc.stop(t + dur + .02);
    }

    function burst({ dur = .4, vol = .5, freq = 2000 }) {
        const t = ac.currentTime;
        const src = ac.createBufferSource();
        const filter = ac.createBiquadFilter();
        const gain = ac.createGain();
        src.buffer = noise;
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(freq, t);
        filter.frequency.exponentialRampToValueAtTime(60, t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(.001, t + dur);
        src.connect(filter).connect(gain).connect(master);
        src.start(t);
        src.stop(t + dur);
    }

    const sounds = {
        laser: () => tone({ type: "sawtooth", from: 1600, to: 160, dur: .14, vol: .09 }),
        boom: () => {
            burst({ dur: .5, vol: .55, freq: 2600 });
            tone({ from: 140, to: 40, dur: .35, vol: .35 });
        },
        crash: () => {
            burst({ dur: .8, vol: .7, freq: 900 });
            tone({ type: "square", from: 90, to: 30, dur: .5, vol: .18 });
        },
        wrong: () => {
            tone({ type: "square", from: 220, to: 200, dur: .08, vol: .08 });
            tone({ type: "square", from: 150, to: 130, dur: .16, vol: .08, delay: .08 });
        },
        combo: step => tone({ type: "triangle", from: 520 * 2 ** (step / 6), to: 1040 * 2 ** (step / 6), dur: .18, vol: .16 }),
        level: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: "triangle", from: f, dur: .28, vol: .16, delay: i * .08 })),
        flip: () => burst({ dur: .09, vol: .18, freq: 4000 }),
        match: step => [0, 4, 7].forEach((n, i) => tone({ type: "triangle", from: 523 * 2 ** ((n + Math.min(step, 8) * 2) / 12), dur: .22, vol: .13, delay: i * .06 })),
        ok: () => tone({ type: "sine", from: 880, to: 1320, dur: .09, vol: .12 }),
        beep: high => tone({ type: "square", from: high ? 1320 : 660, dur: high ? .3 : .12, vol: .07 }),
        key: () => tone({ type: "square", from: 900, to: 700, dur: .03, vol: .03 }),
        over: () => [392, 311, 262, 196].forEach((f, i) => tone({ type: "triangle", from: f, to: f * .97, dur: .35, vol: .14, delay: i * .16 })),
    };

    return {
        play(name, ...args) {
            if (muted) return;
            try {
                ensure();
                // Sounds scheduled while suspended would all fire at once on resume.
                if (ac.state === "running") sounds[name](...args);
            } catch {}
        },
        unlock() {
            if (!muted) try { ensure(); } catch {}
        },
        get muted() { return muted; },
        toggle() {
            muted = !muted;
            saveJSON(KEY, muted);
            if (!muted) this.unlock();
            return muted;
        },
    };
})();
