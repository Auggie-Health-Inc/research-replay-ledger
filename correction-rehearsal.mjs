import {createHash} from 'node:crypto';
import {comparison,makeReceipt} from './replay-job.mjs';

const schema='research-replay-ledger/correction-rehearsal/1';
const sha=s=>createHash('sha256').update(s).digest('hex');
const role=['contributor','invited-peer','program-reviewer'];
const keys=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
const valid=v=>Number.isSafeInteger(v)&&v>=0&&v<=25;
const freeze=o=>Object.freeze(o);
// Serialize an ordered tuple explicitly; JSON object key order is immaterial.
const digest=(kind,previous,input,lowerBound,link,by)=>
 sha(JSON.stringify([schema,kind,previous,input,lowerBound,null,link,by]));
function event(kind,previous,input,lowerBound,link,by){
 return {kind,previous,input,lowerBound,total:null,link,by,digest:digest(kind,previous,input,lowerBound,link,by)};
}

export function makeRehearsal(){
 const pinned=makeReceipt();
 const [a,b]=pinned.entries;
 const submission=event('reported',null,a.inputSha256,a.lowerBound+1,null,[role[0]]);
 const conflict=event('disputed',submission.digest,a.inputSha256,a.lowerBound,submission.digest,[role[1]]);
 const correction=event('corrected',conflict.digest,a.inputSha256,a.lowerBound,conflict.digest,role.slice());
 const expansion=event('expanded',correction.digest,b.inputSha256,b.lowerBound,submission.digest,[]);
 return {schema,mode:'synthetic-review',events:[submission,conflict,correction,expansion]};
}

export function replayRehearsal(record){
 const pinned=makeReceipt();
 const [a,b]=pinned.entries;
 if(!keys(record,'events,mode,schema')||record.mode!=='synthetic-review'||record.schema!==schema||
   !Array.isArray(record.events)||record.events.length!==4)throw Error('Unexpected rehearsal envelope.');
 const actions=['reported','disputed','corrected','expanded'];
 const roles=[[role[0]],[role[1]],role,[]];
 const normalized=[];
 for(let i=0;i<4;i++){
  const e=record.events[i],previous=normalized.at(-1)?.digest??null;
  const link=i===0?null:i===3?normalized[0].digest:previous;
  const expectedInput=i===3?b.inputSha256:a.inputSha256;
  if(!keys(e,'by,digest,input,kind,link,lowerBound,previous,total')||e.kind!==actions[i]||
    e.previous!==previous||e.link!==link||e.input!==expectedInput||e.total!==null||!valid(e.lowerBound)||
    !Array.isArray(e.by)||e.by.length!==roles[i].length||
    e.by.some((r,j)=>r!==roles[i][j])||
    e.digest!==digest(e.kind,previous,expectedInput,e.lowerBound,link,roles[i]))
   throw Error('Invalid event, scope, or link.');
  normalized.push(freeze({...e,by:freeze(roles[i].slice())}));
 }
 const [reported,disputed,corrected,expanded]=normalized;
 const withCount=(i,x)=>({...pinned,entries:pinned.entries.map((r,j)=>i===j?{...r,lowerBound:x}:r)});
 if(comparison(pinned,withCount(0,reported.lowerBound))!=='result-difference'||
    comparison(pinned,withCount(0,disputed.lowerBound))!=='same-result'||
    corrected.lowerBound!==disputed.lowerBound||expanded.lowerBound!==b.lowerBound)
  throw Error('Events do not describe the pinned dispute, correction, and separate expansion.');
 return freeze({mode:record.mode,
  original:reported,dispute:disputed,replacement:corrected,separateCoverageExpansion:expanded,
  reviewRolesVerified:false,independentSourcesVerified:false,completeUniverse:false});
}
