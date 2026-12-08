// Bundle the local server (scripts/serve.mjs and the TypeScript model it
// uses) into one plain JavaScript file for the desktop app. The bundle sits
// in server-bundle/, so its relative paths (../dist, ../resources) still
// point at the app's own folders.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
await build({
  absWorkingDir: root,
  entryPoints: ["scripts/serve.mjs"],
  outfile: "server-bundle/serve.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  legalComments: "inline",
  // CommonJS dependencies (busboy, yazl…) call require() for Node built-ins.
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
  logLevel: "warning",
});
console.log("server-bundle/serve.mjs hazır.");
