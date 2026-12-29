// VENDORED — do not edit here.
// Copied verbatim from ../../../../js-chunks/src/fit.ts by
// `npm run sync:fit` (scripts/sync-fit.mjs), which also verifies the copy is
// byte-identical to the source and FAILS the build if it has drifted.
//
// Why vendored rather than depending on the npm package: js-chunks' dist
// wrapper has Node-only `node:module`/`node:fs` branches that break browser
// bundling and its exports map blocks the subpath — the same reason the WASM
// engine beside this directory is vendored (see PLAYGROUND.md).
//
// Why copied rather than reimplemented: the playground must show EXACTLY what
// the shipped library does. A second implementation would drift, and the
// playground would then advertise a budget guarantee the package does not give.

/**
 * Fit chunks to a token budget — the JS half of what `py-chunks` exposes as
 * `fit_tokens`.
 *
 * Why this is host-side and not in the engine
 * -------------------------------------------
 * Token counting is tokenizer-specific: tiktoken in Python, `gpt-tokenizer` or
 * a `@xenova/transformers` tokenizer or a plain word count here. Putting a
 * token budget in `rs-chunks` would mean either vendoring one tokenizer (wrong
 * for anyone on a different embedding model) or calling back into the host
 * language, which breaks the byte-identical parity guarantee the product rests
 * on. Characters are parity-safe; tokens are not.
 *
 * So the engine keeps producing byte-identical, structure-aware chunks and this
 * module re-fits them to *your* tokenizer. It is **deliberately parity-exempt**:
 * output depends on the counter you pass, so it is not part of the cross-SDK
 * byte-identical contract.
 *
 * It is a pure function over `Chunk[]` — no wasm, no I/O, no `await` — so it is
 * the one export here that is synchronous and runs identically in Node, Bun,
 * Deno and the browser.
 *
 * @example
 * ```ts
 * import { getChunks, fitTokens } from "js-chunks";
 * import { encode } from "gpt-tokenizer";
 *
 * const chunks = await getChunks("report.pdf");
 * const fitted = fitTokens(chunks, (s) => encode(s).length, 512);
 * ```
 */

import { ChunkError } from "./errors";
import { atoms, charSplit, render, textAtoms, withOverlap, type Atom } from "./fitSplit";
import type { Chunk } from "./types";

/** Counts tokens in a string. Any tokenizer: tiktoken, HuggingFace, custom. */
export type TokenCounter = (text: string) => number;

/** Where to break a chunk that exceeds the budget. */
export type FitSplit = "sentence" | "paragraph" | "hard";

/** Whether undersized chunks are joined into the one after them. */
export type FitMerge = "forward" | "none";

/** How two merged chunks' metadata is combined. */
export type FitMergeMetadata = "first" | "union";

/** What to do with a piece that still exceeds the budget after splitting. */
export type FitOversize = "split" | "keep" | "error";

/** Options for {@link fitTokens}. Every default preserves engine output. */
export interface FitOptions {
  /** Merge chunks below this many tokens into the next one. `0` disables. */
  minTokens?: number;
  /** `"forward"` joins an undersized chunk into the one after it. */
  merge?: FitMerge;
  /**
   * Where to break a chunk that exceeds the budget. Markdown pipe tables are
   * always cut at rows, repeating the header in every part, and fenced code at
   * line ends, each part fenced.
   */
  split?: FitSplit;
  /** `"first"` keeps the leading chunk's values (`page_end` names the last page
   * reached); `"union"` collects both. */
  mergeMetadata?: FitMergeMetadata;
  /** What to do when a single indivisible piece still exceeds the budget. */
  oversize?: FitOversize;
  /** Never merge across a change in {@link FitOptions.boundaryKeys}. */
  respectBoundaries?: boolean;
  /** Metadata keys treated as structural boundaries. */
  boundaryKeys?: readonly string[];
  /**
   * Tokens shared between consecutive parts of a chunk that had to be split.
   * An integer token count, or a fraction of the budget in `[0, 1)`. Scoped
   * within one engine chunk — overlapping across chunks would smear
   * `contentType` and structural metadata. The repeated tail starts at a word
   * boundary (any character in text with no spaces, a whole line inside a table
   * or code block) and keeps the separator that stood in the source.
   * Overlapped parts still respect the budget.
   */
  overlap?: number;
}

