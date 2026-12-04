/* Synthesised sound effects. The AudioContext is created on the first gesture. */

const arpeggio = (notes, type, duration, volume, gap) => notes.map((f, i) => [f, type, duration, volume, i * gap]);

/* [frequency, wave, duration, volume, delay] */
const EFFECTS = {
    launch: arpeggio([220, 277, 330, 440, 554], 'square', 0.09, 0.14, 0.055),
    milestone: [[660, 'square', 0.07, 0.12], [880, 'square', 0.07, 0.1, 0.08], [1100, 'square', 0.1, 0.13, 0.16]],
    boom: [[120, 'sawtooth', 0.3, 0.2], [80, 'square', 0.25, 0.15, 0.05]],
    elite: [[200, 'sawtooth', 0.08, 0.13], [150, 'sawtooth', 0.1, 0.13, 0.09]],
    bullet: [[280, 'sawtooth', 0.04, 0.07]],
    shieldUp: [[440, 'sine', 0.05, 0.1], [660, 'sine', 0.05, 0.1, 0.06]],
    shieldHit: [[300, 'square', 0.15, 0.2], [200, 'sawtooth', 0.1, 0.15, 0.05]],
    spikes: [[880, 'square', 0.04, 0.12], [1200, 'square', 0.04, 0.12, 0.05], [1600, 'sine', 0.06, 0.1, 0.1]],
    bombPickup: arpeggio([330, 440, 550, 660], 'square', 0.06, 0.1, 0.04),
    bombUse: [[100, 'sawtooth', 0.4, 0.25], [60, 'square', 0.35, 0.2, 0.05]],
    die: [[80, 'square', 0.12, 0.18, 0.06]]
};

export function createAudio({ enabled = true } = {}) {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    let context = null;
    let on = enabled;
    let thruster = [];
    let wantThruster = false;

    function unlock() {
        if (!on || !Context) return;
        try {
            context ||= new Context({ latencyHint: 'interactive' });
            if (context.state !== 'running') context.resume().catch(() => {});
            syncThruster();
        } catch {
            context = null;
        }
    }

    function voice(type, frequency, volume, start) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(volume, start);
        oscillator.connect(gain).connect(context.destination);
        return { oscillator, gain };
    }

    function tone([frequency, type, duration, volume, delay = 0]) {
        const start = context.currentTime + delay;
        const { oscillator, gain } = voice(type, frequency, volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.01);
    }

    function dive() {
        const start = context.currentTime;
        const { oscillator, gain } = voice('sawtooth', 500, 0.22, start);
        oscillator.frequency.exponentialRampToValueAtTime(50, start + 0.6);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
        oscillator.start(start);
        oscillator.stop(start + 0.67);
    }

    function play(name) {
        if (!on || !context) return;
        if (name === 'die') dive();
        EFFECTS[name]?.forEach(tone);
    }

    function syncThruster() {
        const needed = on && wantThruster && context;
        if (needed && thruster.length === 0) {
            const now = context.currentTime;
            thruster = [[55, 'sawtooth', 0.1], [85, 'square', 0.06], [115, 'square', 0.05]].map(([frequency, type, volume], i) => {
                const { oscillator, gain } = voice(type, frequency, volume, now);
                const lfo = context.createOscillator();
                const depth = context.createGain();
                lfo.frequency.setValueAtTime(4 + i * 2, now);
                depth.gain.setValueAtTime(3 + i, now);
                lfo.connect(depth).connect(oscillator.frequency);
                lfo.start();
                oscillator.start();
                return { oscillator, gain, lfo };
            });
        } else if (!needed && thruster.length) {
            const end = context.currentTime + 0.2;
            for (const { oscillator, gain, lfo } of thruster) {
                gain.gain.exponentialRampToValueAtTime(0.0001, end);
                oscillator.stop(end + 0.02);
                lfo.stop(end + 0.02);
            }
            thruster = [];
        }
    }

    return {
        unlock,
        play,
        setThruster(active) {
            wantThruster = active;
            syncThruster();
        },
        setEnabled(value) {
            on = value;
            if (on) unlock();
            else syncThruster();
        },
        suspend() {
            context?.suspend().catch(() => {});
        },
        resume() {
            if (on) context?.resume().catch(() => {});
        }
    };
}
