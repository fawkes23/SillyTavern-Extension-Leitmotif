// Tests for arrangement-dice.mjs: the style dictionary, the seeded roll, no
// immediate repeats, the variety levels, the panel text and the enforcement on
// a parsed score.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    DICE_ROLES,
    GROOVES,
    NO_DRUMS,
    STYLE_IDS,
    STYLES,
    describeArrangement,
    enforceArrangement,
    getArrangementHistory,
    rememberArrangement,
    rollArrangement,
    shortInstrumentName,
} from '../src/arrangement-dice.mjs';
import { DRUM_KIT_IDS } from '../src/drum-synth.mjs';
import { INSTRUMENTS } from '../src/score.mjs';
import { createRandom } from '../src/timing.mjs';

test('there are 10 to 14 styles, every pooled instrument, kit and groove exists', () => {
    assert.ok(STYLE_IDS.length >= 10 && STYLE_IDS.length <= 14, String(STYLE_IDS.length));
    for (const id of STYLE_IDS) {
        const style = STYLES[id];
        assert.ok(style.label && style.description, id);
        for (const role of DICE_ROLES) {
            assert.ok(style[role].length >= 2, `${id} ${role}`);
            for (const instrument of style[role]) {
                assert.ok(Object.hasOwn(INSTRUMENTS, instrument), `${id} ${role}: ${instrument}`);
            }
        }
        assert.ok(style.kits.length >= 1, id);
        for (const kit of style.kits) {
            assert.ok(kit === NO_DRUMS || DRUM_KIT_IDS.includes(kit), `${id}: ${kit}`);
        }
        for (const groove of style.grooves) {
            assert.ok(Object.hasOwn(GROOVES, groove), `${id}: ${groove}`);
        }
        assert.ok(style.grooves.some(groove => GROOVES[groove].meters.includes('4/4')), `${id}: no 4/4 groove`);
    }
});

test('the waltz is only rolled in 3/4, and every roll\'s groove fits its meter', () => {
    assert.deepEqual(GROOVES.waltz.meters, ['3/4']);
    const random = createRandom(7);
    for (let index = 0; index < 300; index += 1) {
        const meter = index % 2 ? '3/4' : '4/4';
        const roll = rollArrangement({ level: 'wild', meter, random });
        assert.ok(GROOVES[roll.groove].meters.includes(meter), `${roll.rolledStyle} ${roll.groove} in ${meter}`);
    }
});

test('the same seed rolls the same arrangement; roles come from the rolled style', () => {
    const first = rollArrangement({ level: 'wild', random: createRandom(42) });
    const second = rollArrangement({ level: 'wild', random: createRandom(42) });
    assert.deepEqual(first, second);
    const style = STYLES[first.style];
    for (const role of DICE_ROLES) {
        assert.ok(style[role].includes(first.roles[role]), role);
    }
    assert.ok(style.kits.includes(first.drumKit));
    assert.ok(style.grooves.includes(first.groove));
    assert.equal(first.feel, GROOVES[first.groove].feel);
});

test('the variety level decides what is binding, from the same underlying roll', () => {
    const roll = level => rollArrangement({ level, random: createRandom(5) });
    const focused = roll('focused');
    const standard = roll('standard');
    const wild = roll('wild');
    assert.equal(focused.style, null);
    assert.deepEqual(focused.roles, {});
    assert.ok(focused.drumKit && focused.groove);
    assert.equal(standard.style, wild.style);
    assert.deepEqual(Object.keys(standard.roles), ['bass', 'texture']);
    assert.deepEqual(Object.keys(wild.roles), DICE_ROLES);
    assert.equal(standard.roles.bass, wild.roles.bass);
    for (const other of [focused, standard]) {
        assert.equal(other.drumKit, wild.drumKit);
        assert.equal(other.groove, wild.groove);
    }
    assert.equal(rollArrangement({ level: 'unknown', random: createRandom(5) }).level, 'standard');
});

test('no style repeats within two rolls and no lead repeats back to back', () => {
    const random = createRandom(3);
    let store = {};
    const rolls = [];
    for (let index = 0; index < 60; index += 1) {
        const roll = rollArrangement({ level: 'wild', history: getArrangementHistory(store, 'Vera'), random });
        store = rememberArrangement(store, 'Vera', roll);
        rolls.push(roll);
    }
    for (let index = 1; index < rolls.length; index += 1) {
        assert.notEqual(rolls[index].style, rolls[index - 1].style, `roll ${index}`);
        assert.notEqual(rolls[index].roles.melody, rolls[index - 1].roles.melody, `roll ${index}`);
        if (index > 1) {
            assert.notEqual(rolls[index].style, rolls[index - 2].style, `roll ${index}`);
        }
    }
    assert.equal(new Set(rolls.map(roll => roll.style)).size > 6, true);
});

