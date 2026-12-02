# Synthetic backward allocation rehearsal

This offline fixture explores part of Proof of Surprise v1.1 §11. It pins
a threshold, sealed probability, graph and local cap before a mock
benchmark observation. The mock result is not independently witnessed.
Half of a node's received amount can pass to earlier weighted dependencies
for up to six hops. Small path amounts stop. Null-result nodes may receive
fixture units. Weights are provided fixture inputs standing in for earlier
surprise × quality, not a new calculation of their merit.

For deterministic rounding the fixture uses integer pools, largest remainder
with a lexical tie break, and a recipient cap of floor(pool/4). Aggregate
all nodes sharing a recipient before applying that cap. Excess can be
redistributed only to reachable, positively weighted recipients. If the
fixture cannot allocate the full pool within the cap, it holds all units
instead of inventing a beneficiary. This choice is not a production policy.
Node order is strictly chronological; the fixture rejects cycles rather
than claiming general cycle contraction.

`node --test synthetic-lineage-flow.test.mjs`. No authoritative timestamps,
real participants, payouts, claims, vesting, adjudication or production
authorization.
