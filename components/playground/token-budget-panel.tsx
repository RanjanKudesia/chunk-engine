"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { ENCODINGS, type TokenBudget } from "@/lib/playground/token-budget";
import { cn } from "@/lib/utils";

interface Props {
  value: TokenBudget;
  onChange: React.Dispatch<React.SetStateAction<TokenBudget>>;
  /** Null until a budget has been applied. */
  status: { before: number; after: number; maxTokens: number; withinBudget: boolean } | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
}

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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">tokens</span>

        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground",
            disabled && "cursor-not-allowed opacity-40",
          )}
        >
          <input
            type="checkbox"
            checked={value.enabled}
            disabled={disabled}
            onChange={(e) => set("enabled", e.target.checked)}
            className="accent-brand"
          />
          fit to a token budget
        </label>

        {value.enabled ? (
          <>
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
                className="w-20 rounded-md border border-border bg-surface-2 px-2 py-1 text-foreground"
              />
            </label>

            <label className="inline-flex items-center gap-2 font-mono text-xs text-muted-foreground">
              encoding
              <select
                value={value.encoding}
                onChange={(e) => set("encoding", e.target.value as TokenBudget["encoding"])}
                className="rounded-md border border-border bg-surface-2 px-2 py-1 text-foreground"
              >
                {ENCODINGS.map((e) => (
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
                className="w-20 rounded-md border border-border bg-surface-2 px-2 py-1 text-foreground"
              />
            </label>
          </>
        ) : null}
      </div>

      {value.enabled ? (
        <div className="flex flex-wrap items-center gap-3 pl-0 sm:pl-20">
          {loading ? (
            <span className="inline-flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              loading {value.encoding} tokenizer…
            </span>
          ) : null}

          {error ? <span className="font-mono text-[11px] text-red-500">{error}</span> : null}

          {status && !loading && !error ? (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px]",
                status.withinBudget
                  ? "border-brand/40 text-brand"
                  : "border-red-500/40 text-red-500",
              )}
            >
              {status.before} → {status.after} chunks · max {status.maxTokens} tokens{" "}
              {status.withinBudget ? `≤ ${value.budget} ✓` : `> ${value.budget} ✗`}
            </span>
          ) : null}

          <span className="font-mono text-[11px] text-muted-foreground/70">
            host-side, not the engine — output depends on the tokenizer, so it is
            deliberately outside the byte-identical guarantee
          </span>
        </div>
      ) : null}
    </div>
  );
}
