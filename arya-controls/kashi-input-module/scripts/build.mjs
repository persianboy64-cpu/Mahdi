/*
 * Arya KashiInput Module build — bundles the local KashiInput source and its local Persian runtime dependency.
 * Do not change build behavior without approval.
 */
import { build } from "rolldown";
import { mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
await build({
  input: { index: "src/index.ts" },
  logLevel: "warn",
  output: {
    dir: "dist",
    format: "esm",
    minify: false,
    entryFileNames: "[name].js",
    chunkFileNames: "chunks/[name]-[hash].js",
  },
});
