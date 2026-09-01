"use client";

import * as React from "react";
import { useInView, useReducedMotion } from "motion/react";

import { formatCoverage } from "@/data/benchmarks";
import { cn } from "@/lib/utils";
import { AnimatedBar } from "@/components/animated-bar";

function Bars({
  of,
  rows,
  inView,
  reduce,
}: {
  of: number;
  rows: typeof formatCoverage.rows;
  inView: boolean;
  reduce: boolean | null;
}) {
  return (
    <div className="space-y-3.5">
      {rows.map((row, i) => (
        <div key={row.tool}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span
              className={cn(
                "truncate",
                row.highlight ? "font-medium text-foreground" : "text-muted-foreground"
              )}
            >
              {row.tool}
            </span>
            <span
              className={cn(
                "shrink-0 font-mono tabular-nums",
                row.highlight ? "text-brand" : "text-muted-foreground"
              )}
            >
              {row.value}
              <span className="text-xs text-muted-foreground/70">/{of}</span>
            </span>
          </div>
          <AnimatedBar
            pct={(row.value / of) * 100}
            inView={inView}
            reduce={reduce}
            index={i}
            highlight={row.highlight}
          />
        </div>
      ))}
    </div>
  );
}

/** Extraction coverage over the legitimate documents in the sample. */
export function CoverageBars() {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduce = useReducedMotion();
  const { of, unit, rows, files } = formatCoverage;

  return (
    <div ref={ref} className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-xl border border-border bg-surface p-6">
        <h3 className="mb-4 text-sm font-semibold">
          Format directories with any text extracted
          <span className="ml-2 font-normal text-muted-foreground">{unit}</span>
        </h3>
        <Bars of={of} rows={rows} inView={inView} reduce={reduce} />
      </div>

      <div className="rounded-xl border border-border bg-surface p-6">
        <h3 className="mb-4 text-sm font-semibold">
          Individual documents
          <span className="ml-2 font-normal text-muted-foreground">
            legitimate files only
          </span>
        </h3>
        <Bars of={files.of} rows={files.rows} inView={inView} reduce={reduce} />
      </div>

      <p className="text-xs text-muted-foreground">
        This measures one thing: whether the tool returned any text. It is not a
        quality, structure or speed result, and character counts are a coverage
        signal rather than a score.
      </p>
    </div>
  );
}
