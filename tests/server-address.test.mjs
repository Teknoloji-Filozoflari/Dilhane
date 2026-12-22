import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotebookServer } from "../scripts/serve.mjs";
import {
  checkServer,
  isPrivateHost,
  parseServerAddress,
} from "../src/server-address.ts";

test("addresses are completed the way people type them", () => {
  for (const [typed, origin] of [
    ["192.168.1.20", "http://192.168.1.20:8081"],
    [" 192.168.1.20:9000/ ", "http://192.168.1.20:9000"],
    ["evsunucu", "http://evsunucu:8081"],
    ["http://10.0.0.5", "http://10.0.0.5"],
    ["Defter.Ornek.com", "https://defter.ornek.com"],
    ["https://defter.ornek.com:443/giris?x=1", "https://defter.ornek.com"],
    ["https://defter.ornek.com:8443", "https://defter.ornek.com:8443"],
    ["desk.tail1234.ts.net", "http://desk.tail1234.ts.net:8081"],
    ["[fd00::5]:8081", "http://[fd00::5]:8081"],
  ])
    assert.equal(parseServerAddress(typed), origin, typed);
});

test("a public address without encryption is refused, and so is nonsense", () => {
  for (const typed of [
    "http://defter.ornek.com",
    "http://8.8.8.8:8081",
    "http://172.32.0.1",
    "http://192.168.1.20.evil.com",
  ])
    assert.throws(() => parseServerAddress(typed), /şifresiz/, typed);
  for (const typed of [
    "",
    "ftp://10.0.0.1",
    "javascript:alert(1)",
    "http://kisi:parola@10.0.0.1",
    "10.0.0.1:99999",
    "a..b.com",
    "iki kelime",
  ])
    assert.throws(() => parseServerAddress(typed), /anlaşılamadı/, typed);
  assert.equal(isPrivateHost("0x08080808"), false);
  assert.equal(isPrivateHost("[2001:db8::1]"), false);
});

const listen = (server) =>
  new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve(server.address().port)),
  );
test("the check tells a usable server from every common mistake", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-check-"));
  const servers = [];
  t.after(async () => {
    for (const server of servers)
      await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });
  const freePort = async () => {
    const probe = http.createServer();
    const port = await listen(probe);
    await new Promise((resolve) => probe.close(resolve));
    return port;
  };
  await assert.rejects(
    checkServer(`http://127.0.0.1:${await freePort()}`, fetch),
    /ulaşılamadı/,
  );

  for (const accessToken of ["", "uzun bir parola"]) {
    const port = await freePort();
    const origin = `http://127.0.0.1:${port}`;
    const server = createNotebookServer({
      directory: join(directory, String(port)),
      port,
      origins: [origin],
      accessToken,
    });
    servers.push(server);
    await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
    await checkServer(origin, fetch);
    // Reached under a name the server was not told about.
    await assert.rejects(
      checkServer(`http://localhost:${port}`, fetch),
      /ENGLISH_DESK_PUBLIC_ORIGINS/,
    );
  }

  const other = http.createServer((_req, res) => res.end("<h1>Merhaba</h1>"));
  servers.push(other);
  await assert.rejects(
    checkServer(`http://127.0.0.1:${await listen(other)}`, fetch),
    /sunucusu bulunamadı/,
  );
  const silent = http.createServer(() => {});
  servers.push(silent);
  await assert.rejects(
    checkServer(`http://127.0.0.1:${await listen(silent)}`, fetch, 200),
    /ulaşılamadı/,
  );
  silent.closeAllConnections();
});
