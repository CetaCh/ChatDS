'use strict';
/**
 * CeSur APK builder (no Gradle / no usable aapt2 on this host).
 *   resource compiler (tools/res.js) -> binary XML + resources.arsc (tools/src/ResBuild.java)
 *   -> javac -> d8 -> zip -> apksigner (v1 + v2 + v3).
 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const R = require('./res');
const ZIP = require('./zipwrite');

const ROOT = path.resolve(__dirname, '..');
const MAIN = path.join(ROOT, 'app/src/main');
const BUILD = path.join(ROOT, 'build');
const OUT = path.join(ROOT, 'out');
const SDK = path.join(ROOT, 'tools/sdk');
const PLATFORM_ZIP = path.join(ROOT, 'tools/plat35.zip');
const ANDROID_JAR = path.join(SDK, 'android.jar');
// aapt2 需要能正确解析的 framework 资源表：本地 android.jar 的 arsc 有损坏，优先用官方平台包
const AAPT2_FW = fs.existsSync('/root/workspace/apkbuild/sdk/plat/android-34/android.jar')
  ? '/root/workspace/apkbuild/sdk/plat/android-34/android.jar' : ANDROID_JAR;
const D8_JAR = path.join(SDK, 'd8.jar');
const APKSIGNER_JAR = path.join(SDK, 'apksigner.jar');
const BUILDER_SRC = path.join(ROOT, 'tools/src/ResBuild.java');
const KEYSTORE = path.join(ROOT, 'dsfc.keystore');
const JAVA_HOME = '/usr/lib/jvm/java-17-openjdk-arm64';

const VERSION_NAME = process.env.DSFC_VERSION || '18.7';
const VERSION_CODE = parseInt(process.env.DSFC_CODE || '133', 10);
const MIN_SDK = 23;
const TARGET_SDK = 34;
const PKG = 'com.cetach.dsfc';

const mkdir = (p) => fs.mkdirSync(p, { recursive: true });
const run = (cmd, args, opts) => {
  const r = cp.spawnSync(cmd, args, Object.assign({ stdio: 'inherit', env: Object.assign({}, process.env, { JAVA_HOME }) }, opts || {}));
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(cmd + ' exited with ' + r.status);
};
const runOut = (cmd, args) => cp.spawnSync(cmd, args, { encoding: 'utf8', env: Object.assign({}, process.env, { JAVA_HOME }) });
const walk = (dir, out, filter) => {
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p, out, filter);
    else if (!filter || filter(p)) out.push(p);
  }
  return out;
};
const isSource = (f) => /\.java$/.test(f) && !/[\\/]res[\\/]/.test(f) && !/[\\/]verify[\\/]/.test(f);
const isAsset = (f) => !/[\\/](out|gen|verify)[\\/]/.test(f) && !/\.(class|dex|tmp|log|apk|idsig)$/i.test(f);

// ---------------------------------------------------------------- resources
function fileKind(type, name) {
  // drawable/、mipmap/ 目录里的 .xml（矢量图、自适应图标）要编译成二进制 XML，
  // 但它们仍属于 drawable/mipmap 资源类型（不是 res/xml 的 xml 类型）
  if (type === 'layout') return 'layout';
  if (type === 'mipmap') return 'mipmap';
  if (type === 'xml') return 'xml';
  return 'drawable';
}

function collectValues() {
  const out = [];
  const resRoot = path.join(MAIN, 'res');
  for (const dir of fs.readdirSync(resRoot).sort()) {
    if (!dir.startsWith('values')) continue;
    const night = dir.endsWith('-night');
    const full = path.join(resRoot, dir);
    for (const f of fs.readdirSync(full).sort()) {
      const src = fs.readFileSync(path.join(full, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      const re = /<(string|color|style|bool|integer|dimen)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g;
      let m;
      while ((m = re.exec(src))) {
        const name = /name="([^"]+)"/.exec(m[2])[1];
        const body = (m[4] || '').trim();
        const v = { type: m[1], name, night };
        if (m[1] === 'style') {
          const parent = /parent="([^"]+)"/.exec(m[2]);
          v.parent = parent ? parent[1] : null;
          v.items = [];
          const ire = /<item\s+name="([^"]+)"\s*>\s*([^<]+?)\s*<\/item>/g;
          let im;
          while ((im = ire.exec(body))) v.items.push([im[1], im[2].trim()]);
        } else {
          v.value = R.xmlDecode(body);
        }
        out.push(v);
      }
    }
  }
  return out;
}

function collectFiles() {
  const out = [];
  const resRoot = path.join(MAIN, 'res');
  for (const dir of fs.readdirSync(resRoot).sort()) {
    if (dir.startsWith('values')) continue;
    const full = path.join(resRoot, dir);
    if (!fs.statSync(full).isDirectory()) continue;
    const base = dir.split('-')[0];
    for (const f of fs.readdirSync(full).sort()) {
      const type = fileKind(base, f);
      // resource entries carry <type dir>/<name> (config qualifiers are dropped), files keep the dir
      out.push({
        // resPath is the path inside the APK: resources.arsc stores this string verbatim and the
        // platform opens it with AssetManager (a host build path here fails with FileNotFoundException)
        resPath: 'res/' + dir + '/' + f,
        file: path.join(full, f), dir, type, name: f.replace(/\.[^.]+$/, ''),
      });
    }
  }
  return out;
}

function patchManifest(text, versionName, versionCode) {
  if (!/<uses-sdk/.test(text)) {
    text = text.replace(/(<manifest\b[^>]*>)/, '$1\n    <uses-sdk android:minSdkVersion="' + MIN_SDK + '" android:targetSdkVersion="' + TARGET_SDK + '" />');
  }
  if (/android:versionCode=/.test(text)) {
    text = text.replace(/(android:versionCode=")\d+(")/, '$1' + versionCode + '$2').replace(/(android:versionName=")[^"]+(")/, '$1' + versionName + '$2');
  } else {
    text = text.replace(/(<manifest\b[^>]*?package="[^"]+")/, '$1 android:versionCode="' + versionCode + '" android:versionName="' + versionName + '"');
  }
  return text;
}

function rTable(groups, typeOf) {
  const lines = ['package ' + PKG + ';', '/** Generated resource ids. */', 'public final class R {'];
  const byJavaType = {};
  for (const [t, names] of groups) {
    const jt = t === 'mipmap' ? null : t;
    if (!jt) continue;
    names.forEach((n, i) => {
      (byJavaType[jt] = byJavaType[jt] || []).push([n, ((0x7f << 24) >>> 0) | (typeOf[t] << 16) | i]);
    });
  }
  for (const jt of Object.keys(byJavaType).sort()) {
    lines.push('  public static final class ' + jt + ' {');
    for (const [n, id] of byJavaType[jt]) lines.push('    public static final int ' + n + ' = 0x' + (id >>> 0).toString(16) + ';');
    lines.push('  }');
  }
  lines.push('}');
  return lines.join('\n');
}

