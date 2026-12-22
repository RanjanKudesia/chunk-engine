"use client";

import * as React from "react";
import { Plus, Minus } from "lucide-react";

import { jsonExts } from "@/data/playground";
import { BlockLinksContext, type BlockLinks } from "@/lib/playground/block-links";
import { cn } from "@/lib/utils";
import type { PlayFile, LeftView } from "@/components/playground/types";
import type { RenderedDocument } from "@/lib/playground/use-rendered-document";
import {
  RenderedView,
  renderedClassFor,
} from "@/components/playground/rendered-view";
import { JsonView, parseDocument } from "@/components/playground/json-view";
import type { DocumentJson } from "@/lib/playground/use-document-json";

type DivRef = React.RefObject<HTMLDivElement | null>;

interface DocumentPaneProps {
  ext: string;
  file: PlayFile | null;
  leftView: LeftView;
  setLeftView: (v: LeftView) => void;
  docHtml: string;
  docJson: DocumentJson;
  rendered: RenderedDocument;
  leftScrollRef: DivRef;
  docxRef: DivRef;
  pptxHostRef: DivRef;
  xlsxHostRef: DivRef;
  markdownRef: DivRef;
  jsonRef: DivRef;
  /** Links the JSON view's blocks to the chunk cards; null while there are none. */
  blockLinks: BlockLinks | null;
}

const VIEW_LABEL: Record<LeftView, string> = {
  document: "rendered",
  markdown: "markdown",
  json: "json",
};

function ViewToggle({
  ext,
  leftView,
  setLeftView,
}: {
  ext: string;
  leftView: LeftView;
  setLeftView: (v: LeftView) => void;
}) {
  return (
    <div className="inline-flex rounded-md border border-border bg-surface-2 p-0.5">
      {(["document", "markdown", "json"] as const).map((v) => {
        const unavailable = v === "json" && !jsonExts.includes(ext);
        return (
          <button
            key={v}
            type="button"
            disabled={unavailable}
            onClick={() => setLeftView(v)}
            title={unavailable ? `Structured JSON supports .${jsonExts.join(" .")} for now` : undefined}
            className={cn(
              "rounded px-2 py-0.5 font-mono text-[11px] transition-colors",
              unavailable
                ? "cursor-not-allowed text-muted-foreground/40"
                : leftView === v
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
            )}
          >
            {VIEW_LABEL[v]}
          </button>
        );
      })}
    </div>
  );
}

function ZoomControl({
  zoom,
  zoomBy,
}: {
  zoom: number;
  zoomBy: (d: number) => void;
}) {
  return (
    <div className="flex items-center gap-0.5 rounded-md border border-border bg-surface-2 px-0.5 py-0.5">
      <button
        type="button"
        aria-label="Zoom out"
        onClick={() => zoomBy(-0.1)}
        className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="w-9 text-center font-mono text-[11px] tabular-nums text-muted-foreground">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        aria-label="Zoom in"
        onClick={() => zoomBy(0.1)}
        className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function DocumentPane({
  ext,
  file,
  leftView,
  setLeftView,
  docHtml,
  docJson,
  rendered,
  leftScrollRef,
  docxRef,
  pptxHostRef,
  xlsxHostRef,
  markdownRef,
  jsonRef,
  blockLinks,
}: Readonly<DocumentPaneProps>) {
  const {
    pdfUrl,
    docxLoading,
    docxError,
    pptxLoading,
    pptxError,
    xlsxLoading,
    xlsxError,
    zoom,
    zoomBy,
  } = rendered;

  // Text formats render directly (no async library): .md as formatted Markdown
  // (reusing docHtml), .txt as monospace text, .html in a sandboxed iframe.
  const decodedSource = React.useMemo(
    () =>
      file && (ext === "txt" || ext === "html" || ext === "json" || ext === "eml")
        ? new TextDecoder().decode(file.bytes)
        : "",
    [file, ext]
  );

  const renderedClass = renderedClassFor(ext);
  const jsonDoc = React.useMemo(() => parseDocument(docJson.json ?? undefined), [docJson.json]);

  return (
    <div className="flex h-[70vh] flex-col overflow-hidden rounded-xl border border-border bg-surface lg:h-full">
      {/* Wraps: zoom + three views overflow a phone-width pane on one line. */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="font-mono text-xs font-normal uppercase tracking-wider text-muted-foreground">
          Document
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {leftView === "document" && ext === "docx" ? (
            <ZoomControl zoom={zoom} zoomBy={zoomBy} />
          ) : null}
          <ViewToggle ext={ext} leftView={leftView} setLeftView={setLeftView} />
        </div>
      </div>

      <div ref={leftScrollRef} className="relative min-h-0 flex-1 overflow-auto">
        {/* Rendered view: docx-preview / pptx-preview / PDF iframe / md / txt */}
        <div className={cn(leftView !== "document" && "hidden", renderedClass)}>
          <RenderedView
            ext={ext}
            file={file}
            docHtml={docHtml}
            source={decodedSource}
            pdfUrl={pdfUrl}
            docxRef={docxRef}
            pptxHostRef={pptxHostRef}
            xlsxHostRef={xlsxHostRef}
            zoom={zoom}
            docxLoading={docxLoading}
            docxError={docxError}
            pptxLoading={pptxLoading}
            pptxError={pptxError}
            xlsxLoading={xlsxLoading}
            xlsxError={xlsxError}
          />
        </div>

        {/* Markdown view — continuous document; chunks highlight onto it */}
        <div className={cn("p-5", leftView !== "markdown" && "hidden")}>
          {docHtml ? (
            <div
              ref={markdownRef}
              className="playground-doc"
              dangerouslySetInnerHTML={{ __html: docHtml }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </div>

        {/* JSON view — the structured document (getJson) for the same file */}
        <div ref={jsonRef} className={cn("p-4", leftView !== "json" && "hidden")}>
          {docJson.error ? (
            <p className="text-sm text-red-500">{docJson.error}</p>
          ) : docJson.json !== null ? (
            <BlockLinksContext.Provider value={blockLinks}>
              <JsonView json={docJson.json} doc={jsonDoc} />
            </BlockLinksContext.Provider>
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </div>
      </div>
    </div>
  );
}
