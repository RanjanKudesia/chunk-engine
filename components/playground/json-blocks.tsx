"use client";

import * as React from "react";
import { ChevronRight, ImageIcon, MessageSquare } from "lucide-react";

import { blockColor } from "@/data/playground";
import { BlockLinksContext, useBlockLit } from "@/lib/playground/block-links";
import type { Block, Span } from "@/lib/playground/document-types";
import { cn } from "@/lib/utils";

/** "metadata · N fields" — the same expander the chunk cards use, so a block's
 * facts are found the same way a chunk's are. Shows the fields exactly as the
 * JSON has them. */
export function MetaToggle({
  label,
  value,
  defaultOpen = false,
}: {
  label: string;
  value: Record<string, unknown>;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const n = Object.keys(value).length;
  if (!n) return null;
  return (
    <div className="-mx-3 -mb-2 border-t border-border/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronRight className={cn("size-3 transition-transform", open && "rotate-90")} />
        {label} · {n} field{n === 1 ? "" : "s"}
      </button>
      {open ? (
        <pre className="max-h-56 overflow-auto border-t border-border/60 bg-background/50 px-3 py-2 font-mono text-[11px] leading-relaxed text-foreground/80">
          {JSON.stringify(value, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

/** A block's own fields, minus its content (text, formatting, rows, items,
 * children) — what a chunk calls metadata. */
function blockMeta(block: Block): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { text, spans, rows, items, blocks, type, ...rest } = block as Block & Record<string, unknown>;
  return rest;
}

/** Formatted runs. Links are NOT clickable: the document is untrusted input,
 * so the URL is shown on hover instead of navigating the page. */
function Spans({ text, spans }: { text: string; spans?: Span[] }) {
  if (!spans?.length) return <>{text}</>;
  return (
    <>
      {spans.map((s, i) => {
        let node: React.ReactNode = s.text;
        if (s.hidden) node = <span className="underline decoration-dotted opacity-60" title="Hidden text">{node}</span>;
        if (s.ruby) node = <ruby>{node}<rp>(</rp><rt>{s.ruby}</rt><rp>)</rp></ruby>;
        if (s.code) node = <code className="font-mono text-[0.9em]">{node}</code>;
        if (s.superscript) node = <sup>{node}</sup>;
        if (s.subscript) node = <sub>{node}</sub>;
        if (s.bold) node = <strong>{node}</strong>;
        if (s.italic) node = <em>{node}</em>;
        if (s.underline) node = <u>{node}</u>;
        if (s.strike) node = <s>{node}</s>;
        if (s.link || s.field) {
          node = (
            <span
              title={[s.link, s.field && `field: ${s.field}`].filter(Boolean).join(" · ")}
              className={s.link ? "text-brand underline decoration-dotted underline-offset-2" : "bg-surface-2"}
            >
              {node}
            </span>
          );
        }
        return <React.Fragment key={i}>{node}</React.Fragment>;
      })}
    </>
  );
}

/** Heading id -> heading text, so a block's heading_path reads as titles. */
export const HeadingTitles = React.createContext<Map<number, string>>(new Map());

function Pill({ block, label }: { block: Block; label: string }) {
  const color = blockColor(block.type);
  const titles = React.useContext(HeadingTitles);
  const path = block.heading_path?.map((id) => titles.get(id) ?? `#${id}`);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="font-mono text-[10px] text-muted-foreground">#{block.id}</span>
      <span
        className="inline-flex items-center gap-1 rounded-full px-1.5 py-px font-mono text-[10px]"
        style={{ color, background: `color-mix(in srgb, ${color} 12%, transparent)` }}
      >
        {label}
      </span>
      {block.region ? (
        <span className="rounded bg-surface-2 px-1 font-mono text-[10px] text-muted-foreground" title="Part of the page, not its content">
          {block.region}
        </span>
      ) : null}
      {block.style ? (
        <span className="font-mono text-[10px] text-muted-foreground/70">{block.style}</span>
      ) : null}
      {path?.length ? (
        <span className="min-w-0 truncate font-mono text-[10px] text-muted-foreground/70" title={path.join(" › ")}>
          {path.join(" › ")}
        </span>
      ) : null}
      {block.location?.sheet ? (
        <span className="font-mono text-[10px] text-muted-foreground/70" title="Sheet and range">
          {block.location.sheet}
          {block.location.range ? `!${block.location.range}` : ""}
        </span>
      ) : null}
      {block.location?.chapter ? (
        <span className="font-mono text-[10px] text-muted-foreground/70" title="Chapter">
          ch{block.location.chapter}
        </span>
      ) : null}
      {block.location?.slide ? (
        <span className="font-mono text-[10px] text-muted-foreground/70" title="Slide">
          s{block.location.slide}
        </span>
      ) : null}
      {block.location?.page ? (
        <span className="font-mono text-[10px] text-muted-foreground/70" title="Page">
          p{block.location.page}
        </span>
      ) : null}
      {block.location?.line ? (
        <span className="font-mono text-[10px] text-muted-foreground/70" title="Source lines">
          L{block.location.line}
          {block.location.line_end ? `–${block.location.line_end}` : ""}
        </span>
      ) : null}
      {block.control?.placeholder ? (
        <span className="rounded bg-surface-2 px-1 font-mono text-[10px] text-muted-foreground">
          placeholder{block.control.label ? `: ${block.control.label}` : ""}
        </span>
      ) : null}
      {block.comments?.length ? (
        <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-muted-foreground">
          <MessageSquare className="size-3" />
          {block.comments.join(", ")}
        </span>
      ) : null}
      {block.footnotes?.length ? (
        <span className="font-mono text-[10px] text-muted-foreground">fn {block.footnotes.join(", ")}</span>
      ) : null}
    </span>
  );
}

/** The chunks that hold a block; each opens its card. */
function InChunks({ id }: { id: number }) {
  const links = React.useContext(BlockLinksContext);
  const chunks = links?.chunksOf.get(id);
  if (!links || !chunks) return null;
  const first = chunks.slice(0, 4);
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted-foreground">
      in
      {first.map((i) => (
        <button
          key={i}
          type="button"
          aria-label={`Show chunk ${i}, which holds block ${id}`}
          onClick={() => links.showChunk(i)}
          className="rounded bg-surface-2 px-1 py-px transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          chunk #{i}
        </button>
      ))}
      {chunks.length > first.length ? `+${chunks.length - first.length}` : null}
    </span>
  );
}

function Frame({ block, label, children }: { block: Block; label: string; children?: React.ReactNode }) {
  const lit = useBlockLit(block.id);
  return (
    <div
      data-block-id={block.id}
      className={cn(
        "space-y-1.5 rounded-md border border-border/60 bg-surface px-3 py-2 transition-shadow",
        lit && "ring-2 ring-brand"
      )}
      style={{ borderLeftColor: blockColor(block.type), borderLeftWidth: 3 }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Pill block={block} label={label} />
        <InChunks id={block.id} />
      </div>
      {children}
      <MetaToggle label="metadata" value={blockMeta(block)} />
    </div>
  );
}

const HEADING_SIZE = ["text-base", "text-[15px]", "text-sm", "text-sm", "text-sm", "text-sm"];

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return (
        <Frame block={block} label={`heading · h${block.level}`}>
          <p className={`${HEADING_SIZE[Math.min(block.level, 6) - 1]} font-semibold`}>
            {block.numbering ? <span className="mr-1.5 text-muted-foreground">{block.numbering}</span> : null}
            <Spans text={block.text} spans={block.spans} />
          </p>
        </Frame>
      );
    case "paragraph":
      return (
        <Frame block={block} label="paragraph">
          <p className="whitespace-pre-wrap break-words text-sm text-foreground/90">
            <Spans text={block.text} spans={block.spans} />
          </p>
        </Frame>
      );
    case "list":
      return (
        <Frame block={block} label={`list · ${block.ordered ? "ordered" : "bullets"} · ${block.items.length}`}>
          <ul className="space-y-0.5 text-sm text-foreground/90">
            {block.items.map((it) => (
              <li key={it.id} className="flex gap-2" style={{ paddingLeft: `${it.level * 1.25}rem` }} title={`#${it.id} · level ${it.level}`}>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{it.marker ?? "·"}</span>
                <span className="break-words"><Spans text={it.text} spans={it.spans} /></span>
              </li>
            ))}
          </ul>
        </Frame>
      );
    case "table": {
      const cols = Math.max(0, ...block.rows.map((r) => r.cells.reduce((n, c) => n + (c.colspan ?? 1), r.before ?? 0)));
      return (
        <Frame block={block} label={`table · ${block.rows.length}×${cols}`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <tbody>
                {block.rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.before ? <td colSpan={r.before} /> : null}
                    {r.cells.map((c, ci) => {
                      const Tag = r.header ? "th" : "td";
                      const spanned = (c.rowspan ?? 1) > 1 || (c.colspan ?? 1) > 1;
                      return (
                        <Tag
                          key={ci}
                          rowSpan={c.rowspan}
                          colSpan={c.colspan}
                          title={spanned ? `rowspan ${c.rowspan ?? 1} · colspan ${c.colspan ?? 1}` : c.value !== undefined ? `value ${c.value}` : undefined}
                          className={
                            "border border-border px-2 py-1 text-left align-top whitespace-pre-wrap " +
                            (spanned ? "bg-brand/5 " : "") +
                            (r.header ? "font-semibold" : "font-normal")
                          }
                        >
                          {c.text}
                          {c.blocks?.length ? (
                            <div className="mt-1.5">
                              <BlockList blocks={c.blocks} />
                            </div>
                          ) : null}
                        </Tag>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Frame>
      );
    }
    case "image":
      return (
        <Frame block={block} label="image">
          <p className="flex items-start gap-2 text-sm text-foreground/80">
            <ImageIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              {block.alt ? <span className="whitespace-pre-wrap italic">{block.alt}</span> : <span className="text-muted-foreground">no alt text</span>}
              {block.name ? <span className="block font-mono text-[11px] text-muted-foreground">{block.name}</span> : null}
            </span>
          </p>
        </Frame>
      );
    case "drawing":
      return (
        <Frame block={block} label={block.shape ? "drawing · shape" : block.object ? `drawing · ${block.object}` : "drawing"}>
          <p className="flex items-start gap-2 text-sm text-foreground/80">
            <ImageIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {block.alt ? <span className="min-w-0 whitespace-pre-wrap italic">{block.alt}</span> : <span className="text-muted-foreground">chart, shape or other drawing — no description</span>}
          </p>
          {block.blocks?.length ? (
            <div className="mt-2 rounded-md border border-dashed border-border p-2">
              <BlockList blocks={block.blocks} />
            </div>
          ) : null}
        </Frame>
      );
    case "code":
      return (
        <Frame block={block} label={`code${block.language ? ` · ${block.language}` : ""}`}>
          <pre className="overflow-x-auto font-mono text-xs">{block.text}</pre>
        </Frame>
      );
    case "text_box":
      return (
        <Frame block={block} label={`text box · ${block.blocks.length}`}>
          <div className="rounded-md border border-dashed border-border p-2">
            <BlockList blocks={block.blocks} />
          </div>
        </Frame>
      );
    default:
      return (
        <div className="flex items-center gap-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          <span>#{block.id}</span>
          <span className="h-px flex-1 bg-border" />
          <span>{block.type.replace("_", " ")}</span>
          <span className="h-px flex-1 bg-border" />
        </div>
      );
  }
}

export function BlockList({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-2">
      {blocks.map((b) => (
        <BlockView key={b.id} block={b} />
      ))}
    </div>
  );
}
