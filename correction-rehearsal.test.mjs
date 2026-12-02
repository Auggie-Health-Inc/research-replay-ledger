import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeRehearsal,replayRehearsal} from './correction-rehearsal.mjs';
const digest=(schema,e)=>createHash('sha256').update(
 JSON.stringify([schema,e.kind,e.previous,e.input,e.lowerBound,null,e.link,e.by])).digest('hex');
const reject=f=>{const x=makeRehearsal();f(x);assert.throws(()=>replayRehearsal(x));};

test('retains original disputed result and same-input replacement while keeping the newer evidence separately',()=>{
 const r=replayRehearsal(makeRehearsal());
 assert.equal(r.original.lowerBound,2);
 assert.equal(r.replacement.lowerBound,1);
 assert.equal(r.original.input,r.replacement.input);
 assert.equal(r.replacement.link,r.dispute.digest);
 assert.equal(r.separateCoverageExpansion.lowerBound,2);
 assert.notEqual(r.separateCoverageExpansion.input,r.replacement.input);
 for(const e of [r.original,r.dispute,r.replacement,r.separateCoverageExpansion]) assert.equal(e.total,null);
 assert.equal(r.reviewRolesVerified,false);
 assert.equal(r.independentSourcesVerified,false);
 assert.equal(r.completeUniverse,false);
});
test('manual record edits and reordered, dropped, or duplicate events cannot remove a dispute',()=>{
 reject(x=>x.events[1].lowerBound=9);
 reject(x=>x.events.reverse());
 reject(x=>x.events.splice(1,1));
 reject(x=>x.events[2]=x.events[1]);
});
test('self-rehashed replacement cannot cross to newer evidence or impersonate another role',()=>{
 reject(x=>{const e=x.events[2];e.input=x.events[3].input;e.digest=digest(x.schema,e);});
 reject(x=>{const e=x.events[2];e.by[1]=e.by[0];e.digest=digest(x.schema,e);});
 reject(x=>{const e=x.events[2];e.link=x.events[0].digest;e.digest=digest(x.schema,e);});
});
test('self-rehashed expansion cannot stand in for a same-input correction',()=>{
 reject(x=>{const e=x.events[3];e.input=x.events[0].input;e.digest=digest(x.schema,e);});
 reject(x=>{const e=x.events[3];e.kind='corrected';e.digest=digest(x.schema,e);});
});
test('rejects identifying fields, cash or complete count claims even with recomputed labels',()=>{
 reject(x=>x.email='example@example.invalid');
 reject(x=>x.events[0].total=2);
 reject(x=>x.events[0].payout=1);
 reject(x=>x.mode='independent-review');
});
