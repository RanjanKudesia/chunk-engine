import { coverageBreakdown, chunkEngineMisses } from "@/data/benchmarks";

function Group({ title, items, brand }: { title: string; items: string[]; brand?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {items.map((ext) => (
          <span
            key={ext}
            className={
              brand
                ? "rounded bg-brand/10 px-2 py-0.5 font-mono text-xs text-brand"
                : "rounded bg-surface-2 px-2 py-0.5 font-mono text-xs text-muted-foreground"
            }
          >
            .{ext}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Where the coverage gap falls, and the files chunk-engine could not read. */
export function CoverageBreakdown() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Group
          title="Only chunk-engine extracted text"
          items={coverageBreakdown.onlyChunkEngine}
          brand
        />
        <Group title="All three tools handled" items={coverageBreakdown.allThree} />
      </div>

      <p className="text-sm text-muted-foreground">
        On mainstream office and web formats every tool works. The spread opens on
        templates, macro-enabled variants, OpenDocument and legacy binary
        spreadsheets. A corpus of PDF and DOCX will show far less difference than
        this suggests.
      </p>

      <div className="rounded-xl border border-border bg-surface p-6">
        <h3 className="text-sm font-semibold">
          The three documents chunk-engine could not read
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Published rather than buried — and it works: the previous run listed
          five, two of which were non-UTF-8 HTML that both competitors read.
          That was a real defect, and publishing it is what got it fixed.
        </p>
        <dl className="mt-4 space-y-3">
          {chunkEngineMisses.map((m) => (
            <div key={m.file} className="flex flex-col gap-0.5">
              <dt className="font-mono text-xs text-foreground/90">{m.file}</dt>
              <dd className="text-xs text-muted-foreground">
                {m.why} — <span className="text-foreground/70">{m.competitors}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
