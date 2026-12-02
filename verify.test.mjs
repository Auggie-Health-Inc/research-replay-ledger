import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {countReceipt,replay} from './verify.mjs';
const read=path=>readFileSync(new URL(path,import.meta.url));

test('replays one then two citing works without a complete total or independent review claim',()=>{
 const a=replay();assert.deepEqual(a.receipts.map(r=>[r.lowerBound,r.total]),[[1,null],[2,null]]);
 assert.equal(a.signatureVerified,false);assert.equal(a.independentReviewVerified,false);
});
test('tampered bytes and unexpected paths cannot be loaded',()=>{
 assert.throws(()=>replay(name=>name.startsWith('evidence/')?Buffer.concat([read(name),Buffer.from('\n')]):read(name)),/checksum/);
 assert.throws(()=>replay(name=>Buffer.from(read(name).toString().replace('evidence/trace2','../trace2'))),/path/);
});
test('no private fields, duplicate citation, fabricated completeness, or conflicting date passes',()=>{
 const receipt=JSON.parse(read('evidence/trace2-2025-04-07-expanded.json'));
 for(const change of [r=>r.email='test@example.invalid',r=>r.claims.total=2,r=>r.claims.lowerBound=3,
  r=>r.references[1].published='2025-04-10']){
  const x=structuredClone(receipt);change(x);assert.throws(()=>countReceipt(x));
 }
 assert.equal(countReceipt(receipt).lowerBound,2);
});
