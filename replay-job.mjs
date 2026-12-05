import {createHash} from 'node:crypto';
import {closeSync,constants,fstatSync,openSync,readSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {replay} from './verify.mjs';

const hex=/^[a-f0-9]{64}$/;
const pin='82da871baf6bd89c68d41e2216b419791e6ad871b804f5d1c4953204c4459dc4';
const jobFile='jobs/trace2-confirm-v1.json';
const maxFile=32768;
const sha=b=>createHash('sha256').update(b).digest('hex');
const keys=(obj,s)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===s;

function readBounded(path) {
 const fd=openSync(new URL(path,import.meta.url),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try {
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>maxFile)throw Error('Input is not a bounded regular file.');
  const b=Buffer.alloc(maxFile+1);
  let n=0;
  while(n<b.length){const count=readSync(fd,b,n,b.length-n,null);if(!count)break;n+=count;}
  if(n>maxFile)throw Error('Input over byte limit.');
  return b.subarray(0,n);
 } finally {closeSync(fd)}
}

export function makeReceipt(read=readBounded){
 const job=JSON.parse(read(jobFile));
 if(!keys(job,'id,inputRelease,kind,manifestSha256,schema')||
    job.id!=='trace2-confirm-v1'||job.kind!=='confirm-pinned'||job.inputRelease!=='0.1.0'||
    job.manifestSha256!==pin||job.schema!=='research-replay-ledger/replay-job/1')
  throw Error('Unsupported pinned replay job.');
 const manifest=read('manifest.json');
 if(manifest.length>maxFile||sha(manifest)!==pin)throw Error('Pinned manifest mismatch.');
 const result=replay(path=>path==='manifest.json'?manifest:read(path));
 const entries=result.receipts.map(({lowerBound,total,sha256:inputSha256})=>({inputSha256,lowerBound,total}));
 return {schema:'research-replay-ledger/compute-receipt/1',jobId:job.id,inputManifestSha256:pin,
  computation:'same-input',outcome:'computed-pinned-input',authorship:'unattested',entries};
}

export function comparison(expected,observed) {
 const valid=e=>keys(e,'authorship,computation,entries,inputManifestSha256,jobId,outcome,schema')&&
   e.authorship==='unattested'&&e.computation==='same-input'&&Array.isArray(e.entries)&&e.entries.length===2&&
   e.inputManifestSha256===pin&&e.jobId==='trace2-confirm-v1'&&e.outcome==='computed-pinned-input'&&
   e.schema==='research-replay-ledger/compute-receipt/1'&&e.entries.every(row=>
     keys(row,'inputSha256,lowerBound,total')&&typeof row.inputSha256==='string'&&hex.test(row.inputSha256)&&
     Number.isSafeInteger(row.lowerBound)&&row.lowerBound>=0&&row.lowerBound<=25&&row.total===null);
 if(!valid(expected)||!valid(observed)||expected.entries.some((entry,i)=>entry.inputSha256!==observed.entries[i].inputSha256))
  return 'not-comparable';
 return expected.entries.every((r,i)=>r.lowerBound===observed.entries[i].lowerBound)?'same-result':'result-difference';
}

function runBounded(){
 const worker=new Worker(new URL(import.meta.url),{resourceLimits:{maxOldGenerationSizeMb:32,stackSizeMb:2}});
 const timer=setTimeout(()=>{process.exitCode=1;console.error('Replay timed out.');void worker.terminate()},3000);
 worker.once('message',m=>{clearTimeout(timer);if(m.ok)console.log(JSON.stringify(m.receipt,null,2));
  else{process.exitCode=1;console.error('Replay refused: input failed verification.')}});
 worker.once('error',()=>{clearTimeout(timer);process.exitCode=1;console.error('Replay worker failed.')});
 worker.once('exit',code=>{clearTimeout(timer);if(code)process.exitCode=1});
}
if(!isMainThread){
 try{parentPort.postMessage({ok:true,receipt:makeReceipt()})}catch{parentPort.postMessage({ok:false})}
}else if(process.argv[1]&&fileURLToPath(import.meta.url)===realpathSync(process.argv[1])){
 if(process.argv.length!==2){process.exitCode=2;console.error('This pilot accepts no arguments.')}
 else runBounded();
}
