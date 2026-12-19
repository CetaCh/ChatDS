'use strict';
/**
 * DS-FC 标准构建（参考 FastCam 的 build_std.sh）：
 *   aapt2 compile → aapt2 link → javac → d8 → 合并 dex + 4 字节对齐 → apksigner
 * 资源表（resources.arsc / 二进制清单 / R.java）全部由系统的 aapt2 生成，
 * 不再手写 ResBuild，避免 typeSpec 等字段写错导致图标/应用名解析失败。
 *
 * 依赖：
 *   - aapt2（apt install aapt 自带）
 *   - 干净的 platform-34 android.jar：默认用 tools/sdk/android-34-ext12/android.jar，
 *     可用环境变量 AAPT_ANDROID_JAR 覆盖（仓库里 tools/sdk/android.jar 的 arsc 是坏的）
 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MAIN = path.join(ROOT, 'app/src/main');
const BUILD = path.join(ROOT, 'build/std');
const OUT = path.join(ROOT, 'out');
const SDK = path.join(ROOT, 'tools/sdk');
const D8_JAR = path.join(SDK, 'd8.jar');
const APKSIGNER_JAR = path.join(SDK, 'apksigner.jar');
const KEYSTORE = path.join(ROOT, 'dsfc.keystore');
const JAVA_HOME = '/usr/lib/jvm/java-17-openjdk-arm64';
const ANDROID_JAR = process.env.AAPT_ANDROID_JAR
  || path.join(SDK, 'android-34-ext12/android.jar')
  || path.join(SDK, 'android.jar');

const VERSION_NAME = process.env.DSFC_VERSION || '1.0.0-rc2';
const VERSION_CODE = parseInt(process.env.DSFC_CODE || '174', 10);
const MIN_SDK = 23;
const TARGET_SDK = 34;

const mkdir = (p) => fs.mkdirSync(p, { recursive: true });
const env = Object.assign({}, process.env, { JAVA_HOME });
const run = (cmd, args) => {
  const r = cp.spawnSync(cmd, args, { stdio: 'inherit', env });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(cmd + ' exited with ' + r.status);
};

const AAPT2 = 'aapt2';
const work = BUILD;
fs.rmSync(work, { recursive: true, force: true });
mkdir(work); mkdir(OUT);

// 1) 版本号写进清单副本（aapt2 link 的 --version-code/--version-name 也可以，但清单里已有旧值）
const manifestSrc = fs.readFileSync(path.join(MAIN, 'AndroidManifest.xml'), 'utf8');
const manifest = manifestSrc
  .replace(/android:versionCode="[^"]*"/, 'android:versionCode="' + VERSION_CODE + '"')
  .replace(/android:versionName="[^"]*"/, 'android:versionName="' + VERSION_NAME + '"');
const manifestPath = path.join(work, 'AndroidManifest.xml');
fs.writeFileSync(manifestPath, manifest);

// 2) aapt2 compile
run(AAPT2, ['compile', '--dir', path.join(MAIN, 'res'), '-o', path.join(work, 'res.zip')]);

// 3) aapt2 link → base.apk（资源 + 二进制清单 + R.java）
mkdir(path.join(work, 'gen'));
run(AAPT2, ['link', '-o', path.join(work, 'base.apk'),
  '-I', ANDROID_JAR, '--manifest', manifestPath, path.join(work, 'res.zip'),
  '--min-sdk-version', String(MIN_SDK), '--target-sdk-version', String(TARGET_SDK),
  '--java', path.join(work, 'gen'), '--auto-add-overlay',
  '--version-code', String(VERSION_CODE), '--version-name', VERSION_NAME]);

// 4) javac
const cls = path.join(work, 'cls'); mkdir(cls);
const srcs = [];
const walk = (d, out) => {
  for (const f of fs.readdirSync(d).sort()) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith('.java')) out.push(p);
  }
  return out;
};
walk(path.join(MAIN, 'java'), srcs);
walk(path.join(work, 'gen'), srcs);
fs.writeFileSync(path.join(work, 'srcs.txt'), srcs.join('\n') + '\n');
run('javac', ['-nowarn', '-encoding', 'UTF-8', '--release', '8', '-classpath', ANDROID_JAR,
  '-d', cls, '@' + path.join(work, 'srcs.txt')]);

// 5) d8
const dexDir = path.join(work, 'dex'); mkdir(dexDir);
walk(cls, []).filter((f) => f.endsWith('.class')).forEach(() => {});
const classes = [];
const walkCls = (d) => {
  for (const f of fs.readdirSync(d).sort()) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walkCls(p);
    else if (f.endsWith('.class')) classes.push(p);
  }
};
walkCls(cls);
run('java', ['-cp', D8_JAR, 'com.android.tools.r8.D8', '--release', '--min-api', String(MIN_SDK),
  '--lib', ANDROID_JAR, '--output', dexDir].concat(classes));

// 6) 合并 dex 进 base.apk + 4 字节对齐（resources.arsc / 图片 STORED）
const alignPy = path.join(ROOT, 'tools/align_zip.py');
const aligned = path.join(work, 'aligned.apk');
run('python3', [alignPy, path.join(work, 'base.apk'), path.join(dexDir, 'classes.dex'), aligned, path.join(MAIN, 'assets')]);

// 7) 签名
const outApk = path.join(OUT, 'DS-FC.apk');
run('java', ['-jar', APKSIGNER_JAR, 'sign',
  '--ks', KEYSTORE, '--ks-pass', 'pass:dsfc123456', '--key-pass', 'pass:dsfc123456',
  '--ks-key-alias', 'dsfc', '--min-sdk-version', String(MIN_SDK),
  '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true',
  '--out', outApk, aligned]);

// 8) 校验
const v = cp.spawnSync('java', ['-jar', APKSIGNER_JAR, 'verify', '--verbose',
  '--min-sdk-version', String(MIN_SDK), outApk], { encoding: 'utf8', env });
console.log((v.stdout || '') + (v.stderr || ''));
if (v.status !== 0) throw new Error('signature verification failed');
const b = cp.spawnSync('aapt', ['dump', 'badging', outApk], { encoding: 'utf8', env });
console.log((b.stdout || '').split('\n').slice(0, 8).join('\n'));
console.log('signed:', outApk, (fs.statSync(outApk).size / 1024).toFixed(1) + ' KiB');
