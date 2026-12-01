// Arrangement dice: a style, its instruments per role, a drum kit and a groove,
// rolled on the client before the composer call, so two themes for the same
// character do not keep landing on the model's favourite orchestration. No
// model call is made: the roll goes into the one composer prompt, and the
// rolled instruments are enforced on the parsed score.
//
// The style is rolled first, then each role from that style's pools, so the
// result stays coherent (no tuba in a synthwave track). The Theme variety
// setting decides how much of the roll is binding.
import { DRUM_KITS } from './drum-synth.mjs';
import { DRUMS_ROLE, INSTRUMENTS } from './score.mjs';

export const NO_DRUMS = 'none';

// The pitched roles a style fills, in score order.
export const DICE_ROLES = Object.freeze(['melody', 'bass', 'harmony', 'counter', 'texture']);

// feel: the swing playback applies ('swing' or 'straight'), or null to keep
// the brief's. meters: the meters the groove works in.
const groove = (label, text, meters, feel = null) => Object.freeze({ label, text, meters: Object.freeze(meters), feel });
const BOTH = ['3/4', '4/4'];
export const GROOVES = Object.freeze({
    straight: groove('straight', 'steady straight eighths, the downbeat clear, accents on the backbeat', BOTH, 'straight'),
    backbeat: groove('backbeat', 'kick on 1 and 3, snare on 2 and 4, eighth-note hats', ['4/4'], 'straight'),
    half_time: groove('half-time', 'half-time: kick on 1 and the "and" of 2, snare only on beat 3, hats in eighths or sixteenths; it feels half as fast as the tempo', ['4/4'], 'straight'),
    four_on_the_floor: groove('four-on-the-floor', 'four-on-the-floor: kick on every beat, open hat on every off-beat, clap on 2 and 4', ['4/4'], 'straight'),
    motorik: groove('motorik', 'motorik drive: kick on every beat, even unbroken eighths in hats and bass, no swing', ['4/4'], 'straight'),
    breakbeat: groove('breakbeat', 'breakbeat: syncopated kick (1, the "and" of 2, the "and" of 3), snare on 2 and 4 with ghost notes, busy sixteenth hats', ['4/4'], 'straight'),
    shuffle: groove('shuffle', 'shuffle: swung eighths with a triplet lilt, the backbeat firm', BOTH, 'swing'),
    swing: groove('swing', 'jazz swing: ride in "spang-a-lang", hi-hat on 2 and 4, feathered kick, walking quarter-note bass', BOTH, 'swing'),
    bossa: groove('bossa', 'bossa nova: kick on 1 and the "and" of 2, rim on a two-bar 3-2 clave, syncopated guitar-style comping', ['4/4'], 'straight'),
    tresillo: groove('3+3+2', 'tresillo 3+3+2: accents on beats 1, the "and" of 2, and 4 in every bar, bass locked to them', ['4/4'], 'straight'),
    march: groove('march', 'march: snare rudiments and rolls, kick on 1 and 3, bass on the strong beats', ['4/4'], 'straight'),
    waltz: groove('waltz', 'waltz: low note on 1, light chords on 2 and 3 (oom-pah-pah)', ['3/4']),
    lilt: groove('jig lilt', 'compound lilt: each beat felt in three, long-short dance rhythm, accent on 1', ['3/4'], 'swing'),
    flowing: groove('flowing', 'no beat to speak of: long notes and slow arpeggios over a gentle pulse, rubato-like phrasing', BOTH),
});

const style = (label, description, pools) => Object.freeze({
    label,
    description,
    ...Object.fromEntries(Object.entries(pools).map(([key, values]) => [key, Object.freeze(values)])),
});

