/**
 * Competitive benchmark data — every number here re-derives from
 * `../benchmarks/competitive/results/x86_full_654_c7.json`, committed alongside
 * its report (`X86_FULL_REPORT.md`). The pre-fix run it supersedes is kept as
 * `x86_full_654.json` so the C7 delta is auditable rather than asserted.
 *
 * ⚠️ READ BEFORE ADDING ANYTHING HERE.
 *
 * 2026-08-17 — this file previously carried figures from full-corpus runs whose
 * report AND raw results were deleted and are not in any backup: structure
 * integrity ("Docling sliced 900 atomic rows"), content-type precision, metadata
 * page-rate, reading order, prose sentence-integrity and speed (0.32 ms, 3,125
 * files/sec, "89–528× faster"). They were removed, not because they were wrong,
 * but because nothing could reproduce them. **Do not restore them** from git
 * history, from the old page copy, or from memory. Tracked as TECH_DEBT X10.
 *
 * 2026-08-17 — coverage and speed came back, from a neutral x86 full-corpus run
 * (TECH_DEBT X7). That run also **corrected** the earlier arm64 figures rather
 * than confirming them, because the earlier environment was unfair in three ways:
 *
 *   - Unstructured was installed WITHOUT its document extras, so it could not
 *     open a PDF at all and those ImportErrors were counted as tool failures.
 *   - Docling was denied LibreOffice, which it shells out to for legacy
 *     .doc/.ppt/.xls, so it failed every legacy format for a non-docling reason.
 *   - chunk-engine ran a locally-built wheel while PyPI's 0.6.2 still aborts the
 *     process on a malformed .xls (T12/X13).
 *
 * Fixing all three narrowed the lead. That is the number we publish.
 *
 * Structure fidelity, content-type accuracy, metadata completeness and retrieval
 * quality remain UNMEASURED. Do not add a figure for them without a run.
 *
 * chunk-engine is a document-understanding engine, benchmarked against its real
 * peers (Docling, Unstructured) — not positioned as a text-splitter vs LangChain.
 */

export const BENCHMARK_ENV = {
  date: "2026-08-18",
  corpus: "654 files · 32 format directories · the whole corpus, no sampling",
  machine: "Neutral x86_64 VPS · 4 vCPU (AMD EPYC class) · 15 GiB",
  os: "Linux 5.15 · glibc 2.35 · Python 3.13.15",
  /** Which parts of the two lines above the raw JSON actually records, so a
   *  reader knows what is checkable and what is operator-reported. */
  envProvenance:
    "The raw report records Linux-5.15.0-185-generic-x86_64-with-glibc2.35, processor x86_64 and Python 3.13.15. The CPU model, core count and RAM were recorded by the operator at run time and are not in the JSON.",
  runtimes:
    "py-chunks 0.6.3 (built from the tree; the raw JSON records 0.6.2 because the run predates the version bump) · docling 2.120.1 · unstructured 0.25.2 [all-docs] · LibreOffice present (version not captured in the report)",
  caveat:
    "One run per file on a shared 4-vCPU VPS, so timings are indicative. Competitors run their full documented install — Unstructured with [all-docs], Docling with LibreOffice available.",
};

/* ---- Extraction coverage --------------------------------------------------
 * Counted over the 637 legitimate documents in 31 directories. Excluded: 17 files —
 * 5 .wps (unsupported format), 3 Apache POI fuzz inputs, 8 password-protected files
 * (unreadable by ANY tool without the password), 1 .odt that is not a zip.
 *
 * The count read "7 encrypted" until 2026-08-19, which did not add up: 654 - 16 = 638,
 * not the 637 published beside it. The figures were right and the prose was wrong. Every
 * excluded file is now enumerated by name and reason in the derived report, so the basis
 * is auditable rather than asserted:
 *   benchmarks/competitive/results/x86_full_654_c7_derived.json
 *     -> summary.corpus.excluded_by_reason
 */
export interface CoverageRow {
  tool: string;
  value: number;
  highlight?: boolean;
  note?: string;
}

export const formatCoverage = {
  of: 31,
  unit: "format directories",
  rows: [
    { tool: "chunk-engine", value: 31, highlight: true },
    { tool: "unstructured", value: 21 },
    { tool: "docling", value: 17 },
  ] as CoverageRow[],
  files: {
    of: 637,
    rows: [
      { tool: "chunk-engine", value: 634, highlight: true },
      { tool: "unstructured", value: 499 },
      { tool: "docling", value: 432 },
    ] as CoverageRow[],
  },
};

