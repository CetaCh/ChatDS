// Dump framework attribute ids / enum values / public ids from platform-35.zip.
const fs = require('fs');
const zlib = require('zlib');
function zipRead(wanted) {
  const buf = fs.readFileSync(process.argv[2]);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), cmtLen = buf.readUInt16LE(p + 32);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    if (name === wanted) {
      const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), lho = buf.readUInt32LE(p + 42);
      const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
      const raw = buf.slice(start, start + csize);
      return method === 8 ? zlib.inflateRawSync(raw) : raw;
    }
    p += 46 + nameLen + extraLen + cmtLen;
  }
}
const out = { attrs: {}, android: {} };
const txt = zipRead('data/res/values/attrs.xml').toString('utf8').replace(/<!--[\s\S]*?-->/g, '');
let m; const re = /<attr\s+name="([A-Za-z0-9_]+)"([^>]*?)(\/>|>([\s\S]*?)<\/attr>)/g;
while ((m = re.exec(txt))) {
  const o = out.attrs[m[1]] = out.attrs[m[1]] || { f: {}, e: {}, g: {} };
  const f = /format="([^"]*)"/.exec(m[2]); if (f) for (const x of f[1].split('|')) o.f[x] = 1;
  let e; const er = /<enum\s+name="([^"]+)"\s+value="([^"]+)"/g;
  while ((e = er.exec(m[4] || ''))) o.e[e[1]] = parseInt(e[2], 10);
  const fr = /<flag\s+name="([^"]+)"\s+value="([^"]+)"/g;
  while ((e = fr.exec(m[4] || ''))) o.g[e[1]] = parseInt(e[2], 10);
}
const pub = zipRead('data/res/values/public.xml').toString('utf8');
const pr = /<public\s+type="([^"]+)"\s+name="([^"]+)"\s+id="([^"]+)"/g;
while ((m = pr.exec(pub))) out.android[m[1] + '/' + m[2]] = parseInt(m[3], 16);
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log('attrs', Object.keys(out.attrs).length, 'android ids', Object.keys(out.android).length);
