// The drum kits, synthesized in Web Audio: no General MIDI drum samples ship
// with the extension, so each drum is a small recipe of a pitch-swept tone
// and/or filtered noise with an envelope. Every kit plays the same note names
// (DRUM_NOTES in score.mjs), so the score format does not change with the kit.
// A kit offers the same play() and stop() as a soundfont-player instrument, so
// playback treats it like one.

// tone: oscillator sweeping from..to Hz; noise: white noise through a filter.
// length in seconds, level relative to the note's gain; attack (seconds,
// optional) fades the sound in instead of starting at its peak.
const ACOUSTIC = Object.freeze({
    kick: { tone: { type: 'sine', from: 150, to: 50, length: 0.45, level: 1.6 } },
    snare: {
        tone: { type: 'triangle', from: 190, to: 160, length: 0.1, level: 0.6 },
        noise: { filter: 'highpass', frequency: 1500, length: 0.18, level: 0.9 },
    },
    rim: {
        tone: { type: 'triangle', from: 1700, to: 1700, length: 0.04, level: 0.5 },
        noise: { filter: 'bandpass', frequency: 3000, length: 0.03, level: 0.5 },
    },
    clap: {
        tone: { type: 'triangle', from: 900, to: 800, length: 0.03, level: 0.3 },
        noise: { filter: 'bandpass', frequency: 1200, length: 0.2, level: 1 },
    },
    closed_hat: { noise: { filter: 'highpass', frequency: 7000, length: 0.05, level: 0.5 } },
    open_hat: { noise: { filter: 'highpass', frequency: 7000, length: 0.35, level: 0.45 } },
    ride: { noise: { filter: 'highpass', frequency: 8000, length: 0.9, level: 0.35 } },
    crash: { noise: { filter: 'highpass', frequency: 5000, length: 1.4, level: 0.5 } },
    low_tom: { tone: { type: 'sine', from: 140, to: 80, length: 0.4, level: 1.2 } },
    high_tom: { tone: { type: 'sine', from: 220, to: 140, length: 0.3, level: 1.1 } },
});

// The 808: a long pitched sub kick, a tight snare and clap, crisp short hats.
const TR808 = Object.freeze({
    kick: { tone: { type: 'sine', from: 110, to: 45, length: 1.1, level: 1.8 } },
    snare: {
        tone: { type: 'triangle', from: 240, to: 200, length: 0.07, level: 0.5 },
        noise: { filter: 'highpass', frequency: 2500, length: 0.12, level: 0.85 },
    },
    rim: { tone: { type: 'square', from: 1650, to: 1650, length: 0.025, level: 0.35 } },
    clap: {
        tone: { type: 'triangle', from: 1100, to: 1000, length: 0.02, level: 0.2 },
        noise: { filter: 'bandpass', frequency: 1300, length: 0.16, level: 1.1 },
    },
    closed_hat: { noise: { filter: 'highpass', frequency: 9000, length: 0.03, level: 0.55 } },
    open_hat: { noise: { filter: 'highpass', frequency: 8500, length: 0.25, level: 0.45 } },
    ride: { noise: { filter: 'highpass', frequency: 9500, length: 0.6, level: 0.3 } },
    crash: { noise: { filter: 'highpass', frequency: 6000, length: 1.2, level: 0.45 } },
    low_tom: { tone: { type: 'sine', from: 160, to: 90, length: 0.5, level: 1.2 } },
    high_tom: { tone: { type: 'sine', from: 260, to: 170, length: 0.35, level: 1.1 } },
});

// The 909: a punchy short kick, a bright noisy snare, metallic hats.
const TR909 = Object.freeze({
    kick: {
        tone: { type: 'sine', from: 220, to: 55, length: 0.35, level: 1.7 },
        noise: { filter: 'lowpass', frequency: 2500, length: 0.015, level: 0.4 },
    },
    snare: {
        tone: { type: 'triangle', from: 260, to: 180, length: 0.08, level: 0.55 },
        noise: { filter: 'highpass', frequency: 1800, length: 0.22, level: 1 },
    },
    rim: {
        tone: { type: 'square', from: 1900, to: 1900, length: 0.02, level: 0.35 },
        noise: { filter: 'bandpass', frequency: 3500, length: 0.02, level: 0.4 },
    },
    clap: { noise: { filter: 'bandpass', frequency: 1500, length: 0.22, level: 1.15 } },
    closed_hat: { noise: { filter: 'bandpass', frequency: 10000, length: 0.045, level: 0.6 } },
    open_hat: { noise: { filter: 'bandpass', frequency: 9500, length: 0.4, level: 0.5 } },
    ride: { noise: { filter: 'bandpass', frequency: 8000, length: 1, level: 0.35 } },
    crash: { noise: { filter: 'highpass', frequency: 4500, length: 1.6, level: 0.5 } },
    low_tom: { tone: { type: 'sine', from: 180, to: 95, length: 0.35, level: 1.2 } },
    high_tom: { tone: { type: 'sine', from: 280, to: 170, length: 0.25, level: 1.1 } },
});

