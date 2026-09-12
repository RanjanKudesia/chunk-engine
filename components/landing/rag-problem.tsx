import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The RAG problem strip — an ILLUSTRATION of why chunk boundaries matter, not
 * measured output. The panels are hand-written to show the mechanism: a
 * boundary drawn at a character count cuts through sentences and tables, while
 * a structure-aware one does not.
 *
 * The word "illustrative" used to live only in this comment, where no reader
 * could see it, so the mock read as though it were a measurement. It is now
 * stated on the page.
 */

function ChunkLine({
  children,
  tone,
  torn,
}: {
  children: React.ReactNode;
  tone: "bad" | "good";
  torn?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-md border-l-2 px-3 py-2 font-mono text-xs",
        tone === "bad"
          ? "border-red-500/60 bg-red-500/5 text-foreground/80"
          : "border-emerald-500/60 bg-emerald-500/5 text-foreground/80",
        torn && "border-dashed"
      )}
    >
      {children}
    </div>
  );
}

export function RagProblem() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Naive */}
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-red-500/10 text-red-500">
            <X className="size-3.5" />
          </span>
          <h3 className="text-sm font-semibold">Naive fixed-size splitting</h3>
        </div>
        <div className="space-y-2">
          <ChunkLine tone="bad">
            …the Q3 revenue figure was $6.8M, representing a 21% incr
          </ChunkLine>
          <ChunkLine tone="bad" torn>
            ease over the prior year. Meanwhile operating margin held ▓
          </ChunkLine>
          <ChunkLine tone="bad" torn>
            | Region | Revenue | ← table split across two chunks
          </ChunkLine>
          <ChunkLine tone="bad">| EMEA | $4.2M | +12% | AMER | $6.8M…</ChunkLine>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Sentences cut mid-word, tables severed, headings orphaned: what a
          boundary drawn at a fixed character count does to a document.
        </p>
      </div>

      {/* chunk-engine */}
      <div className="rounded-2xl border border-brand/30 bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <Check className="size-3.5" />
          </span>
          <h3 className="text-sm font-semibold">
            chunk-engine — structure-aware
          </h3>
        </div>
        <div className="space-y-2">
          <ChunkLine tone="good">
            heading · &quot;Q3 Financial Summary&quot;
          </ChunkLine>
          <ChunkLine tone="good">
            semantic · Revenue grew 18% QoQ, driven by enterprise expansion…
          </ChunkLine>
          <ChunkLine tone="good">
            table · | Region | Revenue | YoY | (kept whole)
          </ChunkLine>
          <ChunkLine tone="good">
            bullet_list · North America +21%, EMEA +12%, APAC accelerating
          </ChunkLine>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Every chunk arrives with a typed{" "}
          <code className="text-brand">content_type</code>, and boundaries follow
          the document&apos;s own structure — so a table or a list survives as one
          unit instead of being cut at a character count.
        </p>
      </div>

      {/* Says on the page what the code comment already said: these panels are
          drawn to show the mechanism, not captured from a run. Without it the
          mock reads as evidence. */}
      <p className="col-span-full text-center text-[11px] text-muted-foreground/70">
        Illustration, not measured output — the panels above are drawn to show
        the mechanism. For measured figures see{" "}
        <a href="/benchmarks" className="underline underline-offset-2 hover:text-foreground">
          the benchmarks
        </a>
        .
      </p>
    </div>
  );
}
