import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  SESSION_SECONDS,
  accessTokenFromEnv,
  createAccessGate,
  exposureWarning,
  issueSession,
  sessionCookieName,
} from "../scripts/access-control.mjs";
import { createNotebookServer } from "../scripts/serve.mjs";
import { createServerLog } from "../scripts/diagnostics.mjs";

const TOKEN = "correct horse battery";
const DAY = 86_400_000;
const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
const cookieOf = (response) =>
  response.headers.getSetCookie()[0]?.split(";")[0] ?? "";

// The gate alone, in front of a handler that just says it was let through.
async function withGate(options, run) {
  const clock = { time: Date.UTC(2026, 0, 1) };
  const gate = createAccessGate({
    token: TOKEN,
    port: 9000,
    now: () => clock.time,
    ...options,
  });
  const server = http.createServer(async (req, res) => {
    if (await gate.handle(req, res)) return;
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("through");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (token, init = {}) =>
    fetch(base + "/api/access/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      redirect: "manual",
      ...init,
    });
  try {
    await run({ base, clock, gate, login });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("the token from the environment must be usable or the server refuses to start", () => {
  assert.equal(accessTokenFromEnv({}), "");
  assert.equal(accessTokenFromEnv({ ENGLISH_DESK_ACCESS_TOKEN: "  " }), "");
  assert.equal(
    accessTokenFromEnv({ ENGLISH_DESK_ACCESS_TOKEN: "  twelve chars  " }),
    "twelve chars",
  );
  for (const bad of ["short", "x".repeat(257)])
    assert.throws(
      () => accessTokenFromEnv({ ENGLISH_DESK_ACCESS_TOKEN: bad }),
      /en az 8/,
    );
});

test("only an app reachable over the network without a password is a warning", () => {
  const lan = ["http://192.168.1.20:8081"];
  const local = ["http://127.0.0.1:8081", "http://localhost:8081"];
  assert.match(exposureWarning(lan, false), /ENGLISH_DESK_ACCESS_TOKEN/);
  assert.match(exposureWarning([...local, ...lan], false), /parola korumasız/);
  assert.equal(exposureWarning(lan, true), "");
  assert.equal(exposureWarning(local, false), "");
  assert.equal(exposureWarning(["http://[::1]:8081"], false), "");
});

test("without a token the gate steps aside completely", async () => {
  await withGate({ token: "" }, async ({ base, gate }) => {
    assert.equal(gate.enabled, false);
    const response = await fetch(base + "/api/notebook");
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "through");
  });
});

test("every request is refused until the person signs in, except the health check", async () => {
  await withGate({}, async ({ base, gate }) => {
    assert.equal(gate.enabled, true);
    assert.equal(gate.cookieName, "english_desk_session_9000");
    // The health check carries no data and stays open for container probes.
    assert.equal((await fetch(base + "/api/health")).status, 200);

    const page = await fetch(base + "/", { headers: { Accept: "text/html" } });
    assert.equal(page.status, 401);
    assert.match(page.headers.get("content-type"), /text\/html/);
    assert.equal(page.headers.get("cache-control"), "no-store");
    assert.match(
      page.headers.get("content-security-policy"),
      /default-src 'none'/,
    );
    assert.equal(page.headers.get("x-frame-options"), "DENY");
    // "no-referrer" would make browsers send "Origin: null" on the form POST.
    assert.equal(page.headers.get("referrer-policy"), "same-origin");
    const html = await page.text();
    assert.match(html, /<form method="post" action="\/api\/access\/login">/);
    assert.match(html, /type="password"/);
    assert.equal(html.includes(TOKEN), false);

    const head = await fetch(base + "/", {
      method: "HEAD",
      headers: { Accept: "text/html" },
    });
    assert.equal(head.status, 401);

    for (const path of ["/api/notebook", "/api/system/settings", "/app.js"]) {
      const response = await fetch(base + path);
      assert.equal(response.status, 401, path);
      assert.match(response.headers.get("content-type"), /application\/json/);
      assert.equal(response.headers.get("x-english-desk-login"), "required");
      assert.deepEqual(await response.json(), {
        error: "Giriş gerekli.",
        login: true,
      });
    }
    const write = await fetch(base + "/api/notebook", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(write.status, 401);
  });
});

test("signing in hands out a signed cookie that opens every route", async () => {
  await withGate({}, async ({ base, login }) => {
    const wrong = await login("wrong token");
    assert.equal(wrong.status, 401);
    assert.deepEqual(await wrong.json(), { error: "Parola yanlış." });
    assert.equal(wrong.headers.getSetCookie().length, 0);

    const right = await login(TOKEN);
    assert.equal(right.status, 200);
    assert.deepEqual(await right.json(), { ok: true });
    const [setCookie] = right.headers.getSetCookie();
    assert.match(setCookie, /^english_desk_session_9000=v1\.\d+\.[\w-]+;/);
    for (const part of [
      "Path=/",
      "HttpOnly",
      "SameSite=Strict",
      `Max-Age=${SESSION_SECONDS}`,
    ])
      assert.ok(setCookie.includes(part), part);
    assert.equal(setCookie.includes("Secure"), false);
    assert.equal(setCookie.includes(TOKEN), false);

    const through = await fetch(base + "/api/notebook", {
      headers: { Cookie: cookieOf(right) },
    });
    assert.equal(through.status, 200);
    assert.equal(await through.text(), "through");
  });
});

test("the browser form works without any script", async () => {
  await withGate({}, async ({ base, login }) => {
    const form = (token) =>
      login(token, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token }).toString(),
      });
    const wrong = await form("not it");
    assert.equal(wrong.status, 401);
    assert.match(wrong.headers.get("content-type"), /text\/html/);
    assert.match(await wrong.text(), /role="alert">Parola yanlış\./);

    const right = await form(TOKEN);
    assert.equal(right.status, 303);
    assert.equal(right.headers.get("location"), "/");
    const cookie = cookieOf(right);
    assert.ok(cookie.startsWith("english_desk_session_9000=v1."));
    assert.equal(
      (
        await fetch(base + "/", {
          headers: { Cookie: cookie, Accept: "text/html" },
        })
      ).status,
      200,
    );
  });
});

