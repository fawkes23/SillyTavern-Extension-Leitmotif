// Tests for drum-synth.mjs: the node graph each drum builds, on a fake AudioContext.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createDrumSynth, DEFAULT_DRUM_KIT, DRUM_KIT_IDS, DRUM_KITS } from '../src/drum-synth.mjs';
import { DRUM_NOTES } from '../src/score.mjs';

function fakeParam() {
    const calls = [];
    const record = name => (value, time) => calls.push([name, value, time]);
    return {
        calls,
        value: 0,
        setValueAtTime: record('set'),
        exponentialRampToValueAtTime: record('exp'),
        linearRampToValueAtTime: record('lin'),
    };
}

function createFakeContext() {
    const nodes = [];
    const node = (kind, extra) => {
        const created = { kind, connections: [], connect(target) { this.connections.push(target); return target; }, ...extra };
        nodes.push(created);
        return created;
    };
    const source = kind => node(kind, {
        started: null,
        stopped: null,
        start(time) { this.started = time; },
        stop(time) { this.stopped = time ?? 'now'; },
    });
    return {
        nodes,
        currentTime: 0,
        sampleRate: 8000,
        createBuffer: (channels, length, sampleRate) => ({ length, sampleRate, data: new Float32Array(length), getChannelData() { return this.data; } }),
        createBufferSource: () => source('noise'),
        createOscillator: () => Object.assign(source('oscillator'), { type: 'sine', frequency: fakeParam() }),
        createBiquadFilter: () => node('filter', { type: 'lowpass', frequency: fakeParam(), Q: fakeParam() }),
        createGain: () => node('gain', { gain: fakeParam() }),
    };
}

function play(name, kit) {
    const context = createFakeContext();
    const destination = { kind: 'destination' };
    const synth = createDrumSynth(context, { destination, kit });
    synth.play(name, 2, { gain: 0.4 });
    return { context, synth, destination, kinds: context.nodes.map(created => created.kind).sort() };
}

const lengthOf = nodes => Math.max(...nodes.filter(created => typeof created.stopped === 'number').map(created => created.stopped)) - 2;

test('the kick and the toms are sine sweeps without noise', () => {
    const { context } = play('kick');
    const oscillator = context.nodes.find(created => created.kind === 'oscillator');
    assert.equal(oscillator.type, 'sine');
    assert.deepEqual(oscillator.frequency.calls.map(([kind, value]) => [kind, value]), [['set', 150], ['exp', 50]]);
    assert.equal(context.nodes.some(created => created.kind === 'noise'), false);
    for (const tom of ['low_tom', 'high_tom']) {
        const [first, last] = play(tom).context.nodes.find(created => created.kind === 'oscillator').frequency.calls;
        assert.ok(first[1] > last[1], `${tom} sweeps down`);
    }
});

test('snare, clap and rim are filtered noise plus a tone', () => {
    for (const name of ['snare', 'clap', 'rim']) {
        assert.deepEqual(play(name).kinds, ['filter', 'gain', 'gain', 'noise', 'oscillator'], name);
    }
});

test('hats and cymbals are high-passed noise, the closed hat shortest and the crash longest', () => {
    const lengths = {};
    for (const name of ['closed_hat', 'open_hat', 'ride', 'crash']) {
        const { context, kinds } = play(name);
        assert.deepEqual(kinds, ['filter', 'gain', 'noise'], name);
        assert.equal(context.nodes.find(created => created.kind === 'filter').type, 'highpass');
        lengths[name] = lengthOf(context.nodes);
    }
    assert.ok(lengths.closed_hat < lengths.open_hat && lengths.open_hat < lengths.ride && lengths.ride < lengths.crash, JSON.stringify(lengths));
});

test('every kit name sounds into the destination, an unknown name builds nothing, stop silences what plays', () => {
    for (const name of Object.keys(DRUM_NOTES)) {
        const { context, destination } = play(name);
        assert.ok(context.nodes.some(created => created.connections.includes(destination)), name);
        assert.ok(context.nodes.filter(created => created.started !== undefined).every(created => created.started === 2), name);
    }
    assert.equal(play('cowbell').context.nodes.filter(created => created.kind !== 'noise').length, 0);
    const { context, synth } = play('crash');
    synth.stop();
    assert.equal(context.nodes.find(created => created.kind === 'noise').stopped, 'now');
});

