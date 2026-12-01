// Tests for composer.mjs: the score prompt built from the brief and the profile.
import assert from 'node:assert/strict';
import test from 'node:test';
import { arrangementToPromptSection, getComposerPrompt, getComposerRetryPrompt, getScoreResponseLength, INSTRUMENT_LABELS } from '../src/composer.mjs';
import { rollArrangement } from '../src/arrangement-dice.mjs';
import { createRandom } from '../src/timing.mjs';
import { parseBrief, sampleVarietySeed } from '../src/brief.mjs';
import { INSTRUMENTS } from '../src/score.mjs';

const character = { name: 'Vera & <Co>', profileFields: '<description>\nFrozen harbor\n</description>' };
const options = { brief: null, bars: 8, loopBeats: 24, tempo: 92, meter: '3/4', varietySeed: null };

test('the composer prompt binds tempo, meter and loop length and carries the profile once escaped', () => {
    const prompt = getComposerPrompt(character, options);
    assert.ok(prompt.includes('Set the tempo to exactly 92 BPM and the meter to exactly "3/4"'));
    assert.ok(prompt.includes('Compose a 8-bar 3/4 loop lasting exactly 24 beats'));
    assert.ok(prompt.includes('{"tempo":92,"meter":"3/4"'));
    assert.ok(prompt.includes('<name>Vera &amp; &lt;Co&gt;</name>'));
    assert.ok(prompt.includes('<description>\nFrozen harbor\n</description>'));
    assert.match(prompt, /<music_brief>none/);
    assert.match(prompt, /Invent one short, memorable motif/);
    assert.doesNotMatch(prompt, /<variation_seed>/);
});