// Lo-fi: a soft round kick, a dull snare, quiet hats, all through a low-pass.
const LOFI = Object.freeze({
    kick: { tone: { type: 'sine', from: 120, to: 50, length: 0.35, level: 1.3 } },
    snare: {
        tone: { type: 'triangle', from: 180, to: 150, length: 0.1, level: 0.45 },
        noise: { filter: 'bandpass', frequency: 1200, length: 0.16, level: 0.6 },
    },
    rim: { tone: { type: 'triangle', from: 1200, to: 1100, length: 0.04, level: 0.35 } },
    clap: { noise: { filter: 'bandpass', frequency: 1000, length: 0.18, level: 0.7 } },
    closed_hat: { noise: { filter: 'bandpass', frequency: 5000, length: 0.04, level: 0.3 } },
    open_hat: { noise: { filter: 'bandpass', frequency: 5000, length: 0.25, level: 0.25 } },
    ride: { noise: { filter: 'bandpass', frequency: 6000, length: 0.7, level: 0.2 } },
    crash: { noise: { filter: 'bandpass', frequency: 4000, length: 1, level: 0.3 } },
    low_tom: { tone: { type: 'sine', from: 120, to: 80, length: 0.35, level: 1 } },
    high_tom: { tone: { type: 'sine', from: 190, to: 130, length: 0.28, level: 0.9 } },
});

// Brushes: soft noise swishes that fade in, a light ride, a felt kick.
const BRUSHES = Object.freeze({
    kick: { tone: { type: 'sine', from: 100, to: 55, length: 0.3, level: 1 } },
    snare: { noise: { filter: 'bandpass', frequency: 2500, length: 0.28, level: 0.55, attack: 0.04 } },
    rim: { tone: { type: 'triangle', from: 1500, to: 1500, length: 0.03, level: 0.3 } },
    clap: { noise: { filter: 'bandpass', frequency: 2000, length: 0.4, level: 0.5, attack: 0.08 } },
    closed_hat: { noise: { filter: 'highpass', frequency: 6000, length: 0.06, level: 0.25 } },
    open_hat: { noise: { filter: 'highpass', frequency: 6000, length: 0.3, level: 0.22, attack: 0.03 } },
    ride: {
        tone: { type: 'triangle', from: 3200, to: 3100, length: 0.25, level: 0.08 },
        noise: { filter: 'bandpass', frequency: 7000, length: 0.8, level: 0.25 },
    },
    crash: { noise: { filter: 'highpass', frequency: 4500, length: 1.2, level: 0.3, attack: 0.05 } },
    low_tom: { tone: { type: 'sine', from: 130, to: 95, length: 0.35, level: 0.9 } },
    high_tom: { tone: { type: 'sine', from: 200, to: 150, length: 0.3, level: 0.8 } },
});

// Hand percussion: kick a low conga, snare a slap, rim a clave, hats shakers,
// toms congas and bongos, crash a tambourine.
const HAND = Object.freeze({
    kick: { tone: { type: 'sine', from: 210, to: 170, length: 0.3, level: 1.2 } },
    snare: {
        tone: { type: 'triangle', from: 340, to: 300, length: 0.06, level: 0.5 },
        noise: { filter: 'bandpass', frequency: 2500, length: 0.08, level: 0.7 },
    },
    rim: { tone: { type: 'sine', from: 2500, to: 2450, length: 0.06, level: 0.6 } },
    clap: { noise: { filter: 'bandpass', frequency: 1400, length: 0.15, level: 0.9 } },
    closed_hat: { noise: { filter: 'bandpass', frequency: 6500, length: 0.07, level: 0.4, attack: 0.015 } },
    open_hat: { noise: { filter: 'bandpass', frequency: 6500, length: 0.18, level: 0.35, attack: 0.03 } },
    ride: { noise: { filter: 'bandpass', frequency: 7500, length: 0.25, level: 0.3, attack: 0.04 } },
    crash: {
        tone: { type: 'triangle', from: 5200, to: 5000, length: 0.3, level: 0.06 },
        noise: { filter: 'highpass', frequency: 6000, length: 0.5, level: 0.4 },
    },
    low_tom: { tone: { type: 'sine', from: 260, to: 220, length: 0.25, level: 1 } },
    high_tom: { tone: { type: 'sine', from: 420, to: 360, length: 0.15, level: 0.9 } },
});