const DEFAULT_BOUNDARY_KEYS: readonly string[] = ["section_heading", "page_number", "sheet_name"];

const SPLITS: ReadonlySet<string> = new Set(["sentence", "paragraph", "hard"]);
const MERGES: ReadonlySet<string> = new Set(["forward", "none"]);
const MERGE_METADATAS: ReadonlySet<string> = new Set(["first", "union"]);
const OVERSIZES: ReadonlySet<string> = new Set(["split", "keep", "error"]);

/**
 * Reject an unrecognised enum value instead of silently falling through.
 *
 * A typo like `split: "sentances"` would otherwise quietly select the hard
 * whitespace split — a different chunking strategy, applied without complaint.
 * py-chunks validates the same four options the same way.
 */
function checkEnum(name: string, value: string, allowed: ReadonlySet<string>): void {
  if (!allowed.has(value)) {
    const options = [...allowed].map((v) => `"${v}"`).join(", ");
    throw new ChunkError(`${name} must be one of ${options}, got "${value}".`, "invalid-arg");
  }
}

/** Greedily pack consecutive atoms into runs that fit `budget`. */
function pack(text: string, pieces: Atom[], counter: TokenCounter, budget: number): Atom[][] {
  const out: Atom[][] = [];
  let cur: Atom[] = [];
  for (const piece of pieces) {
    if (cur.length > 0 && counter(render(text, [cur[0]!, piece])) > budget) {
      out.push(cur);
      cur = [piece];
    } else {
      cur.push(piece);
    }
  }
  if (cur.length > 0) out.push(cur);
  return out;
}

/** Cut one over-budget text into parts of at most `budget` tokens. */
function splitParts(
  text: string,
  counter: TokenCounter,
  budget: number,
  split: FitSplit,
  overlapTokens: number,
): string[] {
  // Reserve room for the overlap so the prepended tail cannot push a part
  // over the caller's budget.
  const fitBudget = budget - overlapTokens;
  const runs: Atom[][] = [];
  for (const run of pack(text, atoms(text, split, counter, fitBudget), counter, fitBudget)) {
    if (counter(render(text, run)) <= fitBudget) {
      runs.push(run);
      continue;
    }
    // A single atom can still exceed the budget (one very long sentence, or
    // table row). Fall back to words, and below whitespace to the character
    // floor: CJK, URLs and base64 have no words to cut.
    const big = run[0]!;
    let words = textAtoms(text, big.start, big.end, "hard", big.pre, big.suf);
    if (words.length === 0) words = [big];
    for (const hard of pack(text, words, counter, fitBudget)) {
      if (counter(render(text, hard)) <= fitBudget) {
        runs.push(hard);
        continue;
      }
      const { start, end, pre, suf } = hard[0]!;
      let pos = start;
      const wrapped = (piece: string): number => counter(pre + piece + suf);
      for (const part of charSplit(text.slice(start, end), wrapped, fitBudget)) {
        runs.push([{ start: pos, end: pos + part.length, pre, suf }]);
        pos += part.length;
      }
    }
  }
  if (overlapTokens > 0) return withOverlap(text, runs, counter, budget, overlapTokens);
  return runs.map((run) => render(text, run));
}

/**
 * Combine two chunks' metadata.
 *
 * `"first"` keeps the leading chunk's values and never invents one. `"union"`
 * collects differing scalars into an array, so a chunk spanning two pages
 * reports both rather than silently claiming one — which would be a fabricated
 * value.
 *
 * `blocks` says which `getJson` blocks the text came from, so a merged chunk
 * names both sides' either way, ascending and without repeats. Likewise
 * `page_end` always names the last page the text reaches.
 */
