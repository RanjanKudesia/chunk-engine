"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { COUNTERS, type TokenBudget } from "@/lib/playground/token-budget";
import { cn } from "@/lib/utils";

interface Props {
  value: TokenBudget;
  onChange: React.Dispatch<React.SetStateAction<TokenBudget>>;
  /** Null until a budget has been applied. */
  status: {
    before: number;
    after: number;
    maxTokens: number;
    withinBudget: boolean;
    unit: "tokens" | "chars";
  } | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
}

const inputCls =
  "rounded-md border border-border bg-surface-2 px-2 py-1 text-foreground " +
  "outline-none transition-colors focus:border-brand/60";

export function TokenBudgetPanel({
  value,
  onChange,
  status,
  loading,
  error,
  disabled,
}: Readonly<Props>) {
  const set = <K extends keyof TokenBudget>(k: K, v: TokenBudget[K]) =>
    onChange((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {/* Toggle row. Deliberately holds ONLY the toggle: when the controls
          lived here too, switching on reflowed and re-wrapped this row, which
          is the jump that made the reveal feel broken. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">tokens</span>
        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground",
            "transition-colors hover:text-foreground",
            disabled && "cursor-not-allowed opacity-40 hover:text-muted-foreground",
          )}
        >
          <input
            type="checkbox"
            checked={value.enabled}
            disabled={disabled}
            onChange={(e) => set("enabled", e.target.checked)}
            className="accent-brand transition-transform active:scale-90"
          />
          fit to a token budget
        </label>
      </div>

      {/* One collapsible block for controls AND status, so the panel expands
          once rather than twice (again on tokenizer load).

          Animated with grid-template-rows 0fr -> 1fr rather than a JS height
          animation: it interpolates to the content's real height without
          measuring it, needs no animation library, and if scripting fails the
          markup still opens. The global prefers-reduced-motion rule in
          globals.css collapses the duration, and motion-reduce:transition-none
          removes the interpolation outright.

          (Note for anyone measuring this: a backgrounded tab pauses rendering,
          so BOTH this and a JS height animation sit at their start value until
          the tab is shown again. That is the browser, not the component.) */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          value.enabled ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        aria-hidden={!value.enabled}
      >
        <div className="overflow-hidden">
          <div className="space-y-3 pt-0.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:pl-20">
                <label className="inline-flex items-center gap-2 font-mono text-xs text-muted-foreground">
                  budget
                  <input
                    type="number"
                    min={16}
                    max={8192}
                    step={16}
                    value={value.budget}
                    onChange={(e) =>
                      set("budget", Math.max(16, Math.min(8192, Number(e.target.value) || 512)))
                    }
                    className={cn(inputCls, "w-20")}
                  />
                </label>

                <label className="inline-flex items-center gap-2 font-mono text-xs text-muted-foreground">
                  counter
                  <select
                    value={value.encoding}
                    onChange={(e) => set("encoding", e.target.value as TokenBudget["encoding"])}
                    className={inputCls}
                  >
                    {COUNTERS.map((e) => (
                      <option key={e.value} value={e.value}>
                        {e.label} — {e.note}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-2 font-mono text-xs text-muted-foreground">
                  overlap
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, value.budget - 1)}
                    step={8}
                    value={value.overlap}
                    onChange={(e) =>
                      set(
                        "overlap",
                        Math.max(0, Math.min(value.budget - 1, Number(e.target.value) || 0)),
                      )
                    }
                    className={cn(inputCls, "w-20")}
                  />
                </label>
              </div>

              {/* Fixed min-height: the loading spinner and the result badge
                  occupy the same space, so finishing the load cross-fades in
                  place instead of shoving the page. */}
              <div className="flex min-h-7 flex-wrap items-center gap-3 sm:pl-20">
                {/* `key` re-mounts on each state change so the fade replays;
                    the fixed-height slot means it cross-fades in place. */}
                {loading ? (
                  <span
                    key="loading"
                    className="inline-flex animate-in items-center gap-2 fade-in font-mono text-[11px] text-muted-foreground duration-200"
                  >
                    <Loader2 className="size-3 animate-spin" />
                    {/* `characters` downloads nothing, so never claim it does. */}
                    {value.encoding === "characters"
                      ? "counting…"
                      : `loading ${value.encoding} tokenizer…`}
                  </span>
                ) : error ? (
                  <span
                    key="error"
                    className="animate-in font-mono text-[11px] fade-in text-red-500 duration-200"
                  >
                    {error}
                  </span>
                ) : status ? (
                  <span
                    key={`status-${status.after}-${status.maxTokens}`}
                    className={cn(
                      "inline-flex animate-in items-center gap-1.5 rounded-md border px-2 py-1 fade-in font-mono text-[11px] duration-200",
                      status.withinBudget
                        ? "border-brand/40 text-brand"
                        : "border-red-500/40 text-red-500",
                    )}
                  >
                    {status.before} → {status.after} chunks · max {status.maxTokens}{" "}
                    {status.unit} {status.withinBudget ? `≤ ${value.budget} ✓` : `> ${value.budget} ✗`}
                  </span>
                ) : null}
              </div>

              <p className="font-mono text-[11px] leading-relaxed text-muted-foreground/70 sm:pl-20">
                host-side, not the engine — output depends on the tokenizer, so it is
                deliberately outside the byte-identical guarantee
              </p>
          </div>
        </div>
      </div>
    </div>
  );
}
