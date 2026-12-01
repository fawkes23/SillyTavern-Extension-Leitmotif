// Tests for debug-report.mjs: log capture, the record of one generation, the
// panel summary, the compact clipboard form and the file name.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
    captureLogs,
    compactDebugRecord,
    createDebugRecord,
    finishDebugRecord,
    getDebugFileName,
    recordCall,
    serializeDebugRecord,
    summarizeDebugRecord,
} from '../src/debug-report.mjs';

function fakeConsole() {
    const seen = [];
    return { seen, warn: (...args) => seen.push(['warn', ...args]), error: (...args) => seen.push(['error', ...args]) };
}

test('captureLogs records only tagged warnings and errors, still logs everything, and restores', () => {
    const target = fakeConsole();
    const { warn, error } = target;
    const capture = captureLogs(target, '[Leitmotif]', { now: () => 5 });
    target.warn('[Leitmotif] Track 2 named an unknown instrument; using flute instead.', { track: 2 });
    target.warn('someone else');
    target.error('[Leitmotif]', new Error('boom'));
    assert.equal(target.seen.length, 3);
    assert.deepEqual(capture.entries, [
        { level: 'warn', at: 5, message: '[Leitmotif] Track 2 named an unknown instrument; using flute instead. {"track":2}' },
        { level: 'error', at: 5, message: '[Leitmotif] Error: boom' },
    ]);
    capture.restore();
    assert.equal(target.warn, warn);
    assert.equal(target.error, error);
});

function sampleRecord() {
    let clock = 1000;
    const now = () => clock;
    const record = createDebugRecord({
        version: '0.2.3',
        api: 'openai',
        model: 'claude-opus',
        character: 'Vera / Co',
        settings: { variety: 'wild', arrangementHistory: { Vera: [] } },
        now,
    });
    recordCall(record, { stage: 'brief', cached: true });
    recordCall(record, { stage: 'score', text: 'x'.repeat(9000), seconds: 41.26, error: new Error('Track 1 must contain 1 to 48 timed events.') });
    recordCall(record, { stage: 'score', text: '{"tempo":90}', seconds: 30.04 });
    record.composerPrompt = 'the prompt with the card and the chat';
    record.arrangementText = 'Synthwave: sawtooth lead, synth bass, 808 kit, half-time';
    clock = 73500;
    const score = {
        tempo: 90, meter: '4/4', loopBeats: 32, feel: 'straight', drumKit: 'tr808',
        tracks: [{ role: 'melody', instrument: 'lead_2_sawtooth', events: [{}, {}] }, { role: 'drums', instrument: 'drum_kit', events: [{}] }],
    };
    finishDebugRecord(record, { score, warnings: [{ level: 'warn', at: 3000, message: '[Leitmotif] The melody track used flute; the arrangement rolled lead_2_sawtooth, so it plays that.' }], now });
    return record;
}

test('a record has the eval record shape, leaves out the roll history, and times every call', () => {
    const record = sampleRecord();
    assert.equal(record.model, 'claude-opus');
    assert.equal(record.character, 'Vera / Co');
    assert.deepEqual(record.settings, { variety: 'wild' });
    assert.equal(record.calls.length, 3);
    assert.deepEqual(record.calls[0], { stage: 'brief', cached: true, seconds: null, length: null, text: null, error: null });
    assert.equal(record.calls[1].seconds, 41.3);
    assert.equal(record.calls[1].error, 'Error: Track 1 must contain 1 to 48 timed events.');
    assert.equal(record.totalSeconds, 72.5);
    assert.equal(record.warnings[0].at, 2);
    assert.deepEqual(record.tracks, ['melody: lead_2_sawtooth (2 events)', 'drums: drum_kit (1 events)']);
    assert.equal(record.score.drumKit, 'tr808');
    assert.equal(createDebugRecord({ character: 'A', now: () => 0 }).model, 'unknown');
});

test('the panel summary names the outcome, roll, calls, score, tracks and warnings', () => {
    const lines = summarizeDebugRecord(sampleRecord());
    assert.equal(lines[0], 'Vera / Co — ok in 72.5 s, model claude-opus');
    assert.ok(lines.includes('Roll: Synthwave: sawtooth lead, synth bass, 808 kit, half-time'));
    assert.ok(lines.includes('Analysis: cached'));
    assert.ok(lines.includes('Composer: try 1 41.3 s (Error: Track 1 must contain 1 to 48 timed events.); try 2 30 s'));
    assert.ok(lines.includes('Score: 90 BPM 4/4, 32 beats, straight, tr808 drums'));
    assert.ok(lines.includes('  melody: lead_2_sawtooth (2 events)'));
    assert.ok(lines.includes('Warnings (1):'));
    assert.ok(lines.includes('  The melody track used flute; the arrangement rolled lead_2_sawtooth, so it plays that.'));
    assert.deepEqual(summarizeDebugRecord(null), ['No generation yet.']);

    const failed = finishDebugRecord(createDebugRecord({ character: 'B', now: () => 0 }), { failure: new Error('cut off'), now: () => 2000 });
    assert.equal(summarizeDebugRecord(failed)[0], 'B — failed: Error: cut off in 2 s, model unknown');
    assert.ok(summarizeDebugRecord(failed).includes('No warnings.'));
});

test('the copied report leaves out the prompt and cuts long replies; the file keeps them', () => {
    const record = sampleRecord();
    const compact = compactDebugRecord(record);
    assert.equal(compact.composerPrompt, undefined);
    assert.equal(compact.composerPromptLength, record.composerPrompt.length);
    assert.ok(compact.calls[1].text.length < 4200);
    assert.match(compact.calls[1].text, /\[5000 characters cut\]/);
    assert.equal(compact.calls[2].text, '{"tempo":90}');
    assert.equal(record.calls[1].text.length, 9000);
    const full = JSON.parse(serializeDebugRecord(record));
    assert.equal(full.composerPrompt, record.composerPrompt);
    assert.equal(full.startedMs, undefined);
    assert.equal(full.score.tracks.length, 2);
    assert.equal(JSON.parse(serializeDebugRecord(record, { compact: true })).composerPrompt, undefined);
});

test('the file name is safe and dated', () => {
    const record = { character: 'Vera / Co', startedAt: '2026-12-01T10:20:30.123Z' };
    assert.equal(getDebugFileName(record), 'leitmotif-debug-Vera_Co-2026-12-01T10-20-30.json');
    assert.equal(getDebugFileName({}), 'leitmotif-debug-theme-.json');
});
