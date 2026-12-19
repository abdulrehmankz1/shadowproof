export type FindingKind =
  /** The function broke a clause of the contract. */
  | "contract"
  /** The function returned something other than the proved twin. */
  | "mismatch"
  /** The function threw on an input inside its domain. */
  | "throws"
  /** The twin itself broke its contract: the twin is wrong, not your code. */
  | "twin";

export interface Finding {
  kind: FindingKind;
  /** The contract clause, for kind "contract" and "twin". */
  clause?: string;
  /** The smallest failing input fast-check found, as a JavaScript literal. */
  input: string;
  /** What the twin returns for that input, as a JavaScript literal. */
  expected?: string;
  /** What your function returned, or the error it threw. */
  actual: string;
  /** How many times fast-check shrank the input. */
  shrinks: number;
  /** Replay with `--seed seed --path path`. */
  seed: number;
  path: string;
}

export interface ProofStatus {
  status: "proved" | "failed" | "unchecked";
  detail?: string;
}

export interface TwinReport {
  /** The twin file, relative to the working directory. */
  twin: string;
  /** The function under test, relative to the working directory. */
  target: string;
  summary: string;
  clauses: string[];
  runs: number;
  findings: Finding[];
  proof: ProofStatus;
  /** The Rattle source of the twin, if it has one. */
  rattle?: { path: string; source: string };
  /** A Vitest file that replays the findings, and where `run --tests` writes it. */
  tests?: { path: string; code: string };
  /** The target function's source, for the report. */
  targetSource?: string;
  ms: number;
}

export interface Report {
  tool: "shadowproof";
  version: string;
  createdAt: string;
  seed: number;
  twins: TwinReport[];
}

export function countFindings(report: Report): number {
  return report.twins.reduce((n, t) => n + t.findings.length, 0);
}

const KIND_TEXT: Record<FindingKind, string> = {
  contract: "breaks",
  mismatch: "differs from the proved twin",
  throws: "throws",
  twin: "twin breaks",
};

/** A Markdown summary, for GitHub job summaries and pull request comments. */
export function toMarkdown(report: Report): string {
  const total = countFindings(report);
  const lines = [
    `## ShadowProof`,
    "",
    total === 0
      ? `No findings in ${report.twins.length} function${report.twins.length === 1 ? "" : "s"}.`
      : `${total} finding${total === 1 ? "" : "s"} in ${report.twins.filter((t) => t.findings.length).length} of ${report.twins.length} functions.`,
    "",
    "| Function | Runs | Findings | Twin proof |",
    "|---|---:|---:|---|",
    ...report.twins.map((t) => `| \`${t.target}\` | ${t.runs} | ${t.findings.length} | ${t.proof.status} |`),
  ];
  for (const t of report.twins) {
    for (const f of t.findings) {
      lines.push(
        "",
        `### \`${t.target}\` ${KIND_TEXT[f.kind]}${f.clause ? ` \`${f.clause}\`` : ""}`,
        "",
        "```js",
        `input:    ${f.input}`,
        ...(f.expected !== undefined ? [`expected: ${f.expected}`] : []),
        `actual:   ${f.actual}`,
        "```",
      );
    }
  }
  lines.push("", `Seed ${report.seed}. Replay with \`shadowproof run --seed ${report.seed}\`.`);
  return lines.join("\n");
}
