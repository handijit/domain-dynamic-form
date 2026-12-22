import { copyFileSync, mkdirSync } from "node:fs";

import typescript from "@rollup/plugin-typescript";
import { dts } from "rollup-plugin-dts";

// One build per entry (section 21): no chunk is shared between entries. An entry that needs
// another reaches it by the published name, so a program that loads several entries has one
// `DynamicFormError` class and one `DYNAMIC_FORM_TEXTS`.
const ENTRIES = ["index", "sqlite", "react", "testing"];

// The peers, Node's own modules and this package's entries are never bundled.
const isExternal = (id) =>
  id.startsWith("node:") ||
  /^react($|\/)/.test(id) ||
  id === "react-bootstrap-icons" ||
  id === "@handijitcom/ui" ||
  id === "@handijitcom/app-kit" ||
  id.startsWith("@handijitcom/app-kit/") ||
  id === "@handijitcom/data" ||
  id.startsWith("@handijitcom/data/") ||
  id === "@handijitcom/date" ||
  id === "@handijitcom/decimal" ||
  id === "@handijitcom/engine-kit" ||
  id.startsWith("@handijitcom/engine-kit/") ||
  id === "@handijitcom/tr" ||
  id === "@handijitcom/domain-dynamic-form" ||
  id.startsWith("@handijitcom/domain-dynamic-form/");

// TypeScript alone downlevels to the tsconfig target; no Babel anywhere.
const ts = () =>
  typescript({ tsconfig: "./tsconfig.json", noEmitOnError: true });

// The stylesheet ships as written; the consumer imports it after ui's and app-kit's.
const copyStylesheet = () => ({
  name: "copy-stylesheet",
  writeBundle() {
    mkdirSync("./build", { recursive: true });
    copyFileSync("./lib/react/styles.css", "./build/styles.css");
  },
});

// Rollup drops module-level directives, so the client boundary is written on the output files.
const bannerOf = (entry) =>
  entry === "react" ? { banner: '"use client";' } : {};

const javascript = (entry) => ({
  input: `./lib/${entry}.ts`,
  external: isExternal,
  output: [
    {
      file: `./build/${entry}.mjs`,
      format: "es",
      sourcemap: true,
      ...bannerOf(entry),
    },
    {
      file: `./build/${entry}.cjs`,
      format: "cjs",
      exports: "named",
      sourcemap: true,
      ...bannerOf(entry),
    },
  ],
  plugins: entry === "react" ? [ts(), copyStylesheet()] : [ts()],
});

// One bundled declaration per entry, written twice: TypeScript reads the format of a
// declaration file from its extension, so the ESM entry needs a .d.mts next to the .d.ts.
const declarations = (entry) => ({
  input: `./lib/${entry}.ts`,
  external: isExternal,
  output: [
    { file: `./build/${entry}.d.ts`, format: "es" },
    { file: `./build/${entry}.d.mts`, format: "es" },
  ],
  plugins: [dts({ tsconfig: "./tsconfig.json" })],
});

export default [...ENTRIES.map(javascript), ...ENTRIES.map(declarations)];
