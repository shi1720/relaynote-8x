import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { clipKey, clipUrl, emptyWorkspace, extractRecap, formatTime, parseClip, parseImport,
  parseTimestamp, readWorkspace, searchMeetings, snippet, toggleEntry, writeWorkspace } from '../src/model.js';

const example = [
  '[00:00] Sam: Today we will review the onboarding pilot.',
  '00:17.250 Avery: Decision: keep the old onboarding available.',
  '[00:51] Sam: I’ll update the invite error dashboard on Monday.',
  'The mobile cohort needs a separate view.',
  'Avery: Open question: do we include self-serve teams?',
].join('\n');

test('import preserves source text, continuation lines, and optional timestamps', () => {
  const turns = parseImport(example.replaceAll('\n', '\r\n'));
  assert.equal(turns.length, 4);
  assert.deepEqual(turns.map(({ start, end }) => [start, end]), [[0, 17.25], [17.25, 51], [51, null], [null, null]]);
  assert.equal(turns[0].speaker, 'Sam');
  assert.match(turns[2].text, /Monday\. The mobile cohort/);
  assert.equal(turns[3].id, 't4');
});

test('import reports empty, badly formatted, invalid-clock, and oversized input', () => {
  assert.throws(() => parseImport('  '), /speaker-labelled/);
  assert.throws(() => parseImport('No speaker.'), /line 1/);
  assert.throws(() => parseImport('Sam: Hello\n[00:99] Lee: Yes'), /invalid timestamp/);
  assert.throws(() => parseImport('[00:01] : missing name'), /speaker/i);
  assert.throws(() => parseImport('x'.repeat(500001)), /500,000/);
});

test('extractive recap keeps decisions, commitments, and questions tied to their original wording', () => {
  const turns = parseImport(example);
  const recap = extractRecap(turns);
  assert.equal(recap.decisions[0].source, 't2');
  assert.equal(recap.decisions[0].title, turns[1].text);
  assert.equal(recap.actions.find((action) => action.source === 't3').owner, 'Sam');
  assert.equal(recap.evidence[0].source, 't4');
  assert.deepEqual(recap.executive.extracts.map((item) => item.source), ['t2']);
  assert.ok(recap.product.extracts.every((item) => turns.some((turn) => turn.text === item.title)));
  assert.equal(extractRecap(parseImport('Lee: Action: Alex to send the note.')).actions[0].owner, null);
  const neutral = extractRecap(parseImport('Lee: Hi.\nAlex: Hello.'));
  assert.equal(neutral.actions.length, 0);
  assert.equal(neutral.decisions.length, 0);
  assert.equal(neutral.product.extracts.length, 2);
});

test('timestamp parsing admits long calls and preserves zero and millisecond precision', () => {
  assert.equal(parseTimestamp(' 1:02:03.125 '), 3723.125);
  assert.equal(parseTimestamp('59:46'), 3586);
  assert.equal(parseTimestamp('00:00'), 0);
  for (const invalid of ['1', '0:2', '0:61', '0:60:00', '-1:20', '0:02.1111', '999999:00']) {
    assert.equal(parseTimestamp(invalid), null);
  }
  assert.equal(formatTime(3723.5), '1:02:03');
  assert.equal(formatTime(null), '—');
});

test('portable clip links retain a Pages project path and reject malformed references', () => {
  const url = new URL(clipUrl('https://example.test/relaynote/?stale=1#workspace', 'launch-review', 't4'));
  assert.equal(url.pathname, '/relaynote/');
  assert.equal(url.hash, '');
  assert.equal(url.search, '?clip=launch-review.t4');
  assert.deepEqual(parseClip(url.search), { meetingId: 'launch-review', turnId: 't4' });
  assert.equal(parseClip('?other=1'), null);
  for (const invalid of ['?clip=', '?clip=x.t0', '?clip=../x.t2', '?clip=x.t2&clip=x.t3']) {
    assert.deepEqual(parseClip(invalid), { invalid: true });
  }
});

test('search covers titles, local transcripts, and late turns in the full corpus', async () => {
  const corpus = JSON.parse(await readFile(new URL('../public/media/icsi-bmr019.json', import.meta.url), 'utf8'));
  const meetings = [
    { id: 'research', title: 'Speech research', turns: corpus.map(([id, speaker, start, end, text]) => ({ id, speaker, start, end, text })) },
    { id: 'imported', title: 'Pilot review', turns: parseImport(example) },
  ];
  assert.equal(searchMeetings(meetings, 'PILOT REVIEW')[0].meetingId, 'imported');
  const local = searchMeetings(meetings, 'mobile cohort').find((item) => item.meetingId === 'imported');
  assert.equal(local.turnId, 't3');
  assert.match(local.snippet, /mobile cohort/);
  const final = meetings[0].turns.findLast((turn) => turn.text.length > 40);
  assert.ok(final.start > 3000);
  assert.ok(searchMeetings(meetings, final.text).some((result) => result.turnId === final.id));
  assert.deepEqual(searchMeetings(meetings, '  '), []);
  assert.match(snippet('a'.repeat(200) + ' exact match', ['exact']), /….*exact match/);
});

test('local persistence round-trips imports, action completion and saved turns', () => {
  const rows = new Map();
  const storage = { getItem: (key) => rows.get(key), setItem: (key, value) => rows.set(key, value) };
  const key = clipKey('launch-review', 't5');
  let state = toggleEntry(emptyWorkspace(), 'done', key);
  state = toggleEntry(state, 'saved', key);
  state.imports.push({ id: 'local-example', turns: parseImport(example) });
  assert.equal(writeWorkspace(storage, state), true);
  assert.deepEqual(readWorkspace(storage), state);
  assert.equal(toggleEntry(state, 'done', key).done[key], undefined);
  assert.equal(state.saved[key], true);
  assert.deepEqual(readWorkspace({ getItem: () => '[broken JSON' }), emptyWorkspace());
  assert.equal(writeWorkspace({ setItem: () => { throw new Error('quota'); } }, state), false);
});

test('published assets contain timed fictional turns and an anonymized, complete-length ICSI transcript', async () => {
  const recording = JSON.parse(await readFile(new URL('../src/data/launch-recording.json', import.meta.url), 'utf8'));
  const corpus = JSON.parse(await readFile(new URL('../public/media/icsi-bmr019.json', import.meta.url), 'utf8'));
  const audio = await readFile(new URL('../public/media/launch-review.mp3', import.meta.url));
  assert.equal(recording.turns.length, 11);
  assert.equal(new Set(recording.turns.map((turn) => turn.speaker)).size, 4);
  assert.ok(recording.duration > 80 && recording.duration < 100);
  assert.ok(recording.turns.every(({ start, end }, index, turns) =>
    end > start + 1 && end <= (turns[index + 1]?.start ?? recording.duration)));
  assert.ok(recording.peaks.some((value) => value > 0.25));
  assert.ok(audio.length > 100_000 && audio.length < 750_000);
  assert.ok(corpus.length > 1_600);
  assert.ok(corpus.every(([, speaker, start, end, text], index) => /^Speaker [A-I]$/.test(speaker)
    && start <= end && start >= (corpus[index - 1]?.[2] ?? 0) && text.trim().length));
  assert.equal(new Set(corpus.map((turn) => turn[1])).size, 9);
  assert.ok(corpus.at(-1)[3] > 3500);
});
