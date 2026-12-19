'use strict';
/**
 * Minimal resource compiler: values (strings/colors/styles/bools/integers) -> resources.arsc,
 * binary XML for manifest / layouts / xml resources, plus the R id table for javac stubs.
 *
 * Attribute ids and enum/flag values are read from the platform's own
 * data/res/values/attrs.xml (inside platform-35.zip), so manifest, layouts and styles stay in
 * sync with the framework without hand-kept tables.
 */
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

// ---------------------------------------------------------------- utils
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
const pad4 = (b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);
const xmlDecode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const xmlEncode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ANDROID_NS = 'http://schemas.android.com/apk/res/android';

// Platform styles referenced from the manifest: ids from android.R.style inside android.jar, the
// ones our manifest uses or that other apps commonly reference.
const PLATFORM_STYLE_IDS = {
  'Theme.Material.Light.NoActionBar': 0x01030241,
  'Theme.Material.NoActionBar': 0x0103022e,
  'Theme.Material.Light': 0x01030237,
  'Theme.Material': 0x01030224,
  'Theme.DeviceDefault.Light.NoActionBar': 0x0103012c,
};
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';
const TYPE_REF = 0x01, TYPE_ATTR = 0x02, TYPE_STRING = 0x03, TYPE_FLOAT = 0x04, TYPE_DIM = 0x05,
  TYPE_FRACTION = 0x06, TYPE_INT_DEC = 0x10, TYPE_INT_HEX = 0x11, TYPE_INT_BOOL = 0x12, TYPE_INT_COLOR = 0x1c;
const NO_ENTRY = 0xffffffff;
const UNIT = { px: 0, dp: 1, dip: 1, sp: 2, pt: 3, in: 4, mm: 5 };

// ---------------------------------------------------------------- framework attribute table
function zipRead(archive, wanted) {
  const buf = archive;
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('not a zip');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const cmtLen = buf.readUInt16LE(p + 32);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    if (name === wanted) {
      const method = buf.readUInt16LE(p + 10);
      const csize = buf.readUInt32LE(p + 20);
      const lho = buf.readUInt32LE(p + 42);
      const lNameLen = buf.readUInt16LE(lho + 26);
      const lExtra = buf.readUInt16LE(lho + 28);
      const start = lho + 30 + lNameLen + lExtra;
      const raw = buf.slice(start, start + csize);
      return method === 8 ? zlib.inflateRawSync(raw) : raw;
    }
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return null;
}

function loadAndroidR() {
  const jar = path.join(__dirname, 'sdk/android.jar'); // R constants come from the platform jar
  const buf = fs.readFileSync(jar);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const ids = new Map();
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), cmtLen = buf.readUInt16LE(p + 32);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    const m = /^android\/R\$([a-z_]+)\.class$/.exec(name);
    if (m && /^(attr|color|style|id|drawable|mipmap|string|dimen|bool|integer|layout|xml|array)$/.test(m[1])) {
      const type = m[1];
      const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), lho = buf.readUInt32LE(p + 42);
      if (csize === 0) { p += 46 + nameLen + extraLen + cmtLen; continue; }
      const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
      const raw = buf.slice(start, start + csize);
      const cls = method === 8 ? zlib.inflateRawSync(raw) : raw;
      const nConst = cls.readUInt16BE(8);
      const utf8 = new Array(nConst + 1);
      const ints = new Array(nConst + 1);
      let q = 10;
      let k = 1;
      for (; k < nConst; k++) {
        const tag = cls[q];
        let size;
        if (tag === 1) {
          const len = cls.readUInt16BE(q + 1);
          utf8[k] = cls.slice(q + 3, q + 3 + len).toString('utf8');
          size = 3 + len;
        } else if (tag === 3) {
          ints[k] = cls.readInt32BE(q + 1);
          size = 5;
        } else if (tag === 5 || tag === 6) {
          size = 9; k++;
        } else if (tag === 7 || tag === 8 || tag === 16 || tag === 19 || tag === 20) {
          size = 3;
        } else if (tag === 15) {
          size = 3;
        } else if (tag === 9 || tag === 10 || tag === 11 || tag === 12 || tag === 17 || tag === 18) {
          size = 5;
        } else {
          throw new Error('bad constant tag ' + tag + ' at ' + q + ' in ' + name);
        }
        q += size;
      }
      void k;
      // fields: name_index, descriptor_index, attribute_count, attributes[]
      const ccount = cls.readUInt16BE(q + 8);
      let f = q + 10;
      for (let k = 0; k < ccount; k++) {
        const nm = utf8[cls.readUInt16BE(f + 2)];
        const ac = cls.readUInt16BE(f + 6);
        f += 8;
        for (let j = 0; j < ac; j++) {
          const an = utf8[cls.readUInt16BE(f)];
          const alen = cls.readUInt32BE(f + 2);
          if (an === 'ConstantValue') {
            const v = ints[cls.readUInt16BE(f + 6)];
            if (v != null) ids.set(type + '/' + nm, v >>> 0);
          }
          f += 6 + alen;
        }
      }
    }
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return ids;
}