function main() {
  mkdir(BUILD); mkdir(OUT);
  const fw = R.loadFramework(PLATFORM_ZIP);

  const values = collectValues();
  const files = collectFiles();

  // resource tables: [type, entry names]
  const groups = [];
  const push = (type, names) => {
    const uniq = [];
    names.forEach((n) => { if (uniq.indexOf(n) === -1) uniq.push(n); });
    groups.push([type, uniq.sort()]); // 空类型也要保留：类型 id 由排序决定，删了会整体错位
  };
  // 只输出真正有内容的资源类型：typeId 必须和 arsc 实际写出的 chunk 顺序一致，
  // 否则清单里的 @0x7f050000 会指向不存在的类型（图标/名称全丢）。
  // 固定类型编号：与 aapt2 公共类型表一致（attr=1,bool=2,color=3,dimen=4,drawable=5,
  // integer=6,layout=7,string=8,style=9,xml=10）。空类型也必须占位，
  // 否则后面的类型会整体前移，清单里的 @0x7f050000 就会指错。
  const pushIf = (type, names) => push(type, names);
  pushIf('attr', []);
  pushIf('bool', values.filter((v) => v.type === 'bool' && !v.night).map((v) => v.name));
  pushIf('color', values.filter((v) => v.type === 'color' && !v.night).map((v) => v.name));
  pushIf('dimen', values.filter((v) => v.type === 'dimen' && !v.night).map((v) => v.name));
  pushIf('drawable', files.filter((f) => f.type === 'drawable' || (f.type === 'xml' && /^res\/drawable/.test(f.resPath))).map((f) => f.name));
  pushIf('integer', values.filter((v) => v.type === 'integer' && !v.night).map((v) => v.name));
  pushIf('layout', files.filter((f) => f.type === 'layout').map((f) => f.name));
  pushIf('string', values.filter((v) => v.type === 'string' && !v.night).map((v) => v.name));
  pushIf('style', values.filter((v) => v.type === 'style' && !v.night).map((v) => v.name));
  pushIf('xml', files.filter((f) => f.type === 'xml' && !/^res\/(drawable|mipmap)/.test(f.resPath)).map((f) => f.name));

  // type ids: xml public types (attr, bool, color, dimen, drawable, integer, layout, mipmap, string, style, xml)
  const sortedTypes = groups.map((g) => g[0]).slice().sort();
  const typeOf = {};
  sortedTypes.forEach((t, i) => { typeOf[t] = i + 1; });
  const typeTable = {};
  sortedTypes.forEach((t) => { typeTable[t] = typeOf[t]; });

  // mipmap 图标并入 drawable 类型（系统按 drawable 解析 @mipmap 引用）
  const mipmaps = files.filter((f) => f.type === 'mipmap');
  if (mipmaps.length) {
    let g = groups.find((x) => x[0] === 'drawable');
    if (!g) { g = ['drawable', []]; groups.push(g); }
    for (const f of mipmaps) {
      if (g[1].indexOf(f.name) === -1) g[1].push(f.name);
    }
    g[1].sort();
    // 新增 drawable 类型后重算 typeId（必须保持与 arsc 写出顺序一致）
    groups.sort((a, b) => a[0].localeCompare(b[0]));
    let n = 1;
    for (const [t] of groups) typeOf[t] = n++;
  }
  const ids = {};
  for (const [type, names] of groups) {
    // JS 的 0x7f << 24 是负数，必须先转成无符号：否则 ID 高位会变成 0xff 而不是 0x7f，
    // 设备上按 0x7f 查找资源就会全部落空（图标/字符串丢失）。
    names.forEach((n, i) => { ids[type + '/' + n] = (((0x7f << 24) >>> 0) | (typeOf[type] << 16) | i) >>> 0; });
  }
  // res/xml files are referenced in the manifest as @xml/name; mipmap configs are addressable as
  // @mipmap/name too (each one already has a drawable id assigned above)
  files.forEach((f) => {
    if (f.type === 'mipmap') {
      if (ids['mipmap/' + f.name] == null) ids['mipmap/' + f.name] = ids['drawable/' + f.name];
      return;
    }
    if (f.type !== 'xml' || ids['xml/' + f.name] != null) return;
    const list = groups.find((g) => g[0] === 'xml')[1];
    ids['xml/' + f.name] = (((0x7f << 24) >>> 0) | (typeOf.xml << 16) | list.indexOf(f.name)) >>> 0;
  });
  // android: namespace refs (attrs, colours, framework styles) are looked up as "android:type/name"
  const refs = new Map(Object.entries(ids));
  for (const [k, v] of fw.androidIds) refs.set('android:' + k, v);

  // ---- binary XML (layouts, res/xml and the manifest)
  const localAttrs = new Map(); // app-defined attrs (none for now)
  const xmlCtx = { attrs: fw.attrs, localAttrs, refs };
  const fileOutputs = new Map();
  const xmlOut = [];
  // 需要编译成二进制 XML 的资源：layout、res/xml、drawable/*.xml、mipmap-*/*.xml
  const genericXml = files.filter((f) => f.type === 'layout' || f.type === 'xml' || /\.xml$/i.test(f.file));
  for (const f of genericXml) {
    xmlOut.push({ resPath: f.type + '/' + f.name, entry: f, data: R.toAxml(R.parseXml(fs.readFileSync(f.file, 'utf8')), xmlCtx, false) });
  }
  // typed resources (layout / xml / drawable files) point at their file inside the APK.
  // Compiled XML is written to build/xml under its res path before this map is filled.
  const typedXml = /^(layout|xml)$/;
  for (const f of files) {
    const key = (f.type === 'mipmap' ? 'drawable' : f.type) + '/' + f.name;
    // compiled binary XML lives under build/xml; everything else (icons) ships untouched
    const entry = xmlOut.find((x) => x.resPath === f.type + '/' + f.name && x.entry);
    // string-type file resources (vector drawable / adaptive icon / layout) store an in-APK path
    const inApk = f.type === 'mipmap' ? f.resPath : (entry ? 'res/xml/' + f.type + '/' + f.name : f.resPath);
    const target = entry ? path.join(BUILD, 'xml', entry.resPath.replace(/\//g, '_')) : f.file;
    const rec = { local: target, inApk };
    if (!fileOutputs.has(key)) fileOutputs.set(key, rec);
    if (f.type === 'mipmap' && !fileOutputs.has('mipmap/' + f.name)) fileOutputs.set('mipmap/' + f.name, rec);
  }
  const manifest = patchManifest(fs.readFileSync(path.join(MAIN, 'AndroidManifest.xml'), 'utf8'), VERSION_NAME, VERSION_CODE);
  // The platform reads a binary manifest; apksigner's own reader (and some stores) only accept the
  // plain-text form, and a text manifest is valid for the framework too.
  // The platform only reads a compiled (binary) manifest: a text manifest makes
  // AssetManager.openXmlResourceParser fail with "Corrupt XML binary file".
  const manifestBytes = R.toAxml(R.parseXml(manifest), xmlCtx, true);
  xmlOut.push({ resPath: 'AndroidManifest.xml', data: manifestBytes });

  // ---- spec for the Java resource table writer
  const spec = {
    versionName: VERSION_NAME, versionCode: VERSION_CODE, package: PKG,
    files: [], // {resPath, output} where output is a compiled XML or a copied file
    values: [],
    ids,
    types: typeTable,
  };
  mkdir(path.join(BUILD, 'xml'));
  for (const x of xmlOut) {
    const out = path.join(BUILD, 'xml', x.resPath.replace(/\//g, '_'));
    // 按 XML 自身的 res 路径（drawable/xxx.xml）再记一份，避免被后面的位图记录覆盖
    fs.writeFileSync(out, x.data);
    // `path` is what resources.arsc stores (the in-APK location); `output` is where the bytes come from
    spec.files.push({
      resPath: x.resPath,
      // in-APK location the resource table points at (the manifest is not a table entry)
      // res/xml resources live at res/xml/<name>.xml in the APK (the input dir is named the same)
      path: x.entry ? x.entry.resPath : (x.resPath === 'AndroidManifest.xml' ? null : 'res/' + x.resPath + '.xml'),
      output: out,
      typed: x.resPath !== 'AndroidManifest.xml',
    });
  }
  // drawable 类型里的每个 ID（含矢量 XML / mipmap 图）都要有一条文件记录，
  // 资源表里存的是文件在 APK 内的路径
  for (const key of Object.keys(ids)) {
    if (!key.startsWith('drawable/')) continue;
    const name = key.slice('drawable/'.length);
    const f = files.find((x) => x.name === name && x.type !== 'mipmap') || files.find((x) => x.name === name);
    if (!f) throw new Error('drawable id without file: ' + key);
    const rec = fileOutputs.get('drawable/' + name);
    spec.files.push({ resPath: key, path: f.resPath, output: rec ? rec.local : f.file });
  }
  const listed = new Set(xmlOut.map((x) => x.resPath));
  for (const f of files) {
    if (listed.has(f.type + '/' + f.name)) continue; // compiled XML is already in the list above
    // one entry per res name (config variants resolve to the first compiled/copied file)
    const type = f.type === 'mipmap' ? 'drawable' : f.type;
    const key = type + '/' + f.name;
    const rec = fileOutputs.get(key) || { local: f.file, inApk: f.resPath };
    spec.files.push({ resPath: f.type + '/' + f.name, path: rec.inApk, output: rec.local });
    if (f.type === 'mipmap') spec.files.push({ resPath: key, path: rec.inApk, output: rec.local });
  }
  for (const v of values) {
    if (!/^(string|color|bool|integer|dimen|style)$/.test(v.type)) throw new Error('unsupported value ' + v);
    let parent = v.parent || null;
    if (parent && !parent.startsWith('@') && v.type === 'style') parent = '@android:style/' + parent;
    let items = (v.items || []).map(([k, raw]) => {
      const t = R.typedValue(raw, xmlCtx, k.startsWith('android:') ? k.slice(8) : k);
      return [k, t.type, t.data >>> 0];
    });
    spec.values.push({ type: v.type, name: v.name, night: !!v.night, value: v.value == null ? null : v.value, parent, items });
  }
  fs.writeFileSync(path.join(BUILD, 'res_spec.json'), JSON.stringify(spec));

  // ---- R.java + resources.arsc
  const genDir = path.join(BUILD, 'gen', PKG.replace(/\./g, '/'));
  fs.rmSync(path.join(BUILD, 'gen'), { recursive: true, force: true });
  mkdir(genDir);
  fs.writeFileSync(path.join(genDir, 'R.java'), rTable(groups, typeOf));
  const arscPath = path.join(BUILD, 'resources.arsc');
  // 优先用官方 aapt2 生成资源表：手写版本在部分 ROM 上会丢掉 label/icon
  let aaptified = false;
  try {
    const probe = { status: 1 }; // v3.3 验证可用的是内置编译器，先关掉 aapt2
    console.log('aapt2 probe status=' + probe.status + ' err=' + (probe.error ? probe.error.message : 'none'));
    if (probe.status === 0) {
      const AAPT2_JAR = AAPT2_FW;
      const comp = path.join(BUILD, 'aapt2c');
      fs.rmSync(comp, { recursive: true, force: true }); mkdir(comp);
      const r1 = require('child_process').spawnSync('aapt2',
        ['compile', '--dir', path.join(MAIN, 'res'), '-o', comp + path.sep], { encoding: 'utf8' });
      if (r1.status === 0) {
        const flats = fs.readdirSync(comp).filter((f) => f.endsWith('.flat')).map((f) => path.join(comp, f));
        const outApk = path.join(BUILD, 'aapt2.apk');
        const r2 = require('child_process').spawnSync('aapt2',
          ['link', '-o', outApk, '-I', AAPT2_JAR, '--manifest', path.join(MAIN, 'AndroidManifest.xml')]
            .concat(flats, ['--java', path.join(BUILD, 'gen')]), { encoding: 'utf8' });
        if (r2.status === 0) {
          // 用 python 解出官方 arsc（node 无内置 zip 解压）
          const py = `import zipfile;open(r'${arscPath}','wb').write(zipfile.ZipFile(r'${outApk}').read('resources.arsc'))`;
          const r3 = require('child_process').spawnSync('python3', ['-c', py], { encoding: 'utf8' });
          if (r3.status === 0) { aaptified = true; console.log('resources: 使用官方 aapt2'); }
        } else {
          console.log('aapt2 link 失败，回退到内置编译器:', (r2.stderr || '').slice(0, 200));
        }
      } else {
        console.log('aapt2 compile 失败，回退:', (r1.stderr || '').slice(0, 200));
      }
    }
  } catch (e) { console.log('aapt2 异常: ' + e.message + '\n' + (e.stack||'').split('\n').slice(0,3).join('\n')); }
  if (!aaptified) {
    const buildToolsDir = path.join(BUILD, 'tools');
    mkdir(buildToolsDir);
    run('javac', ['-nowarn', '-encoding', 'UTF-8', '-d', buildToolsDir, BUILDER_SRC]);
    run('java', ['-cp', buildToolsDir, 'ResBuild', path.join(BUILD, 'res_spec.json'), arscPath]);
  }

  // ---- java
  fs.rmSync(path.join(BUILD, 'cls'), { recursive: true, force: true });
  const cls = path.join(BUILD, 'cls'); mkdir(cls);
  const javaSrc = walk(path.join(MAIN, 'java'), [], isSource); // only the app sources
  javaSrc.push(path.join(genDir, 'R.java'));
  run('javac', ['-nowarn', '-encoding', 'UTF-8', '--release', '8', '-classpath', ANDROID_JAR, '-d', cls].concat(javaSrc));

  // ---- dex
  fs.rmSync(path.join(BUILD, 'dex'), { recursive: true, force: true });
  mkdir(path.join(BUILD, 'dex'));
  const classFiles = walk(cls, [], (f) => f.endsWith('.class'));
  run('java', ['-cp', D8_JAR, 'com.android.tools.r8.D8', '--release', '--min-api', String(MIN_SDK), '--lib', ANDROID_JAR,
    '--output', path.join(BUILD, 'dex')].concat(classFiles));
  const dex = fs.readFileSync(path.join(BUILD, 'dex/classes.dex'));

  // ---- package
  const xmlMap = new Map(xmlOut.map((x) => [x.resPath, path.join(BUILD, 'xml', x.resPath.replace(/\//g, '_'))]));
  const entries = [
    { name: 'AndroidManifest.xml', data: manifestBytes, store: false },
    { name: 'classes.dex', data: dex, store: false },
    { name: 'resources.arsc', data: fs.readFileSync(arscPath), store: true },
  ];
  const seenRes = new Set();
  // 每个源文件按自己的 APK 路径入包；XML 一律用编译后的二进制版本
  for (const f of files) {
    if (seenRes.has(f.resPath)) continue;
    seenRes.add(f.resPath);
    const compiled = xmlOut.find((x) => x.entry === f);
    // 每个密度目录要打自己的那张图：直接读源文件，不要按资源名取（同名会串）
    const buf = compiled ? compiled.data : fs.readFileSync(f.file);
    entries.push({ name: f.resPath, data: buf, store: /\.(png|webp)$/i.test(f.file) });
  }
  for (const a of walk(path.join(MAIN, 'assets'), [], isAsset)) { // no build leftovers
    const rel = a.slice(path.join(MAIN, 'assets').length + 1).split(path.sep).join('/');
    entries.push({ name: 'assets/' + rel, data: fs.readFileSync(a), store: /\.(png|webp)$/i.test(a) });
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const zip = ZIP.build(entries);
  const unsigned = path.join(BUILD, 'app-unsigned.apk');
  fs.writeFileSync(unsigned, zip);
  console.log('unsigned apk', (zip.length / 1024).toFixed(1) + ' KiB');

  // ---- sign
  if (!fs.existsSync(KEYSTORE)) {
    run('keytool', ['-genkeypair', '-keystore', KEYSTORE, '-storepass', 'dsfc123456', '-keypass', 'dsfc123456',
      '-alias', 'dsfc', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
      '-dname', 'CN=DS-FC, OU=CetaCh, O=CetaCh, L=Local, S=Local, C=CN']);
  }
  const ks = ['--ks', KEYSTORE, '--ks-pass', 'pass:dsfc123456', '--key-pass', 'pass:dsfc123456', '--ks-key-alias', 'dsfc'];
  const outApk = path.join(OUT, 'DS-FC.apk');
  run('java', ['-jar', APKSIGNER_JAR, 'sign'].concat(ks, ['--min-sdk-version', String(MIN_SDK), '--v1-signing-enabled', 'true',
    '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--out', outApk, unsigned]));
  let ok = true;
  for (const [lo, hi] of [[23, 27], [28, 30], [31, 33], [34, 35]]) {
    const v = runOut('java', ['-jar', APKSIGNER_JAR, 'verify', '-v', '--min-sdk-version', String(lo), '--max-sdk-version', String(hi), outApk]);
    const o = (v.stdout || '') + (v.stderr || '');
    const schemes = o.split('\n').filter((l) => l.includes('scheme') && l.trim().endsWith('true'))
      .map((l) => l.split(':')[0].replace('Verified using ', '').replace(/ \(.*\)/, ''));
    console.log('verify API ' + lo + '-' + hi + ': ' + (v.status === 0 ? 'OK [' + schemes.join(',') + ']' : 'FAIL\n' + o));
    if (v.status !== 0) ok = false;
  }
  if (!ok) throw new Error('signature verification failed');
  console.log('signed:', outApk, (fs.statSync(outApk).size / 1024).toFixed(1) + ' KiB');

  // ---- 6. binary XML self-check with the platform's reader rules ("Corrupt XML binary file")
  const verifyDir = path.join(ROOT, 'tools/verify');
  const verifyOut = path.join(BUILD, 'verify');
  mkdir(verifyOut);
  run('javac', ['-d', verifyOut, path.join(verifyDir, 'android/util/ResourceTypes.java'),
    path.join(verifyDir, 'Axml.java')]);
  // keep the verifier sources in sync with the resource format (they are part of the repo)
  run('java', ['-cp', verifyOut, 'Axml', outApk]);
  run('python3', [path.join(verifyDir, 'print_manifest.py'), outApk]);
  run('python3', [path.join(verifyDir, 'check_res.py'), outApk]);
  // 图标校验：<vector> 宽高 > 0、<adaptive-icon> 每层都有引用（否则设备上 Resources$NotFoundException）
  run('python3', [path.join(verifyDir, 'check_icons.py'), outApk]);
  // apksigner is the same reader package managers use to read the version code
  run('java', ['-jar', path.join(APKSIGNER_JAR), 'verify', '--min-sdk-version', String(MIN_SDK), outApk]);
}

main();
