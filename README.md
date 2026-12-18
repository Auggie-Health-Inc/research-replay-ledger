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

## Open study logs

- [VMAT2 conjecture study](docs/studies/vmat2.md): opening research record and
  source inventory; not a verified replay or finding.
- [NIH SPARK PubMed/PMC Task 1](docs/studies/nih-spark-pubmed-task1.md):
  public source and replay-readiness log; no submission or benchmark claim.