// Per role, a pool of General MIDI instruments (score.mjs INSTRUMENTS); kits
// from DRUM_KITS or NO_DRUMS; grooves from GROOVES.
export const STYLES = Object.freeze({
    lofi: style('Lo-fi', 'lo-fi hip hop: dusty, mellow, laid back, jazzy seventh chords', {
        melody: ['electric_piano_1', 'vibraphone', 'electric_guitar_clean', 'flute', 'acoustic_guitar_nylon'],
        bass: ['fretless_bass', 'acoustic_bass', 'electric_bass_finger'],
        harmony: ['electric_piano_1', 'electric_piano_2', 'acoustic_grand_piano', 'electric_guitar_jazz'],
        counter: ['vibraphone', 'flute', 'electric_guitar_clean', 'muted_trumpet'],
        texture: ['pad_2_warm', 'string_ensemble_2', 'pad_1_new_age'],
        kits: ['lofi', 'brushes'],
        grooves: ['half_time', 'shuffle', 'backbeat'],
    }),
    orchestral: style('Orchestral', 'film-score orchestra: broad strings, horns, woodwind colour', {
        melody: ['french_horn', 'violin', 'flute', 'oboe', 'trumpet', 'cello'],
        bass: ['contrabass', 'tuba', 'cello'],
        harmony: ['string_ensemble_1', 'tremolo_strings', 'brass_section', 'orchestral_harp'],
        counter: ['oboe', 'clarinet', 'french_horn', 'violin', 'flute'],
        texture: ['string_ensemble_2', 'choir_aahs', 'pizzicato_strings', 'orchestral_harp', 'timpani'],
        kits: [NO_DRUMS, NO_DRUMS, 'hand'],
        grooves: ['march', 'flowing', 'straight', 'waltz'],
    }),
    synthwave: style('Synthwave', '80s retro synths: arpeggiated bass, bright leads, gated drums, neon pads', {
        melody: ['lead_2_sawtooth', 'lead_1_square', 'synth_brass_1', 'lead_7_fifths'],
        bass: ['synth_bass_1', 'synth_bass_2'],
        harmony: ['pad_3_polysynth', 'synth_strings_1', 'electric_piano_2', 'synth_brass_2'],
        counter: ['lead_1_square', 'electric_guitar_clean', 'lead_3_calliope'],
        texture: ['pad_8_sweep', 'pad_7_halo', 'synth_strings_2', 'pad_1_new_age'],
        kits: ['tr909', 'tr808'],
        grooves: ['motorik', 'four_on_the_floor', 'backbeat', 'half_time', 'straight'],
    }),
    jazz: style('Jazz combo', 'small jazz combo: extended chords, walking bass, call and response', {
        melody: ['tenor_sax', 'muted_trumpet', 'alto_sax', 'vibraphone', 'electric_guitar_jazz', 'clarinet'],
        bass: ['acoustic_bass', 'fretless_bass'],
        harmony: ['acoustic_grand_piano', 'electric_piano_1', 'electric_guitar_jazz', 'drawbar_organ'],
        counter: ['muted_trumpet', 'trombone', 'vibraphone', 'alto_sax'],
        texture: ['string_ensemble_2', 'voice_oohs', 'pad_2_warm'],
        kits: ['brushes'],
        grooves: ['swing', 'shuffle', 'bossa'],
    }),
    folk: style('Folk', 'acoustic folk: strummed and picked strings, fiddle and whistle, a dance at the heart', {
        melody: ['fiddle', 'acoustic_guitar_steel', 'flute', 'recorder', 'banjo', 'harmonica', 'accordion'],
        bass: ['acoustic_bass', 'contrabass'],
        harmony: ['acoustic_guitar_steel', 'acoustic_guitar_nylon', 'accordion', 'dulcimer'],
        counter: ['fiddle', 'whistle', 'recorder', 'harmonica'],
        texture: ['reed_organ', 'string_ensemble_2', 'dulcimer'],
        kits: ['hand', NO_DRUMS, 'brushes'],
        grooves: ['lilt', 'waltz', 'straight', 'shuffle'],
    }),
    rock: style('Rock', 'band rock: guitar riffs, driving bass, a big backbeat', {
        melody: ['overdriven_guitar', 'distortion_guitar', 'electric_guitar_clean', 'rock_organ'],
        bass: ['electric_bass_pick', 'electric_bass_finger'],
        harmony: ['distortion_guitar', 'overdriven_guitar', 'rock_organ', 'electric_guitar_clean'],
        counter: ['electric_guitar_clean', 'rock_organ', 'overdriven_guitar'],
        texture: ['string_ensemble_1', 'rock_organ', 'pad_3_polysynth'],
        kits: ['acoustic'],
        grooves: ['backbeat', 'half_time', 'straight', 'shuffle'],
    }),
    trap: style('Trap', 'trap: booming 808 bass, rolling hats, sparse dark melody', {
        melody: ['lead_2_sawtooth', 'music_box', 'flute', 'pizzicato_strings', 'celesta'],
        bass: ['synth_bass_1', 'synth_bass_2', 'lead_8_bass__lead'],
        harmony: ['pad_3_polysynth', 'electric_piano_2', 'choir_aahs', 'string_ensemble_1'],
        counter: ['pizzicato_strings', 'glockenspiel', 'lead_6_voice'],
        texture: ['pad_7_halo', 'pad_4_choir', 'synth_choir', 'fx_4_atmosphere'],
        kits: ['tr808'],
        grooves: ['half_time', 'breakbeat'],
    }),
    ambient: style('Ambient', 'ambient: slow-moving harmony, space and shimmer, few onsets', {
        melody: ['celesta', 'vibraphone', 'flute', 'shakuhachi', 'electric_piano_2', 'acoustic_grand_piano', 'kalimba'],
        bass: ['fretless_bass', 'contrabass', 'synth_bass_2'],
        harmony: ['pad_1_new_age', 'pad_2_warm', 'synth_strings_2', 'pad_5_bowed'],
        counter: ['guitar_harmonics', 'pan_flute', 'vibraphone', 'voice_oohs'],
        texture: ['pad_7_halo', 'fx_4_atmosphere', 'pad_8_sweep', 'fx_3_crystal', 'pad_6_metallic'],
        kits: [NO_DRUMS, NO_DRUMS, 'lofi'],
        grooves: ['flowing', 'half_time'],
    }),
    chamber: style('Chamber', 'chamber ensemble: a few acoustic voices in close counterpoint', {
        melody: ['violin', 'flute', 'oboe', 'clarinet', 'cello'],
        bass: ['cello', 'contrabass', 'bassoon'],
        harmony: ['acoustic_grand_piano', 'harpsichord', 'string_ensemble_2', 'orchestral_harp'],
        counter: ['viola', 'clarinet', 'bassoon', 'flute', 'oboe'],
        texture: ['pizzicato_strings', 'orchestral_harp', 'string_ensemble_2'],
        kits: [NO_DRUMS],
        grooves: ['flowing', 'waltz', 'straight', 'lilt'],
    }),
    latin: style('Latin', 'Latin: syncopated guitar and piano montunos, hand drums, bright brass', {
        melody: ['trumpet', 'acoustic_guitar_nylon', 'flute', 'alto_sax', 'marimba', 'tango_accordion'],
        bass: ['acoustic_bass', 'electric_bass_finger'],
        harmony: ['acoustic_guitar_nylon', 'acoustic_grand_piano', 'electric_piano_1', 'tango_accordion'],
        counter: ['trombone', 'flute', 'marimba', 'vibraphone'],
        texture: ['string_ensemble_2', 'brass_section', 'steel_drums'],
        kits: ['hand'],
        grooves: ['bossa', 'tresillo', 'straight'],
    }),
    chiptune: style('Chiptune', 'chiptune: 8-bit square and pulse leads, fast arpeggios', {
        melody: ['lead_1_square', 'lead_3_calliope', 'lead_4_chiff', 'lead_2_sawtooth'],
        bass: ['synth_bass_2', 'synth_bass_1', 'lead_8_bass__lead'],
        harmony: ['lead_1_square', 'lead_3_calliope', 'lead_4_chiff', 'percussive_organ'],
        counter: ['lead_4_chiff', 'lead_3_calliope', 'xylophone'],
        texture: ['lead_7_fifths', 'pad_3_polysynth', 'synth_strings_2'],
        kits: ['tr909', 'tr808'],
        grooves: ['straight', 'backbeat', 'breakbeat', 'shuffle'],
    }),
    funk: style('Funk', 'funk: tight syncopated sixteenths, slap bass, stabbing clav and horns', {
        melody: ['clavinet', 'electric_guitar_muted', 'alto_sax', 'synth_brass_1', 'tenor_sax'],
        bass: ['slap_bass_1', 'slap_bass_2', 'electric_bass_finger', 'synth_bass_1'],
        harmony: ['clavinet', 'electric_piano_1', 'electric_guitar_muted', 'drawbar_organ', 'brass_section'],
        counter: ['brass_section', 'alto_sax', 'electric_guitar_clean', 'synth_brass_1'],
        texture: ['string_ensemble_1', 'synth_strings_1', 'drawbar_organ', 'pad_3_polysynth'],
        kits: ['acoustic', 'tr909'],
        grooves: ['backbeat', 'breakbeat', 'four_on_the_floor', 'shuffle'],
    }),
    medieval: style('Medieval', 'early music: recorders, lute and harp, drones, modal dances', {
        melody: ['recorder', 'pan_flute', 'fiddle', 'ocarina', 'flute', 'shanai'],
        bass: ['cello', 'contrabass'],
        harmony: ['harpsichord', 'orchestral_harp', 'dulcimer', 'acoustic_guitar_nylon'],
        counter: ['recorder', 'oboe', 'viola'],
        texture: ['reed_organ', 'choir_aahs', 'bagpipe'],
        kits: ['hand', NO_DRUMS],
        grooves: ['lilt', 'march', 'waltz', 'straight'],
    }),
});
export const STYLE_IDS = Object.freeze(Object.keys(STYLES));