// Kit id to its recipes and the low-pass (Hz) the whole kit plays through, if
// any. label and hint go to the composer prompt and the settings panel.
export const DRUM_KITS = Object.freeze({
    acoustic: Object.freeze({ label: 'acoustic kit', hint: 'a natural rock and pop kit', recipes: ACOUSTIC }),
    tr808: Object.freeze({ label: '808 kit', hint: 'long booming sub kick, tight snare and clap, crisp hats: keep the kick sparse, roll the hats in 16ths and 32nds', recipes: TR808 }),
    tr909: Object.freeze({ label: '909 kit', hint: 'punchy dance kit: kick on every beat suits it, open hats on the off-beats', recipes: TR909 }),
    lofi: Object.freeze({ label: 'lo-fi kit', hint: 'dusty, soft and filtered: lazy kick and snare, quiet hats', recipes: LOFI, lowpass: 3200 }),
    brushes: Object.freeze({ label: 'brushes', hint: 'jazz brushes: snare is a soft swish, ride carries the time, kick feathered', recipes: BRUSHES }),
    hand: Object.freeze({ label: 'hand percussion', hint: 'kick = low conga, snare = slap, rim = clave, hats = shakers, toms = conga and bongo, crash = tambourine', recipes: HAND }),
});
export const DRUM_KIT_IDS = Object.freeze(Object.keys(DRUM_KITS));
export const DEFAULT_DRUM_KIT = 'acoustic';

const SILENCE = 0.0001;
const DEFAULT_GAIN = 0.4;

// audioContext: a Web Audio context; destination: the node the kit plays into;
// kit: a DRUM_KITS id (an unknown id plays the acoustic kit).
export function createDrumSynth(audioContext, { destination, kit = DEFAULT_DRUM_KIT }) {
    const { recipes, lowpass } = DRUM_KITS[kit] ?? DRUM_KITS[DEFAULT_DRUM_KIT];
    const sounding = new Set();
    let noiseBuffer;
    let output = destination;
    if (lowpass) {
        const filter = audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowpass;
        filter.connect(destination);
        output = filter;
    }

    function getNoiseBuffer() {
        if (!noiseBuffer) {
            // Two seconds of white noise, longer than the longest recipe.
            const length = audioContext.sampleRate * 2;
            noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let index = 0; index < length; index += 1) {
                data[index] = Math.random() * 2 - 1;
            }
        }
        return noiseBuffer;
    }

    // An envelope that reaches peak (at once, or after attack) and decays to
    // silence by length.
    function envelope(when, peak, length, attack = 0) {
        const gain = audioContext.createGain();
        if (attack > 0) {
            gain.gain.setValueAtTime(SILENCE, when);
            gain.gain.linearRampToValueAtTime(peak, when + attack);
        } else {
            gain.gain.setValueAtTime(peak, when);
        }
        gain.gain.exponentialRampToValueAtTime(SILENCE, when + Math.max(length, attack + 0.01));
        gain.connect(output);
        return gain;
    }

    function start(source, when, length) {
        sounding.add(source);
        source.onended = () => sounding.delete(source);
        source.start(when);
        source.stop(when + length);
    }

    function playTone({ type, from, to, length, level, attack }, when, gain) {
        const oscillator = audioContext.createOscillator();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(from, when);
        oscillator.frequency.exponentialRampToValueAtTime(to, when + length);
        oscillator.connect(envelope(when, gain * level, length, attack));
        start(oscillator, when, length);
    }

    function playNoise({ filter, frequency, length, level, attack }, when, gain) {
        const source = audioContext.createBufferSource();
        source.buffer = getNoiseBuffer();
        const shaper = audioContext.createBiquadFilter();
        shaper.type = filter;
        shaper.frequency.value = frequency;
        source.connect(shaper);
        shaper.connect(envelope(when, gain * level, length, attack));
        start(source, when, length);
    }

    // note: a kit name (DRUM_NOTES); options.gain as playback gives every note.
    function play(note, when, options = {}) {
        const recipe = Object.hasOwn(recipes, note) ? recipes[note] : null;
        if (!recipe) {
            return;
        }
        const gain = options.gain ?? DEFAULT_GAIN;
        if (recipe.tone) {
            playTone(recipe.tone, when, gain);
        }
        if (recipe.noise) {
            playNoise(recipe.noise, when, gain);
        }
    }

    function stop() {
        for (const source of sounding) {
            source.stop();
        }
        sounding.clear();
    }

    return { play, stop };
}
