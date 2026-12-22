import * as React from "react";

import { contentTypeColor } from "@/data/playground";
import {
  computeChunkRanges,
  applyHighlight,
  clearHighlight,
} from "@/lib/playground/highlight";
import { blocksOf, createBlockLinks, type BlockLinks } from "@/lib/playground/block-links";
import type { PlaygroundChunk, LeftView } from "@/components/playground/types";

export interface ChunkHighlight {
  /** The chunk currently highlighted (pinned wins over hovered). */
  activeIdx: number | null;
  setHovered: (i: number | null) => void;
  /** Pin a chunk (toggle) and scroll to it: to its blocks when the JSON view
   * is open, else in the markdown view. */
  selectChunk: (i: number) => void;
  /** The same link from the JSON view's side. */
  blockLinks: BlockLinks;
}

/** Links chunk cards to the document: hovering/clicking a chunk highlights
 * (and scrolls to) the range it covers in the markdown, and the blocks its
 * `metadata.blocks` names in the JSON view. */
export function useChunkHighlight({
  markdownRef,
  jsonRef,
  docHtml,
  chunks,
  leftView,
  setLeftView,
}: {
  markdownRef: React.RefObject<HTMLDivElement | null>;
  jsonRef: React.RefObject<HTMLDivElement | null>;
  docHtml: string;
  chunks: PlaygroundChunk[];
  leftView: LeftView;
  setLeftView: (v: LeftView) => void;
}): ChunkHighlight {
  const [hovered, setHovered] = React.useState<number | null>(null);
  const [pinned, setPinned] = React.useState<number | null>(null);
  const rangesRef = React.useRef<[number, number][]>([]);
  const activeIdx = pinned ?? hovered;

  // Reset the selection whenever the chunk set changes (new run).
  React.useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect --
       clearing a selection that the new chunk set invalidated. Deriving it
       during render would mean holding the previous chunks array in yet
       another state slot purely to compare against. */
    setHovered(null);
    setPinned(null);
  }, [chunks]);

  // Recompute chunk → markdown block ranges when the doc or chunks change.
  React.useEffect(() => {
    if (!markdownRef.current || !docHtml) {
      rangesRef.current = [];
      return;
    }
    rangesRef.current = computeChunkRanges(
      markdownRef.current,
      chunks.map((c) => c.content)
    );
  }, [docHtml, chunks, markdownRef]);

  // Apply / clear the highlight as the active chunk changes.
  React.useEffect(() => {
    const host = markdownRef.current;
    if (!host) return;
    if (activeIdx == null || activeIdx >= chunks.length) {
      clearHighlight(host);
      return;
    }
    const range = rangesRef.current[activeIdx];
    if (!range) return;
    applyHighlight(host, range, contentTypeColor(chunks[activeIdx].contentType));
  }, [activeIdx, docHtml, chunks, markdownRef]);

  // Scroll the pinned chunk into view once the markdown view is showing.
  React.useEffect(() => {
    if (pinned == null || leftView !== "markdown" || !markdownRef.current) return;
    const range = rangesRef.current[pinned];
    if (!range) return;
    const el = markdownRef.current.children[range[0]] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [pinned, leftView, markdownRef]);

  const blockLinks = React.useMemo(
    () =>
      createBlockLinks(chunks, (i) => {
        setPinned(i);
        document
          .querySelector(`[data-chunk-index="${i}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }),
    [chunks]
  );

  React.useEffect(() => {
    blockLinks.light(activeIdx == null ? [] : blocksOf(chunks[activeIdx]?.metadata));
  }, [activeIdx, blockLinks, chunks]);

  // Scroll a pinned chunk's first block into view in the JSON view.
  React.useEffect(() => {
    if (pinned == null || leftView !== "json") return;
    const [first] = blocksOf(chunks[pinned]?.metadata);
    if (first === undefined) return;
    const block = jsonRef.current?.querySelector(`[data-block-id="${first}"]`);
    const pane = jsonRef.current?.parentElement;
    if (!block || !pane) return;
    // To the top of its own pane, so the blocks after it show too; the page
    // itself stays where the reader clicked.
    const top = block.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    pane.scrollBy({ top: top - 12, behavior: "smooth" });
  }, [pinned, leftView, chunks, jsonRef]);

  const selectChunk = React.useCallback(
    (i: number) => {
      setPinned((prev) => (prev === i ? null : i));
      if (leftView !== "json") setLeftView("markdown");
    },
    [leftView, setLeftView]
  );

  return { activeIdx, setHovered, selectChunk, blockLinks };
}
