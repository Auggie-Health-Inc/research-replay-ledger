import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lockForecasts,registrationDigest,replayOpenings,sealForecast} from './forecast-seal.mjs';
const H=s=>createHash('sha256').update(s).digest('hex');
const t=n=>'2026-01-01T00:'+String(n).padStart(2,'0')+':00.000Z';
function setup(){
 const r={mode:'synthetic-only',version:1,brief:'Fictional protocol check',outcomes:['yes','no'],
  procedureSha256:H('procedure'),likelihoodSha256:H('likelihood'),evidencePlanSha256:H('evidence'),
  registeredAt:t(0),cutoff:t(10),revealCutoff:t(20),
  roster:[...Array.from({length:11},(_,i)=>({id:'fixture-'+i,role:'forecaster',resolved:i<5?20:0})),
   {id:'fixture-test',role:'tester',resolved:48},{id:'fixture-fund',role:'funder',resolved:48}]};
 const registrationId=registrationDigest(r),closedAt=t(10);
 const openings=r.roster.slice(0,11).map(({id},i)=>({forecaster:id,openedAt:t(11),probabilityBasisPoints:[4000+i,6000-i],salt:H(id)}));
 const entries=openings.map(o=>({forecaster:o.forecaster,receivedAt:t(8),registrationId,
  commitment:sealForecast(r,o.forecaster,o.probabilityBasisPoints,o.salt)}));
 const lock=lockForecasts(r,entries,closedAt);
 return {r,registrationId,closedAt,openings,entries,lock};
}
const open=x=>replayOpenings(x.r,x.entries,x.closedAt,x.lock.lockDigest,x.openings);
test('locks deterministic, hidden individual forecasts, then returns only an exact aggregate',()=>{
 const x=setup();
 const lock=lockForecasts(x.r,[...x.entries].reverse(),x.closedAt);
 assert.deepEqual(lock,x.lock);
 assert.equal(lock.count,11);
 for(const name of ['salt','probabilityBasisPoints','forecaster'])assert.ok(!JSON.stringify(lock).includes(name));
 const result=open(x);
 assert.equal(result.count,11);assert.equal(result.aggregate[0].numerator,44055);
 assert.equal(result.aggregate[0].denominator,110000);
 assert.equal(result.establishedIndependentTiming,false);
 assert.equal(result.establishedIndependence,false);
 assert.equal(result.creditAwarded,false);
});
test('binds procedure, model, ordered outcomes, evidence plan and cutoff',()=>{
 const x=setup();
 for(const changes of [{brief:'Different procedure'},{likelihoodSha256:H('different')},{evidencePlanSha256:H('different')},
   {procedureSha256:H('different')},{outcomes:['no','yes']},{cutoff:t(9)}]){
  const r={...x.r,...changes};assert.notEqual(registrationDigest(r),x.registrationId);
  assert.throws(()=>lockForecasts(r,x.entries,x.closedAt),/wrong-registration/);
 }
});
test('rejects early freeze, exact cutoff or later receipt, duplicates and conflicted forecasters',()=>{
 const x=setup();
 assert.throws(()=>lockForecasts(x.r,x.entries,t(9)),/lock/);
 for(const receivedAt of [t(10),t(11)])assert.throws(()=>lockForecasts(x.r,[{...x.entries[0],receivedAt},...x.entries.slice(1)],x.closedAt),/before/);
 assert.throws(()=>lockForecasts(x.r,[...x.entries,x.entries[0]],x.closedAt),/duplicate/);
 assert.throws(()=>lockForecasts(x.r,[...x.entries,{...x.entries[0],forecaster:'fixture-test'}],x.closedAt),/Invalid/);
 assert.throws(()=>sealForecast(x.r,'fixture-fund',[5000,5000],H('fund')),/Ineligible/);
});
test('rejects incomplete quorum including five seasoned members at both lock and opening',()=>{
 const x=setup();
 assert.throws(()=>lockForecasts(x.r,x.entries.slice(0,8),x.closedAt),/quorum/);
 assert.throws(()=>lockForecasts(x.r,x.entries.slice(1),x.closedAt),/quorum/);
 assert.throws(()=>open({...x,openings:x.openings.slice(1)}),/quorum/);
 assert.throws(()=>open({...x,openings:x.openings.slice(0,8)}),/quorum/);
});
test('rejects a wrong lock, invalid vector, changed salt or opening outside the fixed window',()=>{
 const x=setup();
 assert.throws(()=>open({...x,lock:{lockDigest:H('forged')}}),/Lock/);
 for(const [delta,pattern] of [[{salt:H('tampered')},/seal/],[{probabilityBasisPoints:[0,10000]},/vector/],
   [{openedAt:t(9)},/outside/],[{openedAt:t(20)},/outside/],[{forecaster:'fixture-unlisted'},/Unknown/]]){
  assert.throws(()=>open({...x,openings:[{...x.openings[0],...delta},...x.openings.slice(1)]}),pattern);
 }
});
test('rejects personal metadata or an implied real mode',()=>{
 const x=setup();
 assert.throws(()=>registrationDigest({...x.r,mode:'production'}),/synthetic/);
 assert.throws(()=>registrationDigest({...x.r,email:'someone@example.invalid'}),/synthetic/);
 assert.throws(()=>open({...x,openings:[{...x.openings[0],name:'A person'},...x.openings.slice(1)]}),/Unknown/);
});
test('rejects sparse outcome partitions and probability vectors before hashing',()=>{
 const x=setup();const outcomes=['yes',,'no'];
 assert.throws(()=>registrationDigest({...x.r,outcomes}),/registration/);
 assert.throws(()=>sealForecast({...x.r,outcomes:['yes','unknown','no']},'fixture-0',
  [5000,,5000],H('test')),/vector/);
});
