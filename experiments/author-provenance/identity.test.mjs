import assert from 'node:assert/strict';
import test from 'node:test';
import {audit} from './identity.mjs';

const syntheticId = (body) => {
  const x = (12 - [...body].reduce((a,d)=>(a+Number(d))*2,0)%11)%11;
  return (body+(x===10?'X':x)).match(/.{4}/g).join('-');
};
const a = syntheticId('991299999999991'), b = syntheticId('991299999999992');
const claim = (doi, overrides={}) => ({
  doi, authorPosition:1, name:'Example Author', orcid:null, affiliation:null,
  publicationDay:'2024-02-01', checkedDay:'2025-07-01', explicitVersionOf:null,
  source:'fixture:publisher', ...overrides
});

test('namesakes are not joined on display name, institution, or author position', () => {
  const r=audit([claim('10.99999/a',{orcid:a,affiliation:'Institute A'}),
    claim('10.99999/b',{orcid:b,affiliation:'Institute A'}), claim('10.99999/c')]);
  assert.deepEqual(r.candidateLinks,[]);
  assert.deepEqual(r.slots.map(x=>x.identity),['candidate','candidate','unknown']);
});
test('after an institution change, both assertions are retained and neither is called current', () => {
  const r=audit([claim('10.99999/a',{orcid:a,affiliation:'Institute A'}),
    claim('10.99999/b',{orcid:a,affiliation:'Institute B',publicationDay:'2025-04-01'})]);
  assert.equal(r.candidateLinks.length,1);
  assert.deepEqual(r.slots.map(x=>x.assertions[0].affiliation),['Institute A','Institute B']);
  assert(r.slots.every(x=>x.currentAffiliation===null && !x.verifiedPerson));
});
test('conflicting source assertions stay visible and prevent the identity link', () => {
  const r=audit([claim('10.99999/a',{orcid:a}), claim('10.99999/a',{orcid:b,source:'fixture:catalog'}),
    claim('10.99999/c',{orcid:a})]);
  assert.equal(r.slots[0].identity,'conflict');
  assert.equal(r.slots[0].candidateOrcid,null);
  assert.equal(r.slots[0].assertions.length,2);
  assert.deepEqual(r.candidateLinks,[]);
});
test('a declared preprint/version link stays an assertion, not a merge or an author match', () => {
  const r=audit([claim('10.99999/preprint'),claim('10.99999/published',{explicitVersionOf:'10.99999/preprint'})]);
  assert.equal(r.slots.length,2);
  assert.equal(r.slots[1].assertions[0].explicitVersionOf,'10.99999/preprint');
  assert.deepEqual(r.candidateLinks,[]);
  assert.equal(r.nominationEligible,false);
});
test('malformed identifier, impossible date, or nonfixture pointer is refused', () => {
  assert.throws(()=>audit([claim('10.99999/a',{orcid:'1111-1111-1111-1111'})]),/Invalid/);
  assert.throws(()=>audit([claim('10.99999/a',{publicationDay:'2024-02-30'})]),/Invalid/);
  assert.throws(()=>audit([claim('10.99999/a',{source:'https://example.test'})]),/Invalid/);
});
