#!/usr/bin/env node
/**
 * Sync (and verify) the vendored fitTokens source.
 *
 * The playground runs the REAL `fitTokens`, copied from `../js-chunks/src`,
 * because a reimplementation would drift and the playground would then
 * advertise a token-budget guarantee the shipped package does not give.
 *
 *   node scripts/sync-fit.mjs           # verify — non-zero exit if drifted
 *   node scripts/sync-fit.mjs --write   # re-copy from js-chunks
 *
 * `--write` is the only way the vendored files should ever change. Verify runs
 * in `npm run build`, so a stale copy fails the build instead of shipping.
 *
 * If js-chunks is not present (a CI checkout of the website alone), this is a
 * no-op success: there is no source to compare against, and failing would block
 * a build for a condition the builder cannot fix.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "../../js-chunks/src");
const DST = path.resolve(HERE, "../lib/js-chunks-web/fit");
const WRITE = process.argv.includes("--write");

/** Import rewrites applied to each vendored file. Kept in one place so the
 *  verify and the write can never disagree about what "identical" means. */
const REWRITES = {
  "fitSplit.ts": [['import type { TokenCounter } from "./fit.js";', 'import type { TokenCounter } from "./fit";']],
  "fit.ts": [
    ['import { ChunkError } from "./errors.js";', 'import { ChunkError } from "./errors";'],
    ['import { charSplit, withOverlap } from "./fitSplit.js";', 'import { charSplit, withOverlap } from "./fitSplit";'],
    ['import type { Chunk } from "./index.js";', 'import type { Chunk } from "./types";'],
  ],
};

if (!fs.existsSync(SRC)) {
  console.log("sync-fit: ../js-chunks/src not present — skipping (nothing to compare).");
  process.exit(0);
}

/** The vendored body we expect for `name`, i.e. source + import rewrites. */
function expectedBody(name) {
  let body = fs.readFileSync(path.join(SRC, name), "utf8");
  for (const [from, to] of REWRITES[name]) {
    if (!body.includes(from)) {
      console.error(`sync-fit: expected import not found in js-chunks/src/${name}:\n  ${from}`);
      console.error("The source's imports changed. Update REWRITES in this script.");
      process.exit(2);
    }
    body = body.replaceAll(from, to);
  }
  return body;
}

/** Everything after the vendored header comment (which is ours, not theirs). */
function vendoredBody(name) {
  const text = fs.readFileSync(path.join(DST, name), "utf8");
  const marker = "// playground would then advertise a budget guarantee the package does not give.\n\n";
  const at = text.indexOf(marker);
  return at === -1 ? text : text.slice(at + marker.length);
}

let drifted = [];
for (const name of Object.keys(REWRITES)) {
  const want = expectedBody(name);
  const have = fs.existsSync(path.join(DST, name)) ? vendoredBody(name) : null;
  if (have === want) continue;
  if (WRITE) {
    const header = fs.readFileSync(path.join(DST, name), "utf8");
    const marker = "// playground would then advertise a budget guarantee the package does not give.\n\n";
    const at = header.indexOf(marker);
    const keep = at === -1 ? "" : header.slice(0, at + marker.length);
    fs.writeFileSync(path.join(DST, name), keep + want);
    console.log(`sync-fit: rewrote ${name}`);
  } else {
    drifted.push(name);
  }
}

if (drifted.length) {
  console.error(
    `sync-fit: VENDORED COPY IS STALE — ${drifted.join(", ")}\n` +
      "The playground would run different fitTokens code than the shipped\n" +
      "package, so its token-budget display would be a claim about nothing.\n" +
      "Run:  npm run sync:fit -- --write",
  );
  process.exit(1);
}
console.log("sync-fit: vendored fitTokens matches js-chunks/src ✓");
