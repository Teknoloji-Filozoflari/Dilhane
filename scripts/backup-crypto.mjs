// Optional password protection for a backup file.
//
// The ZIP itself is built as usual and then wrapped:
//
//   "EDBK" | version | kdf | log2N | r | p | salt (16) | iv (12) | ciphertext | tag (16)
//
// AES-256-GCM, with a key derived from the password by scrypt. The whole
// header is authenticated, so changing any byte of it, or of the data, makes
// decryption fail. Files are processed as streams: a 2 GB backup never has to
// fit in memory. A wrong password and a damaged file look the same on
// purpose; GCM cannot tell them apart.
import { createReadStream, createWriteStream } from "node:fs";
import { open, rm, writeFile } from "node:fs/promises";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scrypt,
} from "node:crypto";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);
const MAGIC = Buffer.from("EDBK");
const VERSION = 1;
const KDF_SCRYPT = 1;
// Fixed parameters: about 32 MiB and a tenth of a second per attempt. A file
// that asks for anything else is refused instead of obeyed, so a crafted
// header cannot make the server allocate gigabytes.
const LOG2_N = 15;
const R = 8;
const P = 1;
const SALT = 16;
const IV = 12;
const TAG = 16;
const HEADER = 4 + 1 + 1 + 1 + 1 + 1 + SALT + IV;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 256;
export const ENCRYPTED_SUFFIX = ".zip.enc";

export function checkPassword(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH)
    throw Object.assign(
      new Error(`Parola en az ${MIN_PASSWORD_LENGTH} karakter olmalı.`),
      { status: 400 },
    );
  if (password.length > MAX_PASSWORD_LENGTH)
    throw Object.assign(new Error("Parola çok uzun."), { status: 400 });
  // The same visible text must give the same key however it was typed.
  return password.normalize("NFKC");
}
const key = (password, salt) =>
  deriveKey(password, salt, 32, {
    N: 2 ** LOG2_N,
    r: R,
    p: P,
    maxmem: 128 * 2 ** LOG2_N * R + 1024 * 1024,
  });

export async function isEncryptedBackup(file) {
  const handle = await open(file, "r");
  try {
    const head = Buffer.alloc(MAGIC.length);
    const { bytesRead } = await handle.read(head, 0, head.length, 0);
    return bytesRead === head.length && head.equals(MAGIC);
  } finally {
    await handle.close();
  }
}

export async function encryptBackupFile(source, destination, password) {
  const secret = checkPassword(password);
  const salt = randomBytes(SALT);
  const iv = randomBytes(IV);
  const header = Buffer.concat([
    MAGIC,
    Buffer.from([VERSION, KDF_SCRYPT, LOG2_N, R, P]),
    salt,
    iv,
  ]);
  const cipher = createCipheriv("aes-256-gcm", await key(secret, salt), iv);
  cipher.setAAD(header);
  const output = createWriteStream(destination, { flags: "wx" });
  output.write(header);
  const appendTag = new Transform({
    transform: (chunk, _encoding, callback) => callback(null, chunk),
    flush(callback) {
      // The cipher has finished by the time this runs, so the tag is ready.
      callback(null, cipher.getAuthTag());
    },
  });
  try {
    await pipeline(createReadStream(source), cipher, appendTag, output);
  } catch (error) {
    await rm(destination, { force: true });
    throw error;
  }
}

const damaged = () =>
  Object.assign(
    new Error("Parola yanlış ya da yedek dosyası bozuk. Tekrar dene."),
    { status: 400, code: "BAD_PASSWORD" },
  );

export async function decryptBackupFile(source, destination, password) {
  const secret = checkPassword(password);
  const handle = await open(source, "r");
  let header, tag, size;
  try {
    size = (await handle.stat()).size;
    if (size < HEADER + TAG) throw damaged();
    header = Buffer.alloc(HEADER);
    await handle.read(header, 0, HEADER, 0);
    tag = Buffer.alloc(TAG);
    await handle.read(tag, 0, TAG, size - TAG);
  } finally {
    await handle.close();
  }
  if (!header.subarray(0, 4).equals(MAGIC))
    throw Object.assign(new Error("Bu dosya şifreli bir yedek değil."), {
      status: 400,
    });
  const [version, kdf, log2n, r, p] = header.subarray(4, 9);
  if (version !== VERSION || kdf !== KDF_SCRYPT)
    throw Object.assign(
      new Error(
        "Bu yedek daha yeni bir sürümle şifrelenmiş; uygulamayı güncelle.",
      ),
      { status: 400 },
    );
  if (log2n !== LOG2_N || r !== R || p !== P) throw damaged();
  const salt = header.subarray(9, 9 + SALT);
  const iv = header.subarray(9 + SALT, HEADER);
  const decipher = createDecipheriv("aes-256-gcm", await key(secret, salt), iv);
  decipher.setAAD(header);
  decipher.setAuthTag(tag);
  try {
    if (size === HEADER + TAG) {
      // No ciphertext at all: only the tag has to check out.
      decipher.final();
      await writeFile(destination, "", { flag: "wx" });
    } else
      await pipeline(
        createReadStream(source, { start: HEADER, end: size - TAG - 1 }),
        decipher,
        createWriteStream(destination, { flags: "wx" }),
      );
  } catch (error) {
    // Plaintext is written before the tag is checked; never leave it behind.
    await rm(destination, { force: true });
    throw error?.code === "ERR_CRYPTO_INVALID_AUTH_TAG" ||
      /unable to authenticate/i.test(error?.message ?? "")
      ? damaged()
      : error;
  }
}
