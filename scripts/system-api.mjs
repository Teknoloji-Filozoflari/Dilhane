// Small JSON endpoints about the app itself: the support report, the privacy
// and backup settings, and the "back up now" action. Every route sits behind
// the same Host/Origin check as the notebook API.
import { buildDiagnostics } from "./diagnostics.mjs";
import { checkBackupFolder } from "./auto-backup.mjs";

const problem = (status, message) =>
  Object.assign(new Error(message), { status });
async function readJson(req, limit = 4000) {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    throw problem(415, "JSON gerekli.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw problem(413, "İstek çok uzun.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw problem(400, "Geçersiz JSON.");
  }
}

export function createSystemApi({
  directory,
  store,
  log,
  allowRequest,
  host,
  translation,
  serverInfo = () => ({}),
  settings,
  autoBackup,
  backupRoot = "",
}) {
  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    });
    res.end(JSON.stringify(body));
  };
  async function view() {
    const current = settings.get();
    const info = serverInfo();
    return {
      offlineMode: current.offlineMode,
      offlineLocked: current.locked.offlineMode,
      autoBackup: current.autoBackup,
      autoBackupStatus: await autoBackup.status(),
      backupRoot,
      access: {
        protected: !!info.accessProtected,
        loopbackOnly: !!info.loopbackOnly,
        // The desktop app protects itself with a per-launch secret; there is
        // no password to type and nothing to sign out of.
        desktop: !!process.versions.electron,
      },
    };
  }
  async function handle(req, res) {
    const pathname = new URL(req.url ?? "/", `http://${host}`).pathname;
    if (!pathname.startsWith("/api/system/")) return false;
    if (!allowRequest(req)) {
      json(res, 403, { error: "Yalnızca yerel uygulama erişebilir." });
      return true;
    }
    try {
      if (pathname === "/api/system/diagnostics") {
        if (req.method !== "GET") {
          json(res, 405, { error: "Desteklenmeyen işlem." });
          return true;
        }
        const report = await buildDiagnostics({
          directory,
          store,
          log,
          translation,
          server: serverInfo(),
        });
        const day = report.generatedAt.slice(0, 10);
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="english-desk-diagnostics-${day}.json"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(JSON.stringify(report, null, 2) + "\n");
        return true;
      }
      if (pathname === "/api/system/settings" && settings) {
        if (req.method === "PUT") {
          const patch = await readJson(req);
          const change = patch?.autoBackup;
          // Prove the folder works before saving it, so a typo cannot silently
          // switch the safety net off.
          const next = settings.preview(patch);
          if (
            change &&
            typeof change === "object" &&
            ("folder" in change || change.enabled === true) &&
            next.autoBackup.folder
          )
            await checkBackupFolder(next.autoBackup.folder, {
              root: backupRoot,
            });
          await settings.update(patch);
        } else if (req.method !== "GET") {
          json(res, 405, { error: "Desteklenmeyen işlem." });
          return true;
        }
        json(res, 200, await view());
        return true;
      }
      if (pathname === "/api/system/auto-backup/run" && autoBackup) {
        if (req.method !== "POST") {
          json(res, 405, { error: "Desteklenmeyen işlem." });
          return true;
        }
        const result = await autoBackup.run();
        json(res, 200, { ...result, ...(await view()) });
        return true;
      }
      json(res, 404, { error: "İşlem bulunamadı." });
    } catch (error) {
      if (!error?.status)
        log?.add("error", `${req.method} ${pathname}: ${error?.message}`);
      json(res, error?.status ?? 500, {
        error: error?.status ? error.message : "İşlem tamamlanamadı.",
      });
    }
    return true;
  }
  return { handle };
}
