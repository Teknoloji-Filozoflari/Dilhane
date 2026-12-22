import { createRequestPolicy, serverConfig } from "./server-config.mjs";
import http from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createStore } from "./notebook-store.mjs";
import { dataDirectory } from "./paths.mjs";
import { createDictionaryService } from "./dictionary.mjs";
import { createBackupApi } from "./backup-api.mjs";
import { createServerLog } from "./diagnostics.mjs";
import { createSystemApi } from "./system-api.mjs";
import { createSettingsStore } from "./settings.mjs";
import { createAutoBackup } from "./auto-backup.mjs";
import {
  accessTokenFromEnv,
  createAccessGate,
  exposureWarning,
  isLoopbackOrigin,
} from "./access-control.mjs";
import { translationReady, stopTranslation } from "./translator.mjs";
import {
  createTranslationInstaller,
  translates,
} from "./translation-setup.mjs";
import { analyzeText } from "./text-level.mjs";
import { apkgToText, MAX_APKG_BYTES, wordsToApkg } from "./anki-package.mjs";

export { readOfflineMode } from "./settings.mjs";
export {
  accessTokenFromEnv,
  issueSession,
  sessionCookieName,
} from "./access-control.mjs";

// Keeps the end of the installer's output so a failure can be diagnosed from the
// server console without sending local paths to the page.
function installLog(serverLog) {
  let tail = "";
  const log = (text) => {
    tail = (tail + text).slice(-4000);
  };
  log.failed = (message) => {
    serverLog?.add("error", `Türkçe çeviri kurulamadı: ${message}`);
    console.error(`Türkçe çeviri kurulamadı: ${message}\n${tail}`);
  };
  return log;
}
export function createNotebookServer({
  directory = dataDirectory(),
  port = 8081,
  origins = [`http://127.0.0.1:${port}`],
  serverLog = createServerLog(),
  settings = createSettingsStore({ directory }),
  // Offline mode is read on every lookup, so the switch works immediately.
  lookup = createDictionaryService({
    allowNetwork: () => !settings.get().offlineMode,
  }),
  backupRoot = process.env.ENGLISH_DESK_BACKUP_ROOT ?? "",
  // Optional password protection; see access-control.mjs.
  accessToken = "",
  // Only behind a reverse proxy that sets X-Forwarded-For itself.
  trustProxy = false,
  translationInstaller = createTranslationInstaller({
    onFinished: stopTranslation,
    log: installLog(serverLog),
  }),
} = {}) {
  let activeLookups = 0;
  const host = new URL(origins[0]).host;
  const allowRequest = createRequestPolicy(origins);
  const address = new URL(origins[0]);
  const access = createAccessGate({
    token: accessToken,
    port: Number(address.port) || (address.protocol === "https:" ? 443 : 80),
    secure: address.protocol === "https:",
    allowRequest,
    trustProxy,
  });
  const exposed = exposureWarning(origins, access.enabled);
  if (exposed) serverLog.add("warn", exposed);
  const store = createStore(directory);
  const root = fileURLToPath(new URL("../dist/", import.meta.url));
  const instanceId = createHash("sha256")
    .update(fileURLToPath(new URL("../", import.meta.url)))
    .digest("hex");
  const audioRoot = resolve(directory, "story-audio");
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
  };
  const backups = createBackupApi({ store, directory, host, allowRequest });
  const autoBackup = createAutoBackup({
    store,
    directory,
    settings,
    log: serverLog,
    root: backupRoot,
  });
  const system = createSystemApi({
    directory,
    store,
    log: serverLog,
    allowRequest,
    host,
    translation: () => translationInstaller.status(),
    settings,
    autoBackup,
    backupRoot,
    serverInfo: () => ({
      loopbackOnly: origins.every(isLoopbackOrigin),
      accessProtected: access.enabled,
      offlineMode: settings.get().offlineMode,
    }),
  });
  const server = http.createServer(async (req, res) => {
    const route = (req.url ?? "").split("?")[0];
    if (route.startsWith("/api/") && route !== "/api/health")
      res.on("finish", () => {
        if (res.statusCode >= 400)
          serverLog.add(
            res.statusCode >= 500 ? "error" : "warn",
            // Long path segments are ids or one-time tokens; never log them.
            `${req.method} ${route.replace(/\/[A-Za-z0-9_-]{20,}(?=\/|$)/g, "/:id")} → ${res.statusCode}`,
          );
      });
    try {
      if (req.url === "/api/health") {
        res.writeHead(["GET", "HEAD"].includes(req.method) ? 200 : 405, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        res.end(
          req.method === "HEAD" ? undefined : JSON.stringify({ status: "ok" }),
        );
        return;
      }
      // Everything below needs the access token when one is configured.
      if (await access.handle(req, res)) return;
      if (await backups.handle(req, res)) return;
      if (await system.handle(req, res)) return;
      if (req.url?.startsWith("/api/story-audio/")) {
        if (!allowRequest(req)) {
          res.writeHead(403);
          res.end();
          return;
        }
        if (!["GET", "HEAD"].includes(req.method)) {
          res.writeHead(405);
          res.end();
          return;
        }
        const audioId = new URL(req.url, `http://${host}`).pathname.slice(
          "/api/story-audio/".length,
        );
        if (!/^[a-z0-9-]{1,80}$/.test(audioId)) {
          res.writeHead(400);
          res.end();
          return;
        }
        const file = resolve(audioRoot, `${audioId}.mp3`);
        const info = await stat(file);
        if (!info.isFile() || !info.size) {
          res.writeHead(404);
          res.end();
          return;
        }
        let start = 0,
          end = info.size - 1;
        const range = req.headers.range;
        if (range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!match || (!match[1] && !match[2])) {
            res.writeHead(416, { "Content-Range": `bytes */${info.size}` });
            res.end();
            return;
          }
          if (!match[1]) {
            const suffix = Number(match[2]);
            start = Math.max(0, info.size - suffix);
          } else {
            start = Number(match[1]);
            if (match[2]) end = Math.min(end, Number(match[2]));
          }
          if (
            !Number.isSafeInteger(start) ||
            !Number.isSafeInteger(end) ||
            start > end ||
            start >= info.size ||
            (start === info.size && !match[1])
          ) {
            res.writeHead(416, { "Content-Range": `bytes */${info.size}` });
            res.end();
            return;
          }
        }
        res.writeHead(range ? 206 : 200, {
          "Content-Type": "audio/mpeg",
          "Content-Length": end - start + 1,
          "Accept-Ranges": "bytes",
          ...(range
            ? { "Content-Range": `bytes ${start}-${end}/${info.size}` }
            : {}),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        });
        if (req.method === "HEAD") res.end();
        else
          createReadStream(file, { start, end })
            .on("error", () => res.destroy())
            .pipe(res);
        return;
      }
      if (req.url?.startsWith("/api/words/")) {
        const send = (status, body) => {
          res.writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(body));
        };
        if (!allowRequest(req)) {
          send(403, { error: "Yalnızca yerel uygulama erişebilir." });
          return;
        }
        if (req.url === "/api/words/status" && req.method === "GET") {
          send(200, {
            translationReady: translationReady(),
            instanceId,
            offline: settings.get().offlineMode,
          });
          return;
        }
        if (req.url !== "/api/words/lookup" || req.method !== "POST") {
          send(405, { error: "Desteklenmeyen işlem." });
          return;
        }
        if (!req.headers["content-type"]?.startsWith("application/json")) {
          send(415, { error: "JSON gerekli." });
          return;
        }
        if (activeLookups >= 2) {
          send(429, {
            error: "Sözlük meşgul; mevcut işlem bitince tekrar dene.",
          });
          return;
        }
        activeLookups++;
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 12000) {
              send(413, { error: "Sorgu çok uzun." });
              return;
            }
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (
            !body ||
            typeof body !== "object" ||
            typeof body.word !== "string"
          )
            throw new Error("Kelime gerekli.");
          send(200, await lookup(body));
        } catch (error) {
          send(400, { error: error.message });
        } finally {
          activeLookups--;
        }
        return;
      }
      if (req.url?.startsWith("/api/anki/")) {
        const send = (status, body) => {
          res.writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(body));
        };
        if (!allowRequest(req)) {
          send(403, { error: "Yalnızca yerel uygulama erişebilir." });
          return;
        }
        const route = `${req.method} ${req.url}`;
        if (
          route !== "POST /api/anki/import" &&
          route !== "POST /api/anki/export"
        ) {
          send(405, { error: "Desteklenmeyen işlem." });
          return;
        }
        const limit =
          route === "POST /api/anki/import" ? MAX_APKG_BYTES : 20_000_000;
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit) {
            send(413, { error: "Dosya çok büyük." });
            return;
          }
          chunks.push(chunk);
        }
        try {
          if (route === "POST /api/anki/import") {
            send(200, await apkgToText(Buffer.concat(chunks)));
            return;
          }
          if (!req.headers["content-type"]?.startsWith("application/json"))
            throw new Error("JSON gerekli.");
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (!Array.isArray(body?.words))
            throw new Error("Kelime listesi gerekli.");
          const file = await wordsToApkg(body.words);
          res.writeHead(200, {
            "Content-Type": "application/octet-stream",
            "Content-Length": file.length,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          });
          res.end(file);
        } catch (error) {
          send(400, { error: error.message });
        }
        return;
      }
      if (req.url === "/api/text/level") {
        const send = (status, body) => {
          res.writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(body));
        };
        if (!allowRequest(req)) {
          send(403, { error: "Yalnızca yerel uygulama erişebilir." });
          return;
        }
        if (req.method !== "POST") {
          send(405, { error: "Desteklenmeyen işlem." });
          return;
        }
        if (!req.headers["content-type"]?.startsWith("application/json")) {
          send(415, { error: "JSON gerekli." });
          return;
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 4_000_000) {
            send(413, { error: "Metin çok uzun." });
            return;
          }
          chunks.push(chunk);
        }
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (typeof body?.text !== "string") throw new Error("Metin gerekli.");
          send(200, analyzeText(body.text));
        } catch (error) {
          send(400, { error: error.message });
        }
        return;
      }
      if (req.url?.startsWith("/api/translation/")) {
        const send = (status, body) => {
          res.writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(body));
        };
        if (!allowRequest(req)) {
          send(403, { error: "Yalnızca yerel uygulama erişebilir." });
          return;
        }
        const { pathname, searchParams } = new URL(req.url, "http://localhost");
        const language = searchParams.get("language") ?? "en";
        if (!translates(language)) {
          send(400, { error: "Bu dil için Türkçe çeviri yok." });
          return;
        }
        if (pathname === "/api/translation/status" && req.method === "GET") {
          send(200, await translationInstaller.status(language));
          return;
        }
        if (pathname === "/api/translation/install" && req.method === "POST") {
          if (settings.get().offlineMode) {
            send(409, {
              error:
                "Çevrimdışı mod açık; çeviri kurulumu internetten dosya indirir. Önce çevrimdışı modu kapat.",
            });
            return;
          }
          try {
            void translationInstaller.start(language);
            send(202, await translationInstaller.status(language));
          } catch (error) {
            send(400, { error: error.message });
          }
          return;
        }
        send(405, { error: "Desteklenmeyen işlem." });
        return;
      }
      if (req.url?.startsWith("/api/notebook/snapshots")) {
        const send = (status, body) => {
          res.writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(body));
        };
        if (!allowRequest(req)) {
          send(403, { error: "Yalnızca yerel uygulama erişebilir." });
          return;
        }
        try {
          if (req.url === "/api/notebook/snapshots" && req.method === "GET") {
            send(200, { snapshots: await store.listSnapshots() });
            return;
          }
          if (
            req.url !== "/api/notebook/snapshots/restore" ||
            req.method !== "POST"
          ) {
            send(405, { error: "Desteklenmeyen işlem." });
            return;
          }
          if (!req.headers["content-type"]?.startsWith("application/json")) {
            send(415, { error: "JSON gerekli." });
            return;
          }
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 4000) {
              send(413, { error: "İstek çok uzun." });
              return;
            }
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          send(
            200,
            await store.restoreSnapshot(body?.id, body?.revision ?? null),
          );
        } catch (error) {
          send(error.status ?? 400, { error: error.message });
        }
        return;
      }
      if (req.url === "/api/notebook/revision") {
        const allowed = allowRequest(req);
        const status = !allowed ? 403 : req.method === "GET" ? 200 : 405;
        res.writeHead(status, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        res.end(
          JSON.stringify(
            status === 200
              ? { revision: await store.revision() }
              : { error: "Desteklenmeyen işlem." },
          ),
        );
        return;
      }
      if (req.url === "/api/notebook") {
        if (!allowRequest(req)) {
          res.writeHead(403);
          res.end();
          return;
        }
        const send = (status, body) => {
          res.writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(body));
        };
        try {
          if (req.method === "GET") {
            send(200, await store.read());
            return;
          }
          if (req.method !== "PUT") {
            send(405, { error: "Desteklenmeyen işlem." });
            return;
          }
          if (!req.headers["content-type"]?.startsWith("application/json")) {
            send(415, { error: "JSON gerekli." });
            return;
          }
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 20_000_000) {
              send(413, { error: "Kayıt 20 MB sınırını aşıyor." });
              return;
            }
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          send(
            200,
            await store.save(body.data, body.revision, {
              force: body.keepCopy === true,
            }),
          );
        } catch (error) {
          send(error.status ?? 400, { error: error.message });
        }
        return;
      }
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405);
        res.end();
        return;
      }
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const file = resolve(
        root,
        "." + (pathname === "/" ? "/index.html" : pathname),
      );
      if (!file.startsWith(resolve(root) + sep)) {
        res.writeHead(403);
        res.end();
        return;
      }
      const info = await stat(file);
      if (!info.isFile()) throw new Error("Not a file");
      const content = await readFile(file);
      res.writeHead(200, {
        "Content-Type": types[extname(file)] ?? "application/octet-stream",
        "Content-Length": content.length,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch (error) {
      // A missing file is an ordinary 404; anything else deserves a log line.
      if (error?.code !== "ENOENT" && error?.message !== "Not a file")
        serverLog.add("error", `${req.method} ${route}: ${error?.message}`);
      if (!res.headersSent) res.writeHead(404);
      res.end("Not found");
    }
  });
  server.once("listening", () => autoBackup.start());
  server.on("close", () => {
    autoBackup.stop();
    void backups.close();
    store.close();
    stopTranslation();
  });
  return server;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  let config;
  try {
    config = {
      ...serverConfig(),
      accessToken: accessTokenFromEnv(),
      trustProxy: process.env.ENGLISH_DESK_TRUST_PROXY === "1",
    };
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  const server = createNotebookServer(config);
  const warning = exposureWarning(config.origins, !!config.accessToken);
  if (warning) console.warn("Uyarı: " + warning);
  server.on("error", (error) => {
    console.error(
      error.code === "EADDRINUSE"
        ? `${config.port} portu kullanımda.`
        : error.message,
    );
    process.exitCode = 1;
  });
  let stopping = false;
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      if (stopping) return;
      stopping = true;
      const timer = setTimeout(() => process.exit(1), 20_000);
      timer.unref();
      server.close(() => {
        stopTranslation();
        clearTimeout(timer);
      });
    });
  server.listen(config.port, config.bind, () =>
    console.log(
      `English Desk: ${config.origins[0]}${config.accessToken ? " (parola korumalı)" : ""}`,
    ),
  );
}