function loadFramework(zipPath) {
  const buf = fs.readFileSync(zipPath);
  const txt = zipRead(buf, 'android-35/data/res/values/attrs.xml').toString('utf8').replace(/<!--[\s\S]*?-->/g, '');
  // Attribute / framework ids come from android.R inside android.jar, which carries the public ids.
  const ids = loadAndroidR();
  const attrs = new Map();
  const attrRe = /<attr\s+name="([A-Za-z0-9_]+)"([^>]*?)(\/>|>([\s\S]*?)<\/attr>)/g;
  let m;
  while ((m = attrRe.exec(txt))) {
    const name = m[1];
    let vs = attrs.get(name);
    if (!vs) { vs = { formats: new Set(), enums: new Map(), flags: new Map() }; attrs.set(name, vs); }
    const f = /format="([^"]*)"/.exec(m[2]);
    if (f) f[1].split('|').forEach((x) => vs.formats.add(x.trim()));
    let em;
    const enumRe = /<enum\s+name="([^"]+)"\s+value="([^"]+)"/g;
    while ((em = enumRe.exec(m[4] || ''))) vs.enums.set(em[1], parseInt(em[2], 10) >>> 0);
    const flagRe = /<flag\s+name="([^"]+)"\s+value="([^"]+)"/g;
    while ((em = flagRe.exec(m[4] || ''))) vs.flags.set(em[1], parseInt(em[2], 10) >>> 0);
  }
  // our own format/flags table wins: the private attrs.xml from the platform zip often lists
  // these attributes without any format string
  for (const [name, spec] of Object.entries(EXTRA_ATTRS)) {
    attrs.set(name, { formats: new Set(spec.formats), enums: new Map(Object.entries(spec.enums || {})),
      flags: new Map(Object.entries(spec.flags || {})) });
    continue;
    attrs.set(name, { formats: new Set(spec.formats), enums: new Map(Object.entries(spec.enums || {})),
      flags: new Map(Object.entries(spec.flags || {})) });
  }
  // attribute resource ids, e.g. attr/enableOnBackInvokedCallback
  for (const [k, v] of ids) if (k.startsWith('attr/')) {
    const a = attrs.get(k.slice(5));
    if (a) a.id = v;
  }
  return { attrs, androidIds: ids };
}

// ---------------------------------------------------------------- generic XML parser
function parseXml(src) {
  src = String(src).replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, c) => xmlEncode(c));
  const root = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  let i = 0;
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { stack[stack.length - 1].text += src.slice(i); break; }
    stack[stack.length - 1].text += src.slice(i, lt);
    const gt = src.indexOf('>', lt);
    const tag = src.slice(lt + 1, gt);
    if (tag.startsWith('/')) { if (stack.length > 1) stack.pop(); i = gt + 1; continue; }
    const selfClose = tag.endsWith('/');
    const body = selfClose ? tag.slice(0, -1) : tag;
    const nameM = /^([A-Za-z0-9_:.\-]+)/.exec(body);
    const el = { name: nameM[1], attrs: {}, children: [], text: '' };
    const attrRe = /([A-Za-z0-9_:.\-]+)\s*=\s*"([^"]*)"/g;
    let a;
    while ((a = attrRe.exec(body.slice(nameM[1].length)))) el.attrs[a[1]] = xmlDecode(a[2]);
    stack[stack.length - 1].children.push(el);
    if (!selfClose) stack.push(el);
    i = gt + 1;
  }
  return root.children[0];
}

