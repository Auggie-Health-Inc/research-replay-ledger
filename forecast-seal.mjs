import {createHash} from 'node:crypto';

const domain='research-replay-ledger/synthetic-forecast/1';
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const token=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(v);
const roleId=v=>typeof v==='string'&&/^fixture-[a-z0-9-]{1,20}$/.test(v);
const text=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=600;
const keys=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
function time(v){
 if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw Error('Expected canonical UTC timestamp.');
 return Date.parse(v);
}
function registration(r){
 if(!keys(r,'brief,cutoff,evidencePlanSha256,likelihoodSha256,mode,outcomes,procedureSha256,registeredAt,revealCutoff,roster,version')||
    r.mode!=='synthetic-only'||r.version!==1||!text(r.brief)||
    ![r.evidencePlanSha256,r.likelihoodSha256,r.procedureSha256].every(digest)||
    !Array.isArray(r.outcomes)||r.outcomes.length<2||r.outcomes.length>8||!Array.from(r.outcomes).every(token)||
    new Set(r.outcomes).size!==r.outcomes.length||
    !Array.isArray(r.roster)||r.roster.length<9||r.roster.length>50)
  throw Error('Invalid or non-synthetic registration.');
 const registeredAt=time(r.registeredAt),cutoff=time(r.cutoff),revealCutoff=time(r.revealCutoff);
 if(!(registeredAt<cutoff&&cutoff<revealCutoff))throw Error('Invalid registration and cutoff order.');
 const members=new Map();
 for(const v of r.roster){
  if(!keys(v,'id,resolved,role')||!roleId(v.id)||members.has(v.id)||
    !['forecaster','tester','funder'].includes(v.role)||!Number.isSafeInteger(v.resolved)||v.resolved<0||v.resolved>10000)
   throw Error('Invalid voter roster.');
  members.set(v.id,[v.id,v.role,v.resolved]);
 }
 const id=sha([domain,'registration',r.version,r.mode,r.brief,r.outcomes,r.procedureSha256,r.likelihoodSha256,
   r.evidencePlanSha256,r.registeredAt,r.cutoff,r.revealCutoff,[...members.values()].sort(([a],[b])=>a<b?-1:a>b?1:0)]);
 return {id,members,registeredAt,cutoff,revealCutoff};
}
function commitment(r,id,forecaster,p,salt){
 if(!roleId(forecaster)||!Array.isArray(p)||p.length!==r.outcomes.length||
    !Array.from(p).every(n=>Number.isSafeInteger(n)&&n>0&&n<10000)||p.reduce((a,b)=>a+b,0)!==10000||!digest(salt))
  throw Error('Invalid probability vector or 32-byte salt.');
 return sha([domain,'forecast',id,forecaster,p,salt]);
}
export function sealForecast(r,forecaster,probabilityBasisPoints,salt){
 const {id,members}=registration(r);
 if(members.get(forecaster)?.[1]!=='forecaster')throw Error('Ineligible forecaster.');
 return commitment(r,id,forecaster,probabilityBasisPoints,salt);
}
export function lockForecasts(r,entries,closedAt){
 const {id,members,registeredAt,cutoff,revealCutoff}=registration(r),closed=time(closedAt);
 if(closed<cutoff||closed>=revealCutoff||!Array.isArray(entries)||entries.length>50)throw Error('Invalid commitment lock.');
 const seen=new Set(),digests=new Set(),accepted=[];
 for(const e of entries){
  if(!keys(e,'commitment,forecaster,receivedAt,registrationId')||
    e.registrationId!==id||members.get(e.forecaster)?.[1]!=='forecaster'||
    !digest(e.commitment)||seen.has(e.forecaster)||digests.has(e.commitment))throw Error('Invalid, duplicate, or wrong-registration seal.');
  const received=time(e.receivedAt);
  if(received<registeredAt||received>=cutoff)throw Error('Seal was not recorded before the cutoff.');
  seen.add(e.forecaster);digests.add(e.commitment);
  accepted.push([e.forecaster,e.commitment,e.receivedAt]);
 }
 const seasoned=accepted.filter(([id])=>members.get(id)[2]>=20).length;
 if(accepted.length<9||seasoned<5)throw Error('Commitment quorum not met.');
 accepted.sort(([a],[b])=>a<b?-1:a>b?1:0);
 return {registrationId:id,lockDigest:sha([domain,'lock',id,closedAt,accepted]),count:accepted.length,
         establishedIndependentTiming:false,establishedIndependence:false};
}
export function replayOpenings(r,entries,closedAt,lockDigest,openings){
 const locked=lockForecasts(r,entries,closedAt),{id,members,revealCutoff}=registration(r),closed=time(closedAt);
 if(locked.lockDigest!==lockDigest||!Array.isArray(openings)||openings.length>entries.length)throw Error('Lock or openings do not match.');
 const byId=new Map(entries.map(e=>[e.forecaster,e.commitment]));
 const seen=new Set(),sums=r.outcomes.map(()=>0);
 for(const o of openings){
  if(!keys(o,'forecaster,openedAt,probabilityBasisPoints,salt')||!byId.has(o.forecaster)||seen.has(o.forecaster))
   throw Error('Unknown or duplicate opening.');
  const at=time(o.openedAt);
  if(at<closed||at>=revealCutoff)throw Error('Opening outside the permitted window.');
  if(commitment(r,id,o.forecaster,o.probabilityBasisPoints,o.salt)!==byId.get(o.forecaster))throw Error('Opening does not match its seal.');
  seen.add(o.forecaster);o.probabilityBasisPoints.forEach((v,i)=>sums[i]+=v);
 }
 if(seen.size<9||[...seen].filter(f=>members.get(f)[2]>=20).length<5)throw Error('Opening quorum not met.');
 return {registrationId:id,lockDigest,count:seen.size,
  aggregate:r.outcomes.map((outcome,i)=>({outcome,numerator:sums[i],denominator:seen.size*10000})),
  establishedIndependentTiming:false,establishedIndependence:false,creditAwarded:false};
}
export const registrationDigest=r=>registration(r).id;
