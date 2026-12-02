import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {comparison,makeReceipt} from './replay-job.mjs';
const file=p=>new URL(p,import.meta.url);
const read=p=>readFileSync(file(p));

test('receipt is deterministic, unattributed, and cannot claim completeness, rewards or independence',()=>{
 const r=makeReceipt();
 assert.deepEqual(r,makeReceipt());
 assert.deepEqual(r.entries.map(({lowerBound,total})=>[lowerBound,total]),[[1,null],[2,null]]);
 assert.equal(r.authorship,'unattested');
 assert.equal(comparison(r,structuredClone(r)),'same-result');
 for(const masked of [{...r,email:'person@example.invalid'},{...r,inputManifestSha256:'a'.repeat(64)}]){
  assert.equal(comparison(r,masked),'not-comparable');
 }
 const diff=structuredClone(r);diff.entries[1].lowerBound=1;
 assert.equal(comparison(r,diff),'result-difference');
 diff.entries[1].inputSha256='a'.repeat(64);
 assert.equal(comparison(r,diff),'not-comparable');
});

test('job substitution, rehashed manifest and evidence changes fail closed',()=>{
 assert.throws(()=>makeReceipt(p=>p.startsWith('jobs/')?Buffer.from(JSON.stringify({...JSON.parse(read(p)),kind:'fill-gap'})):read(p)),/unsupported/i);
 assert.throws(()=>makeReceipt(p=>p==='manifest.json'?Buffer.concat([read(p),Buffer.from(' ')]):read(p)),/pinned manifest/i);
 assert.throws(()=>makeReceipt(p=>p.startsWith('evidence/')?Buffer.concat([read(p),Buffer.from(' ')]):read(p)),/checksum/i);
});

test('local CLI emits only the bounded receipt and rejects extra command arguments',()=>{
 const path=fileURLToPath(file('replay-job.mjs'));
 const success=spawnSync(process.execPath,[path],{encoding:'utf8',timeout:5500});
 assert.equal(success.status,0,success.stderr);
 assert.deepEqual(JSON.parse(success.stdout),makeReceipt());
 const extra=spawnSync(process.execPath,[path,'alternate.json'],{encoding:'utf8',timeout:5500});
 assert.equal(extra.status,2);
 assert.equal(extra.stdout,'');
});

test('oversized input emits no receipt and no local details',()=>{
 const dir=mkdtempSync(join(tmpdir(),'bounded ledger '));
 try{
  for(const p of ['jobs','evidence','verify.mjs','replay-job.mjs','manifest.json'])
   cpSync(file(p),join(dir,p),{recursive:true});
  writeFileSync(join(dir,'manifest.json'),Buffer.alloc(32769));
  const r=spawnSync(process.execPath,[join(dir,'replay-job.mjs')],{encoding:'utf8',timeout:5500});
  assert.equal(r.status,1);
  assert.equal(r.stdout,'');
  assert.equal(r.stderr,'Replay refused: input failed verification.\n');
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('comparison CLI binds received bytes and never claims a separately identified operator',()=>{
 const dir=mkdtempSync(join(tmpdir(),'receipt compare '));
 try{
  const output=join(dir,'receipt.json'),path=fileURLToPath(file('compare-receipt.mjs'));
  const run=()=>spawnSync(process.execPath,[path,output],{encoding:'utf8',timeout:5500});
  const receipt=makeReceipt();writeFileSync(output,JSON.stringify(receipt));
  const ok=run();assert.equal(ok.status,0,ok.stderr);
  const record=JSON.parse(ok.stdout);
  assert.equal(record.comparison,'same-result');
  assert.match(record.receivedReceiptSha256,/^[a-f0-9]{64}$/);
  assert.equal(record.operatorIndependenceVerified,false);
  receipt.entries[1].lowerBound--;
  writeFileSync(output,JSON.stringify(receipt));
  const diff=run();assert.equal(diff.status,3);
  assert.equal(JSON.parse(diff.stdout).comparison,'result-difference');
  receipt.email='unwanted@example.invalid';
  writeFileSync(output,JSON.stringify(receipt));
  const privateField=run();assert.equal(privateField.status,3);
  assert.equal(JSON.parse(privateField.stdout).comparison,'not-comparable');
  assert.ok(!privateField.stdout.includes('example.invalid'));
 }finally{rmSync(dir,{recursive:true,force:true})}
});