test('the same kit never comes back with the same groove when another groove fits', () => {
    const random = createRandom(11);
    let history = [];
    for (let index = 0; index < 200; index += 1) {
        const roll = rollArrangement({ level: 'focused', history, random });
        const last = history.at(-1);
        const style = STYLES[roll.rolledStyle];
        const fitting = style.grooves.filter(groove => GROOVES[groove].meters.includes('4/4'));
        if (last && last.drumKit === roll.drumKit && fitting.length > 1) {
            assert.notEqual(roll.groove, last.groove, `roll ${index}`);
        }
        history = getArrangementHistory(rememberArrangement({ x: history }, 'x', roll), 'x');
    }
});

test('the history keeps three rolls per character and at most 40 characters', () => {
    let store = {};
    const roll = rollArrangement({ level: 'wild', random: createRandom(1) });
    for (let index = 0; index < 5; index += 1) {
        store = rememberArrangement(store, 'Vera', roll);
    }
    assert.equal(store.Vera.length, 3);
    assert.deepEqual(store.Vera[0], { style: roll.rolledStyle, melody: roll.roles.melody, drumKit: roll.drumKit, groove: roll.groove });
    for (let index = 0; index < 50; index += 1) {
        store = rememberArrangement(store, `c${index}`, roll);
    }
    assert.equal(Object.keys(store).length, 40);
    assert.ok(!Object.hasOwn(store, 'Vera'));
    assert.ok(Object.hasOwn(store, 'c49'));
    assert.deepEqual(getArrangementHistory(undefined, 'Vera'), []);
    assert.deepEqual(getArrangementHistory({ Vera: 'broken' }, 'Vera'), []);
});

test('the panel text names the style, the instruments, the kit and the groove', () => {
    const roll = {
        style: 'synthwave',
        styleLabel: 'Synthwave',
        roles: { melody: 'lead_2_sawtooth', bass: 'synth_bass_1' },
        drumKit: 'tr808',
        groove: 'half_time',
    };
    assert.equal(describeArrangement(roll), 'Synthwave: sawtooth lead, synth bass, 808 kit, half-time');
    assert.equal(describeArrangement({ style: null, styleLabel: null, roles: {}, drumKit: NO_DRUMS, groove: 'waltz' }), 'Groove: no drums, waltz');
    assert.equal(describeArrangement({ styleLabel: 'Ambient', roles: { texture: 'pad_7_halo', harmony: 'pad_2_warm' }, drumKit: 'lofi', groove: 'flowing' }),
        'Ambient: warm pad chords, halo pad texture, lo-fi kit, flowing');
    assert.equal(shortInstrumentName('lead_8_bass__lead'), 'bass lead');
    assert.equal(describeArrangement(null), '');
});

const score = () => ({
    tempo: 90,
    feel: 'straight',
    loopBeats: 16,
    meter: '4/4',
    tracks: [
        { role: 'melody', instrument: 'flute', events: [] },
        { role: 'bass', instrument: 'acoustic_bass', events: [] },
        { role: 'harmony', instrument: 'electric_piano_1', events: [] },
        { role: 'drums', instrument: 'drum_kit', events: [] },
    ],
});

test('enforcement swaps a rolled role\'s instrument, keeps the free ones, and carries the kit', () => {
    const warnings = [];
    const roll = { roles: { melody: 'lead_2_sawtooth', bass: 'synth_bass_1', texture: 'pad_7_halo' }, drumKit: 'tr808', groove: 'half_time' };
    const enforced = enforceArrangement(score(), roll, { warn: message => warnings.push(message) });
    assert.deepEqual(enforced.tracks.map(track => track.instrument), ['lead_2_sawtooth', 'synth_bass_1', 'electric_piano_1', 'drum_kit']);
    assert.equal(enforced.drumKit, 'tr808');
    assert.equal(warnings.length, 2);
    assert.match(warnings[0], /melody track used flute/);
    const original = score();
    assert.equal(enforceArrangement(original, null), original);
});

test('enforcement drops drums when the roll has none, and warns when a rolled kit got no drums', () => {
    const warnings = [];
    const warn = message => warnings.push(message);
    const none = enforceArrangement(score(), { roles: {}, drumKit: NO_DRUMS, groove: 'flowing' }, { warn });
    assert.deepEqual(none.tracks.map(track => track.role), ['melody', 'bass', 'harmony']);
    assert.equal(none.drumKit, undefined);
    const withoutDrums = { ...score(), tracks: score().tracks.slice(0, 3) };
    const kit = enforceArrangement(withoutDrums, { roles: {}, drumKit: 'brushes', groove: 'swing' }, { warn });
    assert.equal(kit.drumKit, 'brushes');
    assert.equal(kit.tracks.length, 3);
    assert.equal(warnings.length, 2);
    assert.match(warnings[1], /no drums track/);
});
