/**
 * Browser-side chunking engine for the playground.
 *
 * Drives js-chunks' WASM web build (vendored under lib/js-chunks-web/ from the
 * pkg-web output of the js-chunks build the site is pinned to; vendored
 * because the site cannot import a sibling repo at build time) DIRECTLY, rather
 * than the npm `dist/index.js` wrapper — that wrapper has Node-only
 * `node:module`/`node:fs` branches which break browser bundling. Everything
 * here runs 100% client-side; uploaded bytes never leave the browser.
 */


export interface PlaygroundChunk {
  content: string;
  contentType: string;
  metadata: Record<string, unknown>;
}

export interface PlaygroundImage {
  name: string;
  data: Uint8Array;
}

export interface ChunkOpts {
  mode: string;
  windowSize: number;
  overlap: number;
  sentencesPerChunk: number;
  paragraphsPerPage: number;
}

// wasm-bindgen web module (default export is the async init()).
interface WasmModule {
  default: (init?: unknown) => Promise<unknown>;
  getChunks: (...a: unknown[]) => unknown;
  getChunksWithImages: (...a: unknown[]) => { chunks?: unknown[]; images?: unknown[] };
  getMarkdown: (...a: unknown[]) => string;
  getMarkdownWithImages: (...a: unknown[]) => { markdown: string; images?: unknown[] };
  getJson: (...a: unknown[]) => string;
  chunkDocument: (...a: unknown[]) => unknown;
  renderMarkdown: (...a: unknown[]) => string;
}

let _mod: WasmModule | null = null;
let _initPromise: Promise<WasmModule> | null = null;

async function load(): Promise<WasmModule> {
  if (_mod) return _mod;
  if (!_initPromise) {
    _initPromise = (async () => {
      // Vendored wasm-bindgen web glue (JS with a sibling .d.ts).
      const mod = (await import(
        "@/lib/js-chunks-web/chunks_wasm.js"
      )) as unknown as WasmModule;
      if (typeof mod.default === "function") {
        await mod.default(); // instantiate the .wasm (fetched via import.meta.url)
      }
      _mod = mod;
      return mod;
    })();
  }
  return _initPromise;
}

/** Kick off WASM instantiation early (e.g. on route mount) so the first run is instant. */
export async function preload(): Promise<void> {
  await load();
}

interface RawChunk {
  content: string;
  content_type: string;
  metadata?: Record<string, unknown>;
}

function mapChunk(raw: RawChunk): PlaygroundChunk {
  return {
    content: raw.content,
    contentType: raw.content_type,
    metadata: raw.metadata ?? {},
  };
}

function mapImage(raw: { name: string; data: Uint8Array }): PlaygroundImage {
  return { name: raw.name, data: raw.data };
}


export async function chunk(
  data: Uint8Array,
  filename: string,
  o: ChunkOpts
): Promise<PlaygroundChunk[]> {
  const wasm = await load();
  const raw = wasm.getChunks(
    data,
    filename,
    o.mode,
    o.windowSize,
    o.overlap,
    o.sentencesPerChunk,
    o.paragraphsPerPage
  ) as RawChunk[] | null;
  return (raw ?? []).map(mapChunk);
}

export async function chunkWithImages(
  data: Uint8Array,
  filename: string,
  o: ChunkOpts
): Promise<{ chunks: PlaygroundChunk[]; images: PlaygroundImage[] }> {
  const wasm = await load();
  const raw = wasm.getChunksWithImages(
    data,
    filename,
    o.mode,
    o.windowSize,
    o.overlap,
    o.sentencesPerChunk,
    o.paragraphsPerPage
  );
  return {
    chunks: ((raw.chunks ?? []) as RawChunk[]).map(mapChunk),
    images: ((raw.images ?? []) as { name: string; data: Uint8Array }[]).map(mapImage),
  };
}

export async function markdown(data: Uint8Array, filename: string): Promise<string> {
  const wasm = await load();
  return wasm.getMarkdown(data, filename);
}

export async function markdownWithImages(
  data: Uint8Array,
  filename: string
): Promise<{ markdown: string; images: PlaygroundImage[] }> {
  const wasm = await load();
  const raw = wasm.getMarkdownWithImages(data, filename);
  return {
    markdown: raw.markdown,
    images: ((raw.images ?? []) as { name: string; data: Uint8Array }[]).map(mapImage),
  };
}

/** The structured document (`chunk-engine/document@1`) as the engine's exact
 * JSON string — byte-identical to py-chunks / rs-chunks. Every format the
 * engine reads; any other extension throws the engine's "unsupported" error. */
export async function json(data: Uint8Array, filename: string): Promise<string> {
  const wasm = await load();
  return wasm.getJson(data, filename);
}

/** Chunks for a structured document (edited or not), `chunkDocument`. */
export async function chunkDocument(json: string, o: ChunkOpts): Promise<PlaygroundChunk[]> {
  const wasm = await load();
  const raw = wasm.chunkDocument(json, o.mode, o.windowSize, o.overlap, o.sentencesPerChunk, o.paragraphsPerPage) as RawChunk[] | null;
  return (raw ?? []).map(mapChunk);
}

/** Markdown for a structured document, `renderMarkdown`. */
export async function renderMarkdown(json: string): Promise<string> {
  const wasm = await load();
  return wasm.renderMarkdown(json);
}
