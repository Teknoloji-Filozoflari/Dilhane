import test from "node:test";
import assert from "node:assert/strict";
import { createSlots, SLOTS } from "../src/notebook-slots.ts";

function device({ files = {}, legacy = async () => null } = {}) {
  const disk = new Map(Object.entries(files));
  const io = {
    read: async (name) => disk.get(name) ?? null,
    write: (name, text) => void disk.set(name, text),
    legacy,
  };
  // Every call is a fresh start of the app on the same disk.
  return { disk, io, open: () => createSlots(io) };
}
const [A, B] = SLOTS;

test("a new device has no notebook, and a saved one is read after a restart", async () => {
  const { open } = device();
  const slots = open();
  assert.equal(await slots.load(), null);
  await slots.save({ words: ["ölçü 😀"] });
  assert.deepEqual(await open().load(), { words: ["ölçü 😀"] });
});

test("a notebook far beyond the old 2 MB limit is kept whole", async () => {
  const { open } = device();
  const big = { text: "çok uzun ".repeat(1_000_000) };
  await open().save(big);
  assert.deepEqual(await open().load(), big);
});

test("the newest save wins and the one before it stays on disk", async () => {
  const { disk, open } = device();
  for (let n = 1; n <= 5; n++) await open().save({ n });
  assert.deepEqual(await open().load(), { n: 5 });
  assert.equal(disk.size, 2);
  assert.ok([...disk.values()].some((text) => text.endsWith('{"n":4}')));
});

test("a save cut off at any point leaves the previous notebook readable", async () => {
  const { disk, io, open } = device();
  await open().save({ n: 1 });
  await open().save({ n: 2 });
  const whole = new Map(disk);
  await open().save({ n: 3 });
  const [name, text] = [...disk].find(([key, v]) => whole.get(key) !== v);
  for (let length = 0; length < text.length; length++) {
    disk.set(name, text.slice(0, length));
    assert.deepEqual(await open().load(), { n: 2 }, `cut at ${length}`);
  }
  // Space that was reserved but never written reads back as zeros.
  disk.set(name, text.slice(0, 5) + "\0".repeat(text.length - 5));
  assert.deepEqual(await createSlots(io).load(), { n: 2 });
});

test("a refused write keeps the notebook and the next save works", async () => {
  const { disk, io } = device();
  let full = false;
  const slots = createSlots({
    ...io,
    write(name, text) {
      if (full) {
        disk.set(name, text.slice(0, 4));
        throw new Error("disk dolu");
      }
      disk.set(name, text);
    },
  });
  await slots.save({ n: 1 });
  await slots.save({ n: 2 });
  full = true;
  await assert.rejects(slots.save({ n: 3 }), /disk dolu/);
  await assert.rejects(slots.save({ n: 3 }), /disk dolu/);
  assert.deepEqual(await createSlots(io).load(), { n: 2 });
  full = false;
  await slots.save({ n: 4 });
  assert.deepEqual(await createSlots(io).load(), { n: 4 });
});

test("the notebook of an earlier version is read until the first save", async () => {
  const legacy = async () => '{"n":"old"}';
  const { disk, open } = device({ legacy });
  assert.deepEqual(await open().load(), { n: "old" });
  assert.equal(disk.size, 0);
  await open().save({ n: "new" });
  assert.deepEqual(await open().load(), { n: "new" });
  // Moving was interrupted: the old notebook is still the only whole one.
  disk.set(A, disk.get(A).slice(0, 6));
  assert.deepEqual(await open().load(), { n: "old" });
});

test("an unreadable earlier notebook is an error, never an empty notebook", async () => {
  const { open } = device({
    legacy: async () => {
      throw new Error("Row too big to fit into CursorWindow");
    },
  });
  await assert.rejects(open().load(), /Row too big/);
  // Restoring a backup is the way out.
  const slots = open();
  await assert.rejects(slots.load());
  await slots.save({ n: 1 });
  assert.deepEqual(await open().load(), { n: 1 });
});

test("two damaged copies are an error, not the outdated earlier notebook", async () => {
  const { open } = device({
    files: { [A]: "bozuk", [B]: "" },
    legacy: async () => '{"n":"old"}',
  });
  await assert.rejects(open().load(), /okunamıyor/);
  await open().save({ n: 1 });
  assert.deepEqual(await open().load(), { n: 1 });
});

test("a copy that cannot be read at all stops loading and saving", async () => {
  const { io } = device();
  const slots = createSlots({
    ...io,
    read: async () => {
      throw new Error("izin yok");
    },
  });
  await assert.rejects(slots.load(), /izin yok/);
  await assert.rejects(slots.save({ n: 1 }), /izin yok/);
});
