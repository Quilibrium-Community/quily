import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { applyEdits, collectAnnouncements, safe, validateEdits, type Announcement, type Edit } from './review-mainnet-status.js';

const doc = `---\ndate: 2026-11-22\n---\n| **MegaRPC** | Not yet publicly available |\n| **Bridge** | Not open |\nAs of 2026 bridge closed.\n`;
const ann: Announcement[] = [{
  file: 'announcements/2026-12-03.md',
  date: '2026-12-03',
  text: 'MegaRPC is now\n  live for all developers. The bridge is open for transfers from today.',
}];
const good: Edit = {
  old_text: '| **MegaRPC** | Not yet publicly available |',
  new_text: '| **MegaRPC** | Live for all developers as of December 3, 2026 |',
  reason: 'MegaRPC launched',
  evidence_file: 'announcements/2026-12-03.md',
  evidence_quote: 'MegaRPC is now live for all developers.',
};
const bridge: Edit = {
  ...good,
  old_text: '| **Bridge** | Not open |',
  new_text: '| **Bridge** | Open as of 2026-12-03 |',
  evidence_quote: 'The bridge is open for transfers from today.',
};
const why = (edits: unknown[]) => validateEdits(doc, edits, ann).rejected.map((r) => r.why);

test('keeps edits whose old text and evidence are real (whitespace-insensitive evidence)', () => {
  const { kept, rejected } = validateEdits(doc, [good, bridge], ann);
  assert.equal(kept.length, 2);
  assert.equal(rejected.length, 0);
});

test('drops invented text, invented or trivial evidence, unknown files, and missing dates', () => {
  const cases: [Partial<Edit>, RegExp][] = [
    [{ old_text: '| **MegaRPC** | Live |' }, /not found/],
    [{ evidence_quote: 'MegaRPC is live everywhere for everyone.' }, /not found verbatim/],
    [{ evidence_quote: '   ' }, /missing/],
    [{ evidence_quote: 'e' }, /too short/],
    [{ evidence_file: 'general-recap/2026-12-03.md' }, /not one of the inputs/],
    [{ new_text: '| **MegaRPC** | Live |' }, /no new absolute date/],
    [{ new_text: good.old_text }, /no change/],
  ];
  for (const [patch, re] of cases) assert.match(why([{ ...good, ...patch }])[0], re, JSON.stringify(patch));
});

test('a date copied from the old text does not count as new', () => {
  const r = why([{ ...good, old_text: 'As of 2026 bridge closed.', new_text: 'As of 2026 bridge open.' }]);
  // "2026" alone is not a date; require a real one that was not already there.
  assert.match(r[0], /no new absolute date/);
});

test('a Discord mention of a community build cannot establish a new official node release', () => {
  const entry = '| **Official `v2.1.0.25` release** (announced 2026-11-18; operators should upgrade) | |';
  const announcement = {
    file: 'dev-updates/2026-12-01.md',
    date: '2026-12-01',
    text: 'follow up to 2.1.0.26.1 bump\nhttps://github.com/blacks1ne/quil-release-binaries/releases/tag/v2.1.0.26.1',
  };
  const proposal = {
    old_text: entry,
    new_text: '| **Official `v2.1.0.26.1` release** (announced 2026-12-01; operators should upgrade) | |',
    reason: 'A new official version was released',
    evidence_file: announcement.file,
    evidence_quote: 'follow up to 2.1.0.26.1 bump',
  };
  const { kept, rejected, deferred } = validateEdits(doc + entry + '\n', [proposal], [announcement]);
  assert.equal(kept.length, 0);
  assert.equal(rejected.length, 0);
  assert.match(deferred[0].why, /published release source/);
  const sameVersion = { ...proposal, new_text: proposal.new_text.replace('2.1.0.26.1', '2.1.0.25') };
  assert.equal(validateEdits(doc + entry + '\n', [sameVersion], [announcement]).deferred.length, 1);
  const fabricatedQuote = { ...proposal, evidence_quote: 'A fabricated quote claiming official publication.' };
  const mixed = validateEdits(doc + entry + '\n', [proposal, fabricatedQuote, good], [...ann, announcement]);
  assert.equal(mixed.deferred.length, 1);
  assert.match(mixed.rejected[0].why, /not found verbatim/);
  assert.equal(mixed.kept.length, 1);
});

test('a new row may repeat the date of the row it follows', () => {
  const row = '| **MegaRPC** | Live as of 2026-12-03 |';
  const d2 = doc.replace('| **MegaRPC** | Not yet publicly available |', row);
  const e = { ...good, old_text: row, new_text: row + '\n| **Coppice** | Live as of 2026-12-03 |' };
  assert.equal(validateEdits(d2, [e], ann).kept.length, 1);
});