test("forged, expired, foreign and malformed cookies are all rejected", async () => {
  await withGate({}, async ({ base, clock }) => {
    const name = sessionCookieName(9000);
    const ask = async (value) =>
      (
        await fetch(base + "/api/notebook", {
          headers: { Cookie: `${name}=${value}` },
        })
      ).status;
    const good = issueSession(TOKEN, clock.time);
    assert.equal(await ask(good), 200);

    const [version, expires, mac] = good.split(".");
    assert.equal(await ask(`${version}.${expires}.${mac.slice(0, -2)}AA`), 401);
    assert.equal(await ask(`${version}.${Number(expires) + 60}.${mac}`), 401);
    assert.equal(await ask(`v2.${expires}.${mac}`), 401);
    assert.equal(await ask(`${good}.extra`), 401);
    assert.equal(await ask(`${version}.${expires}.`), 401);
    assert.equal(await ask(`${version}.abc.${mac}`), 401);
    assert.equal(await ask(""), 401);
    // Signed with another token.
    assert.equal(await ask(issueSession("some other token", clock.time)), 401);
    // Already expired, or too far ahead to ever have been issued here.
    assert.equal(await ask(issueSession(TOKEN, clock.time - 31 * DAY)), 401);
    assert.equal(await ask(issueSession(TOKEN, clock.time + 5 * DAY)), 401);
    // The right value under another port's cookie name does not count.
    assert.equal(
      (
        await fetch(base + "/api/notebook", {
          headers: { Cookie: `${sessionCookieName(9001)}=${good}` },
        })
      ).status,
      401,
    );

    // A session lasts thirty days and then asks again.
    clock.time += 29 * DAY;
    assert.equal(await ask(good), 200);
    clock.time += 2 * DAY;
    assert.equal(await ask(good), 401);
  });
});

test("scripts can use the token as a Bearer header", async () => {
  await withGate({}, async ({ base }) => {
    const ask = async (authorization) =>
      (
        await fetch(base + "/api/notebook", {
          headers: authorization ? { Authorization: authorization } : {},
        })
      ).status;
    assert.equal(await ask(`Bearer ${TOKEN}`), 200);
    assert.equal(await ask(`bearer ${TOKEN}`), 200);
    assert.equal(await ask(`Bearer ${TOKEN}x`), 401);
    assert.equal(await ask("Bearer"), 401);
    assert.equal(await ask(`Basic ${TOKEN}`), 401);
    assert.equal(await ask(""), 401);
  });
});

