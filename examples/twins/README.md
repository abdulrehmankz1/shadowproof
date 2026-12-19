# Example twins

Each `*.twin.ts` file is a twin of one function in `../src/billing.ts`, and the
folder of the same name is its Rattle crate: the contract (`ensures`) and the code
the TypeScript `oracle` follows step by step.

**Proof status:** the contracts and code are written; the loop invariants and
proofs are not yet, and nothing here has passed the Rattle compiler. ShadowProof
reports these twins as `unchecked` until `shadowproof prove` says `proved`.
The fuzzing results do not depend on the proofs: they compare your function
with the twin's TypeScript code and contract checks directly.
