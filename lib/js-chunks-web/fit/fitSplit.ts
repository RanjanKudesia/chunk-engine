// VENDORED — do not edit here.
// Copied verbatim from ../../../../js-chunks/src/fitSplit.ts by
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
 * Splitting for `fitTokens`: atoms, the character floor and overlap.
 *
 * Everything here works on spans of the chunk's own text, so a part is always a
 * slice of the source: whatever whitespace stood between two kept pieces stays.
 *
 * The original ladder was paragraph -> sentence -> whitespace. For text with
 * no whitespace — CJK prose, long URLs, base64, minified code — a whitespace
 * split returns the whole run as one piece, so `oversize: "split"` silently
 * emitted it OVER BUDGET. This module is the floor that cannot fail: a
 * character-level split, sized by bisection against the caller's own counter,
 * that always makes progress. Mirrors py-chunks' `_fit_split` exactly.
 */

import type { FitSplit, TokenCounter } from "./fit";

// Spelled out so that Python and JavaScript agree on what whitespace is.
const SP = String.raw`[\t-\r\x1c-\x20\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]`;
const SPACE = new RegExp(SP);
const SEPARATORS: Record<FitSplit, RegExp> = {
  paragraph: new RegExp(`\\n${SP}*\\n`, "g"),
  sentence: new RegExp(`(?<=[.!?])${SP}+`, "g"),
  hard: new RegExp(`${SP}+`, "g"),
};
// Scripts written without spaces: Thai to Khmer, CJK, kana, fullwidth forms.
const NO_SPACE =
  /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u2e80-\u9fff\uf900-\ufaff\uff00-\uff9f\u{20000}-\u{3ffff}]/u;
// Code points that extend the one before them.
const EXTENDS = /[\p{M}\u200c\u200d\uff9e\uff9f\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]/u;
const REGIONAL = /[\u{1f1e6}-\u{1f1ff}]/u;

const FENCE = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/;
// One way to match each space, so a hostile line cannot make it backtrack.
const DELIMITER = /^[ \t]*(\|[ \t]*)?:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*(\|[ \t]*)?$/;

/**
 * A span of the chunk that is not cut further while it fits. `pre` / `suf` are
 * what a part must add when it starts / ends here: a table's header rows, or a
 * code block's fence lines.
 */
export interface Atom {
  start: number;
  end: number;
  pre: string;
  suf: string;
}

/** The part made of consecutive atoms. */
export function render(text: string, run: readonly Atom[]): string {
  const first = run[0]!;
  const last = run[run.length - 1]!;
  return first.pre + text.slice(first.start, last.end) + last.suf;
}

/** The pieces of `text[start:end]` between the separators of `how`. */
export function textAtoms(
  text: string,
  start: number,
  end: number,
  how: FitSplit,
  pre = "",
  suf = "",
): Atom[] {
  const cuts = [start];
  const separator = new RegExp(SEPARATORS[how]);
  const span = text.slice(0, end);
  separator.lastIndex = start;
  for (let m = separator.exec(span); m !== null; m = separator.exec(span)) {
    cuts.push(m.index, separator.lastIndex);
  }
  cuts.push(end);
  const out: Atom[] = [];
  for (let i = 0; i < cuts.length; i += 2) {
    let a = cuts[i]!;
    let b = cuts[i + 1]!;
    while (a < b && SPACE.test(text[a]!)) a++;
    while (b > a && SPACE.test(text[b - 1]!)) b--;
    if (a < b) out.push({ start: a, end: b, pre, suf });
  }
  return out;
}

type Line = [start: number, end: number];

function lineSpans(text: string): Line[] {
  const out: Line[] = [];
  let pos = 0;
  for (const line of text.split("\n")) {
    let n = line.length;
    while (n > 0 && line[n - 1] === "\r") n--;
    out.push([pos, pos + n]);
    pos += line.length + 1;
  }
  while (out.length > 0 && out[out.length - 1]![0] === out[out.length - 1]![1]) out.pop();
  return out;
}

