import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import * as fc from "fast-check";
import { createJiti } from "jiti";
import type { Finding, FindingKind, ProofStatus, TwinReport } from "./report.js";
import type { Twin } from "./twin.js";

type AnyTwin = Twin<unknown[], unknown>;
type Fn = (...args: unknown[]) => unknown;

// Twins import from "shadowproof". Point that at this copy, so a twin loads even where
// the package isn't installed (the GitHub Action runs the CLI from its own checkout).
const self = ["index.js", "index.ts"].map((f) => fileURLToPath(new URL(f, import.meta.url))).find((f) => existsSync(f));
const jiti = createJiti(import.meta.url, { interopDefault: true, moduleCache: false, alias: self ? { shadowproof: self } : {} });

/** Loads a twin file and the function it names. */
export async function loadTwin(twinFile: string): Promise<{ twin: AnyTwin; target: Fn; targetFile: string; exportName: string }> {
  const twinPath = path.resolve(twinFile);
  const twin = (await jiti.import(twinPath, { default: true })) as AnyTwin;
  if (!twin || typeof twin.oracle !== "function" || !twin.inputs || typeof twin.target !== "string") {
    throw new Error(`${twinFile} must export default defineTwin({ target, inputs, oracle, contract }).`);
  }
  const [file, exportName = "default"] = twin.target.split("#");
  if (!file) throw new Error(`${twinFile}: target must look like "path/to/file.ts#exportName".`);
  const targetFile = path.resolve(path.dirname(twinPath), file);
  const mod = (await jiti.import(targetFile)) as Record<string, unknown>;
  const target = mod[exportName];
  if (typeof target !== "function") throw new Error(`${twin.target}: no exported function named "${exportName}".`);
  return { twin, target: target as Fn, targetFile, exportName };
}

/** Calls fn on a copy of args, so a function that mutates its input cannot change the next call. */
function call(fn: Fn, args: unknown[]): { ok: true; value: unknown } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: fn(...structuredClone(args)) };
  } catch (error) {
    return { ok: false, error };
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? `throws ${error.name}: ${error.message}` : `throws ${fc.stringify(error)}`;
}

/**
 * Runs a property and returns fast-check's run details instead of throwing.
 * fast-check 5 hands the details to plugins after the run; `assert` then
 * throws on failure, which is expected here.
 */
async function check(property: fc.Property<[unknown[]]>, params: { numRuns: number; seed: number }): Promise<fc.RunDetails<[unknown[]]>> {
  let details: fc.RunDetails<[unknown[]]> | undefined;
  const capture: fc.Plugin<[unknown[]]> = () => ({ onAllRunsComplete: (d) => void (details = d) });
  try {
    await fc.assert(property, { ...params, plugins: [capture] });
  } catch {
    // The failure is in details.
  }
  if (!details) throw new Error("fast-check returned no run details");
  return details;
}

export interface RunOptions {
  runs: number;
  seed: number;
}

/**
 * Runs every check for one twin and returns what failed. Each check is its own
 * fast-check run, so one bug does not hide another:
 *   - the twin against its own contract (if this fails, the twin is wrong),
 *   - your function against each contract clause,
 *   - your function against the twin, result for result.
 */
export async function checkTwin(twinFile: string, options: RunOptions, proof: ProofStatus = { status: "unchecked" }): Promise<TwinReport> {
  const started = performance.now();
  const { twin, target, targetFile } = await loadTwin(twinFile);
  const equals = twin.equals ?? isDeepStrictEqual;
  const findings: Finding[] = [];
  const params = { numRuns: options.runs, seed: options.seed };

  const record = (details: fc.RunDetails<[unknown[]]>, kind: FindingKind, clause?: string) => {
    if (!details.failed || !details.counterexample) return;
    const [args] = details.counterexample;
    const actual = call(kind === "twin" ? (twin.oracle as Fn) : target, args);
    const expected = call(twin.oracle as Fn, args);
    findings.push({
      kind: actual.ok ? kind : "throws",
      clause: actual.ok ? clause : undefined,
      input: fc.stringify(args),
      expected: kind !== "twin" && expected.ok ? fc.stringify(expected.value) : undefined,
      actual: actual.ok ? fc.stringify(actual.value) : describeError(actual.error),
      shrinks: details.numShrinks,
      seed: details.seed,
      path: details.counterexamplePath ?? "",
    });
  };

  const clauses = Object.entries(twin.contract);
  for (const [name, holds] of clauses) {
    record(await check(fc.property(twin.inputs, (args) => {
      const r = call(twin.oracle as Fn, args);
      return r.ok && holds(args, r.value);
    }), params), "twin", name);
  }
  // Only test the code against a twin that keeps its own contract.
  if (findings.length === 0) {
    for (const [name, holds] of clauses) {
      record(await check(fc.property(twin.inputs, (args) => {
        const r = call(target, args);
        return r.ok && holds(args, r.value);
      }), params), "contract", name);
    }
    record(await check(fc.property(twin.inputs, (args) => {
      const a = call(target, args);
      const e = call(twin.oracle as Fn, args);
      return a.ok && e.ok && equals(a.value, e.value);
    }), params), "mismatch");
  }
  // Every check sees the same crash; report it once.
  const firstThrow = findings.findIndex((f) => f.kind === "throws");
  // A mismatch on an input a contract finding already shows adds nothing.
  const seen = new Set(findings.filter((f) => f.kind === "contract").map((f) => f.input));
  const kept = findings.filter((f, i) => (f.kind !== "throws" || i === firstThrow) && !(f.kind === "mismatch" && seen.has(f.input)));

  const twinDir = path.dirname(path.resolve(twinFile));
  const rattlePath = twin.rattle ? path.resolve(twinDir, twin.rattle, "src/lib.rt") : undefined;
  const rattleSource = rattlePath ? await readFile(rattlePath, "utf8").catch(() => undefined) : undefined;
  const rel = (p: string) => path.relative(process.cwd(), p).split(path.sep).join("/");

  return {
    twin: rel(path.resolve(twinFile)),
    target: `${rel(targetFile)}#${twin.target.split("#")[1] ?? "default"}`,
    summary: twin.summary,
    clauses: clauses.map(([name]) => name),
    runs: options.runs,
    findings: kept,
    proof,
    rattle: rattlePath && rattleSource ? { path: rel(rattlePath), source: rattleSource } : undefined,
    targetSource: await readFile(targetFile, "utf8").catch(() => undefined),
    ms: Math.round(performance.now() - started),
  };
}
