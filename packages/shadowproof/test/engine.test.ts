import { describe, expect, it } from "vitest";
import { checkTwin } from "../src/engine.js";
import { emitTests } from "../src/emit.js";
import { toMarkdown, type Report } from "../src/report.js";

const run = (file: string) => checkTwin(file, { runs: 500, seed: 7 });

describe("checkTwin", () => {
  it("finds nothing when the function matches its twin", async () => {
    const r = await run("test/fixtures/clamp.twin.ts");
    expect(r.findings).toEqual([]);
    expect(r.clauses).toEqual(["in_range"]);
    expect(r.target).toBe("test/fixtures/math.ts#clamp");
  });

  it("reports a crash once, with the shrunk input", async () => {
    const r = await run("test/fixtures/clampThrows.twin.ts");
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({ kind: "throws", input: "[901,0,0]", actual: "throws RangeError: too big" });
  });

  it("finds the real bug in each example", async () => {
    const kinds = async (t: string) => (await run(`../../examples/twins/${t}.twin.ts`)).findings.map((f) => `${f.kind}:${f.clause ?? ""}`);
    expect(await kinds("split-invoice")).toContain("contract:adds_up");
    expect(await kinds("page-count")).toContain("contract:no_empty_page");
    expect(await kinds("median-days")).toContain("contract:balanced");
    expect(await kinds("apply-discount")).toContain("contract:half_up");
  });

  it("is deterministic for a seed", async () => {
    const a = await run("../../examples/twins/median-days.twin.ts");
    const b = await run("../../examples/twins/median-days.twin.ts");
    expect(a.findings).toEqual(b.findings);
  });
});

describe("output", () => {
  it("emits a Vitest file that replays each finding", async () => {
    const r = await run("../../examples/twins/page-count.twin.ts");
    const code = emitTests(r, "../../examples/shadowproof/page-count.test.ts");
    expect(code).toContain('import { pageCount } from "../src/billing";');
    expect(code).toContain('import twin from "../twins/page-count.twin";');
    expect(code).toContain('expect(twin.contract["no_empty_page"]!(args, pageCount(...args))).toBe(true);');
  });

  it("summarises a report in Markdown", async () => {
    const t = await run("../../examples/twins/page-count.twin.ts");
    const report: Report = { tool: "shadowproof", version: "0", createdAt: "", seed: 7, twins: [t] };
    const md = toMarkdown(report);
    expect(md).toContain("1 finding in 1 of 1 functions.");
    expect(md).toContain("input:    [0,1]");
  });
});

describe("deduplication", () => {
  it("drops a mismatch on an input a contract finding already shows", async () => {
    const r = await run("../../examples/twins/page-count.twin.ts");
    expect(r.findings.map((f) => f.kind)).toEqual(["contract"]);
  });
});
