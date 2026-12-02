import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluate} from './benchmark.mjs';

const clock = {forecastAt:'2025-02-01',horizonEnd:'2025-08-01',snapshotAt:'2025-09-01'};
const paper = {paper:'fixture:paper',journal:'fixture:a',preprintPublicAt:'2025-01-01'};
const e = (type, occurredAt, more = {}) => ({
  type, occurredAt, availableAt:occurredAt, source:'fixture:'+type,
  journal:'fixture:a', access:'public', ...more
});
const run = (events, time={}) => evaluate({...paper,events},{...clock,...time});

test('features first visible later or on the cutoff day never join an as-of input', () => {
  const r=run([e('fit-input','2025-01-15'),
    e('fit-input','2025-01-16',{availableAt:'2025-02-03',source:'fixture:late'}),
    e('fit-input','2025-02-01',{source:'fixture:same-day'}),
    e('fit-input','2025-01-23',{access:'restricted',source:'fixture:restricted'})]);
  assert.deepEqual(r.fitInputSources,['fixture:fit-input']);
});
test('author intent, forecast, and publication never proxy for acceptance', () => {
  const r=run([e('intent','2025-01-18'),e('forecast','2025-01-31'),e('publication','2025-04-01')]);
  assert.equal(r.intentRecorded,true);
  assert.equal(r.forecastRecorded,true);
  assert.equal(r.publicationObservedByHorizon,true);
  assert.equal(r.outcome,'unknown-after-window');
  assert.equal(r.performanceEstimate,null);
});
test('positive label requires explicit public evidence for the same journal within window', () => {
  for (const event of [
    e('acceptance','2025-03-01',{journal:'fixture:b'}),
    e('acceptance','2025-03-01',{access:'restricted'}),
    e('acceptance','2025-03-01',{availableAt:'2025-09-02'}),
    e('acceptance','2025-08-02')
  ]) assert.equal(run([event]).outcome,'unknown-after-window');
  assert.equal(run([e('acceptance','2025-08-01')]).outcome,'acceptance-observed');
});
test('unknown and censored are never mislabeled as rejection', () => {
  assert.equal(run([],{snapshotAt:'2025-04-01'}).outcome,'right-censored');
  assert.equal(run([e('rejection','2025-04-01')]).outcome,'unknown-after-window');
  for (const d of ['2025-04-01','2025-04-02']) {
    assert.equal(run([e('submitted',d),e('rejection','2025-04-01')]).outcome,'unknown-after-window');
  }
  assert.equal(run([e('submitted','2025-03-01'),e('rejection','2025-04-01')]).outcome,'explicit-rejection-observed');
});
test('prior or tied disclosure excludes the candidate even if it was indexed only later', () => {
  assert.equal(run([e('publication','2025-01-30',{availableAt:'2025-02-03'})]).outcome,'exclude-prior-or-same-day-outcome');
  assert.equal(run([e('acceptance','2025-02-01')]).outcome,'exclude-prior-or-same-day-outcome');
});
test('apparent contradictions are withheld and invalid chronology is rejected', () => {
  assert.equal(run([e('acceptance','2025-04-01'),e('rejection','2025-04-02')]).outcome,'withhold-conflicting-evidence');
  assert.throws(()=>run([e('acceptance','2025-03-01',{availableAt:'2025-01-25'})]),/Invalid event/);
  assert.throws(()=>run([],{snapshotAt:'2024-01-01'}),/Invalid predeclared/);
});
