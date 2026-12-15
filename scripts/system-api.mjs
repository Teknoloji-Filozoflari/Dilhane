// Small JSON endpoints about the app itself: the support report today, and
// (in later changes) privacy and backup settings. Every route sits behind the
// same Host/Origin check as the notebook API.
import { buildDiagnostics } from "./diagnostics.mjs";

export function createSystemApi({
  directory,
  store,
  log,
  allowRequest,
  host,
  translation,
  serverInfo = () => ({}),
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
      json(res, 404, { error: "İşlem bulunamadı." });
    } catch (error) {
      log?.add("error", `${req.method} ${pathname}: ${error?.message}`);
      json(res, 500, { error: "Rapor hazırlanamadı." });
    }
    return true;
  }
  return { handle };
}
