// Writes the text of a GitHub release: the downloads, then what is new.
//   node scripts/release-notes.mjs v0.3.0
// Stops when the tag, package.json, package-lock.json, app.json and the change
// log do not all speak of the same version.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const REPOSITORY = "https://github.com/Teknoloji-Filozoflari/Dilhane";

// The change log's part about one version, without its heading.
export function changesOf(changelog, version) {
  const [, ...parts] = changelog.split(/^## /m);
  const part = parts.find((text) => text.startsWith(`[${version}]`));
  if (!part) throw Error(`CHANGELOG.md içinde [${version}] bölümü yok.`);
  return part
    .slice(part.indexOf("\n"))
    .replace(/^\[[^\]]+\]: \S+$/gm, "")
    .trim();
}

export function releaseNotes(changelog, version) {
  const tag = `${REPOSITORY}/blob/v${version}`;
  const changes = changesOf(changelog, version)
    // Links are relative to the repository, which a release page is not.
    .replace(/\]\((?!https?:|#)([^)]+)\)/g, `](${tag}/$1)`)
    // A release page breaks the line wherever the change log wraps it.
    .replace(/(\S)\n(?!\n|\s*- |#)\s*/g, "$1 ");
  const details = changes.search(/^### /m);
  if (details < 1) throw Error(`[${version}] bölümünün başında özet yok.`);
  const file = (name) =>
    `[${name}](${REPOSITORY}/releases/download/v${version}/${name})`;
  return `## İndir

| Sistemin | Dosya |
| --- | --- |
| **Windows** 10 / 11 | ${file("Dilhane-Windows.exe")} |
| **Android** 7 ve üzeri | ${file("Dilhane-Android.apk")} |
| **Ubuntu, Debian, Mint** | ${file("Dilhane-Debian-Ubuntu.deb")} |
| **Fedora** | ${file("Dilhane-Fedora.rpm")} |
| **Arch, Manjaro** | ${file("Dilhane-Arch.pacman")} |
| **Diğer Linux** | ${file("Dilhane-Linux.AppImage")} |
| **Docker** (x86_64) | ${file("Dilhane-Docker.tar.gz")} |

İlk açılışta ne yapacağın [kurulum rehberinde](${tag}/docs/KURULUM.md) yazar. Aşağıdaki \`latest*.yml\` ve \`.blockmap\` dosyaları uygulamanın kendini güncellemesi içindir, indirmen gerekmez.

## Yenilikler

${changes.slice(0, details).trim()}

<details>
<summary>Bütün değişiklikler</summary>

${changes.slice(details)}

</details>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (name) =>
    readFile(new URL(`../${name}`, import.meta.url), "utf8");
  const version = (process.argv[2] ?? "").replace(/^v/, "");
  const found = {
    "package.json": JSON.parse(await read("package.json")).version,
    "package-lock.json": JSON.parse(await read("package-lock.json")).version,
    "app.json": JSON.parse(await read("app.json")).expo.version,
  };
  for (const [name, value] of Object.entries(found))
    if (value !== version)
      throw Error(`${name} sürümü ${value}, etiket ${version || "boş"}.`);
  process.stdout.write(releaseNotes(await read("CHANGELOG.md"), version));
}