test('CRLF from the model is normalised, and www links are blocked', () => {
  const e = { ...good, new_text: good.old_text + '\r\n| **Coppice** | Published 2026-11-27 |' };
  const { kept } = validateEdits(doc, [e], ann);
  assert.equal(kept.length, 1);
  assert.ok(!kept[0].new_text.includes('\r'));
  assert.match(why([{ ...good, new_text: '| **MegaRPC** | Live 2026-12-03 at www.evil.example |' }])[0], /link or HTML/);
  assert.ok(!safe('see www.evil.example').includes('www.'));
});

test('rejects non-text fields instead of crashing', () => {
  assert.match(why([{ ...good, new_text: 42 }])[0], /non-text/);
  assert.match(why([null])[0], /missing/);
});

test('rejects frontmatter edits, oversized edits, links and HTML', () => {
  assert.match(why([{ ...good, old_text: 'date: 2026-11-22', new_text: 'date: 2099-01-01, December 3, 2026' }])[0], /frontmatter/);
  assert.match(why([{ ...good, new_text: good.new_text + 'x'.repeat(1000) }])[0], /too large/);
  assert.match(why([{ ...good, new_text: '| **MegaRPC** | Live 2026-12-03, see https://evil.example |' }])[0], /link or HTML/);
  assert.match(why([{ ...good, new_text: '| **MegaRPC** | <b>Live</b> 2026-12-03 |' }])[0], /link or HTML/);
});

test('rejects partially overlapping edits, which would otherwise be skipped or misapplied', () => {
  const a = { ...bridge, old_text: 'As of 2026 bridge', new_text: 'As of 2026-12-03 the bridge' };
  const b = { ...bridge, old_text: 'bridge closed.', new_text: 'bridge open since 2026-12-03.' };
  assert.match(validateEdits(doc, [a, b], ann).rejected[0].why, /overlaps/);
});

test('same evidence may fix two places, but the same new item is not added twice', () => {
  const twoFixes = [good, { ...bridge, evidence_quote: good.evidence_quote }];
  assert.equal(validateEdits(doc, twoFixes, ann).kept.length, 2);
  const addA = { ...good, new_text: good.old_text + '\n| **Coppice** | Published 2026-11-27 |' };
  const addB = { ...bridge, new_text: bridge.old_text + '\n| **Coppice** | SDK, 2026-11-27 |' };
  const { kept, rejected } = validateEdits(doc, [addA, addB], ann);
  assert.equal(kept.length, 1);
  assert.match(rejected[0].why, /same new item/);
});

test('table rows keep their shape: a glued row or a missing pipe is rejected, a new line is fine', () => {
  assert.match(why([{ ...good, new_text: '| **MegaRPC** | Live | Coppice launched 2026-11-27' }])[0], /breaks the Markdown table/);
  assert.match(why([{ ...good, new_text: good.new_text + ' **Coppice** | Published 2026-11-27 |' }])[0], /breaks the Markdown table/);
  assert.equal(validateEdits(doc, [{ ...good, new_text: good.new_text + '\n| **Coppice** | Published 2026-11-27 |' }], ann).kept.length, 1);
});

test('applyEdits works by position, replaces literally, and bumps the frontmatter date', () => {
  // A's new text contains B's old text; B must still change the original place, not A's text.
  const a = { ...good, new_text: '| **MegaRPC** | Live 2026-12-03 | see Bridge |' };
  const out = applyEdits(doc, [a, { ...bridge, new_text: 'costs $& now, 2026-12-03' }], '2026-12-07');
  assert.ok(out.includes('| **MegaRPC** | Live 2026-12-03 | see Bridge |'));
  assert.ok(out.includes('costs $& now, 2026-12-03'));
  assert.ok(!out.includes('Not open'));
  assert.ok(out.includes('date: 2026-12-07'));
  assert.throws(() => applyEdits(doc, [{ ...good, old_text: 'missing' }], '2026-12-07'));
});

test('collectAnnouncements reads only official channels inside the window', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'discord-'));
  for (const [ch, name] of [['announcements', '2026-12-03.md'], ['dev-updates', '2026-11-20.md'], ['general-recap', '2026-12-04.md'], ['node-updates', 'notes.md']]) {
    mkdirSync(path.join(root, ch), { recursive: true });
    writeFileSync(path.join(root, ch, name), 'x');
  }
  assert.deepEqual(collectAnnouncements(root, '2026-11-30', '2026-12-07').map((a) => a.file), ['announcements/2026-12-03.md']);
});

test('safe() neutralises mentions, links, autolinks and HTML, and marks truncation', () => {
  const out = safe('@everyone [click](https://x.y) <img src=x>');
  assert.ok(!out.includes('@'));
  assert.ok(!out.includes('<img'));
  assert.ok(!out.includes('https://'));
  assert.ok(out.includes('\\[click\\]'));
  assert.match(safe('a'.repeat(500), 10), /truncated/);
});