export const coverageBreakdown = {
  onlyChunkEngine: [
    "docm", "dotm", "dotx", "odp", "ods", "potm", "potx", "ppsm", "ppsx", "xlsb",
  ],
  allThree: [
    "csv", "doc", "docx", "eml", "epub", "html", "jsonl", "md", "msg",
    "pdf", "ppt", "pptx", "tsv", "txt", "xls", "xlsm", "xltx",
  ],
};

/* ---- Speed ----------------------------------------------------------------
 * Restricted to the 414 files ALL THREE tools successfully read (95.0 MB), so no
 * tool is credited for returning fast when it returned nothing — the reason the
 * previous run's medians were unpublishable.
 *
 * Median and total diverge sharply because a handful of large PDFs dominate the
 * totals. The median is the headline; the total is shown so the spread is
 * visible rather than hidden.
 */
export const speedPooled = {
  basis: { files: 414, mb: 95.0 },
  rows: [
    { tool: "chunk-engine", median: 0.001, total: 5.7, multiple: "1×", highlight: true },
    { tool: "unstructured", median: 0.084, total: 622.1, multiple: "84× slower" },
    { tool: "docling", median: 0.121, total: 2182.2, multiple: "121× slower" },
  ],
};

/** Median seconds per file by family, same 414-file basis. */
export const speedByCategory = [
  { category: "PDF", n: 41, py: 0.036, docling: 15.59, unstructured: 1.006 },
  { category: "EPUB", n: 10, py: 0.021, docling: 1.024, unstructured: 14.346 },
  { category: "Outlook .msg", n: 14, py: 0.001, docling: 6.628, unstructured: 0.021 },
  { category: "PowerPoint (legacy)", n: 22, py: 0.017, docling: 3.417, unstructured: 3.088 },
  { category: "Word (legacy)", n: 24, py: 0.001, docling: 2.887, unstructured: 2.083 },
  { category: "Spreadsheet", n: 103, py: 0.001, docling: 0.038, unstructured: 0.036 },
];

/** The files chunk-engine could not read, published rather than buried.
 *
 * Two non-UTF-8 HTML files were on this list until 2026-08-18. Both competitors
 * read them and chunk-engine did not — the benchmark found a real defect (C7),
 * which is the point of publishing the list. They are fixed; no legitimate
 * document in the corpus is now read by a competitor and not by chunk-engine.
 */
/* Described by what each document IS, not by its path in our fixture corpus.
 * A reader cannot do anything with "pdf/pdfjs_issue13520.pdf" — the useful
 * disclosure is the KIND of document that defeats the engine and whether the
 * competitors managed it. Every fact from the run is preserved; only the
 * filenames are gone. Traceability is unaffected: the paths are still in the
 * raw results committed beside the report.
 */
export const chunkEngineMisses = [
  {
    what: "A scanned PDF with no text layer",
    why: "nothing to extract — chunk-engine says so and points to list_images",
    competitors: "docling recovered 14 characters; unstructured failed",
  },
  {
    what: "A 100-page scanned PDF",
    why: "no text layer",
    competitors: "both competitors failed too",
  },
  {
    what: "A malformed .xlsb workbook",
    why: "structurally invalid or unsupported",
    competitors: "both competitors failed too",
  },
];

/* ---- Per-format metadata schemas ------------------------------------------
 * An engine fact, verifiable from the docs' metadata reference and a real run —
 * not a competitive measurement.
 */
export const metadataSchemas = [
  { ext: ".eml · .msg", fields: "from · to · cc · subject · date · attachments" },
  { ext: ".epub", fields: "creator · identifier · language · spine_count" },
  { ext: ".ipynb", fields: "cell / code / markdown counts · kernel" },
  { ext: ".json · .jsonl", fields: "record_count · envelope_key" },
  { ext: ".pptx", fields: "total_slides · per-chunk slide_number" },
  { ext: ".odp · .odt · .rtf", fields: "creator · title · author" },
];

