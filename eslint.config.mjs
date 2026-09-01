import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated, not authored — linting them reports defects nobody can fix in
    // this repo, and any fix is overwritten on the next generate.
    //   .source/**            — written by Fumadocs from content/docs
    //   lib/js-chunks-web/**  — the vendored wasm-bindgen glue, copied from
    //                           js-chunks/pkg-web (see PLAYGROUND.md)
    ".source/**",
    "lib/js-chunks-web/**",
  ]),
]);

export default eslintConfig;