// What each Theme variety level makes binding; everything is still rolled, so
// the random sequence (and a seeded test) does not depend on the level.
export const VARIETY_BINDINGS = Object.freeze({
    focused: Object.freeze({ style: false, roles: Object.freeze([]) }),
    standard: Object.freeze({ style: true, roles: Object.freeze(['bass', 'texture']) }),
    wild: Object.freeze({ style: true, roles: DICE_ROLES }),
});

// The rolls remembered per character, to avoid immediate repeats.
const HISTORY_PER_CHARACTER = 3;
const HISTORY_CHARACTERS = 40;
// How many of the last rolls' styles are avoided.
const STYLE_MEMORY = 2;

function pick(values, random) {
    return values[Math.floor(random() * values.length) % values.length];
}

// values without the excluded ones, unless that leaves nothing.
function without(values, excluded) {
    const left = values.filter(value => !excluded.includes(value));
    return left.length > 0 ? left : values;
}

// level: 'focused' | 'standard' | 'wild'; meter: the brief's; history: this
// character's earlier rolls ({ style, melody, drumKit, groove }), oldest first.
// Returns { level, style (id or null when not binding), styleLabel,
// description, roles (role -> instrument, binding ones only), drumKit (a kit
// id or NO_DRUMS), groove (a GROOVES id), feel ('swing', 'straight' or null),
// rolledStyle }.
export function rollArrangement({ level = 'standard', meter = '4/4', history = [], random = Math.random } = {}) {
    const binding = VARIETY_BINDINGS[level] ?? VARIETY_BINDINGS.standard;
    const last = history.at(-1);
    const styleId = pick(without(STYLE_IDS, history.slice(-STYLE_MEMORY).map(entry => entry.style)), random);
    const chosen = STYLES[styleId];
    const rolledRoles = {};
    for (const role of DICE_ROLES) {
        const pool = role === 'melody' && last?.melody ? without(chosen[role], [last.melody]) : chosen[role];
        rolledRoles[role] = pick(pool, random);
    }
    const drumKit = pick(chosen.kits, random);
    const fitting = chosen.grooves.filter(id => GROOVES[id].meters.includes(meter));
    const grooves = fitting.length > 0 ? fitting : ['straight'];
    const sameKit = last && last.drumKit === drumKit;
    const grooveId = pick(sameKit ? without(grooves, [last.groove]) : grooves, random);
    return {
        level: VARIETY_BINDINGS[level] ? level : 'standard',
        style: binding.style ? styleId : null,
        styleLabel: binding.style ? chosen.label : null,
        description: binding.style ? chosen.description : null,
        roles: Object.fromEntries(binding.roles.map(role => [role, rolledRoles[role]])),
        drumKit,
        groove: grooveId,
        feel: GROOVES[grooveId].feel,
        rolledStyle: styleId,
    };
}

