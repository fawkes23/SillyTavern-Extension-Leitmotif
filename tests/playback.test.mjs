// Tests for playback.mjs: which player each track gets, and one scheduled pass.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadScorePlayers, loadTrackPlayers, schedulePass } from '../src/playback.mjs';

test('the drums track gets the synthesized kit and loads no sample file', async () => {
    const loaded = [];
    const players = await loadTrackPlayers([
        { role: 'melody', instrument: 'flute' },
        { role: 'drums', instrument: 'drum_kit' },
    ], {
        loadSample: async instrument => {
            loaded.push(instrument);
            return `sample ${instrument}`;
        },
        createDrums: () => 'kit',
    });
    assert.deepEqual(loaded, ['flute']);
    assert.deepEqual(players, ['sample flute', 'kit']);
});

test('loadScorePlayers builds the drums on the score\'s kit', async () => {
    const filters = [];
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
    const node = extra => ({ connect() {}, ...extra });
    const context = {
        sampleRate: 8000,
        createGain: () => node({ gain: param() }),
        createBiquadFilter: () => {
            const filter = node({ type: 'lowpass', frequency: param() });
            filters.push(filter);
            return filter;
        },
        createOscillator: () => node({ frequency: param(), start() {}, stop() {} }),
    };
    const score = { drumKit: 'lofi', tracks: [{ role: 'drums', instrument: 'drum_kit', events: [] }] };
    const [kit] = await loadScorePlayers(null, context, score, { sampleUrlBase: 'http://x/', destination: node(), logTag: '' });
    assert.equal(typeof kit.play, 'function');
    assert.ok(filters.some(filter => filter.type === 'lowpass' && filter.frequency.value === 3200));
});

test('one pass plays every note from its start time, a downbeat exactly on it', async () => {
    const played = [];
    const player = { play: (note, when) => played.push([note, when]) };
    const score = {
        tempo: 120,
        feel: 'straight',
        tracks: [{ role: 'melody', instrument: 'flute', events: [
            { beat: 0, duration: 1, velocity: 90, notes: ['C4', 'E4'] },
            { beat: 2, duration: 1, velocity: 90, notes: ['G4'] },
        ] }],
    };
    schedulePass(score, [player], { startTime: 10, random: () => 0.5 });
    assert.deepEqual(played, [['C4', 10], ['E4', 10], ['G4', 11]]);
});
