import { metadataSchemas } from "@/data/benchmarks";

/** The per-format metadata schemas the engine attaches.
 *
 * This is an engine fact, verifiable from the metadata reference and from a
 * real run — not a competitive measurement. The page-number-population chart
 * and the "competitors expose only page_number" claim that used to sit here
 * were removed with the run that measured them (TECH_DEBT X10). */
export function MetadataRichness() {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-brand/30 bg-surface p-6">
      <h3 className="text-sm font-semibold">Per-format metadata schemas</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Every chunk carries provenance shaped to its format, not a lowest common
        denominator:
      </p>
      <div className="mt-4 space-y-2.5">
        {metadataSchemas.map((s) => (
          <div key={s.ext} className="flex flex-col gap-0.5">
            <span className="font-mono text-xs text-brand">{s.ext}</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {s.fields}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