test("guessing is limited, for the login form and for Bearer headers alike", async () => {
  await withGate(
    { clientLimit: 4, globalLimit: 100 },
    async ({ base, clock, login }) => {
      for (let attempt = 0; attempt < 2; attempt++)
        assert.equal((await login(`wrong ${attempt}`)).status, 401);
      for (let attempt = 0; attempt < 2; attempt++)
        assert.equal(
          (
            await fetch(base + "/api/notebook", {
              headers: { Authorization: `Bearer wrong ${attempt}` },
            })
          ).status,
          401,
        );
      // Four misses in the window: even the right token waits now.
      const blocked = await login(TOKEN);
      assert.equal(blocked.status, 429);
      assert.ok(Number(blocked.headers.get("retry-after")) > 0);
      assert.match((await blocked.json()).error, /Çok fazla hatalı deneme/);
      const bearer = await fetch(base + "/api/notebook", {
        headers: { Authorization: `Bearer ${TOKEN}` },
      });
      assert.equal(bearer.status, 429);
      // The form shows the same message as a page.
      const form = await login(TOKEN, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `token=${TOKEN}`,
      });
      assert.equal(form.status, 429);
      assert.match(await form.text(), /Çok fazla hatalı deneme/);

      // Waiting out the window lifts the block; a success clears the count.
      clock.time += 10 * 60_000 + 1000;
      assert.equal((await login(TOKEN)).status, 200);
      for (let attempt = 0; attempt < 3; attempt++) await login("again wrong");
      assert.equal((await login(TOKEN)).status, 200);
    },
  );
});

test("a flood of guesses from anywhere locks guessing for everyone for a while", async () => {
  await withGate(
    { clientLimit: 100, globalLimit: 5 },
    async ({ clock, login }) => {
      for (let attempt = 0; attempt < 5; attempt++)
        await login(`wrong ${attempt}`);
      assert.equal((await login(TOKEN)).status, 429);
      clock.time += 10 * 60_000 + 1000;
      assert.equal((await login(TOKEN)).status, 200);
    },
  );
});

test("a cookie never needs the limiter: a signed-in person is not locked out", async () => {
  await withGate({ clientLimit: 2 }, async ({ base, login }) => {
    const cookie = cookieOf(await login(TOKEN));
    for (let attempt = 0; attempt < 5; attempt++) await login("nope");
    assert.equal((await login(TOKEN)).status, 429);
    assert.equal(
      (await fetch(base + "/api/notebook", { headers: { Cookie: cookie } }))
        .status,
      200,
    );
  });
});

test("behind a reverse proxy each device has its own login limit", async () => {
  const from = (address) => ({
    headers: { "Content-Type": "application/json", "X-Forwarded-For": address },
  });
  await withGate({ clientLimit: 2, trustProxy: true }, async ({ login }) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      // A client may send the header too; only the proxy's own entry counts.
      const address = `10.0.0.${attempt}, 203.0.113.7`;
      assert.equal((await login("nope", from(address))).status, 401);
    }
    assert.equal((await login(TOKEN, from("203.0.113.7"))).status, 429);
    assert.equal((await login(TOKEN, from("203.0.113.8"))).status, 200);
  });
  // Without a proxy the header is only something the client made up.
  await withGate({ clientLimit: 2 }, async ({ login }) => {
    for (const address of ["203.0.113.1", "203.0.113.2"])
      await login("nope", from(address));
    assert.equal((await login(TOKEN, from("203.0.113.3"))).status, 429);
  });
});

test("login input is bounded and malformed bodies are not counted as guesses", async () => {
  await withGate({ clientLimit: 2 }, async ({ base, login }) => {
    for (const body of ["{not json", "[]", "null"]) {
      const response = await login("", { body });
      assert.equal(response.status, 400, body);
    }
    const huge = await login("", {
      body: JSON.stringify({ token: "x".repeat(5000) }),
    });
    assert.equal(huge.status, 413);
    const long = await login("x".repeat(300));
    assert.equal(long.status, 401);
    assert.equal(
      (await fetch(base + "/api/access/login", { method: "GET" })).status,
      405,
    );
  });
});

test("logout clears the cookie, and requests must come from our own address", async () => {
  await withGate(
    { allowRequest: (req) => req.headers.host?.startsWith("127.0.0.1:") },
    async ({ base, login }) => {
      const out = await fetch(base + "/api/access/logout", { method: "POST" });
      assert.equal(out.status, 200);
      assert.match(
        out.headers.getSetCookie()[0],
        /^english_desk_session_9000=; .*Max-Age=0/,
      );
      assert.equal(
        (await fetch(base + "/api/access/logout", { method: "GET" })).status,
        405,
      );
      // A page that is not served from our address cannot reach any of it.
      // (fetch refuses to forge a Host header, so use a raw request.)
      const port = new URL(base).port;
      const foreign = (path, init = {}) =>
        new Promise((resolve, reject) => {
          const request = http.request(
            {
              host: "127.0.0.1",
              port,
              path,
              method: init.method ?? "GET",
              headers: { Host: "evil.test:9000", ...(init.headers ?? {}) },
            },
            (response) => {
              response.resume();
              response.on("end", () => resolve(response.statusCode));
            },
          );
          request.on("error", reject);
          request.end(init.body);
        });
      assert.equal(await foreign("/api/health"), 200);
      assert.equal(
        await foreign("/api/access/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: TOKEN }),
        }),
        403,
      );
      assert.equal(
        await foreign("/", { headers: { Accept: "text/html" } }),
        403,
      );
      assert.equal(await foreign("/api/notebook"), 403);
      assert.equal((await login(TOKEN)).status, 200);
    },
  );
});

