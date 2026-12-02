# Research Replay Ledger

A small public research pilot maintained by Auggie Health. Founding maintainer:
Pulkit Singhal. Oddsball is the first planned reader, not a requirement for
downloading, reading, or computing a result.

## What v0.1.0 does

The release contains two independently downloadable, versioned evidence
receipts about the same TRACE-2 citation week, April 7–13, 2025 UTC. The
first reviewed snapshot documents at least one citing work. The newer
snapshot documents at least two; the old receipt remains unchanged. Multiple
source copies of the same DOI count once. A real April 2 reference is outside
this week and is excluded. Neither receipt tells us the full count,
the first citation, or when any index first saw a citation.

Download the named release bundle, extract it, then run with Node.js 22+
(no packages, account, server, or network needed for replay):

```sh
node verify.mjs
node --test verify.test.mjs
```

The manifest identifies and checks the exact bytes. The verifier then
recomputes the lower bound and checks the lineage, using checked public
publication dates and references. A checksum is not publisher authentication.
The pilot has no independently attested signature or witness; obtain a
release checksum or tag through an independent trusted copy if authenticity
matters. Audit the source URLs or implement your own replay to go beyond
running the supplied code. No publisher full text or private data is copied.

## Release boundaries

- Keep old releases available. A coverage expansion or correction links back
  to the earlier receipt; never rewrite old calculations to make them agree.
- Future releases can add signed manifests and independent mirrors. Software
  run on the same data does not count as a new independent scientific source.
- No live mining, credits, author identities, email, private drafts, or market
  outcomes are included. Public submission and peer review are later work.

## Contributor replay prototype

The opt-in prototype reruns one pinned job on the v0.1.0 inputs:

```sh
node replay-job.mjs > my-replay.json
node --test verify.test.mjs replay-job.test.mjs
```

The runner uses fixed inputs, up to 32 KiB per file, and a worker with a
three-second limit and a 32 MiB old-generation JavaScript heap setting.
This is not a sandbox for third-party code. It makes no network requests
and produces a deterministic, unattributed receipt without a time, machine
details, account, or reward. The filename above is local and not uploaded.

Two matching exports show that the pinned calculation was reproducible.
They do not prove different people generated them, that a source is independent,
or that the total number of citations is known. An outside replay has not been
attested. There is no background worker, public submission, ranking or payout.

To reconcile a received receipt locally, check out the same runner commit
and run:

```sh
node compare-receipt.mjs received-replay.json
```

The comparison recomputes its expectation from the pinned inputs, then
prints the received file's digest and a status: `same-result`,
`result-difference`, or `not-comparable`. Keep a difference for review.
An optional operator can separately document the runner commit, job ID,
received receipt digest, whether they operated independently, and relevant
nonidentifying deviations. Keep that statement separate from the receipt;
do not add personal information or claim cryptographic or source
independence from a matching file. The prototype has no submission
service or credentials.

## Correction rehearsal (not a review service)

`node --test correction-rehearsal.test.mjs` tests a synthetic overcount on
one pinned snapshot. The original claim remains visible after the linked
dispute and same-input replacement. A second, real evidence snapshot has a
different input checksum: its valid count of two is a coverage expansion and
cannot adjudicate the earlier overcount. Role labels are fabricated for the
rehearsal. The digest links preserve sequence inside a supplied transcript;
they are not timestamps, identities, signatures or external evidence of an
append-only log. None of these files can authorize a payout or attest a reviewer.
