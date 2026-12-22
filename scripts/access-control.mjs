// Optional password protection. When ENGLISH_DESK_ACCESS_TOKEN is set, every
// request except /api/health must carry either that token (Authorization:
// Bearer, for scripts) or the signed session cookie the login form hands out.
// Nothing about the notebook is reachable before that, not even the app's own
// pages. Without a token the app behaves exactly as before.
//
// The session cookie is "v1.<expiry>.<HMAC>". The HMAC key is derived from the
// token, so sessions survive a restart and stop working the moment the token
// changes; the token itself never leaves the server and is compared only
// through SHA-256 digests in constant time.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const MIN_TOKEN_LENGTH = 8;
export const MAX_TOKEN_LENGTH = 256;
export const SESSION_SECONDS = 30 * 86_400;
export const LOGIN_HEADER = "X-English-Desk-Login";

// Reads ENGLISH_DESK_ACCESS_TOKEN. A token that is set but unusable stops the
// server instead of silently leaving the notebook open.
export function accessTokenFromEnv(env = process.env) {
  const token = String(env.ENGLISH_DESK_ACCESS_TOKEN ?? "").trim();
  if (
    token &&
    (token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH)
  )
    throw new Error(
      `ENGLISH_DESK_ACCESS_TOKEN en az ${MIN_TOKEN_LENGTH}, en çok ${MAX_TOKEN_LENGTH} karakter olmalı.`,
    );
  return token;
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);
export const isLoopbackOrigin = (origin) =>
  LOOPBACK.has(new URL(origin).hostname);

// A notice for the one risky combination: the app is meant to be reached over
// the network (its public address is not loopback) yet has no password.
export function exposureWarning(origins, protectedByToken) {
  if (protectedByToken || origins.every(isLoopbackOrigin)) return "";
  return "Uygulama yerel ağ adresiyle erişime açık ve parola korumasız; ağdaki herkes defterine erişebilir. ENGLISH_DESK_ACCESS_TOKEN ile bir erişim parolası ayarla.";
}

const digest = (value) => createHash("sha256").update(value).digest();
const sessionKey = (token) =>
  createHmac("sha256", "english-desk/session/v1").update(token).digest();
const sign = (token, expires) =>
  createHmac("sha256", sessionKey(token))
    .update(`v1.${expires}`)
    .digest("base64url");

// Cookies are scoped by host, not port, so two copies of the app on one
// machine would overwrite each other's cookie without the port in the name.
export const sessionCookieName = (port) => `english_desk_session_${port}`;

export function issueSession(token, now = Date.now()) {
  const expires = Math.floor(now / 1000) + SESSION_SECONDS;
  return `v1.${expires}.${sign(token, expires)}`;
}