test('the composer prompt follows the brief motif and the variety seed', () => {
    const brief = parseBrief('{"key":"D","motif":{"notes":["A3","C4"],"rhythm":[1,1],"character":"a call"}}');
    const seed = sampleVarietySeed('standard', () => 0);
    assert.ok(brief?.motif && seed);
    const prompt = getComposerPrompt(character, { ...options, brief, varietySeed: seed });
    assert.match(prompt, /The motif in <motif> is this character's leitmotif/);
    assert.match(prompt, /<music_brief>[\s\S]*A3 C4/);
    assert.match(prompt, /<variation_seed>era bias: /);
});

test('every instrument has a label', () => {
    for (const name of Object.keys(INSTRUMENTS)) {
        assert.equal(typeof INSTRUMENT_LABELS[name], 'string', name);
    }
    assert.equal(INSTRUMENT_LABELS.acoustic_grand_piano, 'Grand piano');
    assert.equal(INSTRUMENT_LABELS.lead_8_bass__lead, 'Lead 8 Bass lead');
});

test('the score reply has room to think and to write every bar, also on the retry', () => {
    assert.equal(getScoreResponseLength(8), 10000 + 2400 * 8);
    const retry = getComposerRetryPrompt('PROMPT', 'The model returned invalid JSON: cut.');
    assert.ok(retry.startsWith('PROMPT'));
    assert.doesNotMatch(retry, /3-6 events/);
    assert.match(retry, /as active as the brief demands/);
});

test('the composer prompt holds each rule and none of the lines they replace', () => {
    const prompt = getComposerPrompt(character, options);
    const rules = [
        /accompaniment notes last at most 2 beats, pads at most 2 bars/i,
        /plucked or struck instruments re-strike at least every 2 beats/,
        /no drums track: one part acts as percussion \(off-beat strums or marimba\)/,
        /no melody note over 2 beats except at cadences/i,
        /Every bar has new onsets in at least two parts; a break lasts at most 2 bars with one part still pulsing/,
        /mode's colour tone sits in the melody and resolves/,
        /Dense themes use more than a two-chord vamp/,
        /any density above sparse has a harmony track/i,
        /counter sounds at least 40 % of the loop, plays in the peak section, answers every melody gap of 2 beats or more, uses at least two durations and quotes the motif once/,
        /No track except drums repeats a bar's rhythm more than twice running/,
        /bass approaches each chord by step and plays a fill before each section change/,
        /last bar ends off the tonic/,
        /Sustaining instruments hold, decaying ones move/,
        /Texture has at most 2 notes, an octave away from the harmony voicing/,
        /melody stays above the harmony's top note/,
        /No held note a semitone from a chord tone in the same octave/,
        /<surprise> happens once: a borrowed chord, a register drop, a tacet part or a rhythmic shift/,
        /<phrase_plan>/,
        /<groove_cells>.*varied/,
        /playback swings the eighths: write them straight/,
        /harmony 3-6; melody 3-6; counter 3-6; texture 3-6/,
    ];
    for (const rule of rules) {
        assert.match(prompt, rule);
    }
    for (const replaced of [/There are no drums/, /repeating rhythmic figure/, /1\.5 beats/, /chord outside the usual cycle/,
        /Avoid holding semitone clashes/, /change the bass or accompaniment figure every fourth bar/, /no bar repeats unchanged/, /:\.75 \.75:/]) {
        assert.doesNotMatch(prompt, replaced);
    }
    assert.doesNotMatch(prompt, /drum_kit/);
});

test('the composer adds a drums track only when the brief has drums', () => {
    const brief = parseBrief({ timbre: { drums: 'drum_kit' }, groove_cells: { bass: [0], harmony: [0.5], drums: [0, 1] } });
    const prompt = getComposerPrompt(character, { ...options, brief });
    assert.match(prompt, /"role":"drums","instrument":"drum_kit"/);
    assert.match(prompt, /Drums: play the drum cell from <groove_cells>, varied, with a fill before each phrase/);
    assert.match(prompt, /kick, snare/);
    assert.doesNotMatch(prompt, /no drums track/);
});

test('without a story the prompt has no scene section or scene rule', () => {
    const prompt = getComposerPrompt(character, options);
    assert.doesNotMatch(prompt, /<recent_story>/);
    assert.doesNotMatch(prompt, /Scene: <recent_story>/);
});

test('a story adds the scene section and rule, keeps the identity, and may allow drums', () => {
    const story = '<message speaker="Vera">Steel rings in the dark.</message>';
    const prompt = getComposerPrompt(character, { ...options, story });
    assert.ok(prompt.includes(`<recent_story>\n${story}\n</recent_story>`));
    assert.ok(prompt.indexOf('<recent_story>\n') < prompt.indexOf('<character_profile>'));
    assert.match(prompt, /Scene: <recent_story> holds the latest chat messages/);
    assert.match(prompt, /keep its motif, key centre and signature timbre recognisable/);
    assert.match(prompt, /the scene wins/);
    assert.match(prompt, /you may add a drums track \(instrument drum_kit/);
    assert.match(prompt, /Write no drums track unless the scene rule above allows one/);
    assert.match(prompt, /brief, profile and story text as reference material/);

    const brief = parseBrief({ timbre: { drums: 'drum_kit' }, groove_cells: { bass: [0], harmony: [0.5], drums: [0, 1] } });
    const withDrums = getComposerPrompt(character, { ...options, brief, story });
    assert.doesNotMatch(withDrums, /you may add a drums track/);
    assert.match(withDrums, /Drums: play the drum cell/);
});

test('the mood and setting palettes are in every prompt, the flavour picked by setting and era', () => {
    const plain = getComposerPrompt(character, options);
    assert.match(plain, /<mood_palette>\n- Acceptance \(/);
    assert.match(plain, /<setting_palette>\n- old world/);
    assert.match(plain, /Find the one or two emotions that fit the character \(/);
    assert.match(plain, /present-day, urban or online settings lean to \[modern\]/);
    assert.match(plain, /colour the flavour with its <setting_palette> line/);
    assert.match(plain, /A \[contrast\] flavour.*fits only an ironic, comic or eerie story/);
    assert.match(plain, /beat cues go to a drums track only when one is allowed, otherwise bass and harmony carry them/);
    assert.match(plain, /nudges, not limits: the brief's named timbres and the motif's instrument still lead/);
    assert.ok(plain.indexOf('<mood_palette>\n') < plain.indexOf('<music_brief>'));

    const withStory = getComposerPrompt(character, { ...options, story: '<message speaker="Vera">She smiles.</message>' });
    assert.match(withStory, /fit the scene in <recent_story> and the character/);
});

const wildRoll = {
    level: 'wild',
    style: 'synthwave',
    styleLabel: 'Synthwave',
    roles: { melody: 'lead_2_sawtooth', bass: 'synth_bass_1', harmony: 'pad_3_polysynth', counter: 'lead_1_square', texture: 'pad_8_sweep' },
    drumKit: 'tr808',
    groove: 'half_time',
    feel: 'straight',
    rolledStyle: 'synthwave',
};

test('the arrangement section states the rolled style, instruments, kit and groove as binding', () => {
    const section = arrangementToPromptSection(wildRoll);
    assert.ok(section.startsWith('<arrangement>\nRolled for this generation and binding'));
    assert.match(section, /the same melody, a new orchestration/);
    assert.match(section, /- Style: Synthwave \(80s retro synths/);
    assert.match(section, /- melody: lead_2_sawtooth \(Lead 2 Sawtooth\)/);
    assert.match(section, /- texture: pad_8_sweep/);
    assert.match(section, /- Drums: the 808 kit \(long booming sub kick.*\)\. Write a drums track\./);
    assert.match(section, /- Groove: half-time: kick on 1/);
    assert.ok(section.endsWith('\n</arrangement>'));
    assert.equal(arrangementToPromptSection(null), '');

    const standard = arrangementToPromptSection({ ...wildRoll, roles: { bass: 'synth_bass_1', texture: 'pad_8_sweep' } });
    assert.match(standard, /- melody, harmony, counter: choose instruments that belong to Synthwave/);
    const focused = arrangementToPromptSection({ ...wildRoll, style: null, styleLabel: null, roles: {}, drumKit: 'none', groove: 'waltz' });
    assert.doesNotMatch(focused, /Style:/);
    assert.match(focused, /Instruments for melody, bass, harmony, counter, texture: yours to choose/);
    assert.match(focused, /- Drums: none\. Write no drums track/);
});

test('a rolled kit asks for drums even without them in the brief, and fixes the instruments', () => {
    const story = '<message speaker="Vera">She smiles.</message>';
    const seed = { era: 'baroque', textureBias: 'airy', register: 'wide leaps', ornament: 'almost none', harmonicMotion: 'static drone', groove: 'drifting' };
    const prompt = getComposerPrompt(character, { ...options, meter: '4/4', loopBeats: 32, story, arrangement: wildRoll, varietySeed: seed });
    assert.match(prompt, /"role":"drums","instrument":"drum_kit"/);
    assert.match(prompt, /Drums: play the <arrangement> groove, varied/);
    assert.match(prompt, /<arrangement> fixes the instrument for melody, bass, harmony, counter, texture: use exactly those/);
    assert.match(prompt, /Use the brief's timbres where they fit the <arrangement> style/);
    assert.match(prompt, /Within <arrangement>, the flavour shapes harmony, rhythm, register and dynamics/);
    assert.doesNotMatch(prompt, /you may add a drums track/);
    assert.match(prompt, /<variation_seed>texture: airy; register: wide leaps; ornament: almost none; harmony motion: static drone<\/variation_seed>/);
    assert.ok(prompt.indexOf('<arrangement>\n') > prompt.indexOf('<music_brief>'));
    assert.ok(prompt.indexOf('<arrangement>\n') < prompt.indexOf('<recent_story>\n'));
});

test('a roll of no drums forbids them, even when the brief or the scene would add them', () => {
    const brief = parseBrief({ timbre: { drums: 'drum_kit' } });
    const story = '<message speaker="Vera">Steel rings in the dark.</message>';
    const arrangement = { ...wildRoll, drumKit: 'none', groove: 'flowing' };
    const prompt = getComposerPrompt(character, { ...options, brief, story, arrangement });
    assert.doesNotMatch(prompt, /"role":"drums"/);
    assert.match(prompt, /- Write no drums track: one part acts as percussion/);
    assert.doesNotMatch(prompt, /you may add a drums track/);
    assert.match(prompt, /Write the tracks in this order: melody, bass, harmony, counter, texture\./);
});

test('a focused roll keeps the seed\'s era and frees the instruments', () => {
    const arrangement = rollArrangement({ level: 'focused', meter: '3/4', random: createRandom(9) });
    const seed = sampleVarietySeed('focused', () => 0);
    const prompt = getComposerPrompt(character, { ...options, arrangement, varietySeed: seed });
    assert.match(prompt, /<variation_seed>era bias: /);
    assert.doesNotMatch(prompt, /<variation_seed>[^<]*groove:/);
    assert.doesNotMatch(prompt, /fixes the instrument/);
    assert.match(prompt, /Use the brief's timbres where it names them/);
});
