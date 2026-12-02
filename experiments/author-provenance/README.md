# Author-provenance adversarial fixtures

Run `node --test verify.test.mjs experiments/author-provenance/identity.test.mjs`.
All fixture labels, work IDs, and personal identifier strings are generated test
data. No live lookups, names, contacts or user records are read or stored.

A display name, institution, or author position cannot link two work records.
Even matching well-formed identifier assertions create only a candidate.
Conflicting claims at one author position remain separate. A paper reports an
affiliation for that work, not a person's current employment. Publication and
check dates are separate. A declared preprint/version link is preserved as
source evidence; it neither merges DOIs nor proves author identity.

Before any real profile or nomination flow we need pinned, lawfully usable
public evidence, source-specific authorship/affiliation semantics, independently
reviewed identifier conflicts, and an explicit opt-in and correction path.
This experiment produces no verified profile, contacts or eligibility.