function mergeMeta(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
  how: FitMergeMetadata,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...a };
  if (Array.isArray(a.blocks) || Array.isArray(b.blocks)) {
    const ids = [a.blocks, b.blocks].flatMap((v) => 
      Array.isArray(v) ? (v as number[]).filter(Number.isInteger) : [],
    );
    merged.blocks = [...new Set(ids)].sort((x, y) => x - y);
  }
  if (how === "first") {
    const [from, to] = [a, b].map((m) => m.page_end || m.page_number);
    if (typeof from === "number" && typeof to === "number" && to > from) merged.page_end = to;
    return merged;
  }
  for (const [k, v] of Object.entries(b)) {
    if (k === "blocks") continue;
    if (!(k in merged)) {
      merged[k] = v;
    } else if (!sameValue(merged[k], v)) {
      const cur = Array.isArray(merged[k]) ? (merged[k] as unknown[]) : [merged[k]];
      merged[k] = [...cur, ...(Array.isArray(v) ? v : [v])];
    }
  }
  return merged;
}

/**
 * Value equality for metadata, matching Python's `!=` rather than JS `===`.
 *
 * Metadata is JSON, so two structurally equal arrays or objects must compare
 * equal — reference equality would append a duplicate of a list-valued key on
 * every merge.
 */
function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The boundary signature of one chunk: its `boundaryKeys` values, stringified.
 *
 * Scalars go through `String` so `1` and `"1"` compare equal, as they do in
 * py-chunks. Objects and arrays are JSON-encoded instead, because `String` would
 * flatten every one of them to `"[object Object]"` and merge across boundaries
 * that genuinely differ.
 */
function boundaryOf(c: Chunk, boundaryKeys: readonly string[]): string {
  const meta = c.metadata ?? {};
  return boundaryKeys
    .map((k) => {
      const v = meta[k];
      return v === null || typeof v !== "object" ? String(v) : JSON.stringify(v);
    })
    .join(" ");
}

/**
 * Re-fit engine chunks to a token budget.
 *
 * `getChunks` produces structure-aware chunks sized in characters, because
 * characters are the only unit that can be byte-identical across SDKs. This
 * re-fits that output to a token budget using the counter you supply, so you
 * get the "no chunk exceeds N tokens" guarantee on all 36 formats *and* keep
 * `contentType` and `metadata` — including the repeated table headers that make
 * a retrieved row interpretable.
 *
 * Every option defaults to preserving what the engine gave you, so calling it
 * with just a counter and a budget only ever *splits* what is over budget.
 *
 * Split parts carry `fit_part` (1-based) and `fit_total` in their metadata.
 * Inputs are never mutated; a new array of new objects is returned.
 *
 * @param chunks Output of {@link getChunks}, or any `Chunk[]`.
 * @param counter Your tokenizer, as `(text) => number`.
 * @param budget Maximum tokens per returned chunk. Must be at least 1.
 * @throws {ChunkError} `kind: "invalid-arg"` for a bad budget, a negative
 *   `minTokens`, an unrecognised option value, or an oversize chunk when
 *   `oversize: "error"`.
 */
export function fitTokens(
  chunks: Iterable<Chunk>,
  counter: TokenCounter,
  budget: number,
  opts: FitOptions = {},
): Chunk[] {
  const minTokens = opts.minTokens ?? 0;
  const merge = opts.merge ?? "forward";
  const split = opts.split ?? "sentence";
  const metaPolicy = opts.mergeMetadata ?? "first";
  const oversize = opts.oversize ?? "split";
  const respectBoundaries = opts.respectBoundaries ?? true;
  const boundaryKeys = opts.boundaryKeys ?? DEFAULT_BOUNDARY_KEYS;

  if (typeof budget !== "number" || !Number.isInteger(budget)) {
    throw new ChunkError(`budget must be an integer, got ${String(budget)}.`, "invalid-arg");
  }
  if (budget < 1) {
    throw new ChunkError("budget must be greater than 0", "invalid-arg");
  }
  if (typeof minTokens !== "number" || !Number.isInteger(minTokens)) {
    throw new ChunkError(`minTokens must be an integer, got ${String(minTokens)}.`, "invalid-arg");
  }
  if (minTokens < 0) {
    throw new ChunkError("minTokens must not be negative", "invalid-arg");
  }
  if (typeof counter !== "function") {
    throw new ChunkError(`counter must be a function, got ${typeof counter}.`, "invalid-arg");
  }
  checkEnum("merge", merge, MERGES);
  checkEnum("split", split, SPLITS);
  checkEnum("mergeMetadata", metaPolicy, MERGE_METADATAS);
  checkEnum("oversize", oversize, OVERSIZES);
  const overlapTokens = resolveOverlap(opts.overlap ?? 0, budget);

  const items = [...chunks].map((c) => ({ ...c }));
  if (items.length === 0) return [];

  // ---- pass 1: merge undersized chunks forward ----------------------------
  const merged =
    merge === "forward" && minTokens > 0
      ? mergeForward(items, counter, budget, {
          minTokens,
          metaPolicy,
          respectBoundaries,
          boundaryKeys,
        })
      : items;

  // ---- pass 2: split whatever is over budget ------------------------------
  const out: Chunk[] = [];
  for (const c of merged) {
    out.push(...refitOne(c, counter, budget, split, oversize, overlapTokens));
  }
  return out;
}

