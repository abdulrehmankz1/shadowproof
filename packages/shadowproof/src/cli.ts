#!/usr/bin/env node
import { appendFile, mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Command, InvalidArgumentError } from "commander";
import pc from "picocolors";
import { draftTwin } from "./claude.js";
import { emitTests } from "./emit.js";
import { checkTwin, loadTwin } from "./engine.js";
import { findTwins } from "./files.js";
import { countFindings, toMarkdown, type Report } from "./report.js";
import { proveCrate } from "./verifier.js";

const VERSION = "0.1.0";

const int = (name: string) => (value: string) => {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0) throw new InvalidArgumentError(`${name} must be a whole number.`);
  return n;
};

/** Twin files from the arguments: files as given, folders searched for *.twin.ts. */
async function twinsFrom(args: string[]): Promise<string[]> {
  const twins: string[] = [];
  for (const arg of args.length ? args : ["."]) {
    if ((await stat(arg).catch(() => undefined))?.isDirectory()) twins.push(...(await findTwins(arg)));
    else twins.push(arg);
  }
  if (twins.length === 0) throw new Error("No *.twin.ts files found. Write one, or run `shadowproof twin <file>#<function>`.");
  return twins;
}

async function crateOf(twinFile: string): Promise<string | undefined> {
  const { twin } = await loadTwin(twinFile);
  return twin.rattle ? path.resolve(path.dirname(twinFile), twin.rattle) : undefined;
}

const program = new Command()
  .name("shadowproof")
  .description("Fuzz your functions against twins whose contracts are proved in Rattle.")
  .version(VERSION);

program
  .command("run")
  .description("check functions against their twins")
  .argument("[twins...]", "twin files or folders to search (default: the current folder)")
  .option("-r, --runs <n>", "inputs to try per check", int("runs"), 1000)
  .option("-s, --seed <n>", "random seed, to replay a run", int("seed"))
  .option("-o, --out <file>", "write a JSON report")
  .option("-t, --tests <dir>", "write a Vitest file per function with findings, replaying each one")
  .option("--prove", "send each twin's Rattle crate to the verifier (SHADOWPROOF_VERIFIER_URL)")
  .option("--no-fail", "exit 0 even when there are findings")
  .action(async (args: string[], opts: { runs: number; seed?: number; out?: string; tests?: string; prove?: boolean; fail: boolean }) => {
    const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
    const report: Report = { tool: "shadowproof", version: VERSION, createdAt: new Date().toISOString(), seed, twins: [] };
    for (const file of await twinsFrom(args)) {
      const crate = opts.prove ? await crateOf(file) : undefined;
      const proof = crate ? await proveCrate(crate) : { status: "unchecked" as const };
      const t = await checkTwin(file, { runs: opts.runs, seed }, proof);
      report.twins.push(t);
      const mark = t.findings.length ? pc.red("✗") : pc.green("✓");
      console.log(`${mark} ${t.target} ${pc.dim(`${t.runs} runs × ${t.clauses.length + 1} checks, ${t.ms} ms, twin ${t.proof.status}`)}`);
      for (const f of t.findings) {
        const what = f.kind === "contract" ? `breaks ${f.clause}` : f.kind === "mismatch" ? "differs from the twin" : f.kind === "twin" ? `twin breaks ${f.clause}` : "throws";
        console.log(`  ${pc.red(what)}`);
        console.log(`    input     ${f.input}`);
        if (f.expected !== undefined) console.log(`    expected  ${pc.green(f.expected)}`);
        console.log(`    actual    ${pc.red(f.actual)}`);
      }
      if (t.findings.some((f) => f.kind !== "twin")) {
        const out = path.join(opts.tests ?? "shadowproof", `${path.basename(file, ".twin.ts")}.test.ts`).split(path.sep).join("/");
        t.tests = { path: out, code: emitTests(t, out) };
        if (opts.tests) {
          await mkdir(path.dirname(out), { recursive: true });
          await writeFile(out, t.tests.code);
          console.log(pc.dim(`    wrote ${out}`));
        }
      }
    }
    const total = countFindings(report);
    console.log(`\n${total === 0 ? pc.green("No findings.") : pc.red(`${total} finding${total === 1 ? "" : "s"}.`)} ${pc.dim(`Seed ${seed}.`)}`);
    if (opts.out) {
      await mkdir(path.dirname(path.resolve(opts.out)), { recursive: true });
      await writeFile(opts.out, `${JSON.stringify(report, null, 2)}\n`);
    }
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${toMarkdown(report)}\n`);
    if (total > 0 && opts.fail) process.exitCode = 1;
  });

program
  .command("twin")
  .description("ask Claude to write a twin of a function, with its Rattle crate (needs ANTHROPIC_API_KEY)")
  .argument("<target>", "the function, as path/to/file.ts#exportName")
  .option("-d, --dir <dir>", "where to write the twin", "twins")
  .option("--rounds <n>", "attempts at a twin that keeps its own contract", int("rounds"), 3)
  .action(async (target: string, opts: { dir: string; rounds: number }) => {
    const [file, name] = target.split("#");
    if (!file || !name) throw new Error("Give the function as path/to/file.ts#exportName.");
    await mkdir(opts.dir, { recursive: true });
    const result = await draftTwin(path.resolve(file), name, path.resolve(opts.dir), opts.rounds, (n) => console.log(pc.dim(`round ${n}: Claude is writing the twin…`)));
    console.log(`wrote ${path.relative(process.cwd(), result.twinFile)} and its Rattle crate`);
    console.log(result.draft.explanation);
    if (result.problems.length) {
      console.log(pc.red(`\nThe twin still breaks its own contract after ${result.rounds} rounds:`));
      for (const p of result.problems) console.log(`  ${p}`);
      process.exitCode = 1;
    } else {
      console.log(pc.green(`\nThe twin keeps its contract. Next: shadowproof run ${path.relative(process.cwd(), result.twinFile)}`));
    }
  });

program
  .command("prove")
  .description("check the twins' Rattle proofs with the verifier (SHADOWPROOF_VERIFIER_URL)")
  .argument("[twins...]", "twin files or folders to search (default: the current folder)")
  .action(async (args: string[]) => {
    let bad = 0;
    for (const file of await twinsFrom(args)) {
      const crate = await crateOf(file);
      const proof = crate ? await proveCrate(crate) : { status: "unchecked" as const, detail: "This twin has no Rattle crate." };
      const mark = proof.status === "proved" ? pc.green("proved") : proof.status === "failed" ? pc.red("failed") : pc.yellow("unchecked");
      console.log(`${mark} ${file}${proof.detail && proof.status !== "proved" ? pc.dim(`  ${proof.detail.split("\n").slice(-3).join(" ")}`) : ""}`);
      if (proof.status !== "proved") bad++;
    }
    if (bad) process.exitCode = 1;
  });

program.parseAsync().catch((error: unknown) => {
  console.error(pc.red(error instanceof Error ? error.message : String(error)));
  process.exitCode = 2;
});
