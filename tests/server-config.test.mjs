import test from "node:test";
import assert from "node:assert/strict";
import {
  createRequestPolicy,
  serverConfig,
} from "../scripts/server-config.mjs";
test("desktop server defaults remain loopback-only and invalid environment values fail early", () => {
  assert.deepEqual(serverConfig({}), {
    port: 8081,
    bind: "127.0.0.1",
    origins: ["http://127.0.0.1:8081"],
  });
  for (const env of [
    { ENGLISH_DESK_LISTEN_PORT: "0" },
    { ENGLISH_DESK_LISTEN_PORT: "abc" },
    { ENGLISH_DESK_PUBLIC_ORIGINS: "http://example.com/path" },
    { ENGLISH_DESK_PUBLIC_ORIGINS: "http://user:pass@example.com" },
  ])
    assert.throws(() => serverConfig(env));
});
test("Docker allows exact configured hosts and matching browser origins at custom mapped ports", () => {
  const allowed = createRequestPolicy([
    "http://127.0.0.1:8091",
    "http://localhost:8091",
  ]);
  for (const host of ["127.0.0.1:8091", "localhost:8091"]) {
    assert.ok(allowed({ headers: { host } }));
    assert.ok(allowed({ headers: { host, origin: "http://" + host } }));
  }
  for (const headers of [
    { host: "evil.test:8091" },
    { host: "localhost:8081" },
    { host: "localhost:8091", origin: "http://evil.test:8091" },
    { host: "localhost:8091", origin: "http://127.0.0.1:8091" },
    { host: "localhost:8091", origin: "null" },
  ])
    assert.equal(allowed({ headers }), false);
});

test("local tools follow the configured port", async () => {
  const { appAddress } = await import("../scripts/server-config.mjs");
  assert.equal(appAddress({}), "http://127.0.0.1:8081/");
  assert.equal(
    appAddress({ ENGLISH_DESK_LISTEN_PORT: "8095" }),
    "http://127.0.0.1:8095/",
  );
});

test("local tools send the access token only when one is set", async () => {
  const { appFetch } = await import("../scripts/server-config.mjs");
  const real = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    return new Response("{}");
  };
  try {
    await appFetch(
      "http://127.0.0.1:8081/api/notebook",
      { headers: { Range: "bytes=0-1" } },
      {},
    );
    await appFetch(
      "http://127.0.0.1:8081/api/notebook",
      { method: "PUT", headers: { "Content-Type": "application/json" } },
      { ENGLISH_DESK_ACCESS_TOKEN: " secret-token " },
    );
  } finally {
    globalThis.fetch = real;
  }
  assert.deepEqual(seen[0].init, { headers: { Range: "bytes=0-1" } });
  assert.equal(seen[1].init.method, "PUT");
  assert.deepEqual(seen[1].init.headers, {
    "Content-Type": "application/json",
    Authorization: "Bearer secret-token",
  });
});
