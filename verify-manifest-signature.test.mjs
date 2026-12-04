import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {manifestMessage,verifyManifestSignature} from './verify-manifest-signature.mjs';

const manifestBytes=readFileSync(new URL('manifest.json',import.meta.url));
const digest=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const opts={manifestBytes,publicKeyPem:publicKey.export({format:'pem',type:'spki'}),
  expectedFingerprint:digest(publicKey.export({format:'der',type:'spki'})),
  signatureBytes:sign(null,manifestMessage(manifestBytes),privateKey)};
 return {opts,privateKey};
}
test('verifies exact bytes for the explicitly pinned public Ed25519 key only',()=>{
 const {opts}=fixture();
 assert.deepEqual(verifyManifestSignature(opts),{
  manifestSha256:digest(manifestBytes),fingerprint:opts.expectedFingerprint,
  validForSuppliedTrustAnchor:true,witnessVerified:false,sourceIndependenceVerified:false});
});
test('signed fixture refuses altered bytes, other protocol domain and bad length',()=>{
 const {opts,privateKey}=fixture();
 assert.throws(()=>verifyManifestSignature({...opts,manifestBytes:Buffer.concat([manifestBytes,Buffer.from(' ')])}),/does not verify/);
 assert.throws(()=>verifyManifestSignature({...opts,signatureBytes:sign(null,manifestBytes,privateKey)}),/does not verify/);
 assert.throws(()=>verifyManifestSignature({...opts,signatureBytes:Buffer.alloc(65)}),/length/);
 assert.throws(()=>verifyManifestSignature({...opts,manifestBytes:Buffer.alloc(32769)}),/manifest bytes/);
});
test('a substituted key and matching signature do not establish trust',()=>{
 const {opts}=fixture(),second=fixture().opts;
 assert.throws(()=>verifyManifestSignature({...second,expectedFingerprint:opts.expectedFingerprint}),/trust anchor/);
 assert.throws(()=>verifyManifestSignature({...opts,expectedFingerprint:undefined}),/trust/);
});
test('refuses private key material and a non-Ed25519 public key',()=>{
 const {opts,privateKey}=fixture();
 assert.throws(()=>verifyManifestSignature({...opts,publicKeyPem:privateKey.export({format:'pem',type:'pkcs8'})}),/public key/);
 const ec=generateKeyPairSync('ec',{namedCurve:'P-256'}).publicKey;
 assert.throws(()=>verifyManifestSignature({...opts,publicKeyPem:ec.export({format:'pem',type:'spki'})}),/key type/);
});
