import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lineagePlanDigest,replayLineage} from './synthetic-lineage-flow.mjs';
const H=x=>createHash('sha256').update(x).digest('hex');
const node=(name,order,kind='result',contribution=1,recipient=name)=>
 ({node:'fixture-'+name,order,kind,contribution,recipient:'fixture-'+recipient});
const edge=(later,earlier,strengthBps=10000)=>({later:'fixture-'+later,earlier:'fixture-'+earlier,strengthBps,evidence:H(later+':'+earlier)});
function setup(){
 const plan={mode:'synthetic-only',rulesVersion:1,root:'fixture-root',threshold:10,multiplier:53,
  sealedProbabilityBps:2500,fixtureEpochCap:105,graph:{
   nodes:[node('root',6,'trigger'),node('a',1,'null-result'),node('b',2),node('c',3),node('d',4),node('e',5)],
   edges:['a','b','c','d','e'].map(k=>edge('root',k))}};
 const pin=lineagePlanDigest(plan);
 return {plan,pin,o:{mode:'synthetic-only',planDigest:pin,observedBenchmark:10,evidence:H('benchmark')}};
}
const run=(plan)=>{const {o}=setup(),p=lineagePlanDigest(plan);return replayLineage(plan,p,{...o,planDigest:p});};
test('strictly conserves a bounded pool, caps recipients, and admits a null-result predecessor',()=>{
 const {plan,pin,o}=setup(),r=replayLineage(plan,pin,o);
 assert.equal(r.state,'simulated');assert.equal(r.pool,105);
 assert.equal(r.allocation.reduce((s,x)=>s+x.units,0),105);
 assert.ok(r.allocation.every(x=>x.units<=26));
 assert.deepEqual(r.allocation.map(x=>x.units),[16,16,16,16,15,26]);
 assert.equal(r.realCreditAwarded,false);
 const g={nodes:[...plan.graph.nodes].reverse(),edges:[...plan.graph.edges].reverse()};
 assert.deepEqual(run({...plan,graph:g}),r);
});
test('no trigger gives no units; impossible capped pool is held; same recipient cannot bypass cap',()=>{
 const {plan,pin,o}=setup();
 assert.equal(replayLineage(plan,pin,{...o,observedBenchmark:9}).state,'trigger-not-met');
 const g={...plan.graph,nodes:plan.graph.nodes.map(n=>n.kind==='trigger'?n:{...n,recipient:'fixture-one'})};
 assert.deepEqual(run({...plan,graph:g}).allocation,[]);
 assert.equal(run({...plan,graph:g}).state,'held-cap-infeasible');
 assert.equal(run({...plan,sealedProbabilityBps:10000}).state,'zero-pool');
});
test('stops after six dependency hops and ignores zero-weight parents',()=>{
 const {plan}=setup();const nodes=[node('root',20,'trigger'),node('zero',0,'result',0)],edges=[edge('root','zero')];
 for(let i=1;i<=8;i++){nodes.push(node('p'+i,20-i));edges.push(edge(i===1?'root':'p'+(i-1),'p'+i));}
 const r=run({...plan,graph:{nodes,edges}});
 assert.ok(r.allocation.some(x=>x.recipient==='fixture-p6'));
 assert.ok(!r.allocation.some(x=>['fixture-p7','fixture-p8','fixture-zero'].includes(x.recipient)));
 assert.equal(r.allocation.reduce((s,x)=>s+x.units,0),r.pool);
});
test('rejects changed pins, real metadata, duplicate edges and cycles',()=>{
 const {plan,pin,o}=setup();
 assert.throws(()=>replayLineage({...plan,threshold:9},pin,o),/mismatch/);
 assert.throws(()=>replayLineage(plan,pin,{...o,email:'someone@example.invalid'}),/mismatch/);
 assert.throws(()=>lineagePlanDigest({...plan,graph:{...plan.graph,edges:[...plan.graph.edges,edge('root','a')]}}),/Duplicate/);
 assert.throws(()=>lineagePlanDigest({...plan,graph:{...plan.graph,edges:[...plan.graph.edges,edge('a','root')]}}),/chronology/);
});
test('a below-threshold path keeps its amount and does not pass it to its ancestor',()=>{
 const {plan}=setup();
 const nodes=[...plan.graph.nodes.map(n=>({...n,order:n.order+3,contribution:10000})),
  node('tiny',2,'null-result',1),node('ancestor',1)];
 const edges=[...plan.graph.edges,edge('root','tiny',1),edge('tiny','ancestor')];
 const r=run({...plan,graph:{nodes,edges}});
 assert.equal(r.state,'simulated');
 assert.ok(r.allocation.some(x=>x.recipient==='fixture-tiny'));
 assert.ok(!r.allocation.some(x=>x.recipient==='fixture-ancestor'));
});
test('conserves whole units and respects caps across 128 seeded pool and weight combinations',()=>{
 let seed=631;
 const rnd=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
 for(let i=0;i<128;i++){
  const {plan}=setup();
  plan.fixtureEpochCap=6+rnd(1000000);
  plan.multiplier=50+rnd(1000000);
  plan.sealedProbabilityBps=1+rnd(9500);
  plan.graph.edges.forEach(e=>e.strengthBps=1+rnd(10000));
  const r=run(plan);
  assert.equal(r.state,'simulated');
  assert.equal(r.allocation.reduce((n,a)=>n+a.units,0),r.pool);
  assert.ok(r.allocation.every(a=>Number.isInteger(a.units)&&a.units>=0&&a.units<=Math.floor(r.pool/4)));
 }
});
