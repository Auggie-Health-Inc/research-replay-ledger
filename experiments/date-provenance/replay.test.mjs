import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {publicationBucket, summarize} from './replay.mjs';

const week = ['2025-04-07', '2025-04-14'];

test('v0.1.0 source bytes replay to a linked lower bound, never a complete total or global ordinal', () => {
  const [a, b] = summarize();
  assert.deepEqual([a.knownUniqueWorksInRange, b.knownUniqueWorksInRange], [1, 2]);
  assert.equal(b.previousReceiptSha256, a.receiptSha256);
  for (const r of [a,b]) {
    assert.equal(r.coverage, 'partial');
    assert.equal(r.total, null);
    assert.equal(r.exactGlobalOrdinals, null);
    assert.equal(r.firstIndexArrival, null);
  }
});

test('duplicate source pointers count once, and April 2 neither counts nor disappears', () => {
  const [, latest] = summarize();
  assert.equal(latest.works.filter(w => w.relation === 'inside').length, 2);
  assert.equal(latest.works.find(w => w.publication.date === '2025-04-09').publicReferencePointers.length, 2);
  assert.equal(latest.works.find(w => w.publication.date === '2025-04-02').relation, 'outside');
});

test('does not invent publication time, timezone, same-day order or first provider arrival', () => {
  const reports = summarize();
  for (const report of reports) for (const work of report.works) {
    assert.equal(work.publication.precision, 'day');
    assert.equal(work.publication.sourceTimezone, null);
    assert.equal(work.indexObservedAt, null);
    assert.equal(work.citationOrdinal, null);
    assert(!Object.hasOwn(work.publication, 'time'));
  }
  assert.notEqual(reports[0].checkedAt, reports[1].checkedAt);
});

test('window includes first day, excludes end day; coarse and missing dates stay unassigned', () => {
  const status = (date, precision = 'day') => publicationBucket({date, precision}, week);
  assert.equal(status('2025-04-07'), 'inside');
  assert.equal(status('2025-04-14'), 'outside');
  assert.equal(status('2025-04', 'month'), 'withheld');
  assert.equal(status(null, null), 'withheld');
  assert.throws(() => status('2025-02-29'), /Invalid source day/);
  assert.throws(() => publicationBucket({date:'2025-04-07', precision:'day'}, [...week].reverse()), /Invalid bucket/);
});

test('no report for a modified timestamp or any unverified evidence bytes', () => {
  assert.throws(() => summarize(path => {
    const raw = readFileSync(new URL('../../' + path, import.meta.url));
    return path.includes('expanded') ? raw.toString().replace('2026-12-02T', '2026-12-03T') : raw;
  }), /Receipt checksum mismatch/);
});
