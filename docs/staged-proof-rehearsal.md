# Synthetic staged verification rehearsal

This fixture exercises portions of [Proof of Surprise v1.1](https://doi.org/10.5281/zenodo.24575516),
sections 9–11. It pins a bounded graph and evaluates logarithmic dependency
weight and provisional surprise × informativeness × weight × quality.
In the fixture, qualified independent-role checks are represented by
different fabricated operators and evidence hashes, not proof of real
independence. An audit is required at a fixed registered fixture threshold.
First and second checks release simulated fractions of the tester's 75%;
a qualified replication gets the 25% floor whether it succeeds or fails.
A qualified failure cancels only the unreleased tester fraction. This
doesn't implement post-release fraud determinations or clawback.

`node --test staged-proof-replay.test.mjs` exercises synthetic cases only.
We require strict later-to-earlier ordering and reject cycles rather than
claim to implement general graph contraction. The frozen digest and
earlier-null-result case establish inputs for a later backflow rehearsal,
not the §11 breakthrough trigger, actual redistribution, cap handling or
vesting. No timestamps, real eligibility, balances, stakes, payments or
credit are established by these checks.

The replay checks a caller-supplied plan digest separately from the graph
digest. The caller must obtain the expected digest from the previously
recorded plan. Recomputing a pin after editing is not evidence of the
original plan or of when it was fixed.