const reachesDestination = (context, destination) => context.nodes
    .filter(created => created.kind === 'noise' || created.kind === 'oscillator')
    .every(source => {
        const seen = new Set();
        const visit = created => {
            if (created === destination) {
                return true;
            }
            if (!created || seen.has(created)) {
                return false;
            }
            seen.add(created);
            return (created.connections ?? []).some(visit);
        };
        return visit(source);
    });

test('there are six kits, acoustic the default, each with a label, a hint and every kit name', () => {
    assert.deepEqual(DRUM_KIT_IDS, ['acoustic', 'tr808', 'tr909', 'lofi', 'brushes', 'hand']);
    assert.equal(DEFAULT_DRUM_KIT, 'acoustic');
    for (const id of DRUM_KIT_IDS) {
        assert.ok(DRUM_KITS[id].label && DRUM_KITS[id].hint, id);
        assert.deepEqual(Object.keys(DRUM_KITS[id].recipes).sort(), Object.keys(DRUM_NOTES).sort(), id);
    }
});

test('every kit plays every kit name into the destination, started on time', () => {
    for (const kit of DRUM_KIT_IDS) {
        for (const name of Object.keys(DRUM_NOTES)) {
            const { context, destination } = play(name, kit);
            const sources = context.nodes.filter(created => created.kind === 'noise' || created.kind === 'oscillator');
            assert.ok(sources.length > 0, `${kit} ${name}`);
            assert.ok(sources.every(created => created.started === 2 && created.stopped > 2), `${kit} ${name}`);
            assert.ok(reachesDestination(context, destination), `${kit} ${name}`);
        }
    }
});

test('the 808 kick is a longer, lower sweep than the acoustic one; the 909 kick is the shortest', () => {
    const kick = kit => {
        const { context } = play('kick', kit);
        const oscillator = context.nodes.find(created => created.kind === 'oscillator');
        return { to: oscillator.frequency.calls.at(-1)[1], length: oscillator.stopped - 2 };
    };
    const acoustic = kick('acoustic');
    const tr808 = kick('tr808');
    const tr909 = kick('tr909');
    assert.ok(tr808.length > acoustic.length * 2 && tr808.to < acoustic.to, JSON.stringify({ acoustic, tr808 }));
    assert.ok(tr909.length < acoustic.length, JSON.stringify({ acoustic, tr909 }));
});

test('the lo-fi kit plays through one low-pass; the others add no kit filter', () => {
    const { context, destination } = play('snare', 'lofi');
    const kitFilter = context.nodes.find(created => created.kind === 'filter' && created.connections.includes(destination));
    assert.equal(kitFilter.type, 'lowpass');
    assert.ok(kitFilter.frequency.value < 5000);
    assert.equal(play('snare', 'acoustic').context.nodes.some(created => created.connections.includes(destination) && created.kind === 'filter'), false);
});

test('brushes fade in: the snare swish starts silent and ramps up', () => {
    const { context } = play('snare', 'brushes');
    assert.deepEqual(context.nodes.filter(created => created.kind).map(created => created.kind).sort(), ['filter', 'gain', 'noise']);
    const [first, second] = context.nodes.find(created => created.kind === 'gain').gain.calls;
    assert.equal(first[0], 'set');
    assert.ok(first[1] < 0.001);
    assert.equal(second[0], 'lin');
    assert.ok(second[2] > 2);
});

test('hand percussion is pitched higher than a drum kit: the kick a conga, the rim a clave', () => {
    const frequency = (name, kit) => play(name, kit).context.nodes.find(created => created.kind === 'oscillator').frequency.calls[0][1];
    assert.ok(frequency('kick', 'hand') > frequency('kick', 'acoustic'));
    assert.ok(frequency('rim', 'hand') > 2000);
});

test('an unknown kit id plays the acoustic kit', () => {
    const calls = kit => play('kick', kit).context.nodes.find(created => created.kind === 'oscillator').frequency.calls;
    assert.deepEqual(calls('cowbell-kit'), calls('acoustic'));
});
