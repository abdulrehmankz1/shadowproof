# ShadowProof

**Find the bugs your tests missed.** ShadowProof runs a TypeScript function
against its *twin*: the same function written again, carefully, with a contract
that says what it must do. The twin has a Rattle version too, so its contract can
be proved by [Anthropic's Rattle](https://github.com/anthropics/rattle) compiler.
ShadowProof throws thousands of random inputs at both, shrinks every
disagreement to the smallest input that shows it, and writes a Vitest test that
replays it.

[Example report](https://abdulrehmankz1.github.io/shadowproof/) ·
[Use it in CI](#in-github-actions) · [Write a twin](#a-twin)

![The report: 4 of 4 functions broke a promise their tests never checked](docs/report.png)

## What it found in four ordinary functions

`examples/src/billing.ts` has four small billing helpers of the kind that pass
code review. With seed 42 and 1,000 inputs per check:

| Function | Promise broken | Smallest input | Twin | Yours |
| --- | --- | --- | --- | --- |
| `splitInvoice` | shares add up to the total | 1,407,272¢ split 30 : 13 : 25 | 620,856 | 620,855 (a cent goes missing) |
| `applyDiscount` | rounded half up to the cent | 4,257,910¢ less 5% | 4,045,015 | 4,045,014 (float dollars) |
| `pageCount` | no empty page at the end | 0 items, 1 per page | 0 | 1 |
| `medianDays` | half the values on each side | `[0, 2, 10]` | 2 | 10 (`.sort()` sorts as strings) |

Each finding says which clause broke, highlights the exact value that differs,
and comes with a regression test:

![A finding, with the value that differs highlighted](docs/finding.png)

## How it works

1. **A twin.** For each function you care about, a `*.twin.ts` file holds a
   reference implementation (`oracle`), the inputs to try (a fast-check
   arbitrary), and a `contract`: named checks on every result. `shadowproof twin`
   asks Claude to write one, with its Rattle crate, and rejects any draft whose
   oracle breaks its own contract.
2. **Fuzz.** `shadowproof run` first checks the twin keeps its own contract.
   Then it checks your function against every clause, and against the oracle.
   Every failure is shrunk to a minimal input with its seed, so it replays exactly.
3. **Keep it fixed.** `--tests <dir>` writes one Vitest file per function,
   asserting the contract and the twin's answer on each failing input.
4. **Prove the twin.** `shadowproof prove` sends each Rattle crate to a verifier
   running the Rattle compiler (the one from
   [ProofPilot](https://github.com/abdulrehmankz1/proofpilot) works). Proved
   means the contract holds for *every* input, not just the ones tried.

## Proof status, honestly

Rattle is a research preview and its compiler is a large build. The four
example twins have their contracts and code written in Rattle, but not yet their
loop invariants and proofs, and none has passed the compiler. The report marks
them `proof unchecked`. The findings above do not depend on the proofs: they
come from running your code against the twin's TypeScript and its contract checks.

## Use it

Node 22 or later. ShadowProof is not on npm yet.

### In GitHub Actions

```yaml
- uses: actions/checkout@v4
- uses: abdulrehmankz1/shadowproof@main
  with:
    paths: src          # folders or *.twin.ts files
    runs: 1000
    tests: shadowproof  # write a regression test per finding
```

The step fails when a function breaks its contract, writes
`shadowproof-report.json`, and adds the findings to the job summary. Twins
import from `"shadowproof"`; the Action resolves that itself, so nothing needs
installing in your project.

### Locally

```bash
git clone https://github.com/abdulrehmankz1/shadowproof && cd shadowproof
```

```bash
npm ci && npm run build && npm link -w shadowproof
```

Then, in your project:

```bash
shadowproof twin src/billing.ts#splitInvoice   # needs ANTHROPIC_API_KEY
```

```bash
shadowproof run src --tests shadowproof
```

| Command | What it does |
| --- | --- |
| `run [paths...]` | Fuzz every twin found. `--runs`, `--seed`, `--out report.json`, `--tests dir`, `--prove`, `--no-fail` |
| `twin <file#export>` | Ask Claude (`claude-opus-5-5`) for a twin and its Rattle crate. `--dir`, `--rounds` |
| `prove [paths...]` | Check the Rattle crates with the verifier at `SHADOWPROOF_VERIFIER_URL` |

### A twin

```ts
import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "../src/billing.ts#pageCount",
  summary: "Enough pages for every item, and no empty page at the end.",
  inputs: fc.tuple(fc.integer({ min: 0, max: 1_000_000 }), fc.integer({ min: 1, max: 500 })),
  oracle: (total, size) => Math.floor((total + size - 1) / size),
  contract: {
    covers: ([total, size], pages) => pages * size >= total,
    no_empty_page: ([total, size], pages) => pages === 0 || (pages - 1) * size < total,
  },
  rattle: "page-count", // the Rattle crate next to this file
});
```

## Repository

| Path | What |
| --- | --- |
| `packages/shadowproof` | Engine, CLI, Claude twin writer, verifier client |
| `examples` | The buggy billing functions, their twins and Rattle crates |
| `apps/web` | The report site (Next.js, static), built from `report.json` |
| `action.yml` | The GitHub Action |

```bash
npm ci && npm test && npm run examples
```

## Credits

Built on [Rattle](https://github.com/anthropics/rattle) by Anthropic,
[fast-check](https://github.com/dubzzz/fast-check) for property-based testing,
and [jiti](https://github.com/unjs/jiti). The report uses
[shadcn/ui](https://ui.shadcn.com), [lucide](https://lucide.dev),
[motion](https://motion.dev) and [GSAP](https://gsap.com). Design skills in
`.claude/skills` are credited in their README.

Rattle is a research preview and not security audited. A twin is only as good
as its contract, so read the contract.

## Licence

Apache 2.0
