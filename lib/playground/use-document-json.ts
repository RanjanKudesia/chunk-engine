import * as React from "react";

import * as engine from "@/lib/playground/engine";
import type { PlayFile } from "@/components/playground/types";

export interface DocumentJson {
  /** The engine's exact JSON string; null until computed (or on error). */
  json: string | null;
  error: string | null;
}

/** The left "json" view: getJson for the file, computed only once the view is
 * opened (`active`) and kept per file, so switching views costs nothing. */
export function useDocumentJson(file: PlayFile | null, active: boolean): DocumentJson {
  const [state, setState] = React.useState<{ file: PlayFile | null } & DocumentJson>({
    file: null,
    json: null,
    error: null,
  });

  React.useEffect(() => {
    if (!file || !active || state.file === file) return;
    let cancelled = false;
    (async () => {
      try {
        const json = await engine.json(file.bytes, file.name);
        if (!cancelled) setState({ file, json, error: null });
      } catch (err) {
        if (!cancelled) setState({ file, json: null, error: err instanceof Error ? err.message : String(err) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, active, state.file]);

  // A result for a previous file is never shown for the current one.
  return state.file === file ? { json: state.json, error: state.error } : { json: null, error: null };
}
