/**
 * Token-budget re-fit for the playground.
 *
 * Runs the REAL `fitTokens` (vendored from js-chunks — see
 * `lib/js-chunks-web/fit/`) against a REAL tokenizer. Neither is approximated:
 * the whole claim being demonstrated is "no chunk exceeds your budget under
 * *your* tokenizer", and a `chars / 4` estimate that reported 512 when the true
 * count was 560 would advertise a guarantee we do not give.
 *
 * The tokenizer is the one heavy dependency here (~3 MB of BPE data per
 * encoding), so it is imported dynamically the first time a budget is actually
 * applied. A visitor who never enables the toggle never downloads it.
 */

import { fitTokens } from "@/lib/js-chunks-web/fit/fit";
import type { Chunk } from "@/lib/js-chunks-web/fit/types";
import type { PlaygroundChunk } from "@/lib/playground/engine";

export type EncodingName = "cl100k_base" | "o200k_base";

export interface TokenBudget {
  enabled: boolean;
  budget: number;
  encoding: EncodingName;
  overlap: number;
}

export const DEFAULT_TOKEN_BUDGET: TokenBudget = {
  enabled: false,
  budget: 512,
  encoding: "cl100k_base",
  overlap: 0,
};

/** Which embedding models each encoding corresponds to, for the UI. */
export const ENCODINGS: { value: EncodingName; label: string; note: string }[] = [
  { value: "cl100k_base", label: "cl100k_base", note: "text-embedding-3, GPT-4" },
  { value: "o200k_base", label: "o200k_base", note: "GPT-4o" },
];

type Counter = (text: string) => number;

const cache = new Map<EncodingName, Counter>();

/** Load (once) a real BPE tokenizer for `encoding`. */
export async function loadCounter(encoding: EncodingName): Promise<Counter> {
  const hit = cache.get(encoding);
  if (hit) return hit;
  // Subpath import: pulls in one encoding's data, not the whole package.
  const mod =
    encoding === "o200k_base"
      ? await import("gpt-tokenizer/encoding/o200k_base")
      : await import("gpt-tokenizer/encoding/cl100k_base");
  const encode = mod.encode as (t: string) => number[];
  const counter: Counter = (text: string) => encode(text).length;
  cache.set(encoding, counter);
  return counter;
}

export interface BudgetResult {
  chunks: PlaygroundChunk[];
  /** Token count per returned chunk, index-aligned with `chunks`. */
  tokens: number[];
  maxTokens: number;
  /** True when every chunk is within budget — the guarantee, verified here
   *  rather than asserted, so the UI reports what actually happened. */
  withinBudget: boolean;
  /** Chunks in before the re-fit, for an honest "12 → 31" readout. */
  before: number;
}

/**
 * Apply the budget. Returns the re-fitted chunks plus their measured token
 * counts. The counts are computed AFTER fitting, from the same tokenizer that
 * did the fitting, so `withinBudget` is a measurement and not a restatement of
 * the argument we passed in.
 */
export async function applyBudget(
  chunks: PlaygroundChunk[],
  cfg: TokenBudget,
): Promise<BudgetResult> {
  const counter = await loadCounter(cfg.encoding);
  const input = chunks as unknown as Chunk[];
  const fitted = fitTokens(input, counter, cfg.budget, {
    oversize: "split",
    ...(cfg.overlap > 0 ? { overlap: cfg.overlap } : {}),
  }) as unknown as PlaygroundChunk[];
  const tokens = fitted.map((c) => counter(c.content ?? ""));
  return {
    chunks: fitted,
    tokens,
    maxTokens: tokens.length ? Math.max(...tokens) : 0,
    withinBudget: tokens.every((n) => n <= cfg.budget),
    before: chunks.length,
  };
}