/* ---- fit_tokens / fitTokens (0.6.4) ---------------------------------------
 * Self-only, absolute numbers. Reports:
 *   benchmarks/fit_tokens/results/fit_tokens_bench.json
 *   benchmarks/fit_tokens/results/fit_tokens_bench_js.json
 * Every figure below is copied from those files by
 * benchmarks/fit_tokens/emit_site_data.py — regenerate, never hand-edit.
 * Run on a different machine than the competitive numbers above; its own
 * disclosure line says which. No competitor is run or named on this axis.
 */
export const fitTokensBench = {
  reports: [
    "benchmarks/fit_tokens/results/fit_tokens_bench.json",
    "benchmarks/fit_tokens/results/fit_tokens_bench_js.json",
  ],
  headline: [
    { value: "0 / 1,786,716", label: "parts over budget, all four audited passes (Python + JS, with and without overlap)" },
    { value: "10,362/s", label: "chunks re-fit per second, Python, real corpus, budget 512 (cl100k)" },
    { value: "4,892/s", label: "chunks re-fit per second, JavaScript, same corpus and budget" },
  ],
  passes: [
    { pass: "Python · budget 512", chunksIn: 506303, chunksOut: 510657, secs: 48.86, chunksPerSec: 10362.3, overBudget: 0 },
    { pass: "Python · + overlap 64", chunksIn: 506303, chunksOut: 511407, secs: 44.43, chunksPerSec: 11395.5, overBudget: 0 },
    { pass: "JavaScript · budget 512", chunksIn: 377597, chunksOut: 381951, secs: 77.19, chunksPerSec: 4891.8, overBudget: 0 },
    { pass: "JavaScript · + overlap 64", chunksIn: 377597, chunksOut: 382701, secs: 62.87, chunksPerSec: 6006, overBudget: 0 },
  ],
  worstCaseNote:
    "Worst case (synthetic, labelled as such): a single 180,000-character whitespace-free CJK run splits into 446 parts in 0.26s — 0 over budget, reassembling losslessly. Before 0.6.4 this input was returned as one chunk, over budget, silently.",
  disclosure:
    "Environment: macOS-26.5.1-arm64-arm-64bit-Mach-O · Python 3.13.7 · py-chunks 0.6.4 · Node v24.14.0 · js-chunks 0.6.4 · tokenizers tiktoken 0.14.0 · cl100k_base (Python) and gpt-tokenizer · cl100k_base (JavaScript). Median of 3 timed passes each, every sample committed in the reports; JavaScript passes run in a fresh process apiece. Python and JavaScript use DIFFERENT tokenizer implementations and produce different chunk counts, so the two columns are not a language race and are not presented as one. Run on a different machine than the competitive figures above — the two sets are not comparable. Basis: 649 corpus files read.",
};

export const knownLimitations = [
  "One run per file, no median-of-N. A median-of-3 was attempted and abandoned — it tripled every LibreOffice conversion and projected a 21-hour run. Timings are indicative.",
  "A shared 4-vCPU VPS. Noisy neighbours widen variance beyond a dedicated machine. A 121× median gap is far outside that noise; a 1.2× difference would not be.",
  "The harness excludes .json fixtures (a guard against sweeping up its own result files), so JSON coverage is unmeasured on both architectures despite .json being a supported format.",
  "Character count is a coverage signal, not a quality score. More characters can mean better extraction or more boilerplate.",
  "Chunk quality, structure fidelity, content-type accuracy and retrieval performance are NOT measured here. Figures for those axes were previously published from a run whose raw results were lost; they were removed rather than restated.",
  "Both competitors pay a one-off model load, which was warmed out before measuring, so it is excluded from every timing above. It is substantial on a GPU-less VPS — that is a property of the box, not a defect in either tool. No cold-start figure is published here because none was captured in a committed result file.",
  "The token-budget figures are a SEPARATE run on a different machine (Apple silicon, not the x86 VPS above) and share no basis with the competitive numbers. Never read one against the other.",
  "The token-budget run measures chunk-engine only. No competitor is run on that axis, so it says nothing about how anyone else's token fitting performs.",
  "Token-budget timings are a median of 3 passes with every sample committed, because a single base pass was once observed 50x slower than six other measurements of identical code on identical input — machine contention, not algorithm. Even so, they are wall-clock numbers from one developer machine, not a controlled environment.",
  "The Python and JavaScript token-budget columns use different tokenizer implementations (tiktoken vs gpt-tokenizer) and start from different chunk counts. They are two independent measurements, not a language comparison.",
];
