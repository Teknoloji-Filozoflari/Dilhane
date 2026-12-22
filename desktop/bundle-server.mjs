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

// The rules for server addresses, shared with the Android app.
await build({
  absWorkingDir: root,
  entryPoints: ["src/server-address.ts"],
  outfile: "server-bundle/server-address.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  logLevel: "warning",
});
console.log("server-bundle/server-address.mjs hazır.");

// The updater is bundled next to the server for the same reason: the packaged
// app has no node_modules. Electron itself stays external.
await build({
  absWorkingDir: root,
  entryPoints: ["desktop/electron-updater-entry.mjs"],
  outfile: "server-bundle/electron-updater.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["electron"],
  legalComments: "inline",
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
  logLevel: "warning",
});
console.log("server-bundle/electron-updater.mjs hazır.");
