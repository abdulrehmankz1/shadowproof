import type { Finding, Report, TwinReport } from "shadowproof";
import data from "../../public/report.json";

export type { Finding, Report, TwinReport };

/** The report this site shows, written by `shadowproof run --out public/report.json`. */
export const report = data as Report;

export function fnName(t: TwinReport): string {
  return t.target.split("#")[1] ?? "default";
}

export function fileOf(t: TwinReport): string {
  return t.target.split("#")[0] ?? t.target;
}

export const KIND_LABEL: Record<Finding["kind"], (f: Finding) => string> = {
  contract: (f) => `Breaks ${f.clause}`,
  mismatch: () => "Differs from the twin",
  throws: () => "Throws",
  twin: (f) => `Twin breaks ${f.clause}`,
};

/**
 * Just the named function from a source file: its leading doc comment, through the first line
 * that closes it at the left margin. Falls back to the whole file if the shape is unusual.
 */
export function functionSource(source: string, name: string): string {
  const lines = source.split("\n");
  const start = lines.findIndex((l) => new RegExp(`^export (async )?function ${name}\\b|^export const ${name}\\b`).test(l));
  if (start < 0) return source;
  let from = start;
  while (from > 0 && /^\s*(\/\*\*|\*|\/\/)/.test(lines[from - 1] ?? "")) from--;
  const end = lines.findIndex((l, i) => i > start && /^[}\]]/.test(l));
  if (end < 0) return source;
  return lines.slice(from, end + 1).join("\n");
}
