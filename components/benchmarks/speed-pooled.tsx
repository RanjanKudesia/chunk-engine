import { speedPooled, speedByCategory } from "@/data/benchmarks";
import { cn } from "@/lib/utils";

/** Speed on the files ALL THREE tools read — the only basis that cannot be
 * gamed by a tool returning fast because it returned nothing. */
export function SpeedPooled() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="px-4 py-3 text-left font-medium">Tool</th>
              <th className="px-4 py-3 text-right font-medium">Median / file</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {speedPooled.rows.map((r) => (
              <tr key={r.tool} className="border-b border-border/60 last:border-0">
                <td className={cn("px-4 py-3", r.highlight && "font-medium text-brand")}>
                  {r.tool}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {r.median.toFixed(3)}s
                  {!r.highlight && (
                    <span className="ml-2 text-xs text-muted-foreground">{r.multiple}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-muted-foreground">
                  {r.total.toFixed(1)}s
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        Basis: the {speedPooled.basis.files} files all three tools successfully
        read ({speedPooled.basis.mb} MB). Median and total diverge because a
        handful of large PDFs dominate the totals — the median is the honest
        headline, the total is shown so the spread is visible rather than hidden.
      </p>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="px-4 py-3 text-left font-medium">Family</th>
              <th className="px-3 py-3 text-right font-medium">n</th>
              <th className="px-3 py-3 text-right font-medium">chunk-engine</th>
              <th className="px-3 py-3 text-right font-medium">docling</th>
              <th className="px-4 py-3 text-right font-medium">unstructured</th>
            </tr>
          </thead>
          <tbody>
            {speedByCategory.map((r) => (
              <tr key={r.category} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-3">{r.category}</td>
                <td className="px-3 py-3 text-right font-mono text-muted-foreground">{r.n}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-brand">
                  {r.py.toFixed(3)}s
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-muted-foreground">
                  {r.docling.toFixed(3)}s
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-muted-foreground">
                  {r.unstructured.toFixed(3)}s
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Median seconds per file, same basis. Both competitors also pay a one-off
        model load which the harness warms out before measuring.
      </p>
    </div>
  );
}
