'use strict';
/**
 * Deterministic zip writer used for the final packaging. Entry data are stored deflated (or stored
 * when small); local headers get alignment extra fields so file data starts on 4-byte boundaries.
 */
const zlib = require('zlib');

let table = null;
function crc32(buf) {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

/** @param {{name:string,data:Buffer,store?:boolean}[]} entries */
function buildRaw(entries) {
  // fixed timestamp keeps builds reproducible
  const time = u16(0x6000), date = u16(0x5a21); // 2025-01-01 12:00:00
  const local = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const data = e.data;
    const crc = crc32(data);
    const store = e.store === true || (e.store !== false && data.length < 64);
    const body = store ? data : zlib.deflateRawSync(data, { level: 9 });
    const method = store ? 0 : 8;
    const pad = (4 - ((offset + 30 + name.length) % 4)) % 4;
    const extra = pad >= 4 ? Buffer.concat([u16(0xd935), u16(pad - 4), Buffer.alloc(pad - 4)]) : Buffer.alloc(pad);
    // UTF-8 文件名标志（0x800）：安卓解析 APK 的 zip 条目时按这个标志判断名称编码
    const FLAG = 0x0800;
    const lfh = Buffer.concat([u32(0x04034b50), u16(20), u16(FLAG), u16(method), time, date,
      u32(crc), u32(body.length), u32(data.length), u16(name.length), u16(extra.length), name, extra]);
    local.push(lfh, body);
    central.push(Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(FLAG), u16(method), time, date,
      u32(crc), u32(body.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0),
      u32(0), u32(offset), name]));
    offset += lfh.length + body.length;
  }
  const cd = Buffer.concat(central);
  const eocd = Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(cd.length), u32(offset), u16(0)]);
  const out = Buffer.concat([...local, cd, eocd]);
  Object.defineProperty(out, 'cdSize', { value: cd.length });
  Object.defineProperty(out, 'cdOffset', { value: offset });
  return out;
}

/** Builds an archive; the returned buffer also carries the central-directory size as `cdSize`. */
function build(entries) { return buildRaw(entries); }

module.exports = { build };