/** The table or fenced block opening at line `i`, if any. */
function blockAt(text: string, lines: Line[], i: number) {
  const at = (j: number): string => text.slice(...lines[j]!);
  const line = at(i);
  const fence = FENCE.exec(line);
  if (fence) {
    const mark = fence[1]!;
    const closing = new RegExp(`^ {0,3}${mark[0]}{${mark.length},}[ \\t]*$`);
    for (let j = i + 1; j < lines.length; j++) {
      if (closing.test(at(j))) return { body: i + 1, stop: j, suf: `\n${at(j)}`, after: j + 1 };
    }
    return { body: i + 1, stop: lines.length, suf: `\n${mark}`, after: lines.length };
  }
  if (line.includes("|") && i + 1 < lines.length) {
    const rule = at(i + 1);
    if (rule.includes("|") && DELIMITER.test(rule)) {
      let j = i + 2;
      while (j < lines.length && at(j).includes("|")) j++;
      return { body: i + 2, stop: j, suf: "", after: j };
    }
  }
  return null;
}

/**
 * `text` as atoms: table rows and code lines inside their blocks, pieces of
 * prose (per `how`) everywhere else.
 */
export function atoms(text: string, how: FitSplit, counter: TokenCounter, budget: number): Atom[] {
  const lines = lineSpans(text);
  const out: Atom[] = [];
  let prose = 0;
  let i = 0;
  while (i < lines.length) {
    const block = blockAt(text, lines, i);
    if (block === null || block.body >= block.stop) {
      i = block === null ? i + 1 : block.after; // no body: ordinary text
      continue;
    }
    const { body, stop, suf, after } = block;
    for (const a of textAtoms(text, prose, lines[i]![0], how)) out.push(a);
    const pre = text.slice(lines[i]![0], lines[body]![0]);
    // Context that would take most of every part is not repeated; its lines
    // are then split like any others, so no text is lost.
    if (counter(pre + suf) <= Math.floor(budget / 2)) {
      for (let j = body; j < stop; j++) {
        out.push({ start: lines[j]![0], end: lines[j]![1], pre, suf });
      }
    } else {
      for (let j = i; j < after; j++) {
        const [start, end] = lines[j]!;
        if (start < end) out.push({ start, end, pre: "", suf: "" });
      }
    }
    prose = lines[after - 1]![1];
    i = after;
  }
  for (const a of textAtoms(text, prose, text.length, how)) out.push(a);
  return out.length > 0 ? out : [{ start: 0, end: text.length, pre: "", suf: "" }];
}

/** Whether `i` falls between the two halves of a surrogate pair. */
function splitsPair(text: string, i: number): boolean {
  const low = text.charCodeAt(i);
  const high = text.charCodeAt(i - 1);
  return low >= 0xdc00 && low <= 0xdfff && high >= 0xd800 && high <= 0xdbff;
}

/**
 * Split `text` into pieces of at most `budget` tokens, by characters.
 *
 * Bisects for the longest prefix that fits, so the number of counter calls is
 * O(parts x log len) rather than O(len). Cuts are at code points; a grapheme
 * cluster can split — the price any character-level floor pays for an
 * unconditional guarantee.
 *
 * Always advances at least one character, so a pathological counter that prices
 * a single character above the whole budget yields one-character pieces rather
 * than a hang.
 */
export function charSplit(text: string, counter: TokenCounter, budget: number): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > 0) {
    // Gallop for an upper bound first: probing `rest.slice(0, mid)` costs a
    // tokenisation of `mid` units, so both a whole-remainder "does it fit?"
    // check and a bisection started at `rest.length` would tokenise the full
    // remainder every iteration — O(parts x len), measured at 740s vs 4s on
    // a 180k-char run before this shape. Doubling out from `budget` keeps
    // every probe within ~2x the final cut, and the gallop itself proves the
    // tail fits when it reaches the end under budget.
    let hi = Math.min(Math.max(budget, 16), rest.length);
    while (hi < rest.length && counter(rest.slice(0, hi)) <= budget) {
      hi = Math.min(hi * 2, rest.length);
    }
    if (hi === rest.length && counter(rest) <= budget) {
      parts.push(rest);
      break;
    }
    let lo = 1;
    let best = 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (counter(rest.slice(0, mid)) <= budget) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (splitsPair(rest, best)) best += best > 1 ? -1 : 1;
    parts.push(rest.slice(0, best));
    rest = rest.slice(best);
  }
  return parts;
}

