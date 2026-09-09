// VENDORED — do not edit here.
// Copied verbatim from ../../../../js-chunks/src/errors.ts by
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

// Only the two declarations fitTokens needs; the wasm-boundary helpers
// in the source file have no meaning in the playground.

export type ChunkErrorKind = "unsupported" | "invalid-arg" | "parse" | "io" | "unknown";

export class ChunkError extends Error {
  readonly kind: ChunkErrorKind;

  constructor(message: string, kind: ChunkErrorKind) {
    super(message);
    this.name = "ChunkError";
    this.kind = kind;
  }
}