test("the cookie is marked Secure when the app is served over HTTPS", async () => {
  await withGate({ secure: true }, async ({ login }) => {
    const [cookie] = (await login(TOKEN)).headers.getSetCookie();
    assert.match(cookie, /; Secure$/);
  });
});

// The same checks through the whole server, as a browser or script meets them.
async function withServer(options, run) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-access-"));
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const serverLog = createServerLog();
  const server = createNotebookServer({
    directory,
    port,
    origins: [origin],
    serverLog,
    ...options,
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  try {
    await run({ origin, port, serverLog, directory });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
}

test("a protected server hides the notebook, the app and every API until sign-in", async () => {
  await withServer({ accessToken: TOKEN }, async ({ origin, port }) => {
    assert.equal((await fetch(origin + "/api/health")).status, 200);
    const cookieName = sessionCookieName(port);
    for (const [path, method] of [
      ["/api/notebook", "GET"],
      ["/api/notebook/snapshots", "GET"],
      ["/api/words/status", "GET"],
      ["/api/story-audio/abc", "GET"],
      ["/api/backups/preview", "POST"],
      ["/api/anki/export", "POST"],
      ["/api/text/level", "POST"],
      ["/api/translation/status", "GET"],
      ["/api/system/diagnostics", "GET"],
      ["/api/system/settings", "GET"],
    ])
      assert.equal(
        (await fetch(origin + path, { method })).status,
        401,
        `${method} ${path}`,
      );
    const page = await fetch(origin + "/", {
      headers: { Accept: "text/html" },
    });
    assert.equal(page.status, 401);
    assert.match(await page.text(), /Erişim parolası/);

    const login = await fetch(origin + "/api/access/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: TOKEN }),
    });
    assert.equal(login.status, 200);
    const cookie = cookieOf(login);
    assert.ok(cookie.startsWith(cookieName + "="));
    const open = (path, init = {}) =>
      fetch(origin + path, {
        ...init,
        headers: { Cookie: cookie, ...(init.headers ?? {}) },
      });
    assert.equal((await open("/api/words/status")).status, 200);
    const current = await (await open("/api/notebook")).json();
    assert.equal(current.data, null);
    const settings = await (await open("/api/system/settings")).json();
    assert.equal(settings.access.protected, true);
    const report = await (await open("/api/system/diagnostics")).json();
    assert.equal(report.server.accessProtected, true);
    assert.equal(JSON.stringify(report).includes(TOKEN), false);
    // The token as a Bearer header opens the same doors for local tools.
    assert.equal(
      (
        await fetch(origin + "/api/words/status", {
          headers: { Authorization: `Bearer ${TOKEN}` },
        })
      ).status,
      200,
    );
  });
});

test("a server without a token is open, and warns when it is meant for the network", async () => {
  await withServer({}, async ({ origin, serverLog }) => {
    assert.equal((await fetch(origin + "/api/words/status")).status, 200);
    assert.equal(
      serverLog.lines().some((line) => /parola korumasız/.test(line.message)),
      false,
    );
  });
  const lan = new URL("http://192.168.1.20:8081").origin;
  const warned = createServerLog();
  const unprotected = createNotebookServer({
    directory: await mkdtemp(join(tmpdir(), "english-desk-access-lan-")),
    origins: [lan],
    serverLog: warned,
  });
  const protectedServer = createServerLog();
  const guarded = createNotebookServer({
    directory: await mkdtemp(join(tmpdir(), "english-desk-access-lan-")),
    origins: [lan],
    serverLog: protectedServer,
    accessToken: TOKEN,
  });
  try {
    assert.ok(
      warned.lines().some((line) => /parola korumasız/.test(line.message)),
    );
    assert.equal(
      protectedServer
        .lines()
        .some((line) => /parola korumasız/.test(line.message)),
      false,
    );
    // The warning names no address, so it is safe to share in a support report.
    assert.equal(
      warned.lines().some((line) => line.message.includes("192.168")),
      false,
    );
  } finally {
    unprotected.close();
    guarded.close();
  }
});
