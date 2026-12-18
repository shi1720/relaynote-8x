export const STORAGE_KEY = 'relaynote.workspace.v1';

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const total = Math.floor(Math.max(seconds, 0));
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, '0');
  return minutes < 60
    ? `${String(minutes).padStart(2, '0')}:${rest}`
    : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${rest}`;
}

export function parseTimestamp(value) {
  const parts = value.trim().split(':');
  if (parts.length < 2 || parts.length > 3 ||
      !parts.slice(0, -1).every((part) => /^\d+$/.test(part)) ||
      !/^\d{2}(?:\.\d{1,3})?$/.test(parts.at(-1))) return null;
  const numbers = parts.map(Number);
  if (numbers.slice(1).some((part) => part >= 60)) return null;
  const total = numbers.reduce((time, part) => time * 60 + part, 0);
  return Number.isFinite(total) && total <= 86400 ? total : null;
}

const STAMP = '\\d+(?::\\d+){1,2}(?:\\.\\d{1,3})?';
const LINE = new RegExp(`^(?:(?:\\[(${STAMP})\\]|(${STAMP}))\\s+)?([^:\\[\\]\\d][^:\\[\\]]{0,55}):\\s*(.+)$`);

export function parseImport(input) {
  if (input.length > 500_000) throw new Error('Use a transcript under 500,000 characters.');
  const turns = [];
  for (const [index, raw] of input.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(LINE);
    if (!match) {
      if (/^\[?\d+[:.]|^[^:]+:\s*$/.test(line) || !turns.length) {
        throw new Error(`Check line ${index + 1}. Use “Speaker: Speech” or “[01:23] Speaker: Speech”.`);
      }
      turns.at(-1).text += ` ${line}`;
      continue;
    }
    const [, bracketed, plain, speaker, text] = match;
    if (!speaker.trim() || !text.trim()) throw new Error(`Line ${index + 1} needs a speaker and speech.`);
    const stamp = bracketed ?? plain;
    const start = stamp ? parseTimestamp(stamp) : null;
    if (stamp && start === null) throw new Error(`Line ${index + 1} has an invalid timestamp.`);
    turns.push({ id: `t${turns.length + 1}`, speaker: speaker.trim(), text: text.trim(), start, end: null });
  }
  if (!turns.length) throw new Error('Paste at least one speaker-labelled line.');
  for (let index = 0; index < turns.length - 1; index++) {
    const { start } = turns[index];
    const next = turns[index + 1].start;
    if (start !== null && next !== null && next > start) turns[index].end = next;
  }
  return turns;
}

const DECISION = /\bdecision\s*:|\b(?:we (?:agreed|decided|approved)|let[’']s (?:go with|keep|use)|we(?:'|’)ll go with)\b/i;
const ACTION = /\b(i|we)(?:(?:'|’)ll| will| can follow up)\b|\baction(?: item)?\s*:/i;
const QUESTION = /\?|\bopen question\b/i;

export function extractRecap(turns) {
  const decisions = [];
  const actions = [];
  const questions = [];
  for (const turn of turns) {
    const item = { title: turn.text, source: turn.id };
    const commitment = turn.text.match(ACTION);
    if (DECISION.test(turn.text)) decisions.push(item);
    else if (commitment) actions.push({ ...item, owner: commitment[1]?.toLowerCase() === 'i' ? turn.speaker : null });
    else if (QUESTION.test(turn.text)) questions.push(item);
  }
  const useful = turns.filter((turn) => turn.text.split(/\s+/).length >= 6);
  const executive = (decisions.length ? decisions : useful.length ? useful : turns).slice(0, 2);
  const product = [...actions.slice(0, 1), ...questions.slice(0, 1)];
  return {
    executive: { extracts: executive.map((turn) => ({ source: turn.source ?? turn.id, title: turn.title ?? turn.text })) },
    product: { extracts: product.length ? product : executive.map((turn) => ({ source: turn.source ?? turn.id, title: turn.title ?? turn.text })) },
    decisions,
    actions,
    evidence: questions.slice(0, 10),
  };
}

export function clipKey(meetingId, turnId) {
  return `${meetingId}.${turnId}`;
}

export function parseClip(search) {
  const values = new URLSearchParams(search).getAll('clip');
  if (!values.length) return null;
  const match = values[0].match(/^([a-z0-9]+(?:-[a-z0-9]+)*)\.(t[1-9]\d*)$/);
  if (values.length !== 1 || !match) return { invalid: true };
  return { meetingId: match[1], turnId: match[2] };
}

export function clipUrl(href, meetingId, turnId) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('clip', clipKey(meetingId, turnId));
  return url.href;
}

export function matchTokens(query) {
  return query.toLowerCase().trim().split(/\s+/).filter(Boolean);
}

export function matchesText(text, tokens) {
  const normalized = text.toLowerCase();
  return tokens.every((token) => normalized.includes(token));
}

export function snippet(text, tokens, max = 150) {
  if (text.length <= max) return text;
  const lower = text.toLowerCase();
  const first = Math.min(...tokens.map((token) => lower.indexOf(token)).filter((position) => position >= 0));
  const start = Number.isFinite(first) ? Math.max(0, first - 34) : 0;
  return `${start ? '…' : ''}${text.slice(start, start + max).trim()}${start + max < text.length ? '…' : ''}`;
}

export function searchMeetings(meetings, query) {
  const tokens = matchTokens(query);
  if (!tokens.length) return [];
  const titles = [];
  const results = [];
  for (const meeting of meetings) {
    if (matchesText(meeting.title, tokens)) {
      titles.push({ meetingId: meeting.id, title: meeting.title, meta: meeting.group });
    }
    for (const turn of meeting.turns ?? []) {
      if (matchesText(turn.text, tokens)) {
        results.push({ meetingId: meeting.id, title: meeting.title, turnId: turn.id, speaker: turn.speaker,
          start: turn.start, snippet: snippet(turn.text, tokens) });
      }
    }
  }
  return [...titles, ...results];
}

export function emptyWorkspace() {
  return { done: {}, saved: {}, imports: [] };
}

export function readWorkspace(storage) {
  try {
    const data = JSON.parse(storage.getItem(STORAGE_KEY));
    if (!data || !Array.isArray(data.imports) || !data.done || !data.saved) return emptyWorkspace();
    return data;
  } catch {
    return emptyWorkspace();
  }
}

export function writeWorkspace(storage, data) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function toggleEntry(workspace, field, key) {
  const values = { ...workspace[field] };
  if (Object.hasOwn(values, key)) delete values[key];
  else values[key] = true;
  return { ...workspace, [field]: values };
}
