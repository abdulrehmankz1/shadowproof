import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { checkTwin } from "./engine.js";

const MODEL = "claude-opus-5-5";
const here = path.dirname(fileURLToPath(import.meta.url));

export const DraftSchema = z.strictObject({
  name: z.string().describe("kebab-case name for the twin, e.g. split-invoice"),
  twin_ts: z.string().describe("the whole .twin.ts file"),
  lib_rt: z.string().describe("rattle/src/lib.rt"),
  specs_antt: z.string().describe("rattle/specs/Lib.antt"),
  invariants_antt: z.string().describe("rattle/proofs/Invariants.antt"),
  proofs_antt: z.string().describe("rattle/proofs/Lib.antt"),
  explanation: z.string().describe("two or three sentences: what the contract promises and any input the twin leaves out"),
});
export type Draft = z.infer<typeof DraftSchema>;

const EXAMPLE = `import { defineTwin, fc } from "shadowproof";

export default defineTwin({
  target: "../src/billing.ts#pageCount",
  summary: "Enough pages for every item, and no empty page at the end.",
  inputs: fc.tuple(fc.integer({ min: 0, max: 1_000_000 }), fc.integer({ min: 1, max: 500 })),
  oracle: (total, size) => Math.floor((total + size - 1) / size),
  contract: {
    covers: ([total, size], pages) => pages * size >= total,
    no_empty_page: ([total, size], pages) => pages === 0 || (pages - 1) * size < total,
  },
  rattle: "page-count",
});`;

async function systemPrompt(): Promise<string> {
  const skill = await readFile(path.join(here, "../prompts/rattle-skill.md"), "utf8");
  return `${skill}

# Your task

You write a proved twin of one TypeScript function: a Rattle crate whose contract states what the function should do, and a .twin.ts file that ShadowProof uses to fuzz the real function against it.

The .twin.ts file default-exports defineTwin({ target, summary, inputs, oracle, contract, rattle }):
- target: use exactly the string you are given.
- summary: one sentence, what the function promises.
- inputs: a fast-check arbitrary for the argument tuple (fc.tuple(...)). Stay inside the function's intended domain, which is the crate's requires clause. Keep integers below 2^53 after any arithmetic the function does.
- oracle: the same steps as the Rattle function, written in TypeScript. Follow the crate line for line, so the oracle is as trustworthy as the proof.
- contract: one check per ensures clause, with the same names. Each takes (args, result) and returns true when the clause holds.
- rattle: the folder of the crate, relative to the twin file. Use the twin's name.

Here is a complete twin:

${EXAMPLE}

Rules:
- State what the function is for, not what its code happens to do. If the code has a bug, the twin must not copy it.
- Money, counts and indices are whole numbers: model them as u64 or usize in Rattle and as integers in TypeScript.
- Put every promise the function makes in the contract. A contract that is too weak finds nothing.
- Never weaken a contract or use axioms, proved = False or unproved to get a pass.
- When you are told your twin broke its own contract, fix the twin, not the contract's meaning.`;
}

export class DraftError extends Error {}

let client: Anthropic | undefined;

async function ask(system: string, user: string): Promise<Draft> {
  client ??= new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: zodOutputFormat(DraftSchema) },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") throw new DraftError("Claude declined to write this twin.");
  if (message.stop_reason === "max_tokens") throw new DraftError("Claude's answer was cut off before it finished.");
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new DraftError("Claude's answer wasn't valid JSON.");
  }
  const parsed = DraftSchema.safeParse(json);
  if (!parsed.success) throw new DraftError("Claude's answer was missing some of the twin's files.");
  return parsed.data;
}

export async function writeDraft(draft: Draft, dir: string): Promise<string> {
  const twinFile = path.join(dir, `${draft.name}.twin.ts`);
  const crate = path.join(dir, draft.name);
  await mkdir(path.join(crate, "src"), { recursive: true });
  await mkdir(path.join(crate, "specs"), { recursive: true });
  await mkdir(path.join(crate, "proofs"), { recursive: true });
  await writeFile(twinFile, draft.twin_ts);
  await writeFile(path.join(crate, "src/lib.rt"), draft.lib_rt);
  await writeFile(path.join(crate, "specs/Lib.antt"), draft.specs_antt);
  await writeFile(path.join(crate, "proofs/Invariants.antt"), draft.invariants_antt);
  await writeFile(path.join(crate, "proofs/Lib.antt"), draft.proofs_antt);
  return twinFile;
}

export interface TwinResult {
  twinFile: string;
  draft: Draft;
  rounds: number;
  /** Problems left with the twin after the last round, if any. */
  problems: string[];
}

/**
 * Asks Claude for a twin of `file#name`, writes it into `dir`, and checks that
 * the twin keeps its own contract. If it doesn't, or the file fails to load,
 * the failure goes back to Claude, up to `rounds` times.
 */
export async function draftTwin(file: string, name: string, dir: string, rounds = 3, onRound?: (n: number) => void): Promise<TwinResult> {
  const source = await readFile(file, "utf8");
  const target = `${path.relative(dir, file).split(path.sep).join("/")}#${name}`;
  const system = await systemPrompt();
  let user = `Write a proved twin of the function \`${name}\`.\n\ntarget: "${target}"\n\n<source file="${path.basename(file)}">\n${source}\n</source>`;
  let draft: Draft | undefined;
  let problems: string[] = [];
  for (let round = 1; round <= rounds; round++) {
    onRound?.(round);
    draft = await ask(system, user);
    const twinFile = await writeDraft(draft, dir);
    try {
      const report = await checkTwin(twinFile, { runs: 300, seed: 1 });
      problems = report.findings
        .filter((f) => f.kind === "twin")
        .map((f) => `The twin breaks its own clause ${f.clause} for input ${f.input}: the oracle returns ${f.actual}.`);
    } catch (error) {
      problems = [`The twin file failed to load: ${error instanceof Error ? error.message : String(error)}`];
    }
    if (problems.length === 0) return { twinFile, draft, rounds: round, problems };
    user = `${user}\n\nYour last twin had problems:\n${problems.map((p) => `- ${p}`).join("\n")}\n\n<last_twin>\n${draft.twin_ts}\n</last_twin>\n\nFix the twin.`;
  }
  return { twinFile: path.join(dir, `${draft!.name}.twin.ts`), draft: draft!, rounds, problems };
}
