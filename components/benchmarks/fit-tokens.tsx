import { fitTokensBench } from "@/data/benchmarks";

/**
 * The token-budget layer, measured — absolute, self-only numbers.
 *
 * Every figure re-derives from the committed reports named in
 * `fitTokensBench.reports`; the figure gate (`claims/benchmarks-page.json`)
 * fails the build pipeline if any number here drifts from those files.
 * No competitor is run or named on this axis by design.
 */
export function FitTokensBench() {
  const b = fitTokensBench;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {b.headline.map((h) => (
          <div key={h.label} className="rounded-lg border border-border bg-card p-4">
            <div className="text-2xl font-semibold tabular-nums">{h.value}</div>
            <div className="mt-1 text-sm text-muted-foreground">{h.label}</div>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="py-2 pr-4 font-medium">Pass</th>
              <th className="py-2 pr-4 font-medium">Chunks in → out</th>
              <th className="py-2 pr-4 font-medium">Time</th>
              <th className="py-2 pr-4 font-medium">Chunks/s</th>
              <th className="py-2 font-medium">Parts over budget</th>
            </tr>
          </thead>
          <tbody>
            {b.passes.map((p) => (
              <tr key={p.pass} className="border-b border-border/50">
                <td className="py-2 pr-4">{p.pass}</td>
                <td className="py-2 pr-4 tabular-nums">
                  {p.chunksIn.toLocaleString()} → {p.chunksOut.toLocaleString()}
                </td>
                <td className="py-2 pr-4 tabular-nums">{p.secs}s</td>
                <td className="py-2 pr-4 tabular-nums">{p.chunksPerSec.toLocaleString()}</td>
                <td className="py-2 tabular-nums font-medium">{p.overBudget}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-muted-foreground">{b.worstCaseNote}</p>
      <p className="text-xs text-muted-foreground">{b.disclosure}</p>
    </div>
  );
}
