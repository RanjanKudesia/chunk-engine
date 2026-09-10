import * as React from "react";

import { applyBudget, type BudgetResult, type TokenBudget } from "@/lib/playground/token-budget";
import type { PlaygroundChunk } from "@/components/playground/types";

export interface TokenBudgetRun {
  /** Chunks to render: re-fitted when the budget is on, else the originals. */
  chunks: PlaygroundChunk[];
  /** Token counts index-aligned with `chunks`, or null when the budget is off. */
  tokens: number[] | null;
  status: {
    before: number;
    after: number;
    maxTokens: number;
    withinBudget: boolean;
    unit: "tokens" | "chars";
  } | null;
  loading: boolean;
  error: string | null;
}

/**
 * Re-fits engine chunks to a token budget, loading the tokenizer on first use.
 *
 * Returns the ORIGINAL chunks untouched while the tokenizer is still loading
 * and whenever the budget is off, so the playground never shows a half-applied
 * state or a chunk list that silently disagrees with the badge above it.
 */
export function useTokenBudget(
  chunks: PlaygroundChunk[],
  cfg: TokenBudget,
): TokenBudgetRun {
  const [out, setOut] = React.useState<BudgetResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!cfg.enabled || chunks.length === 0) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect --
         clears state produced by the async apply below; no render-time
         equivalent, same pattern as use-chunk-run. */
      setOut(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const r = await applyBudget(chunks, cfg);
        if (!cancelled) setOut(r);
      } catch (err) {
        if (!cancelled) {
          setOut(null);
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chunks, cfg]);

  const active = cfg.enabled && out !== null && !loading && error === null;
  return {
    chunks: active ? out.chunks : chunks,
    tokens: active ? out.tokens : null,
    status: active
      ? {
          before: out.before,
          after: out.chunks.length,
          maxTokens: out.maxTokens,
          withinBudget: out.withinBudget,
          unit: out.unit,
        }
      : null,
    loading,
    error,
  };
}
