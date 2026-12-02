import {createHash} from 'node:crypto';

const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ID=x=>typeof x==='string'&&/^fixture-[a-z0-9-]{1,20}$/.test(x);
const keys=(v,want)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===want;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');

function graphSnapshot(graph){
 if(!keys(graph,'edges,nodes')||!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)||
    graph.nodes.length<1||graph.nodes.length>30||graph.edges.length>90)throw Error('Invalid bounded graph.');
 const nodes=new Map();const order=new Set();
 for(const n of graph.nodes){
  if(!keys(n,'id,kind,order,ownWeight,relation')||!ID(n.id)||nodes.has(n.id)||
    !Number.isSafeInteger(n.order)||n.order<0||n.order>10000||order.has(n.order)||
    !['test','claim','null-result','decision'].includes(n.kind)||
    !['outside','affiliated'].includes(n.relation)||!Number.isFinite(n.ownWeight)||n.ownWeight<0||n.ownWeight>20)
   throw Error('Invalid fixture node.');
  nodes.set(n.id,[n.id,n.kind,n.order,n.ownWeight,n.relation]);order.add(n.order);
 }
 const seen=new Set();const edges=[];
 for(const e of graph.edges){
  if(!keys(e,'earlier,evidence,from,strength')||!nodes.has(e.from)||!nodes.has(e.earlier)||
      nodes.get(e.from)[2]<=nodes.get(e.earlier)[2]||!digest(e.evidence)||!unit(e.strength)||e.strength===0)
   throw Error('Invalid dependency or chronology.');
  const id=e.from+'/'+e.earlier;
  if(seen.has(id)) throw Error('Duplicate dependency.');
  seen.add(id);edges.push([e.from,e.earlier,e.strength,e.evidence]);
 }
 edges.sort((a,b)=>a[0]===b[0]?(a[1]<b[1]?-1:1):(a[0]<b[0]?-1:1));
 const hashKey=hash(['proof-replay-graph-1',[...nodes.values()].sort((a,b)=>a[2]-b[2]),edges]);
 return {nodes,edges,hash:hashKey};
}

export function graphDigest(graph){return graphSnapshot(graph).hash;}

export function stagedPlanDigest(plan){
 if(!keys(plan,'auditThreshold,graphDigest,informative,mode,q,realizedProbability,registeredEvidence,rulesVersion,target,tester')||
    plan.mode!=='synthetic-only'||plan.rulesVersion!==1||!ID(plan.target)||!ID(plan.tester)||
    !digest(plan.graphDigest)||!digest(plan.registeredEvidence)||
    !unit(plan.q)||!unit(plan.informative)||!unit(plan.realizedProbability)||plan.realizedProbability===0||
    !Number.isFinite(plan.auditThreshold)||plan.auditThreshold<1||plan.auditThreshold>300)
  throw Error('Invalid plan or non-synthetic mode.');
 return hash(['staged-proof-plan-1',plan.auditThreshold,plan.graphDigest,plan.informative,
  plan.mode,plan.q,plan.realizedProbability,plan.registeredEvidence,plan.rulesVersion,plan.target,plan.tester]);
}

export function replayStagedProof(plan,graph,checks,expectedPlanDigest){
 const planDigest=stagedPlanDigest(plan);
 if(planDigest!==expectedPlanDigest||!Array.isArray(checks)||checks.length>4)throw Error('Frozen plan or checks mismatch.');
 const snap=graphSnapshot(graph);
 if(snap.hash!==plan.graphDigest||!snap.nodes.has(plan.target))throw Error('Frozen graph mismatch.');
 const raw=snap.edges.filter(e=>e[1]===plan.target).reduce((s,[from,,strength])=>{
  const n=snap.nodes.get(from);return s+n[3]*strength*(n[4]==='outside'?1:0.25);
 },0);
 const W=Math.min(20,1+Math.log2(1+raw));
 const S=-Math.log2(Math.max(0.001,plan.realizedProbability));
 const provisional=S*plan.informative*W*plan.q;
 const auditRequired=S*W>=plan.auditThreshold;
 let audit=false,rerun=false,second=false,final=null,replicator=0,tester=0;
 const seen=new Set([plan.tester]);const evidence=new Set([plan.registeredEvidence]);
 for(const e of checks){
  if(!keys(e,'evidence,kind,operator,result')||!ID(e.operator)||!digest(e.evidence)||seen.has(e.operator)||
   evidence.has(e.evidence)||final!==null)throw Error('Invalid, conflicting or duplicate fixture check.');
  if(e.kind==='audit'&&!audit&&!rerun&&e.result==='passed')audit=true;
  else if(e.kind==='rerun'&&(!auditRequired||audit)&&!rerun&&e.result==='passed')rerun=true;
  else if(e.kind==='second'&&rerun&&!second&&e.result==='passed')second=true;
  else if(e.kind==='replication'&&second&&['holds','fails','below-quality'].includes(e.result))final=e.result;
  else throw Error('Unregistered result or check out of order.');
  seen.add(e.operator);evidence.add(e.evidence);
 }
 const testerShare=provisional*0.75;
 const releaseFraction=final==='holds'?1:second?0.6:rerun?0.3:0;
 tester=testerShare*releaseFraction;
 const validReplication=final==='holds'||final==='fails';
 replicator=validReplication?provisional*0.25:0;
 const cancelled=final==='fails'?testerShare*(1-releaseFraction):0;
 return {mode:'synthetic-only',planDigest,S,W,provisional,auditRequired,auditObserved:audit,rerunObserved:rerun,
  secondObserved:second,replication:final,testerFixtureUnits:tester,
  replicatorFixtureUnits:replicator,cancelledFixtureUnits:cancelled,
  heldFixtureUnits:Math.max(0,provisional-tester-replicator-cancelled),
  verifiedExternalEvidence:false,realCreditAwarded:false};
}
