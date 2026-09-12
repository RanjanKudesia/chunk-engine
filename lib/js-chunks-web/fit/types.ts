// The Chunk shape, matching js-chunks/src/index.ts exactly.
export interface Chunk {
  content: string;
  contentType: string;
  metadata: Record<string, unknown>;
}
