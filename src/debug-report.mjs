// The debug report of the last generation, for feedback from real use: what
// was rolled, what each model call returned, every [Leitmotif] warning, the
// final score and the timings, plus the user's own note. The record has the
// shape of a tools/music-eval/generate.mjs record (model, character, calls,
// brief, composerPrompt, score, failure), so render-audio.mjs renders a
// downloaded report as it is.

// Wraps target.warn and target.error (a console) so the calls whose first
// argument starts with tag are also recorded; restore() puts them back. The
// original methods are always called.
export function captureLogs(target, tag, { now = Date.now } = {}) {
    const entries = [];
    const originals = { warn: target.warn, error: target.error };
    for (const level of ['warn', 'error']) {
        const original = originals[level];
        target[level] = (...args) => {
            if (typeof args[0] === 'string' && args[0].startsWith(tag)) {
                entries.push({ level, at: now(), message: args.map(formatArgument).join(' ') });
            }
            return original.apply(target, args);
        };
    }
    return {
        entries,
        restore() {
            target.warn = originals.warn;
            target.error = originals.error;
        },
    };
}

function formatArgument(value) {
    if (typeof value === 'string') {
        return value;
    }
    if (value instanceof Error) {
        return `${value.name}: ${value.message}`;
    }
    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
}

// A fresh record for one generation.
export function createDebugRecord({ version, model, api, character, settings, now = Date.now }) {
    const { arrangementHistory, ...shownSettings } = settings ?? {};
    return {
        kind: 'leitmotif-debug-report',
        version,
        model: model || api || 'unknown',
        api: api || null,
        character,
        settings: shownSettings,
        startedAt: new Date(now()).toISOString(),
        startedMs: now(),
        calls: [],
        warnings: [],
        note: '',
    };
}

// One model call: stage ('brief' or 'score'), the reply text (or null), how
// long it took, and the error it raised or the parser reported, if any.
export function recordCall(record, { stage, text, seconds, error, cached = false }) {
    record.calls.push({
        stage,
        cached,
        seconds: typeof seconds === 'number' ? Math.round(seconds * 10) / 10 : null,
        length: typeof text === 'string' ? text.length : null,
        text: typeof text === 'string' ? text : null,
        error: error ? formatArgument(error) : null,
    });
}

// The record closed: the score summary, the failure, the total time.
export function finishDebugRecord(record, { score, failure, warnings = [], now = Date.now }) {
    record.warnings = warnings.map(entry => ({ ...entry, at: Math.round((entry.at - record.startedMs) / 100) / 10 }));
    record.totalSeconds = Math.round((now() - record.startedMs) / 100) / 10;
    if (score) {
        record.score = score;
        record.tracks = score.tracks.map(track => `${track.role}: ${track.instrument} (${track.events.length} events)`);
    }
    if (failure) {
        record.failure = formatArgument(failure);
    }
    return record;
}

// The lines the settings panel shows for a record.
export function summarizeDebugRecord(record) {
    if (!record) {
        return ['No generation yet.'];
    }
    const scoreCalls = record.calls.filter(call => call.stage === 'score');
    const briefCall = record.calls.find(call => call.stage === 'brief');
    const lines = [
        `${record.character} — ${record.failure ? `failed: ${record.failure}` : 'ok'} in ${record.totalSeconds ?? '?'} s, model ${record.model}`,
        record.arrangementText && `Roll: ${record.arrangementText}`,
        briefCall && `Analysis: ${briefCall.cached ? 'cached' : `${briefCall.seconds} s${briefCall.error ? `, ${briefCall.error}` : ''}`}`,
        scoreCalls.length > 0 && `Composer: ${scoreCalls.map((call, index) => `try ${index + 1} ${call.seconds} s${call.error ? ` (${call.error})` : ''}`).join('; ')}`,
        record.score && `Score: ${record.score.tempo} BPM ${record.score.meter}, ${record.score.loopBeats} beats, ${record.score.feel}${record.score.drumKit ? `, ${record.score.drumKit} drums` : ''}`,
        ...(record.tracks ?? []).map(track => `  ${track}`),
        record.warnings.length > 0 ? `Warnings (${record.warnings.length}):` : 'No warnings.',
        ...record.warnings.slice(0, 12).map(entry => `  ${entry.message.replace(/^\[Leitmotif\]\s*/, '')}`),
        record.warnings.length > 12 && `  … ${record.warnings.length - 12} more in the report`,
    ];
    return lines.filter(Boolean);
}

const COMPACT_TEXT = 4000;

// The record for the clipboard: no composer prompt (it holds the card and the
// chat), reply texts cut to their first and last characters.
export function compactDebugRecord(record) {
    const cut = text => (typeof text === 'string' && text.length > COMPACT_TEXT
        ? `${text.slice(0, COMPACT_TEXT / 2)}\n…[${text.length - COMPACT_TEXT} characters cut]…\n${text.slice(-COMPACT_TEXT / 2)}`
        : text);
    const { composerPrompt, startedMs, ...rest } = record;
    return { ...rest, composerPromptLength: composerPrompt?.length ?? 0, calls: record.calls.map(call => ({ ...call, text: cut(call.text) })) };
}

// The full record as a file: the prompt and every reply included.
export function serializeDebugRecord(record, { compact = false } = {}) {
    const { startedMs, ...full } = record;
    return JSON.stringify(compact ? compactDebugRecord(record) : full, null, 1);
}

export function getDebugFileName(record) {
    const name = String(record?.character ?? 'theme').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'theme';
    const stamp = String(record?.startedAt ?? '').replace(/[:.]/g, '-').slice(0, 19);
    return `leitmotif-debug-${name}-${stamp}.json`;
}
