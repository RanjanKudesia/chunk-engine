"use client";

import * as React from "react";

import { chunkDocument, renderMarkdown, type PlaygroundChunk } from "@/lib/playground/engine";
import { cn } from "@/lib/utils";

/** Edit the document's JSON, then chunk it (`chunkDocument`, default mode) or
 * render its markdown (`renderMarkdown`) — the same engine call the SDKs make.
 * Unedited, the chunks are the file's own. */
export function JsonRechunk({ pretty }: { pretty: string }) {
  const [text, setText] = React.useState(pretty);
  const [out, setOut] = React.useState<{ chunks?: PlaygroundChunk[]; markdown?: string; error?: string } | null>(null);
  // A new document replaces the edit and what was made from the old one.
  const [shown, setShown] = React.useState(pretty);
  if (shown !== pretty) {
    setShown(pretty);
    setText(pretty);
    setOut(null);
  }

  const run = async (what: "chunks" | "markdown") => {
    try {
      const json = JSON.stringify(JSON.parse(text));
      setOut(
        what === "chunks"
          ? { chunks: await chunkDocument(json, { mode: "default", windowSize: 3, overlap: 1, sentencesPerChunk: 3, paragraphsPerPage: 15 }) }
          : { markdown: await renderMarkdown(json) }
      );
    } catch (e) {
      setOut({ error: e instanceof Error ? e.message : String(e) });
    }
  };

  const button = "rounded-md border border-border bg-surface-2 px-2.5 py-1 font-mono text-xs text-foreground hover:bg-surface";
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Edit the JSON — drop a block, rewrite a heading (and delete its <code>source</code>, if it has one) — then chunk
        it. Unedited, the chunks are exactly the file&apos;s.
      </p>
      <textarea
        aria-label="Structured document JSON"
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        className="h-72 w-full resize-y rounded-md border border-border bg-surface p-2 font-mono text-[11px] leading-relaxed text-foreground/90"
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => run("chunks")}>
          chunkDocument (default mode)
        </button>
        <button type="button" className={button} onClick={() => run("markdown")}>
          renderMarkdown
        </button>
        <button type="button" className={cn(button, "text-muted-foreground")} onClick={() => { setText(pretty); setOut(null); }}>
          reset
        </button>
      </div>
      {out?.error ? <p className="font-mono text-xs text-red-500">{out.error}</p> : null}
      {out?.markdown !== undefined ? (
        <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border border-border p-2 font-mono text-[11px]">{out.markdown}</pre>
      ) : null}
      {out?.chunks ? (
        <ol className="space-y-2">
          <li className="font-mono text-[11px] text-muted-foreground">{out.chunks.length} chunks</li>
          {out.chunks.map((c, i) => (
            <li key={i} className="rounded-md border border-border p-2">
              <span className="font-mono text-[10px] text-muted-foreground">
                #{i} · {c.contentType}
              </span>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">{c.content}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