// The history store (character key -> recent rolls) with this roll added:
// a new object, at most HISTORY_PER_CHARACTER rolls per character and
// HISTORY_CHARACTERS characters (the least recently rolled dropped).
export function rememberArrangement(store, key, roll) {
    const entry = {
        style: roll.rolledStyle,
        melody: roll.roles.melody ?? null,
        drumKit: roll.drumKit,
        groove: roll.groove,
    };
    const previous = store && typeof store === 'object' && Array.isArray(store[key]) ? store[key] : [];
    const others = Object.entries(store && typeof store === 'object' ? store : {}).filter(([name]) => name !== key);
    const kept = others.slice(Math.max(0, others.length - (HISTORY_CHARACTERS - 1)));
    return Object.fromEntries([...kept, [key, [...previous, entry].slice(-HISTORY_PER_CHARACTER)]]);
}

// The roll history of one character from the store, oldest first.
export function getArrangementHistory(store, key) {
    const history = store && typeof store === 'object' ? store[key] : null;
    return Array.isArray(history) ? history.filter(entry => entry && typeof entry === 'object') : [];
}

// A short name for an instrument: pad_2_warm -> "warm pad", lead_2_sawtooth ->
// "sawtooth lead", synth_bass_1 -> "synth bass".
export function shortInstrumentName(name) {
    const words = name.replace(/__/g, '_').split('_').filter(word => !/^\d+$/.test(word));
    if (words[0] === 'pad' || words[0] === 'lead') {
        const rest = words.slice(1);
        return (rest.includes(words[0]) ? rest : [...rest, words[0]]).join(' ');
    }
    return words.join(' ');
}

