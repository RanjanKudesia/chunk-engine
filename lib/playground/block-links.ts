import * as React from "react";

/** Links the JSON view's blocks to the chunk cards, through each chunk's
 * `metadata.blocks`. Which blocks are lit lives outside React state: a hover
 * then re-renders only the blocks that change, not the whole document. */
export interface BlockLinks {
  /** Top-level block id -> the chunks that hold it, in order. */
  chunksOf: Map<number, number[]>;
  /** Pin a chunk and bring its card into view. */
  showChunk: (index: number) => void;
  subscribe: (onChange: () => void) => () => void;
  isLit: (id: number) => boolean;
  light: (ids: number[]) => void;
}

export function blocksOf(metadata: Record<string, unknown> | undefined): number[] {
  const ids = metadata?.blocks;
  return Array.isArray(ids) ? ids.filter((id): id is number => typeof id === "number") : [];
}

export function createBlockLinks(
  chunks: { metadata?: Record<string, unknown> }[],
  showChunk: (index: number) => void
): BlockLinks {
  const chunksOf = new Map<number, number[]>();
  chunks.forEach((c, i) => {
    for (const id of blocksOf(c.metadata)) {
      const held = chunksOf.get(id);
      if (held) held.push(i);
      else chunksOf.set(id, [i]);
    }
  });
  const listeners = new Set<() => void>();
  let lit = new Set<number>();
  return {
    chunksOf,
    showChunk,
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    isLit: (id) => lit.has(id),
    light: (ids) => {
      lit = new Set(ids);
      listeners.forEach((l) => l());
    },
  };
}

/** `null` where blocks have no chunk cards to link to (the output pane's own
 * JSON view, or while a token budget re-cuts the chunks). */
export const BlockLinksContext = React.createContext<BlockLinks | null>(null);

const never = () => () => {};

export function useBlockLit(id: number): boolean {
  const links = React.useContext(BlockLinksContext);
  return React.useSyncExternalStore(
    links?.subscribe ?? never,
    () => links?.isLit(id) ?? false,
    () => false
  );
}
