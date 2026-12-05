import {createHash} from 'node:crypto';
import {closeSync,constants,fstatSync,openSync,readSync} from 'node:fs';
import {comparison,makeReceipt} from './replay-job.mjs';

function readReceipt(path){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try {
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>4096)throw Error('Invalid receipt file.');
  const bytes=Buffer.alloc(4097);let used=0;
  while(used<bytes.length){const n=readSync(fd,bytes,used,bytes.length-used,null);if(!n)break;used+=n}
  if(used>4096)throw Error('Receipt over byte limit.');
  return bytes.subarray(0,used);
 }finally{closeSync(fd)}
}
try{
 if(process.argv.length!==3)throw Error('Expected one receipt file.');
 const bytes=readReceipt(process.argv[2]);
 const outcome=comparison(makeReceipt(),JSON.parse(bytes));
 console.log(JSON.stringify({
  comparison:outcome,receivedReceiptSha256:createHash('sha256').update(bytes).digest('hex'),
  operatorIndependenceVerified:false,independentEvidenceVerified:false
 },null,2));
 if(outcome!=='same-result')process.exitCode=3;
}catch{
 console.error('Comparison refused: provide one readable, bounded JSON receipt.');
 process.exitCode=2;
}
