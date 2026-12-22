// Build the desktop installers.
//   node desktop/build.mjs            → installers for this system
//   node desktop/build.mjs --linux    → Linux AppImage, .deb, .rpm and .pacman
//   node desktop/build.mjs --win      → Windows installer (.exe)
// The staged app folder holds only what the app runs: the web build,
// the bundled server, dictionary resources and the Electron main file.
// File names carry no version, so that the download links in the README always
// give the latest release; the app and the packages know their own version.
import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";

const root = fileURLToPath(new URL("../", import.meta.url));
// Staged outside the project, so the packager cannot pick up the project's
// own node_modules (the app needs none: the server is a single bundle).
const app = join(tmpdir(), "english-desk-desktop-app");
const run = (command, args) => {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, EXPO_OFFLINE: "1", EXPO_NO_TELEMETRY: "1" },
  });
  if (result.status !== 0)
    throw Error(`${command} ${args.join(" ")} başarısız oldu.`);
};

const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
if (!process.argv.includes("--skip-web")) {
  run(process.execPath, ["scripts/prepare-pdf.mjs"]);
  run(process.execPath, [
    "node_modules/expo/bin/cli",
    "export",
    "--platform",
    "web",
  ]);
}
run(process.execPath, ["desktop/bundle-server.mjs"]);

await rm(app, { recursive: true, force: true });
await mkdir(join(app, "desktop"), { recursive: true });
await mkdir(join(app, "scripts"), { recursive: true });
for (const folder of ["dist", "resources", "server-bundle"])
  await cp(join(root, folder), join(app, folder), { recursive: true });
for (const file of [
  "main.mjs",
  "updater.mjs",
  "update-settings.mjs",
  "connection.html",
  "connection.js",
  "connection-preload.cjs",
  "preload.cjs",
  "icons/256x256.png",
])
  await cp(join(root, "desktop", file), join(app, "desktop", file));
for (const file of ["translate_worker.py", "translation-requirements.txt"])
  await cp(join(root, "scripts", file), join(app, "scripts", file));
await cp(join(root, "LICENSE"), join(app, "LICENSE"));
await writeFile(
  join(app, "package.json"),
  JSON.stringify(
    {
      name: "english-desk",
      productName: "Dilhane",
      version: pkg.version,
      description: "Kişisel dil çalışma masası",
      author: "Teknoloji Filozofları",
      license: pkg.license,
      type: "module",
      main: "desktop/main.mjs",
      desktopName: "english-desk.desktop",
    },
    null,
    2,
  ) + "\n",
);

const targets = process.argv.filter((arg) =>
  ["--linux", "--win", "--mac"].includes(arg),
);
run(process.execPath, [
  "node_modules/electron-builder/cli.js",
  "--config",
  "desktop/electron-builder.json",
  "--publish",
  "never",
  `-c.directories.app=${app}`,
  ...targets,
]);
