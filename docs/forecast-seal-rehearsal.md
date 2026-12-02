# Preregistered forecast seal (offline rehearsal)

This fixture explores part of Proof of Surprise v1.1, §§5–8. It pins a
synthetic registration's written brief, ordered outcome codes, procedure,
likelihood model, evidence-plan hashes, rules version and time window.
A domain-separated SHA-256 commitment binds one participant and vector to
that exact registration using a private 32-byte salt. Real salt must be
independently sampled; the tests use deterministic, public fixture salts
and do not demonstrate operational confidentiality. Do not publish an
individual opening. The returned report contains only the aggregate.

The fixture accepts supplied receipts between registration and the cutoff
(exclusive), then locks the eligible set. Openings start at the lock and
must precede the separate reveal cutoff. Both stages need nine eligible
synthetic forecasters, including five with at least twenty resolved
fixtures. The fixed arithmetic mean is for this rehearsal, not a claim
that the paper's production aggregation, scoring or reopening procedure
has been implemented. Conflicted synthetic roles are rejected.
Unopened forecasts cannot be verified, and selective withholding remains
a separate protocol question.

A caller's timestamps and roster do not establish externally witnessed
timing, real conflicts or real eligibility. No forecast, account, network
call, fee, credit or signature is created. Operational cutoff enforcement
needs a separate trusted witness or equivalent, plus a policy for early
result leaks, within-stage withdrawals and privacy.

The code pins outcome labels but cannot prove their substantive semantics
are mutually exclusive or exhaustive; human preregistration must check that.
