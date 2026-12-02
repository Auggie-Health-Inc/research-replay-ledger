# Citation date and coverage rehearsal

This offline experiment reads the untouched public v0.1.0 TRACE-2 receipts; it
does not change either receipt, certify a provider, or add a production feature.

```sh
node experiments/date-provenance/replay.mjs
node --test verify.test.mjs experiments/date-provenance/replay.test.mjs
```

The April 7–13, 2025 window has partial coverage. The two linked snapshots
replay to at least one and two distinct citing DOIs. Two pointers for the
same April 9 work are not two citations. The April 2 work remains visible as
excluded. A source's printed publication day is a calendar label with no
verified time or timezone here. The UTC check timestamps date our receipt
checks, not a provider's first discovery or a work's publication. An
additional DOI in a later snapshot could be a backfill. Neither snapshot
can establish a first, tenth or hundredth citation, even within a provider.

Before production bins or ordinal claims, obtain a versioned provider export
and provider scope (including known omissions and explicit sampling
boundaries) for every comparison period. Record provider observations with
their original timezone, precision, date type and provenance; distinguish a
record present at an observation from its actual first appearance. Preserve
overlaps, uncertain dates, conflicting DOI/date assertions and corrections
as linked records. Do not turn missing or incomplete dates into zero-filled
bins. Require pre-window completeness as well as comparable in-window
coverage for any ordinal, and withhold order inside ties. Broadening one
snapshot is not a second independent source or certification.
