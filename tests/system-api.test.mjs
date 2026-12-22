import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotebookServer } from "../scripts/serve.mjs";

async function withServer(run, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-system-"));
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const server = createNotebookServer({
    directory,
    port,
    origins: [origin],
    ...options,
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  try {
    await run({ origin, directory });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
}

test("the support report downloads as a file, refuses foreign origins and lists recent API errors", async () => {
  await withServer(async ({ origin, directory }) => {
    const restore = await fetch(origin + "/api/notebook/snapshots/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "yok", revision: null }),
    });
    assert.equal(restore.status, 404);

    const response = await fetch(origin + "/api/system/diagnostics");
    assert.equal(response.status, 200);
    assert.match(
      response.headers.get("content-disposition"),
      /^attachment; filename="english-desk-diagnostics-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    const text = await response.text();
    const report = JSON.parse(text);
    assert.equal(report.report, "English Desk diagnostics");
    assert.equal(report.server.loopbackOnly, true);
    assert.equal(report.notebook.readable, true);
    assert.ok(
      report.recentLog.some((line) =>
        line.message.includes("POST /api/notebook/snapshots/restore → 404"),
      ),
      text,
    );
    assert.equal(text.includes(directory), false);

    const foreign = await fetch(origin + "/api/system/diagnostics", {
      headers: { Origin: "http://evil.example" },
    });
    assert.equal(foreign.status, 403);
    const post = await fetch(origin + "/api/system/diagnostics", {
      method: "POST",
    });
    assert.equal(post.status, 405);
    assert.equal((await fetch(origin + "/api/system/nope")).status, 404);
  });
});