/**
 * `overlap` as a token count: an integer passes through, a fraction in
 * `[0, 1)` is taken of the budget. Either way it must resolve below the
 * budget, or every split part would be mostly its predecessor.
 */
function resolveOverlap(overlap: number, budget: number): number {
  if (typeof overlap !== "number" || Number.isNaN(overlap)) {
    throw new ChunkError(`overlap must be a number, got ${String(overlap)}.`, "invalid-arg");
  }
  let tokens: number;
  if (Number.isInteger(overlap)) {
    if (overlap < 0) throw new ChunkError("overlap must not be negative", "invalid-arg");
    tokens = overlap;
  } else {
    if (overlap <= 0 || overlap >= 1) {
      throw new ChunkError(
        `a fractional overlap must be in (0, 1), got ${overlap}.`,
        "invalid-arg",
      );
    }
    tokens = Math.floor(budget * overlap);
  }
  if (tokens >= budget) {
    throw new ChunkError(
      `overlap (${tokens} tokens) must be smaller than budget (${budget}).`,
      "invalid-arg",
    );
  }
  return tokens;
}

/** Pass 1 — join each undersized chunk into the one that follows it. */
function mergeForward(
  items: Chunk[],
  counter: TokenCounter,
  budget: number,
  cfg: {
    minTokens: number;
    metaPolicy: FitMergeMetadata;
    respectBoundaries: boolean;
    boundaryKeys: readonly string[];
  },
): Chunk[] {
  const merged: Chunk[] = [];
  let pending: Chunk | null = null;
  for (const c of items) {
    if (pending === null) {
      pending = c;
      continue;
    }
    const same =
      !cfg.respectBoundaries ||
      boundaryOf(pending, cfg.boundaryKeys) === boundaryOf(c, cfg.boundaryKeys);
    const joined: string = `${pending.content}\n\n${c.content}`;
    if (counter(pending.content) < cfg.minTokens && same && counter(joined) <= budget) {
      pending = {
        ...pending,
        content: joined,
        metadata: mergeMeta(pending.metadata ?? {}, c.metadata ?? {}, cfg.metaPolicy),
      };
    } else {
      merged.push(pending);
      pending = c;
    }
  }
  if (pending !== null) merged.push(pending);
  return merged;
}

/** Pass 2 — `c` unchanged when it already fits, otherwise its split parts. */
function refitOne(
  c: Chunk,
  counter: TokenCounter,
  budget: number,
  split: FitSplit,
  oversize: FitOversize,
  overlapTokens: number,
): Chunk[] {
  const text = c.content ?? "";
  if (counter(text) <= budget || oversize === "keep") return [c];
  if (oversize === "error") {
    throw new ChunkError(
      `chunk of ${counter(text)} tokens exceeds budget ${budget} and ` +
        `oversize='error' (contentType=${JSON.stringify(c.contentType)})`,
      "invalid-arg",
    );
  }

  const parts = splitParts(text, counter, budget, split, overlapTokens);

  return parts.map((piece, i) => ({
    ...c,
    content: piece,
    metadata: { ...c.metadata, fit_part: i + 1, fit_total: parts.length },
  }));
}
