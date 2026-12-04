# Offline manifest signature rehearsal

This draft demonstrates detached Ed25519 verification over exact manifest
bytes, prefixed by the fixed UTF-8 protocol label
`research-replay-ledger/manifest-signing/1` and a zero byte. The signature
is 64 raw bytes. The trust anchor is the lowercase SHA-256 fingerprint of
the public key's DER SubjectPublicKeyInfo encoding, conveyed separately
through a channel the verifier already trusts. A manifest and public key
downloaded together do not establish who signed. The verifier takes an
explicit fingerprint; it cannot know where a person got that fingerprint.

`node --test verify-manifest-signature.test.mjs` generates ephemeral keys
in memory for synthetic tests. No key was issued for the project, no
signature is included for v0.1.0, and no existing bundle or tag changes.
A valid manifest signature establishes integrity and the matching key
only. Check each listed artifact hash and run the normal evidence replay
separately. A witness, independent mirror, rotation/revocation policy,
durable archive version and the authority to sign remain separate gates.
