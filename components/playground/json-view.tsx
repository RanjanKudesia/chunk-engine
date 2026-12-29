"use client";

import * as React from "react";

import { CopyButton } from "@/components/copy-button";
import { BlockList, HeadingTitles, MetaToggle } from "@/components/playground/json-blocks";
import { JsonRechunk } from "@/components/playground/json-rechunk";
import type { Comment, StructuredDocument } from "@/lib/playground/document-types";
import { cn } from "@/lib/utils";

export function parseDocument(json: string | undefined): StructuredDocument | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as StructuredDocument;
  } catch {
    return null;
  }
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 mt-5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{children}</p>
  );
}

/** Document-level facts, first — the file's properties and page estimate. */
function DocumentMeta({ doc }: { doc: StructuredDocument }) {
  const value: Record<string, unknown> = { format: doc.format, ...doc.metadata };
  if (doc.pagination) value.pagination = doc.pagination;
  return (
    <div className="mb-3 rounded-md border border-border/60 bg-surface px-3 pt-2 pb-2">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">document</p>
      <MetaToggle label="metadata" value={value} defaultOpen />
    </div>
  );
}

function CommentThread({ c, all, depth }: { c: Comment; all: Comment[]; depth: number }) {
  const replies = all.filter((r) => r.parent === c.id);
  return (
    <div style={{ marginLeft: depth ? "1rem" : 0 }} className="space-y-1.5">
      <div className="rounded-md border border-border/60 bg-surface px-3 py-2 text-sm">
        <p className="mb-0.5 flex flex-wrap gap-x-2 font-mono text-[10px] text-muted-foreground">
          <span>comment {c.id}</span>
          {c.author ? <span className="text-foreground/80">{c.author}</span> : null}
          {c.date ? <span>{c.date.slice(0, 10)}</span> : null}
          {c.sheet ? <span>{c.cell ? `${c.sheet}!${c.cell}` : c.sheet}</span> : null}
          {c.blocks?.length ? <span>on #{c.blocks.join(", #")}</span> : null}
          {c.resolved ? <span className="text-brand">resolved</span> : null}
          {c.hidden ? <span>hidden text</span> : null}
        </p>
        <p className="whitespace-pre-wrap text-foreground/90">{c.text}</p>
      </div>
      {replies.map((r) => (
        <CommentThread key={r.id} c={r} all={all} depth={depth + 1} />
      ))}
    </div>
  );
}

function Annotations({ doc }: { doc: StructuredDocument }) {
  const a = doc.annotations;
  if (!a) return null;
  const comments = a.comments ?? [];
  const ids = new Set(comments.map((c) => c.id));
  // A reply whose parent is missing is shown as a root rather than dropped.
  const roots = comments.filter((c) => !c.parent || !ids.has(c.parent));
  const notes = [
    ...(a.footnotes ?? []).map((n) => ({ ...n, kind: "footnote" })),
    ...(a.endnotes ?? []).map((n) => ({ ...n, kind: "endnote" })),
  ];
  const running = [
    ...(a.headers ?? []).map((h) => ({ ...h, where: "header" })),
    ...(a.footers ?? []).map((h) => ({ ...h, where: "footer" })),
  ];
  const slides = a.slides ?? [];
  const sheets = a.sheets ?? [];
  const chapters = a.chapters ?? [];
  const revisions = a.revisions ?? [];
  return (
    <>
      {chapters.length ? (
        <>
          <Heading>chapters · {chapters.length}</Heading>
          <ul className="space-y-1 text-sm text-foreground/90">
            {chapters.map((ch) => (
              <li key={ch.number} className={cn(ch.navigation && "opacity-50")}>
                <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                  ch{ch.number}
                  {ch.navigation ? " · navigation" : ""}
                </span>
                {ch.href}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {sheets.length ? (
        <>
          <Heading>sheets · {sheets.length}</Heading>
          <ul className="space-y-1 text-sm text-foreground/90">
            {sheets.map((sh, i) => (
              <li key={i} className={cn(sh.error && "opacity-50")}>
                <span className="mr-2 font-mono text-[10px] text-muted-foreground">sheet {i + 1}</span>
                {sh.name}
                {sh.hidden ? <span className="ml-1 font-mono text-[10px] text-muted-foreground">· {sh.hidden.replace("_", " ")}</span> : null}
                {sh.hidden_rows?.length ? <span className="block pl-4 text-xs text-muted-foreground">hidden rows {sh.hidden_rows.join(", ")}</span> : null}
                {sh.hidden_columns?.length ? <span className="block pl-4 text-xs text-muted-foreground">hidden columns {sh.hidden_columns.join(", ")}</span> : null}
                {sh.error ? <span className="block pl-4 text-xs text-muted-foreground">not readable: {sh.error}</span> : null}
                {(sh.tables ?? []).map((t) => (
                  <span key={t.name} className="block pl-4 text-xs text-muted-foreground">
                    table {t.name} · {t.range}
                    {t.columns?.length ? ` · ${t.columns.join(", ")}` : ""}
                  </span>
                ))}
                {(sh.named_ranges ?? []).map((r) => (
                  <span key={r.name} className="block pl-4 text-xs text-muted-foreground">
                    named range {r.name} · {r.range}
                  </span>
                ))}
                {sh.merged_cells?.length ? (
                  <span className="block pl-4 text-xs text-muted-foreground">
                    merged {sh.merged_cells.slice(0, 20).join(", ")}
                    {sh.merged_cells.length > 20 ? ` and ${sh.merged_cells.length - 20} more` : ""}
                  </span>
                ) : null}
                {sh.print_areas?.length ? <span className="block pl-4 text-xs text-muted-foreground">print area {sh.print_areas.join(", ")}</span> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {slides.length ? (
        <>
          <Heading>slides · {slides.length}</Heading>
          <ul className="space-y-1 text-sm text-foreground/90">
            {slides.map((sl) => (
              <li key={sl.number} className={cn(sl.hidden && "opacity-50")}>
                <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                  slide {sl.number}
                  {sl.section ? ` · ${sl.section}` : ""}
                  {sl.hidden ? " · hidden" : ""}
                </span>
                {sl.title ?? <span className="text-muted-foreground">untitled</span>}
                {sl.notes ? <span className="block whitespace-pre-wrap pl-4 text-xs text-muted-foreground">notes: {sl.notes}</span> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {roots.length ? (
        <>
          <Heading>comments · {comments.length}</Heading>
          <div className="space-y-2">
            {roots.map((c) => (
              <CommentThread key={c.id} c={c} all={comments} depth={0} />
            ))}
          </div>
        </>
      ) : null}
      {notes.length ? (
        <>
          <Heading>notes · {notes.length}</Heading>
          <ul className="space-y-1 text-sm text-foreground/90">
            {notes.map((n) => (
              <li key={`${n.kind}-${n.id}`}>
                <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                  {n.kind} {n.id}
                  {n.block !== undefined ? ` → #${n.block}${n.offset !== undefined ? ` @${n.offset}` : ""}` : ""}
                  {n.hidden ? " · hidden text" : ""}
                </span>
                {n.text}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {revisions.length ? (
        <>
          <Heading>tracked changes · {revisions.length}</Heading>
          <ul className="space-y-1 text-sm text-foreground/90">
            {revisions.map((r, i) => (
              <li key={i}>
                <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                  {r.kind.replace("_", " ")}
                  {r.author ? ` · ${r.author}` : ""}
                  {r.date ? ` · ${r.date.slice(0, 10)}` : ""}
                  {r.block !== undefined ? ` → #${r.block}` : ""}
                </span>
                <span className="whitespace-pre-wrap">{r.text}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {running.length ? (
        <>
          <Heading>headers &amp; footers · {running.length}</Heading>
          <ul className="space-y-1 text-sm text-foreground/90">
            {running.map((h, i) => (
              <li key={i} className={cn(h.unused && "opacity-50")}>
                <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                  {h.where} · {h.kind}
                  {h.section ? ` · section ${h.section}` : ""}
                  {h.unused ? " · never displayed" : ""}
                  {h.hidden ? " · hidden text" : ""}
                </span>
                {h.text}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

/** getJson output: a structure view (what the blocks mean) and the raw JSON
 * (exactly what the SDKs return, pretty-printed). */
export function JsonView({ json, doc }: { json: string; doc: StructuredDocument | null }) {
  const [view, setView] = React.useState<"structure" | "raw" | "edit">("structure");
  const pretty = React.useMemo(() => (doc ? JSON.stringify(doc, null, 2) : json), [doc, json]);
  const titles = React.useMemo(() => {
    const m = new Map<number, string>();
    for (const b of doc?.blocks ?? []) if (b.type === "heading") m.set(b.id, b.text);
    return m;
  }, [doc]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-border bg-surface-2 p-0.5">
          {(["structure", "raw", "edit"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "whitespace-nowrap rounded-md px-2.5 py-1 font-mono text-xs transition-colors",
                view === v ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {v === "raw" ? "raw JSON" : v === "edit" ? "edit & chunk" : v}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          {doc?.schema}
          {doc?.pagination ? ` · ${doc.pagination.pages} pages (${doc.pagination.estimated ? "estimated, " : ""}${doc.pagination.basis})` : ""}
        </span>
        <CopyButton value={pretty} label="Copy JSON" className="ml-auto" />
      </div>

      {view === "edit" && doc ? (
        <JsonRechunk pretty={pretty} />
      ) : view === "raw" || !doc ? (
        <pre className="overflow-auto whitespace-pre font-mono text-[11px] leading-relaxed text-foreground/90">
          {pretty}
        </pre>
      ) : (
        <>
          <DocumentMeta doc={doc} />
          <HeadingTitles.Provider value={titles}>
            <BlockList blocks={doc.blocks} />
          </HeadingTitles.Provider>
          <Annotations doc={doc} />
        </>
      )}
    </div>
  );
}
