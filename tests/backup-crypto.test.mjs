import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  checkPassword,
  decryptBackupFile,
  encryptBackupFile,
  isEncryptedBackup,
} from "../scripts/backup-crypto.mjs";

async function workspace() {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-crypto-"));
  const path = (name) => join(directory, name);
  return {
    path,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
}
const PASSWORD = "doğru at pil ataç";

test("a backup survives encryption and decryption byte for byte", async () => {
  const { path, cleanup } = await workspace();
  try {
    for (const size of [0, 1, 16, 65_535, 3_000_000]) {
      const plain = randomBytes(size);
      await writeFile(path("in.zip"), plain);
      await encryptBackupFile(path("in.zip"), path("out.enc"), PASSWORD);
      assert.equal((await stat(path("out.enc"))).size, size + 37 + 16);
      assert.equal(await isEncryptedBackup(path("out.enc")), true);
      await decryptBackupFile(path("out.enc"), path("back.zip"), PASSWORD);
      assert.deepEqual(await readFile(path("back.zip")), plain);
      await rm(path("out.enc"));
      await rm(path("back.zip"));
    }
  } finally {
    await cleanup();
  }
});

test("the file reveals nothing about its content and differs on every run", async () => {
  const { path, cleanup } = await workspace();
  try {
    const marker = "PK-gizli-hikaye-metni-".repeat(200);
    await writeFile(path("in.zip"), marker);
    await encryptBackupFile(path("in.zip"), path("a.enc"), PASSWORD);
    await encryptBackupFile(path("in.zip"), path("b.enc"), PASSWORD);
    const a = await readFile(path("a.enc"));
    assert.equal(a.includes("gizli-hikaye"), false);
    assert.notDeepEqual(a, await readFile(path("b.enc")));
  } finally {
    await cleanup();
  }
});

test("a wrong password and a damaged file are refused and leave no plaintext", async () => {
  const { path, cleanup } = await workspace();
  try {
    await writeFile(path("in.zip"), randomBytes(100_000));
    await encryptBackupFile(path("in.zip"), path("ok.enc"), PASSWORD);
    const good = await readFile(path("ok.enc"));
    const attempts = {
      "wrong password": [good, "yanlış parola 123"],
      "flipped data byte": [
        Buffer.concat([
          good.subarray(0, 5000),
          Buffer.from([good[5000] ^ 1]),
          good.subarray(5001),
        ]),
        PASSWORD,
      ],
      "flipped salt byte (header is authenticated)": [
        Buffer.concat([
          good.subarray(0, 10),
          Buffer.from([good[10] ^ 1]),
          good.subarray(11),
        ]),
        PASSWORD,
      ],
      "flipped tag byte": [
        Buffer.concat([
          good.subarray(0, good.length - 1),
          Buffer.from([good.at(-1) ^ 1]),
        ]),
        PASSWORD,
      ],
      truncated: [good.subarray(0, good.length - 40), PASSWORD],
      "too short": [good.subarray(0, 30), PASSWORD],
    };
    for (const [name, [bytes, password]] of Object.entries(attempts)) {
      await writeFile(path("bad.enc"), bytes);
      await assert.rejects(
        decryptBackupFile(path("bad.enc"), path("plain.zip"), password),
        /Parola yanlış ya da yedek dosyası bozuk/,
        name,
      );
      assert.equal(existsSync(path("plain.zip")), false, name);
    }
    // The untouched file still opens with the right password.
    await decryptBackupFile(path("ok.enc"), path("plain.zip"), PASSWORD);
  } finally {
    await cleanup();
  }
});

test("a header that asks for other key-derivation costs is refused without work", async () => {
  const { path, cleanup } = await workspace();
  try {
    await writeFile(path("in.zip"), "data");
    await encryptBackupFile(path("in.zip"), path("ok.enc"), PASSWORD);
    const crafted = Buffer.from(await readFile(path("ok.enc")));
    crafted[6] = 30; // log2N = 30 would need 128 GiB
    await writeFile(path("crafted.enc"), crafted);
    const started = performance.now();
    await assert.rejects(
      decryptBackupFile(path("crafted.enc"), path("plain.zip"), PASSWORD),
      /Parola yanlış ya da yedek dosyası bozuk/,
    );
    assert.ok(performance.now() - started < 1000);
    // A newer format version says so instead of claiming a bad password.
    const future = Buffer.from(await readFile(path("ok.enc")));
    future[4] = 9;
    await writeFile(path("future.enc"), future);
    await assert.rejects(
      decryptBackupFile(path("future.enc"), path("plain.zip"), PASSWORD),
      /daha yeni bir sürümle/,
    );
  } finally {
    await cleanup();
  }
});

test("ZIP and JSON backups are not mistaken for encrypted ones", async () => {
  const { path, cleanup } = await workspace();
  try {
    await writeFile(path("a.zip"), Buffer.from([0x50, 0x4b, 3, 4, 0]));
    await writeFile(path("b.json"), "{}");
    await writeFile(path("c.bin"), "");
    for (const name of ["a.zip", "b.json", "c.bin"])
      assert.equal(await isEncryptedBackup(path(name)), false, name);
    await assert.rejects(
      decryptBackupFile(path("a.zip"), path("x"), PASSWORD),
      /şifreli bir yedek değil|bozuk/,
    );
  } finally {
    await cleanup();
  }
});

test("passwords are checked and typed variants of the same text match", async () => {
  assert.throws(() => checkPassword("kısa"), /en az 8 karakter/);
  assert.throws(() => checkPassword(undefined), /en az 8 karakter/);
  assert.throws(() => checkPassword("x".repeat(300)), /çok uzun/);
  const composed = "kabuké" + "12345"; // é as one character
  const decomposed = "kabuké" + "12345"; // e + combining accent
  assert.equal(checkPassword(composed), checkPassword(decomposed));
  const { path, cleanup } = await workspace();
  try {
    await writeFile(path("in.zip"), "data");
    await encryptBackupFile(path("in.zip"), path("a.enc"), composed);
    await decryptBackupFile(path("a.enc"), path("out.zip"), decomposed);
    assert.equal((await readFile(path("out.zip"))).toString(), "data");
  } finally {
    await cleanup();
  }
});