/** Whether an overlap tail may begin at `text[i]`. */
function startsWord(text: string, i: number, anywhere: boolean): boolean {
  if (SPACE.test(text[i]!) || splitsPair(text, i)) return false;
  if (i === 0) return true;
  const char = String.fromCodePoint(text.codePointAt(i)!);
  const prev = text.slice(splitsPair(text, i - 1) ? i - 2 : i - 1, i);
  if (!SPACE.test(prev) && !anywhere && !NO_SPACE.test(prev + char)) return false;
  return !(
    EXTENDS.test(char) ||
    prev === "\u200d" ||
    (REGIONAL.test(char) && REGIONAL.test(prev))
  );
}

/**
 * Where in `text[lo..hi]` a tail of `run` may begin, as `[index, pre]`,
 * forwards (`step` 1) or backwards (-1).
 */
function* tailStarts(
  text: string,
  run: readonly Atom[],
  anywhere: boolean,
  lo: number,
  hi: number,
  step: 1 | -1,
): Generator<[number, string]> {
  for (let n = 0; n < run.length; n++) {
    const atom = run[step === 1 ? n : run.length - 1 - n]!;
    const last = Math.min(atom.end - 1, hi);
    if (atom.pre !== "") {
      // a line of a table or code block: whole lines only
      if (lo <= atom.start && atom.start <= last) yield [atom.start, atom.pre];
    } else {
      const first = Math.max(atom.start, lo);
      for (let i = step === 1 ? first : last; i >= first && i <= last; i += step) {
        if (startsWord(text, i, anywhere)) yield [i, ""];
      }
    }
  }
}

/** The first index in `[lo, hi)` passing a monotonic `test`, else `hi`. */
function firstPassing(lo: number, hi: number, test: (i: number) => boolean): number {
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (test(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * The last index whose suffix `text[i:stop]` carries `want` tokens, else
 * `start`. Gallops from the end, so long parts are not re-counted.
 */
function reachBack(
  text: string,
  start: number,
  stop: number,
  counter: TokenCounter,
  want: number,
): number {
  let step = Math.max(want, 16);
  while (stop - step > start && counter(text.slice(stop - step, stop)) < want) step *= 2;
  const lo = Math.max(stop - step, start);
  return Math.max(firstPassing(lo, stop, (i) => counter(text.slice(i, stop)) < want) - 1, start);
}

/**
 * Render the parts, each (after the first) reaching back into the one before.
 *
 * A part is a slice of the source, so the tail keeps the separator that stood
 * there. The tail starts at a word (any character in text with no spaces) or,
 * inside a table or code block, at a line. It carries at least `overlap` tokens
 * where the previous part has them, less if `budget` demands.
 */
export function withOverlap(
  text: string,
  runs: readonly Atom[][],
  counter: TokenCounter,
  budget: number,
  overlap: number,
): string[] {
  const anywhere = !SPACE.test(text);
  return runs.map((run, n) => {
    const prev = runs[n - 1];
    if (prev === undefined) return render(text, run);
    const stop = prev[prev.length - 1]!.end;
    const reach = reachBack(text, prev[0]!.start, stop, counter, overlap);
    const found = tailStarts(text, prev, anywhere, 0, reach, -1).next();
    const longest = found.done ? reach : found.value[0];
    let near = prev.length - 1;
    while (near > 0 && prev[near]!.start > longest) near--;
    const starts = [...tailStarts(text, prev.slice(near), anywhere, longest, stop, 1)];
    const last = run[run.length - 1]!;
    const part = (k: number): string =>
      starts[k]![1] + text.slice(starts[k]![0], last.end) + last.suf;
    const k = firstPassing(0, starts.length, (i) => counter(part(i)) <= budget);
    return k < starts.length && counter(part(k)) <= budget ? part(k) : render(text, run);
  });
}
