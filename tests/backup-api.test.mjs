import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotebookServer } from "../scripts/serve.mjs";

const notebook = (stories) => ({
  version: 1,
  stories,
  words: [
    {
      id: "w1",
      word: "quiet",
      meaning: "sessiz",
      type: "adjective",
      synonyms: "",
      antonyms: "",
      example: "",
      translation: "",
      storyId: "",
    },
  ],
  grammar: [],
  storyNotes: [],
  audioTimings: {},
});
const story = {
  id: "s1",
  title: "Parola testi",
  text: "The room is quiet.",
  level: "A1",
  read: false,
  sample: false,
};
const ALL = ["stories", "words", "grammar", "exams"];

async function withServer(run) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-backup-api-"));
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const server = createNotebookServer({ directory, port, origins: [origin] });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  const post = async (path, body) => {
    const response = await fetch(origin + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
  const read = async () => (await fetch(origin + "/api/notebook")).json();
  const write = async (data) => {
    const current = await read();
    const response = await fetch(origin + "/api/notebook", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data, revision: current.revision }),
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  try {
    await run({ origin, post, read, write });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
}
const download = async (origin, result) =>
  Buffer.from(await (await fetch(origin + result.downloadUrl)).arrayBuffer());
const upload = async (origin, bytes, name) => {
  const form = new FormData();
  form.append("backup", new Blob([bytes]), name);
  const response = await fetch(origin + "/api/backups/preview", {
    method: "POST",
    body: form,
  });
  return { status: response.status, body: await response.json() };
};

test("a password-protected backup downloads encrypted, unlocks with the password and restores", async () => {
  await withServer(async ({ origin, post, read, write }) => {
    await write(notebook([story]));
    let { revision } = await read();

    // Weak passwords are refused before any work is done.
    const weak = await post("/api/backups/export", {
      sections: ALL,
      includeAudio: false,
      revision,
      password: "kısa",
    });
    assert.equal(weak.status, 400);
    assert.match(weak.body.error, /en az 8 karakter/);

    const sealed = await post("/api/backups/export", {
      sections: ALL,
      includeAudio: false,
      revision,
      password: "uzun bir parola 42",
    });
    assert.equal(sealed.status, 200);
    assert.match(sealed.body.name, /\.zip\.enc$/);
    const bytes = await download(origin, sealed.body);
    assert.equal(bytes.subarray(0, 4).toString(), "EDBK");
    assert.equal(bytes.includes("Parola testi"), false);

    // A backup without a password is still an ordinary ZIP.
    const plain = await post("/api/backups/export", {
      sections: ALL,
      includeAudio: false,
      revision,
    });
    assert.match(plain.body.name, /\.zip$/);
    assert.equal(
      (await download(origin, plain.body)).subarray(0, 2).toString(),
      "PK",
    );

    // Remove the story, then bring it back from the locked backup.
    await write(notebook([]));
    ({ revision } = await read());
    const locked = await upload(origin, bytes, sealed.body.name);
    assert.equal(locked.status, 200);
    assert.equal(locked.body.locked, true);
    const { token } = locked.body;
    // A locked session cannot be planned or restored yet.
    assert.equal(
      (
        await post("/api/backups/plan", {
          token,
          sections: ["stories"],
          mode: "merge",
          revision,
        })
      ).status,
      400,
    );

    const wrong = await post("/api/backups/unlock", {
      token,
      password: "başka parola 99",
    });
    assert.equal(wrong.status, 400);
    assert.match(wrong.body.error, /Parola yanlış/);

    const opened = await post("/api/backups/unlock", {
      token,
      password: "uzun bir parola 42",
    });
    assert.equal(opened.status, 200);
    assert.equal(opened.body.counts.stories, 1);
    assert.equal(opened.body.counts.words, 1);

    const restored = await post("/api/backups/restore", {
      token,
      sections: ["stories", "words"],
      mode: "merge",
      revision,
    });
    assert.equal(restored.status, 200);
    const after = await read();
    assert.deepEqual(
      after.data.stories.map((s) => s.title),
      ["Parola testi"],
    );
  });
});

test("too many wrong passwords end the unlock session", async () => {
  await withServer(async ({ origin, post, read, write }) => {
    await write(notebook([story]));
    const { revision } = await read();
    const sealed = await post("/api/backups/export", {
      sections: ALL,
      includeAudio: false,
      revision,
      password: "uzun bir parola 42",
    });
    const locked = await upload(
      origin,
      await download(origin, sealed.body),
      sealed.body.name,
    );
    const { token } = locked.body;
    for (let i = 0; i < 5; i++) {
      const attempt = await post("/api/backups/unlock", {
        token,
        password: `yanlış parola ${i}`,
      });
      assert.match(attempt.body.error, /Parola yanlış/);
    }
    const blocked = await post("/api/backups/unlock", {
      token,
      password: "uzun bir parola 42",
    });
    assert.equal(blocked.status, 400);
    assert.match(blocked.body.error, /Çok fazla hatalı deneme/);
    // The session is gone, even for the right password.
    const gone = await post("/api/backups/unlock", {
      token,
      password: "uzun bir parola 42",
    });
    assert.match(gone.body.error, /sona erdi/);
  });
});

test("unlocking a token that is not a locked backup is refused", async () => {
  await withServer(async ({ post }) => {
    const unknown = await post("/api/backups/unlock", {
      token: "00000000-0000-0000-0000-000000000000",
      password: "uzun bir parola 42",
    });
    assert.equal(unknown.status, 400);
    assert.match(unknown.body.error, /sona erdi/);
  });
});