const ROLE_SUFFIX = Object.freeze({ melody: 'lead', bass: 'bass', harmony: 'chords', counter: 'counter', texture: 'texture' });

// The roll for the settings panel, e.g. "Synthwave: sawtooth lead, synth bass,
// 808 kit, half-time".
export function describeArrangement(roll) {
    if (!roll) {
        return '';
    }
    const parts = DICE_ROLES
        .filter(role => roll.roles[role])
        .map(role => {
            const name = shortInstrumentName(roll.roles[role]);
            return name.split(' ').includes(ROLE_SUFFIX[role]) ? name : `${name} ${ROLE_SUFFIX[role]}`;
        });
    parts.push(roll.drumKit === NO_DRUMS ? 'no drums' : DRUM_KITS[roll.drumKit]?.label ?? roll.drumKit);
    parts.push(GROOVES[roll.groove]?.label ?? roll.groove);
    return `${roll.styleLabel ?? 'Groove'}: ${parts.join(', ')}`;
}

// The parsed score with the roll enforced: a rolled role keeps its rolled
// instrument whatever the model wrote, a drums track is dropped when the roll
// has none, and the score carries the rolled kit for playback.
export function enforceArrangement(score, roll, { warn = console.warn } = {}) {
    if (!roll) {
        return score;
    }
    const tracks = score.tracks
        .filter(track => {
            if (track.role === DRUMS_ROLE && roll.drumKit === NO_DRUMS) {
                warn(`[Leitmotif] The arrangement has no drums, but the score wrote a drums track; dropped it.`);
                return false;
            }
            return true;
        })
        .map(track => {
            const rolled = roll.roles[track.role];
            if (!rolled || rolled === track.instrument || !Object.hasOwn(INSTRUMENTS, rolled)) {
                return track;
            }
            warn(`[Leitmotif] The ${track.role} track used ${track.instrument}; the arrangement rolled ${rolled}, so it plays that.`);
            return { ...track, instrument: rolled };
        });
    if (roll.drumKit !== NO_DRUMS && !tracks.some(track => track.role === DRUMS_ROLE)) {
        warn(`[Leitmotif] The arrangement rolled the ${roll.drumKit} kit, but the score has no drums track.`);
    }
    return {
        ...score,
        tracks,
        ...(roll.drumKit === NO_DRUMS ? {} : { drumKit: roll.drumKit }),
    };
}