function sessionValid(token, value, now) {
  const [version, expires, mac, ...extra] = String(value).split(".");
  if (
    version !== "v1" ||
    extra.length ||
    !/^\d{1,12}$/.test(expires ?? "") ||
    !mac
  )
    return false;
  const seconds = Number(expires);
  const current = Math.floor(now / 1000);
  // Expired, or further ahead than this server would ever issue.
  if (seconds <= current || seconds > current + SESSION_SECONDS + 60)
    return false;
  const expected = Buffer.from(sign(token, expires));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function cookieValue(header, name) {
  for (const part of String(header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name)
      return part.slice(index + 1).trim();
  }
  return "";
}

const escape = (text) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function loginPage(message = "") {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>English Desk · Giriş</title>
<style>
  :root { color-scheme: light dark; --ink:#252B35; --muted:#686D74; --line:#E2DED6; --bg:#F5F2EC; --surface:#FFFEFA; --accent:#A84427; --danger:#A52A36; }
  @media (prefers-color-scheme: dark) { :root { --ink:#E7E3DB; --muted:#A4A8AE; --line:#3A3F47; --bg:#16191E; --surface:#21252C; --accent:#D2704C; --danger:#F08A93; } }
  * { box-sizing: border-box; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; padding:20px; background:var(--bg); color:var(--ink); font:16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { width:100%; max-width:380px; padding:28px; border:1px solid var(--line); border-radius:14px; background:var(--surface); }
  h1 { margin:0 0 4px; font-size:26px; letter-spacing:-.5px; }
  p { margin:0 0 18px; color:var(--muted); }
  label { display:block; margin-bottom:6px; font-weight:600; }
  input { width:100%; padding:12px; border:1px solid var(--line); border-radius:9px; background:var(--bg); color:var(--ink); font:inherit; }
  input:focus { outline:2px solid var(--accent); outline-offset:1px; }
  button { width:100%; margin-top:14px; padding:12px; border:0; border-radius:9px; background:var(--accent); color:#fff; font:inherit; font-weight:600; cursor:pointer; }
  .error { margin:14px 0 0; color:var(--danger); }
</style>
</head>
<body>
<main>
  <h1>English Desk</h1>
  <p>Bu defter parolayla korunuyor.</p>
  <form method="post" action="/api/access/login">
    <label for="token">Erişim parolası</label>
    <input id="token" name="token" type="password" autocomplete="current-password" required autofocus maxlength="${MAX_TOKEN_LENGTH}">
    <button type="submit">Giriş yap</button>
    ${message ? `<p class="error" role="alert">${escape(message)}</p>` : ""}
  </form>
</main>
</body>
</html>
`;
}

async function readBody(req, limit = 2048) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit)
      throw Object.assign(new Error("İstek çok uzun."), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function createAccessGate({
  token = "",
  port = 80,
  secure = false,
  allowRequest = () => true,
  trustProxy = false,
  now = Date.now,
  windowMs = 10 * 60_000,
  clientLimit = 8,
  globalLimit = 40,
} = {}) {
  const enabled = token !== "";
  const cookieName = sessionCookieName(port);
  const tokenDigest = enabled ? digest(token) : null;
  const failures = new Map(); // client address -> failure times
  let allFailures = [];

  // Behind a reverse proxy every request comes from the proxy, so one person's
  // wrong guesses would lock everybody out. The proxy adds the address it saw
  // at the end; anything before that was written by the client.
  function clientAddress(req) {
    const forwarded = trustProxy
      ? String(req.headers["x-forwarded-for"] ?? "")
          .split(",")
          .at(-1)
          .trim()
      : "";
    return (forwarded || req.socket?.remoteAddress) ?? "unknown";
  }
  const recent = (times) => times.filter((time) => now() - time < windowMs);
  function waitSeconds(client) {
    const mine = recent(failures.get(client) ?? []);
    allFailures = recent(allFailures);
    const blocking = [
      mine.length >= clientLimit ? mine[0] : null,
      allFailures.length >= globalLimit ? allFailures[0] : null,
    ].filter((time) => time !== null);
    return blocking.length
      ? Math.max(
          1,
          Math.ceil((Math.max(...blocking) + windowMs - now()) / 1000),
        )
      : 0;
  }
  function recordFailure(client) {
    failures.set(client, [...recent(failures.get(client) ?? []), now()]);
    allFailures.push(now());
    // Bounded memory, whatever addresses connect.
    if (failures.size > 1000) failures.delete(failures.keys().next().value);
  }
  const cookie = (value, maxAge) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
  const send = (res, status, type, body, headers = {}) => {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      // same-origin, not no-referrer: with no-referrer browsers send "Origin: null"
      // on the form POST, which the Origin check rightly refuses.
      "Referrer-Policy": "same-origin",
      ...headers,
    });
    res.end(body);
  };
  const json = (res, status, body, headers) =>
    send(
      res,
      status,
      "application/json; charset=utf-8",
      JSON.stringify(body),
      headers,
    );
  const page = (res, status, message, headers = {}) =>
    send(res, status, "text/html; charset=utf-8", loginPage(message), {
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      ...headers,
    });

  // "ok", "none" (no credentials at all), "bad" (wrong credentials) or a
  // number of seconds to wait. Only attempts to guess the token are counted
  // and limited: a login, or a wrong Bearer header. A cookie cannot be guessed.
  function check(req) {
    const header = String(req.headers.authorization ?? "");
    if (/^Bearer /i.test(header)) {
      const client = clientAddress(req);
      const wait = waitSeconds(client);
      if (wait) return wait;
      if (timingSafeEqual(digest(header.slice(7).trim()), tokenDigest))
        return "ok";
      recordFailure(client);
      return "bad";
    }
    const value = cookieValue(req.headers.cookie, cookieName);
    return value && sessionValid(token, value, now()) ? "ok" : "none";
  }

  async function login(req, res) {
    if (req.method !== "POST") {
      json(res, 405, { error: "Desteklenmeyen işlem." });
      return;
    }
    const form = String(req.headers["content-type"] ?? "").startsWith(
      "application/x-www-form-urlencoded",
    );
    const reply = (status, message, headers = {}) =>
      form
        ? page(res, status, message, headers)
        : json(res, status, { error: message }, headers);
    const client = clientAddress(req);
    const wait = waitSeconds(client);
    if (wait) {
      reply(429, "Çok fazla hatalı deneme. Biraz bekleyip tekrar dene.", {
        "Retry-After": String(wait),
      });
      return;
    }
    let candidate;
    try {
      const raw = await readBody(req);
      candidate = form
        ? new URLSearchParams(raw).get("token")
        : JSON.parse(raw)?.token;
    } catch (error) {
      reply(error?.status ?? 400, "Giriş isteği okunamadı.");
      return;
    }
    // No token at all is a malformed request, not a guess at the token.
    if (typeof candidate !== "string") {
      reply(400, "Giriş isteği okunamadı.");
      return;
    }
    if (
      candidate.length <= MAX_TOKEN_LENGTH &&
      timingSafeEqual(digest(candidate), tokenDigest)
    ) {
      failures.delete(client);
      const headers = {
        "Set-Cookie": cookie(issueSession(token, now()), SESSION_SECONDS),
      };
      if (form)
        send(res, 303, "text/plain; charset=utf-8", "", {
          ...headers,
          Location: "/",
        });
      else json(res, 200, { ok: true }, headers);
      return;
    }
    recordFailure(client);
    reply(401, "Parola yanlış.");
  }

  // Returns true when the request has been answered here.
  async function handle(req, res) {
    if (!enabled) return false;
    const pathname = new URL(req.url ?? "/", "http://gate.invalid").pathname;
    if (pathname === "/api/health") return false;
    if (!allowRequest(req)) {
      json(res, 403, { error: "Yalnızca yerel uygulama erişebilir." });
      return true;
    }
    if (pathname === "/api/access/login") {
      await login(req, res);
      return true;
    }
    if (pathname === "/api/access/logout") {
      if (req.method !== "POST")
        json(res, 405, { error: "Desteklenmeyen işlem." });
      else json(res, 200, { ok: true }, { "Set-Cookie": cookie("", 0) });
      return true;
    }
    const verdict = check(req);
    if (verdict === "ok") return false;
    if (typeof verdict === "number") {
      json(
        res,
        429,
        { error: "Çok fazla hatalı deneme. Biraz bekleyip tekrar dene." },
        { "Retry-After": String(verdict) },
      );
      return true;
    }
    const wantsPage =
      ["GET", "HEAD"].includes(req.method) &&
      !pathname.startsWith("/api/") &&
      String(req.headers.accept ?? "").includes("text/html");
    if (wantsPage) {
      if (req.method === "HEAD") {
        res.writeHead(401, { "Cache-Control": "no-store" });
        res.end();
      } else page(res, 401, "");
    } else
      json(
        res,
        401,
        { error: "Giriş gerekli.", login: true },
        { [LOGIN_HEADER]: "required" },
      );
    return true;
  }

  return { enabled, cookieName, handle };
}
