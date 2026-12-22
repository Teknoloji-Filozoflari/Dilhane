// Builds ZIP files byte by byte, so tests can describe archives that normal
// ZIP writers refuse to produce: unsafe names, symbolic links, lying sizes,
// encrypted entries or enormous entry counts.
import { deflateRawSync } from "node:zlib";
import crc32 from "crc-32";

const u16 = (value) => {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(value);
  return b;
};
const u32 = (value) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(value >>> 0);
  return b;
};

// entry: { name, data = Buffer, deflate = false, flags = 0, attributes = 0,
//          declaredSize, declaredCompressedSize, crc }
export function rawZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const data = entry.data ?? Buffer.alloc(0);
    const stored = entry.deflate ? deflateRawSync(data) : data;
    const crc = entry.crc ?? crc32.buf(data) >>> 0;
    const size = entry.declaredSize ?? data.length;
    const packed = entry.declaredCompressedSize ?? stored.length;
    const method = entry.deflate ? 8 : 0;
    const flags = entry.flags ?? 0;
    const fixed = [
      u16(20),
      u16(flags),
      u16(method),
      u16(0),
      u16(0x21),
      u32(crc),
      u32(packed),
      u32(size),
      u16(name.length),
      u16(0),
    ];
    const local = Buffer.concat([u32(0x04034b50), ...fixed, name, stored]);
    centrals.push(
      Buffer.concat([
        u32(0x02014b50),
        u16((3 << 8) | 20),
        ...fixed,
        u16(0),
        u16(0),
        u16(0),
        u32(entry.attributes ?? 0),
        u32(offset),
        name,
      ]),
    );
    locals.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(centrals);
  return Buffer.concat([
    ...locals,
    directory,
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(directory.length),
    u32(offset),
    u16(0),
  ]);
}

// A Unix symbolic link: file type bits 0o120000 in the high half of the
// external attributes.
export const SYMLINK = (0o120777 << 16) >>> 0;
