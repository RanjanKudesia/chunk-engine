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

/** The vendored files. The only change to each is its relative imports: no
 *  `.js` suffix, and `./index.js` (the wasm entry point) becomes `./types`. */
const FILES = ["fit.ts", "fitSplit.ts"];

if (!fs.existsSync(SRC)) {
  console.log("sync-fit: ../js-chunks/src not present — skipping (nothing to compare).");
  process.exit(0);
}

/** The vendored body we expect for `name`, i.e. source + import rewrites. */
function expectedBody(name) {
  return fs
    .readFileSync(path.join(SRC, name), "utf8")
    .replaceAll('from "./index.js"', 'from "./types"')
    .replace(/from "(\.\/\w+)\.js"/g, 'from "$1"');
}

/** Everything after the vendored header comment (which is ours, not theirs). */
function vendoredBody(name) {
  const text = fs.readFileSync(path.join(DST, name), "utf8");
  const marker = "// playground would then advertise a budget guarantee the package does not give.\n\n";
  const at = text.indexOf(marker);
  return at === -1 ? text : text.slice(at + marker.length);
}

let drifted = [];
for (const name of FILES) {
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
