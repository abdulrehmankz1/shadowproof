import { CircleAlert } from "lucide-react";
import { MarkedValue } from "@/components/marked-value";
import { KIND_LABEL, type Finding } from "@/lib/report";

/** One input that broke the function: what went in, what the twin says, what came out. */
export function FindingRow({ finding }: { finding: Finding }) {
  const rows: [string, React.ReactNode][] = [
    ["input", finding.input],
    ...(finding.expected !== undefined ? ([["twin", finding.expected]] as [string, React.ReactNode][]) : []),
    ["yours", <MarkedValue key="a" actual={finding.actual} expected={finding.expected} />],
  ];
  return (
    <div className="border-t py-4 first:border-t-0">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-fail">
        <CircleAlert aria-hidden className="size-4" />
        {KIND_LABEL[finding.kind](finding)}
      </p>
      <dl className="code mt-2 grid grid-cols-[6ch_minmax(0,1fr)] gap-x-3 gap-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-wrap break-all">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="label mt-2">
        smallest failing input after {finding.shrinks} shrink{finding.shrinks === 1 ? "" : "s"}
      </p>
    </div>
  );
}
