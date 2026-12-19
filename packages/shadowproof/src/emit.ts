import path from "node:path";
import type { TwinReport } from "./report.js";

const KIND_TITLE = {
  contract: (c?: string) => `keeps ${c}`,
  mismatch: () => "matches the proved twin",
  throws: () => "does not throw",
  twin: (c?: string) => `twin keeps ${c}`,
} as const;

/**
 * Writes a Vitest file that replays each finding, so a bug ShadowProof found
 * stays caught after it is fixed. Paths are relative to `outFile`.
 */
export function emitTests(report: TwinReport, outFile: string, cwd = process.cwd()): string {
  const from = path.dirname(path.resolve(cwd, outFile));
  const rel = (p: string) => {
    const r = path.relative(from, path.resolve(cwd, p)).split(path.sep).join("/").replace(/\.tsx?$/, "");
    return r.startsWith(".") ? r : `./${r}`;
  };
  const [file, name = "default"] = report.target.split("#");
  const target = name === "default" ? "target" : name;
  const lines = [
    "// Written by ShadowProof. Each test replays one input that broke the function.",
    'import { describe, expect, it } from "vitest";',
    name === "default" ? `import target from "${rel(file!)}";` : `import { ${name} } from "${rel(file!)}";`,
    `import twin from "${rel(report.twin)}";`,
    "",
    `describe(${JSON.stringify(report.target)}, () => {`,
  ];
  for (const f of report.findings.filter((f) => f.kind !== "twin")) {
    lines.push(`  it(${JSON.stringify(`${KIND_TITLE[f.kind](f.clause)} for ${f.input}`)}, () => {`);
    lines.push(`    const args = ${f.input} as Parameters<typeof twin.oracle>;`);
    if (f.kind === "throws") {
      lines.push(`    expect(() => ${target}(...args)).not.toThrow();`);
    } else if (f.kind === "contract") {
      lines.push(`    expect(twin.contract[${JSON.stringify(f.clause)}]!(args, ${target}(...args))).toBe(true);`);
    } else {
      lines.push(`    expect(${target}(...args)).toEqual(twin.oracle(...args));`);
    }
    lines.push("  });");
  }
  lines.push("});", "");
  return lines.join("\n");
}
