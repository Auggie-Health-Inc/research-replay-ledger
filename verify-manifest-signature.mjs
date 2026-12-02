import {createHash,createPublicKey,verify} from 'node:crypto';

const domain=Buffer.from('research-replay-ledger/manifest-signing/1\0','utf8');
const hex=/^[a-f0-9]{64}$/;
const hash=b=>createHash('sha256').update(b).digest('hex');
const publicEd25519Pem=/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END PUBLIC KEY-----\r?\n?$/;

export function manifestMessage(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length===0||bytes.length>32768)throw Error('Invalid manifest bytes.');
 return Buffer.concat([domain,bytes]);
}

export function verifyManifestSignature({manifestBytes,signatureBytes,publicKeyPem,expectedFingerprint}){
 const message=manifestMessage(manifestBytes);
 if(!Buffer.isBuffer(signatureBytes)||signatureBytes.length!==64)throw Error('Invalid detached signature length.');
 if(typeof expectedFingerprint!=='string'||!hex.test(expectedFingerprint))throw Error('An explicitly trusted fingerprint is required.');
 if(typeof publicKeyPem!=='string'||publicKeyPem.length>1024||!publicEd25519Pem.test(publicKeyPem))throw Error('Invalid public key.');
 const key=createPublicKey(publicKeyPem);
 if(key.asymmetricKeyType!=='ed25519')throw Error('Unsupported manifest key type.');
 const fingerprint=hash(key.export({type:'spki',format:'der'}));
 if(fingerprint!==expectedFingerprint)throw Error('Public key does not match the caller’s trust anchor.');
 if(!verify(null,message,key,signatureBytes))throw Error('Manifest signature does not verify.');
 return {manifestSha256:hash(manifestBytes),fingerprint,validForSuppliedTrustAnchor:true,
  witnessVerified:false,sourceIndependenceVerified:false};
}
