import { ArrowUpRight, CircleCheck, CircleX } from "lucide-react";
import { CodeTabs, type CodeFile } from "@/components/code-tabs";
import { CopyButton } from "@/components/copy-button";
import { FindingRow } from "@/components/finding";
import { TooltipProvider } from "@/components/ui/tooltip";
import { fileOf, fnName, functionSource, report, type TwinReport } from "@/lib/report";

const REPO = "https://github.com/abdulrehmankz1/shadowproof";

const USAGE = [
  ["In a GitHub workflow, after actions/checkout", "uses: abdulrehmankz1/shadowproof@main"],
  ["Or locally, from a clone of the repository", "npm ci && npm run build && npm link -w shadowproof"],
  ["Ask Claude for a twin of a function", "shadowproof twin src/billing.ts#splitInvoice"],
  ["Fuzz, and write a test for each finding", "shadowproof run --tests shadowproof"],
] as const;

function files(t: TwinReport): CodeFile[] {
  const out: CodeFile[] = [];
  if (t.targetSource) out.push({ id: "code", label: "Your code", path: fileOf(t), code: functionSource(t.targetSource, fnName(t)) });
  if (t.rattle) out.push({ id: "twin", label: "Twin in Rattle", path: t.rattle.path, code: t.rattle.source });
  if (t.tests) out.push({ id: "test", label: "Regression test", path: t.tests.path, code: t.tests.code });
  return out;
}

const PROOF_TEXT = { proved: "proved", failed: "proof failed", unchecked: "proof unchecked" } as const;

export default function Page() {
  const broken = report.twins.filter((t) => t.findings.length);
  const runs = report.twins[0]?.runs ?? 0;
  const files_ = [...new Set(report.twins.map(fileOf))];
  const date = new Date(report.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const unchecked = report.twins.every((t) => t.proof.status === "unchecked");

  return (
    <TooltipProvider delayDuration={300}>
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur-none">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between gap-4 px-5">
          <span className="font-mono text-[15px] font-medium">shadowproof</span>
          <a className="inline-flex items-center gap-0.5 text-sm text-muted-foreground hover:text-foreground" href={REPO}>
            Source on GitHub
            <ArrowUpRight aria-hidden className="size-3.5" />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-[1080px] px-5">
        <section className="py-10">
          <p className="label">{files_.join(", ")}</p>
          <h1 className="mt-2 max-w-[28ch] text-3xl leading-tight font-semibold tracking-tight sm:text-[34px]">
            {broken.length === 0
              ? `All ${report.twins.length} functions kept their promises.`
              : `${broken.length} of ${report.twins.length} functions broke a promise their tests never checked.`}
          </h1>
          <p className="mt-3 max-w-[68ch] text-muted-foreground">
            ShadowProof ran each function against a twin: the same function written in Rattle, with a contract that states
            what it should do. {runs.toLocaleString("en")} random inputs per check, seed {report.seed}, {date}. Below are the
            smallest inputs that broke each one, and a test that replays it.
          </p>
          {unchecked && (
            <p className="mt-3 max-w-[68ch] text-sm text-muted-foreground">
              The twins&apos; Rattle proofs have not passed the compiler yet. The findings don&apos;t depend on them: they
              compare your code with the twin&apos;s TypeScript and its contract checks.
            </p>
          )}

          <table className="mt-8 w-full text-left text-sm">
            <thead className="label">
              <tr className="border-b">
                <th className="py-2 pr-4 font-normal">Function</th>
                <th className="hidden py-2 pr-4 font-normal md:table-cell">Promise</th>
                <th className="py-2 pr-4 font-normal">Result</th>
                <th className="hidden py-2 font-normal sm:table-cell">Twin</th>
              </tr>
            </thead>
            <tbody>
              {report.twins.map((t) => (
                <tr key={t.target} className="border-b align-top">
                  <td className="py-3 pr-4">
                    <a className="font-mono text-[13px] underline-offset-4 hover:underline" href={`#${fnName(t)}`}>
                      {fnName(t)}
                    </a>
                  </td>
                  <td className="hidden py-3 pr-4 text-muted-foreground md:table-cell">{t.summary}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {t.findings.length ? (
                      <span className="inline-flex items-center gap-1.5 text-fail">
                        <CircleX aria-hidden className="size-4" />
                        {t.findings.length} finding{t.findings.length === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-pass">
                        <CircleCheck aria-hidden className="size-4" />
                        none
                      </span>
                    )}
                  </td>
                  <td className="hidden py-3 font-mono text-[13px] whitespace-nowrap text-muted-foreground sm:table-cell">{PROOF_TEXT[t.proof.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {report.twins.map((t) => (
          <section key={t.target} id={fnName(t)} className="grid gap-8 border-t py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div>
              <h2 className="font-mono text-xl font-medium">{fnName(t)}</h2>
              <p className="label mt-1">{fileOf(t)}</p>
              <p className="mt-3 max-w-[60ch]">{t.summary}</p>
              <p className="label mt-3">
                contract: {t.clauses.join(", ")} · {t.runs.toLocaleString("en")} runs per check · {t.ms} ms
              </p>
              <div className="mt-4">
                {t.findings.length ? (
                  t.findings.map((f, i) => <FindingRow key={i} finding={f} />)
                ) : (
                  <p className="inline-flex items-center gap-1.5 text-pass">
                    <CircleCheck aria-hidden className="size-4" />
                    No input broke this function.
                  </p>
                )}
              </div>
            </div>
            <CodeTabs files={files(t)} />
          </section>
        ))}

        <section className="border-t py-10">
          <h2 className="text-xl font-semibold">Run it on your code</h2>
          <p className="mt-2 max-w-[68ch] text-muted-foreground">
            Node 22 or later. Writing a twin calls Claude, so set ANTHROPIC_API_KEY, or write the twin by hand. ShadowProof is not on npm yet.
          </p>
          <ol className="mt-5 max-w-[720px] border-t">
            {USAGE.map(([what, cmd]) => (
              <li key={cmd} className="border-b py-3">
                <p className="text-sm">{what}</p>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-md bg-card py-1 pr-1 pl-3">
                  <code className="code">{cmd}</code>
                  <CopyButton text={cmd} label="Copy command" />
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t">
        <p className="mx-auto max-w-[1080px] px-5 py-6 text-sm text-muted-foreground">
          Rattle is a research preview from Anthropic and is not security audited. A twin is only as good as its contract,
          so read the contract.
        </p>
      </footer>
    </TooltipProvider>
  );
}
