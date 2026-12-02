import {createHash} from 'node:crypto';
const id=v=>typeof v==='string'&&/^fixture-[a-z0-9-]{1,20}$/.test(v);
const int=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const keys=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const cmp=(a,b)=>a===b?0:a<b?-1:1;
function planSnapshot(plan){
 if(!keys(plan,'fixtureEpochCap,graph,mode,multiplier,root,rulesVersion,sealedProbabilityBps,threshold')||
  plan.mode!=='synthetic-only'||plan.rulesVersion!==1||!id(plan.root)||!int(plan.threshold,1,10000)||
  !int(plan.fixtureEpochCap,4,1e7)||!int(plan.multiplier,1,1e6)||!int(plan.sealedProbabilityBps,1,10000))
  throw Error('Invalid synthetic trigger plan.');
 const g=plan.graph;
 if(!keys(g,'edges,nodes')||!Array.isArray(g.nodes)||g.nodes.length<1||g.nodes.length>30||
    !Array.isArray(g.edges)||g.edges.length>90)throw Error('Invalid bounded graph.');
 const nodes=new Map(),order=new Set();
 for(const n of g.nodes){
  if(!keys(n,'contribution,kind,node,order,recipient')||!id(n.node)||nodes.has(n.node)||!id(n.recipient)||
      !int(n.order,0,10000)||order.has(n.order)||!int(n.contribution,0,10000)||
      !['result','null-result','trigger'].includes(n.kind)||(n.node===plan.root)!==(n.kind==='trigger'))
   throw Error('Invalid fixture node.');
  nodes.set(n.node,[n.node,n.order,n.recipient,n.kind,n.contribution]);order.add(n.order);
 }
 if(!nodes.has(plan.root))throw Error('Missing trigger node.');
 const edges=[],seen=new Set(),older=new Map();
 for(const e of g.edges){
  if(!keys(e,'earlier,evidence,later,strengthBps')||!nodes.has(e.earlier)||!nodes.has(e.later)||
     nodes.get(e.later)[1]<=nodes.get(e.earlier)[1]||!int(e.strengthBps,1,10000)||!hex(e.evidence))
   throw Error('Invalid dependency or chronology.');
  const pair=e.later+'/'+e.earlier;
  if(seen.has(pair))throw Error('Duplicate dependency.');
  seen.add(pair);edges.push([e.later,e.earlier,e.strengthBps,e.evidence]);
 }
 edges.sort((a,b)=>cmp(a[0],b[0])||cmp(a[1],b[1]));
 for(const e of edges){
  if(!older.has(e[0]))older.set(e[0],[]);
  older.get(e[0]).push([e[1],e[2]*nodes.get(e[1])[4]]);
 }
 const pin=hash(['synthetic-lineage-plan/1',plan.mode,plan.rulesVersion,plan.root,plan.threshold,plan.multiplier,
  plan.sealedProbabilityBps,plan.fixtureEpochCap,[...nodes.values()].sort((a,b)=>a[1]-b[1]),edges]);
 return {pin,nodes,older};
}
export const lineagePlanDigest=plan=>planSnapshot(plan).pin;

function distribute(pool,raw){
 const ceiling=Math.floor(pool/4);
 const waiting=[...raw.keys()].sort(cmp);
 if(waiting.length*ceiling<pool)return null;
 let remaining=pool;
 const shares=new Map();
 while(waiting.length){
  const w=waiting.reduce((s,k)=>s+raw.get(k),0);
  const i=waiting.findIndex(k=>remaining*raw.get(k)/w>ceiling+1e-9);
  if(i<0){for(const k of waiting)shares.set(k,remaining*raw.get(k)/w);break;}
  shares.set(waiting.splice(i,1)[0],ceiling);remaining-=ceiling;
 }
 const rounded=[...shares].map(([k,n])=>({recipient:k,units:Math.min(ceiling,Math.floor(n)),fraction:n%1}));
 let rest=pool-rounded.reduce((s,r)=>s+r.units,0);
 rounded.sort((a,b)=>Math.abs(b.fraction-a.fraction)<1e-9?cmp(a.recipient,b.recipient):b.fraction-a.fraction);
 for(const row of rounded)if(rest>0&&row.units<ceiling){row.units++;rest--;}
 if(rest!==0)throw Error('Rounding cannot conserve the fixture pool.');
 return rounded.sort((a,b)=>cmp(a.recipient,b.recipient)).map(({recipient,units})=>({recipient,units}));
}

export function replayLineage(plan,expectedPin,observation){
 const {pin,nodes,older}=planSnapshot(plan);
 if(expectedPin!==pin||!keys(observation,'evidence,mode,observedBenchmark,planDigest')||
   observation.mode!=='synthetic-only'||observation.planDigest!==pin||!int(observation.observedBenchmark,0,10000)||!hex(observation.evidence))
  throw Error('Trigger observation or pinned plan mismatch.');
 const out=(state,pool,allocation=[])=>({mode:'synthetic-only',planDigest:pin,state,pool,allocation,
  verifiedExternalTiming:false,verifiedExternalEvidence:false,realCreditAwarded:false});
 if(observation.observedBenchmark<plan.threshold)return out('trigger-not-met',0);
 const pool=Math.min(plan.fixtureEpochCap,Math.floor(plan.multiplier*-Math.log2(plan.sealedProbabilityBps/10000)));
 if(pool<=0)return out('zero-pool',0);
 const raw=new Map();
 function flow(node,amount,depth){
  const parents=(older.get(node)??[]).filter(([,w])=>w>0);
  const pass=depth<6&&amount>=1e-4*pool&&parents.length?amount/2:0;
  const recipient=nodes.get(node)[2];
  raw.set(recipient,(raw.get(recipient)??0)+amount-pass);
  if(pass){const total=parents.reduce((s,[,w])=>s+w,0);for(const [j,w] of parents)flow(j,pass*w/total,depth+1);}
 }
 flow(plan.root,pool,0);
 if(Math.abs([...raw.values()].reduce((a,b)=>a+b,0)-pool)>1e-7*pool)
  throw Error('Unrounded flow cannot conserve the fixture pool.');
 const allocation=distribute(pool,raw);
 return allocation?out('simulated',pool,allocation):out('held-cap-infeasible',pool);
}
