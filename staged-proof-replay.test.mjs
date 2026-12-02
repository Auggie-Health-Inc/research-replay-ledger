import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {graphDigest,replayStagedProof as check,stagedPlanDigest} from './staged-proof-replay.mjs';
const replay=(p,g,c)=>check(p,g,c,stagedPlanDigest(p));
const H=x=>createHash('sha256').update(x).digest('hex');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,[a,b].join(' != '));
function setup(){
 const graph={nodes:[
  {id:'fixture-base',kind:'null-result',order:1,ownWeight:0,relation:'outside'},
  {id:'fixture-test',kind:'test',order:2,ownWeight:2,relation:'affiliated'},
  {id:'fixture-peer',kind:'decision',order:3,ownWeight:4,relation:'outside'}],
  edges:[{from:'fixture-test',earlier:'fixture-base',strength:1,evidence:H('edge-a')},
   {from:'fixture-peer',earlier:'fixture-base',strength:0.5,evidence:H('edge-b')}]};
 const plan={mode:'synthetic-only',rulesVersion:1,target:'fixture-base',tester:'fixture-tester',
  registeredEvidence:H('plan'),graphDigest:graphDigest(graph),realizedProbability:.125,informative:.5,q:.8,auditThreshold:2};
 const event=(kind,result)=>({kind,result,operator:'fixture-'+kind,evidence:H(kind)});
 const stages=[event('audit','passed'),event('rerun','passed'),event('second','passed')];
 return {graph,plan,event,stages};
}
test('holds all before checks, weights a preregistered null-result target and requires its audit',()=>{
 const {graph,plan,stages}=setup();
 const r=replay(plan,graph,[]);
 assert.equal(r.S,3);close(r.W,1+Math.log2(3.5));close(r.provisional,3*.5*r.W*.8);
 assert.equal(r.auditRequired,true);assert.equal(r.heldFixtureUnits,r.provisional);
 assert.equal(r.realCreditAwarded,false);assert.equal(r.verifiedExternalEvidence,false);
 assert.throws(()=>replay(plan,graph,stages.slice(1)),/out of order/);
});
test('qualified success or failure earns only the fixed replicator floor; failure cancels unreleased tester units',()=>{
 const {graph,plan,event,stages}=setup();
 for(const outcome of ['holds','fails','below-quality']){
  const r=replay(plan,graph,[...stages,event('replication',outcome)]);
  const fraction=outcome==='holds'?1:.6;
  close(r.testerFixtureUnits,r.provisional*.75*fraction);
  close(r.replicatorFixtureUnits,outcome==='below-quality'?0:r.provisional*.25);
  close(r.cancelledFixtureUnits,outcome==='fails'?r.provisional*.75*.4:0);
  close(r.provisional,r.heldFixtureUnits+r.testerFixtureUnits+r.replicatorFixtureUnits+r.cancelledFixtureUnits);
 }
});
test('refuses reordered evidence, tester reuse, reused evidence or claims that an audit passed without its stage',()=>{
 const {graph,plan,stages}=setup();
 assert.throws(()=>replay(plan,graph,[stages[0],stages[2]]),/out of order/);
 for(const patch of [{operator:plan.tester},{evidence:plan.registeredEvidence},{result:'pending'},{operator:'real.name'}])
  assert.throws(()=>replay(plan,graph,[{...stages[0],...patch}]));
});
test('rejects mutated snapshots, duplicate links and cycles even if callers recompute their hashes',()=>{
 const {graph,plan}=setup();
 assert.equal(graphDigest({nodes:[...graph.nodes].reverse(),edges:[...graph.edges].reverse()}),plan.graphDigest);
 assert.throws(()=>replay(plan,{...graph,edges:graph.edges.slice(0,1)},[]),/Frozen/);
 const [e]=graph.edges;
 assert.throws(()=>graphDigest({...graph,edges:[...graph.edges,{...e,evidence:H('duplicate')}]}),/Duplicate/);
 assert.throws(()=>graphDigest({...graph,edges:[...graph.edges,{...e,from:e.earlier,earlier:e.from}]}),/chronology/);
});
test('with zero quality or informativeness there are no simulated units; probabilities are floored',()=>{
 const {graph,plan,event,stages}=setup();
 for(const patch of [{q:0},{informative:0}]){
  const r=replay({...plan,...patch},graph,[...stages,event('replication','holds')]);
  assert.equal(r.provisional,0);assert.equal(r.testerFixtureUnits,0);assert.equal(r.replicatorFixtureUnits,0);
 }
 close(replay({...plan,realizedProbability:.00001},graph,[]).S,-Math.log2(.001));
 assert.throws(()=>replay({...plan,realizedProbability:null},graph,[]),/Invalid/);
});

test('changing the predeclared policy does not match a previously pinned plan',()=>{
 const {graph,plan,stages}=setup(),pin=stagedPlanDigest(plan);
 for(const change of [{auditThreshold:99},{q:1},{informative:.7},{registeredEvidence:H('revised')}])
  assert.throws(()=>check({...plan,...change},graph,stages,pin),/Frozen plan/);
 assert.equal(check(plan,graph,stages,pin).planDigest,pin);
});