// ---------------------------------------------------------------- typed values
function colorVal(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
  if (h.length === 6) h = 'ff' + h;
  return parseInt(h, 16) >>> 0;
}

/** ctx: { attrs (Map name->spec), androidIds (Map type/name->id), refs (Map type/name->id) } */
function typedValue(raw, ctx, attrName) {
  raw = String(raw).trim();
  const spec = attrName ? ctx.attrs.get(attrName) : null;
  if (raw.startsWith('@')) {
    // @android:style/Theme.Material.Light.NoActionBar and friends carry dots in the name
    let m = /^@(android:)?([a-z]+)\/([A-Za-z0-9_.]+)$/.exec(raw);
    if (m) {
      const isFramework = !!m[1];
      // framework refs live in refs as "android:type/name" (styles come from android.jar's R)
      let id = isFramework ? ctx.refs.get('android:' + m[2] + '/' + m[3]) : ctx.refs.get(m[2] + '/' + m[3]);
      // @drawable 与 @mipmap 指向同一批文件：任何一个类型下找不到就按名字再找一次
      if (id == null && !isFramework) {
        for (const t of ['drawable', 'mipmap', 'xml', 'layout', 'color', 'string', 'style']) {
          const alt = ctx.refs.get(t + '/' + m[3]);
          if (alt != null) { id = alt; break; }
        }
      }
      if (id == null && isFramework && m[2] === 'style') id = PLATFORM_STYLE_IDS[m[3]];
      if (id == null) {
        if (m[2] === 'color' && m[3] === 'transparent') return { type: TYPE_INT_COLOR, data: 0 };
        throw new Error('unresolved reference ' + raw);
      }
      return { type: TYPE_REF, data: id >>> 0 };
    }
    m = /^\?(\*)?(android:)?([A-Za-z0-9_.]+)$/.exec(raw);
    if (m) {
      const id = m[2] ? ctx.androidIds.get('attr/' + m[3]) : (ctx.attrs.get(m[3]) || {}).id;
      if (id == null) throw new Error('unknown attribute ' + raw);
      return { type: TYPE_ATTR, data: id };
    }
    throw new Error('cannot parse ' + raw);
  }
  if (/^#[0-9a-fA-F]{3,8}$/.test(raw)) return { type: TYPE_INT_COLOR, data: colorVal(raw) };
  if (raw === 'true' || raw === 'false') return { type: TYPE_INT_BOOL, data: raw === 'true' ? 0xffffffff : 0 };
  const dm = /^(-?\d+(?:\.\d+)?)(px|dp|dip|sp|pt|in|mm)$/.exec(raw);
  if (dm) {
    // Res_value 的 COMPLEX 格式：高位 24 位是 8.8 定点数值，低 8 位是单位。
    // 原来写成「单位<<8 | 数值低8位」会把 108dp 压成 0（只剩低字节），安卓解析成 0 → 图标报 height>0。
    const f = Math.round(parseFloat(dm[1]) * 256) & 0xffffff;
    return { type: TYPE_DIM, data: (((f << 8) | UNIT[dm[2]]) >>> 0) };
  }
  const fm = /^(-?\d+(?:\.\d+)?)%(p)?$/.exec(raw);
  if (fm) {
    // 与维度同理：高 24 位是 8.16 定点数值，低 8 位是 %/。
    const f = Math.round(Math.abs(parseFloat(fm[1])) * 65536) & 0xffffff;
    return { type: TYPE_FRACTION, data: (((f << 8) | (fm[2] ? 1 : 0)) >>> 0) };

  }
  // For attributes that accept several types (configChanges: flags|integer, windowSoftInputMode:
  // enum|flags, ...) enums/flags must win over the plain integer path.
  if (spec && (!spec.formats.has('string') || spec.formats.has('reference') || spec.formats.has('enum') || spec.formats.has('flags'))) {
    if (spec.enums.has(raw)) return { type: TYPE_INT_DEC, data: spec.enums.get(raw) };
    // enums are TYPE_INT_DEC; only attributes that are pure flags (or known bit sets) use hex
    // flags come as a single name, a "a|b" list, or - when the page lists no table - an integer
    if (raw.indexOf('|') !== -1) {
      const names = raw.split('|').map((x) => x.trim());
      if (names.every((n) => spec.flags.has(n))) {
        let acc = 0;
        for (const n of names) acc |= spec.flags.get(n);
        return { type: TYPE_INT_HEX, data: acc >>> 0 };
      }
    }
    if (spec.flags.has(raw) && (!spec.enums.has(raw) || spec.formats.has('flags'))) {
      return { type: spec.formats.has('flags') && !spec.enums.has(raw) ? TYPE_INT_HEX : TYPE_INT_DEC,
        data: spec.flags.get(raw) };
    }
    if (/^-?\d+$/.test(raw)) {
      const n = parseInt(raw, 10);
      return spec.formats.has('hex') ? { type: TYPE_INT_HEX, data: n >>> 0 } : { type: TYPE_INT_DEC, data: n >>> 0 };
    }
    if (/^-?\d+\.\d+$/.test(raw) && spec.formats.has('float')) {
      const b = Buffer.alloc(4); b.writeFloatLE(parseFloat(raw)); return { type: TYPE_FLOAT, data: b.readUInt32LE(0) };
    }
  }
  return { type: TYPE_STRING, data: raw };
}

// ---------------------------------------------------------------- string pool
function stringPool(list, utf8) {
  if (typeof utf8 !== 'boolean') utf8 = true;
  const enc = [];
  let off = 0;
  const offsets = [];
  for (const s of list) {
    offsets.push(off);
    let chunk;
    if (utf8) {
      const b = Buffer.from(s, 'utf8');
      // 长度不是字节数，而是 UTF-16 代码单元数（多字节字符按 1 计），与安卓 nativeGetString 一致
      const n = s.length;
      const len = n < 0x80 ? Buffer.from([n]) : Buffer.from([(n >> 8) | 0x80, n & 0xff]);
      // 空字符串必须占 4 字节（长度 0 + 结束符 0 + 2 字节填充）。只写 3 个 0 会让下一个串的
      // 偏移落在半截上：安卓 StringBlock.nativeGetString 读到上一条的字符串块里，
      // 在 Validator/XML 解析时抛 IndexOutOfBoundsException。
      chunk = pad4(Buffer.concat([len, b, Buffer.from([0])]));
      if (chunk.length < 4) chunk = Buffer.concat([chunk, Buffer.alloc(4 - chunk.length)]);
    } else {
      const b = Buffer.from(s, 'utf16le');
      const len = s.length < 0x8000 ? u16(s.length) : Buffer.concat([u16((s.length >> 16) | 0x8000), u16(s.length & 0xffff)]);
      chunk = pad4(Buffer.concat([len, b, Buffer.from([0, 0])]));
    }
    enc.push(chunk);
    off += chunk.length;
  }
  const data = Buffer.concat(enc);
  const headerSize = 28;
  const stringsStart = list.length ? headerSize + list.length * 4 : 0;
  const total = headerSize + list.length * 4 + data.length;
  return Buffer.concat([u16(0x0001), u16(headerSize), u32(total), u32(list.length), u32(0), u32(utf8 ? 0x100 : 0),
    u32(stringsStart), u32(0), Buffer.concat(offsets.map(u32)), data]);
}

// ---------------------------------------------------------------- binary XML writer
/**
 * ctx: { attrs, androidIds, refs, localAttrs: Map(name->id) }
 */
// Platform attribute names that the private attrs.xml used here does not declare (it is the
// framework's own table and only covers public attributes). Formats/flags mirror AOSP;
// ids are filled from android.jar's R at run time.
const EXTRA_ATTRS = {
  enableOnBackInvokedCallback: { formats: ['boolean'] },
  // AOSP defines configChanges as flags|enum, where the enum values are the same bits
  configChanges: { formats: ['flags', 'enum'], flags: {
    mcc: 0x1, mnc: 0x2, locale: 0x4, touchscreen: 0x8, keyboard: 0x10, keyboardHidden: 0x20,
    navigation: 0x40, orientation: 0x80, screenLayout: 0x100, uiMode: 0x200, screenSize: 0x400,
    smallestScreenSize: 0x800, density: 0x1000, layoutDirection: 0x2000, fontScale: 0x40000000,
    keyboardHidden_old: 0x20,
  } },
  launchMode: { formats: ['enum'], enums: { standard: 0, singleTop: 1, singleTask: 2, singleInstance: 3 } },
  // foregroundServiceType 是整数标志位，写成字符串会被安装器判为清单非法
  foregroundServiceType: { formats: ['flags', 'enum'], flags: {
    dataSync: 0x1, mediaPlayback: 0x2, phoneCall: 0x4, location: 0x8,
    connectedDevice: 0x10, mediaProjection: 0x20, camera: 0x40, microphone: 0x80,
    health: 0x100, remoteMessaging: 0x200, systemExempted: 0x400, shortService: 0x800,
    specialUse: 0x40000000,
  }, enums: {
    dataSync: 0x1, mediaPlayback: 0x2, phoneCall: 0x4, location: 0x8,
    connectedDevice: 0x10, mediaProjection: 0x20, camera: 0x40, microphone: 0x80,
    health: 0x100, remoteMessaging: 0x200, systemExempted: 0x400, shortService: 0x800,
    specialUse: 0x40000000,
  } },
  windowSoftInputMode: { formats: ['enum', 'flags'], enums: {
    stateUnspecified: 0, stateUnchanged: 1, stateHidden: 2, stateAlwaysHidden: 3, stateVisible: 4,
    stateAlwaysVisible: 5,
  }, flags: { stateUnspecified: 0, stateUnchanged: 1, stateHidden: 2, stateAlwaysHidden: 3,
    stateVisible: 4, stateAlwaysVisible: 5, adjustUnspecified: 0, adjustResize: 0x10,
    adjustPan: 0x20, adjustNothing: 0x30 } },
};
function toAxml(tree, ctx, isManifest) {
  // 1) 先决定命名空间前缀 "android" 的固定位置，保证所有文档里它都存在且靠前
  const strings = ['android'];
  const sIdx = new Map([['android', 0]]);
  const resOf = new Map(); // string -> resource id (for the resource map chunk)
  const intern = (s) => {
    if (!sIdx.has(s)) { sIdx.set(s, strings.length); strings.push(s); }
    return sIdx.get(s);
  };
  // the namespace uri must stay index 0; attribute ids are captured per use (see attr id list)
  const nsIdx = intern(ANDROID_NS);
  const xmlnsIdx = intern(XMLNS_NS);
  const prefixIdx = 0; // "android" 固定在字符串池第 0 位
  const pendingRes = []; // [string, resId] captured while walking, applied once indices are final

  const body = [];
  const rawValues = []; // {buf, attr, value}: raw text filled in once the pool indices are final
  // framework attribute id: from attrs.xml (a.id) or, when that table lacks it, android.jar's R
  function attrId(local) {
    const spec = ctx.attrs.get(local);
    if (spec && spec.id) return spec.id;
    const id = ctx.refs.get('android:attr/' + local);
    return id ? id >>> 0 : 0;
  }

  function elementName(el) {
    const parts = el.name.split(':');
    return { local: parts[parts.length - 1], android: parts.length > 1 && parts[0] === 'android' };
  }

  function elem(el) {
    const nm = elementName(el);
    // Attribute order matters to the platform's Validator (it locates attributes by position in
    // some paths): namespaced attributes first in aapt2's declaration order, unnamespaced after.
    // xmlns declarations are plain attributes too (no resource id), which is how aapt2 records
    // them: some validators index attribute names without bounds checks
    // xmlns 声明不能作为属性写进二进制 XML：安卓读一个没有资源 ID 的 xmlns 属性会显示成
    // http://www.w3.org/2000/xmlns/android="…"，正规 aapt2 产物里也不含它。
    // xmlns:android 声明要写进去（与处理好的包一致）：命名空间 = xmlns uri，名字 = 前缀，
    // 值 = 命名空间 uri，没有资源 ID。
    const list = Object.entries(el.attrs).filter(([k]) => k.startsWith('xmlns:android') || !k.startsWith('xmlns'));
    // attributeCount 只用低 16 位；start 缓冲区按 16 位写
    if (list.length > 0xffff) throw new Error('too many attributes');
    const isAndroid = (k) => k.startsWith('android:');
    list.sort((a, b) => (isAndroid(a[0]) === isAndroid(b[0]) ? 0 : isAndroid(a[0]) ? -1 : 1));
    // chunk = ResXMLTree_node (16) + ResXMLTree_attrExt (20) + attributes (20 each)
    const start = Buffer.alloc(36 + list.length * 20);
    start.writeUInt16LE(0x0102, 0); start.writeUInt16LE(16, 2); start.writeUInt16LE(start.length, 4);
    start.writeUInt32LE(1, 8);
    start.writeUInt32LE(nm.android ? nsIdx : 0xffffffff, 16);
    start.writeUInt32LE(intern(nm.local), 20);
    start.writeUInt16LE(20, 24);          // attributeStart, relative to attrExt
    start.writeUInt16LE(20, 26);          // attributeSize
    start.writeUInt16LE(list.length, 28); // attributeCount
    start.writeUInt16LE(0, 30);           // idIndex
    start.writeUInt16LE(0, 32);           // classIndex
    start.writeUInt16LE(0, 34);           // styleIndex
    list.forEach(([k, v], i) => {
      const kp = k.split(':');
      const isXmlns = k === 'xmlns:android';
      const isA = !isXmlns && kp.length > 1 && kp[0] === 'android';
      if (kp.length > 1 && !isA && !isXmlns) throw new Error('unsupported namespace ' + k);
      const local = isXmlns ? 'android' : kp[kp.length - 1];
      // Android attributes without the "android:" prefix (manifest: package, versionCode,
      // minSdkVersion, ...) still resolve through the framework id when one exists.
      const id = isXmlns ? 0 : (isA || ctx.attrs.has(local))
        ? attrId(local) : (ctx.localAttrs.get(local) || 0);
      // every attribute passes its name so boolean/enum formats resolve even without the prefix
      const tv = isXmlns ? { type: TYPE_STRING, data: v } : typedValue(v, ctx, local);
      // versionCode/minSdkVersion/targetSdkVersion are integers: store them as TYPE_INT_DEC with the
      // numeric value (a string-typed "20" is why packagers reported versionCode 0)
      if (tv.type === TYPE_STRING && /^-?\d+$/.test(tv.data) && /Code$|^minSdk|^targetSdk|^maxSdk/.test(local)) {
        tv.type = TYPE_INT_DEC; tv.data = parseInt(tv.data, 10);
      } else if (tv.type === TYPE_STRING) {
        tv.data = intern(tv.data);
      }
      const o = 36 + i * 20;
      start.writeUInt32LE(isA ? nsIdx : (isXmlns ? xmlnsIdx : 0xffffffff), o);
      const nameIdx = intern(local);
      if (id) pendingRes.push([local, id >>> 0]);
      start.writeUInt32LE(nameIdx, o + 4);
      start.writeUInt32LE(0xffffffff, o + 8); // rawValue, filled after the pool is built
      rawValues.push({ buf: start, attr: i, value: String(v) });
      start.writeUInt16LE(8, o + 12); start.writeUInt8(0, o + 13);
      start.writeUInt8(tv.type, o + 15); start.writeUInt32LE(tv.data >>> 0, o + 16);
      if (!isA && id === 0 && !ctx.localAttrs.has(local)) console.log('  warn: attribute with id 0: ' + k);
    });
    body.push(start);
    for (const c of el.children) elem(c);
    const end = Buffer.alloc(24);
    end.writeUInt16LE(0x0103, 0); end.writeUInt16LE(16, 2); end.writeUInt16LE(24, 4);
    end.writeUInt32LE(1, 8);
    end.writeUInt32LE(nm.android ? nsIdx : 0xffffffff, 16);
    end.writeUInt32LE(intern(nm.local), 20);
    body.push(end);
  }
  // Binary XML pools start with the attribute names (symbols) in aapt2 output; some manifest
  // readers look attribute names up by scanning the pool, so keep that order.
  const syms = [];
  (function collect(el) {
    for (const k of Object.keys(el.attrs)) {
      if (k.startsWith('android:')) { const n = k.slice(8); if (!syms.includes(n)) syms.push(n); }
    }
    el.children.forEach(collect);
  })(tree);
  syms.forEach((n) => intern(n));
  elem(tree);

  // Raw attribute text (like aapt2 writes it): readers that skip typed resolution can fall back
  // to it. The indices are only known once every string has been interned, hence the second pass.
  for (const raw of rawValues) raw.buf.writeUInt32LE(intern(raw.value), 36 + raw.attr * 20 + 8);
  // 统一用 UTF-16 字符串池：UTF-8 池的长度字段语义（字节数还是字符数）在不同 ROM 的
  // nativeGetString 里不一致，华为/HarmonyOS 会抛 IndexOutOfBoundsException。
  const pool = stringPool(strings, false);
  // ResXMLTree needs the android namespace declared before the first element
  const nsStart = Buffer.alloc(24);
  nsStart.writeUInt16LE(0x0100, 0); nsStart.writeUInt16LE(16, 2); nsStart.writeUInt16LE(24, 4);
  nsStart.writeUInt32LE(1, 8); nsStart.writeUInt32LE(0xffffffff, 12);
  // prefix index is 0xffffffff (aapt2), the namespace uri is index 0
  // 命名空间开始/结束节点：prefix 用真实的 "android" 字符串索引，不能写 0xffffffff——
  // 不少解析器（Apktool / MT 等）会按前缀去查命名空间，-1 直接越界崩溃。
  nsStart.writeUInt32LE(prefixIdx, 16); nsStart.writeUInt32LE(nsIdx, 20);
  body.unshift(nsStart);
  const nsEnd = Buffer.alloc(24);
  nsEnd.writeUInt16LE(0x0101, 0); nsEnd.writeUInt16LE(16, 2); nsEnd.writeUInt16LE(24, 4);
  nsEnd.writeUInt32LE(1, 8); nsEnd.writeUInt32LE(0xffffffff, 12);
  nsEnd.writeUInt32LE(prefixIdx, 16); nsEnd.writeUInt32LE(nsIdx, 20);
  body.push(nsEnd);
  // resource map: one uint32 per string index -> framework attribute id
  for (const [name, id] of pendingRes) if (!resOf.has(name)) resOf.set(name, id);
  const res = Buffer.alloc(strings.length * 4);
  for (let i = 0; i < strings.length; i++) {
    const id = resOf.get(strings[i]);
    if (id) res.writeUInt32LE(id, i * 4);
  }
  if (process.env.AXML_DEBUG) {
    for (let i = 0; i < strings.length; i++) console.log('DBG', i, JSON.stringify(strings[i]), resOf.get(strings[i]) || 0);
  }
  // resource id chunk = 8-byte header + one uint32 per string; `size` counts header + payload
  const resChunk = Buffer.concat([u16(0x0180), u16(8), u32(8 + res.length), res]);
  const bodyBuf = Buffer.concat(body);
  const total = 8 + pool.length + resChunk.length + bodyBuf.length;
  return Buffer.concat([u16(0x0003), u16(8), u32(total), pool, resChunk, bodyBuf]);
}

module.exports = {
  loadFramework, parseXml, typedValue, toAxml, stringPool, colorVal, xmlDecode, ANDROID_NS,
  TYPE_REF, TYPE_STRING, TYPE_INT_DEC,
};
