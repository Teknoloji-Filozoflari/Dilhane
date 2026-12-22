import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDictionaryService } from "../scripts/dictionary.mjs";
import { createExampleLookup } from "../scripts/word-examples.mjs";

const entry = [
  {
    word: "quiet",
    meanings: [
      {
        partOfSpeech: "adjective",
        definitions: [{ definition: "Not noisy.", example: "A quiet room." }],
      },
    ],
  },
];
// Everything except the network is replaced, so only the offline switch decides.
const local = {
  offline: () => null,
  level: () => ({ level: "A1", levelSource: "test", levelNote: "" }),
  translate: async () => ["Sessiz.", "Sessiz bir oda."],
};
async function inFolder(run) {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-offline-"));
  try {
    await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
const expireEverything = async (directory) => {
  for (const name of await readdir(directory)) {
    const file = join(directory, name);
    const saved = JSON.parse(await readFile(file, "utf8"));
    saved.expires = 1;
    await writeFile(file, JSON.stringify(saved));
  }
};

test("offline mode sends no request and does not blame the connection", async () => {
  await inFolder(async (directory) => {
    let calls = 0;
    const lookup = createDictionaryService({
      ...local,
      directory,
      useWiktionary: true,
      allowNetwork: () => false,
      fetcher: async () => {
        calls++;
        throw new Error("the network must not be used");
      },
    });
    const result = await lookup({ word: "quiet", type: "adjective" });
    assert.equal(calls, 0);
    assert.equal(result.definition, "");
    assert.ok(
      result.warnings.includes(
        "Çevrimdışı mod açık: internet sözlükleri sorgulanmadı.",
      ),
    );
    assert.ok(
      !result.warnings.some((text) =>
        /bağlantısı kurulamadı|zaman aşımı|beklemede/.test(text),
      ),
      result.warnings.join(" | "),
    );
  });
});

test("saved answers keep working offline, even once expired", async () => {
  await inFolder(async (directory) => {
    const online = createDictionaryService({
      ...local,
      directory,
      fetcher: async () => new Response(JSON.stringify(entry)),
    });
    assert.equal(
      (await online({ word: "quiet", type: "adjective" })).definition,
      "Not noisy.",
    );
    await expireEverything(directory);
    let calls = 0;
    const offline = createDictionaryService({
      ...local,
      directory,
      allowNetwork: () => false,
      fetcher: async () => {
        calls++;
        throw new Error("the network must not be used");
      },
    });
    const result = await offline({ word: "quiet", type: "adjective" });
    assert.equal(calls, 0);
    assert.equal(result.definition, "Not noisy.");
    assert.equal(result.meaning, "Sessiz.");
    assert.ok(!result.warnings.some((text) => /Çevrimdışı/.test(text)));
  });
});

test("turning offline mode off again lets lookups reach the network", async () => {
  await inFolder(async (directory) => {
    let allowed = false;
    let calls = 0;
    const lookup = createDictionaryService({
      ...local,
      directory,
      allowNetwork: () => allowed,
      fetcher: async () => {
        calls++;
        return new Response(JSON.stringify(entry));
      },
    });
    assert.equal(
      (await lookup({ word: "quiet", type: "adjective" })).definition,
      "",
    );
    // An offline attempt must not leave the service in a cooling-down state.
    allowed = true;
    const result = await lookup({ word: "quiet", type: "adjective" });
    assert.equal(result.definition, "Not noisy.");
    assert.ok(calls > 0);
  });
});

test("example lookup is offline-aware and remembers nothing from a refusal", async () => {
  await inFolder(async (directory) => {
    let allowed = false;
    let calls = 0;
    const lookup = createExampleLookup({
      offline: () => null,
      cacheDirectory: directory,
      allowNetwork: () => allowed,
      fetcher: async () => {
        calls++;
        return new Response(JSON.stringify(entry));
      },
    });
    const word = { word: "zzyzxq", type: "adjective" };
    assert.equal(await lookup(word), null);
    assert.equal(calls, 0);
    assert.deepEqual(await readdir(directory), []);
    allowed = true;
    assert.equal((await lookup(word)).example, "A quiet room.");
    assert.equal(calls, 1);
    // The saved answer is served while offline again.
    allowed = false;
    assert.equal((await lookup(word)).example, "A quiet room.");
    assert.equal(calls, 1);
  });
});
