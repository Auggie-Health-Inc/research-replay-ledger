import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=new URL('./',import.meta.url);
const hex=/^[a-f0-9]{64}$/;
const paths=['evidence/trace2-2025-04-07-initial.json','evidence/trace2-2025-04-07-expanded.json'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=(o,expected)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).sort().join(',')===expected;
const doi=x=>typeof x==='string'&&/^10\.\d{4,9}\/[a-z0-9._;()/:-]+$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&
  Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;

export function countReceipt(r){
 if(!keys(r,'checkedAt,claims,parentSha256,references,schema,targetDoi,window')||r.schema!=='research-replay-ledger/citations/1'||
    !doi(r.targetDoi)||!stamp(r.checkedAt)||!Array.isArray(r.window)||r.window.length!==2||
    !r.window.every(day)||r.window[1]<=r.window[0]||Date.parse(r.checkedAt)<Date.parse(r.window[1])||
    !(r.parentSha256===null||typeof r.parentSha256==='string'&&hex.test(r.parentSha256))||
    !keys(r.claims,'coverage,lowerBound,total')||r.claims.coverage!=='partial'||r.claims.total!==null||
    !Number.isSafeInteger(r.claims.lowerBound)||!Array.isArray(r.references)||r.references.length>25)throw Error('Invalid receipt or scope.');
 const seen=new Map();
 for(const row of r.references){
  if(!keys(row,'doi,published,reference,source')||!doi(row.doi)||row.doi===r.targetDoi||!day(row.published)||
     Date.parse(row.published)>Date.parse(r.checkedAt)||!Number.isSafeInteger(row.reference)||row.reference<1||
     typeof row.source!=='string'||row.source.length>300)throw Error('Invalid source evidence.');
  const u=new URL(row.source);
  if(u.protocol!=='https:'||u.username||u.password||u.search||!['pmc.ncbi.nlm.nih.gov','link.springer.com','www.frontiersin.org'].includes(u.hostname))throw Error('Unsupported source pointer.');
  if(seen.has(row.doi)&&seen.get(row.doi)!==row.published)throw Error('Conflicting day for the same DOI.');
  seen.set(row.doi,row.published);
 }
 const counted=[...seen].filter(([,d])=>d>=r.window[0]&&d<r.window[1]).map(([id])=>id).sort();
 if(counted.length!==r.claims.lowerBound)throw Error('Declared lower bound does not match computation.');
 return {lowerBound:counted.length,total:null,counted};
}

export function replay(read=path=>readFileSync(new URL(path,root))){
 const manifest=JSON.parse(read('manifest.json'));
 if(!keys(manifest,'files,release,schema')||manifest.schema!=='research-replay-ledger/manifest/1'||
    manifest.release!=='0.1.0'||!Array.isArray(manifest.files)||manifest.files.length!==paths.length)throw Error('Invalid release manifest.');
 const out=[];let prior=null;
 for(const [i,file] of manifest.files.entries()){
  if(!keys(file,'path,sha256')||file.path!==paths[i]||typeof file.sha256!=='string'||!hex.test(file.sha256))throw Error('Unexpected receipt path or digest.');
  const bytes=read(file.path);
  if(bytes.length>32768||sha(bytes)!==file.sha256)throw Error('Receipt checksum mismatch.');
  const receipt=JSON.parse(bytes),count=countReceipt(receipt);
  if(i===0&&receipt.parentSha256!==null||
    prior&&(receipt.parentSha256!==prior.sha256||receipt.checkedAt<=prior.checkedAt||
    receipt.targetDoi!==prior.target||receipt.window.join()!==prior.window.join()||
    prior.counted.some(doi=>!count.counted.includes(doi))))throw Error('Invalid expansion lineage.');
  prior={file:file.path,sha256:file.sha256,checkedAt:receipt.checkedAt,target:receipt.targetDoi,window:receipt.window,...count};
  out.push(prior);
 }
 return {release:manifest.release,mode:'same-input computational replay',signatureVerified:false,
  independentReviewVerified:false,completeUniverse:false,receipts:out};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===realpathSync(process.argv[1])){
 try{console.log(JSON.stringify(replay(),null,2))}
 catch(err){console.error('Replay failed:',err instanceof SyntaxError?'invalid JSON':err.message);process.exitCode=1}
}
