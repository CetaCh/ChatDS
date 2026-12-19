'use strict';
/**
 * 把用户提供的 SVG（1024×1024，黑白双气泡）按各密度栅格化成 mipmap PNG，
 * 同时生成自适应图标用的前端矢量图（108dp，图形占安全区）。
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const RES = path.join(ROOT, 'app/src/main/res');

// ---------- 极简 SVG 子集渲染（rect / path 的 M H V L Q Z / circle）
function parseSvg(svg) {
  const shapes = [];
  // 记录渐变的起止颜色（linearGradient 只支持两三个 stop，按 x1/y1→x2/y2 方向线性插值）
  const grads = {};
  let gm;
  const gRe = /<linearGradient\b([^>]*)>([\s\S]*?)<\/linearGradient>/g;
  while ((gm = gRe.exec(svg))) {
    const ga = attrs(gm[1]);
    const stops = [];
    const sRe = /<stop\b([^>]*)\/>/g;
    let sm;
    while ((sm = sRe.exec(gm[2]))) {
      const sa = attrs(sm[1]);
      stops.push({ off: parseFloat(sa.offset || '0'), color: sa['stop-color'] || '#000' });
    }
    if (stops.length) {
      grads[ga.id] = {
        x1: parseFloat(ga.x1 || '0'), y1: parseFloat(ga.y1 || '0'),
        x2: parseFloat(ga.x2 || '1'), y2: parseFloat(ga.y2 || '1'),
        stops: stops
      };
    }
  }
  shapes.grads = grads;
  const rectRe = /<rect\b([^>]*)\/>/g;
  let m;
  while ((m = rectRe.exec(svg))) {
    const a = attrs(m[1]);
    shapes.push({ kind: 'rect', x: +a.x || 0, y: +a.y || 0, w: +a.width, h: +a.height, rx: +a.rx || 0, fill: a.fill || '#000' });
  }
  const circleRe = /<circle\b([^>]*)\/>/g;
  while ((m = circleRe.exec(svg))) {
    const a = attrs(m[1]);
    shapes.push({ kind: 'circle', cx: +a.cx, cy: +a.cy, r: +a.r, fill: a.fill || '#000' });
  }
  const pathRe = /<path\b([^>]*?)\/>/g;
  while ((m = pathRe.exec(svg))) {
    const a = attrs(m[1]);
    shapes.push({ kind: 'path', d: a.d, fill: a.fill, stroke: a.stroke, sw: +a['stroke-width'] || 0 });
  }
  // 文档顺序即绘制顺序（后画的盖住先画的）：小气泡 → 主气泡 → 省略号圆点
  const dots = shapes.filter((s) => s.kind === 'circle');
  const rest = shapes.filter((s) => s.kind !== 'circle');
  return rest.concat(dots);
}
function attrs(s) {
  const o = {};
  const re = /([\w:-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(s))) o[m[1]] = m[2];
  return o;
}

/** 把绝对 M/H/V/L/Q/Z 路径转成多段线；曲线按 24 段采样。 */
function flatten(d) {
  const tokens = d.match(/[MHLVQCZmlvqc]|-?\d*\.?\d+/g);
  const pts = [];
  let i = 0, x = 0, y = 0, start = null;
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    const c = tokens[i++];
    if (c === 'M') { x = num(); y = num(); start = [x, y]; pts.push([x, y]); }
    else if (c === 'H') { x = num(); pts.push([x, y]); }
    else if (c === 'V') { y = num(); pts.push([x, y]); }
    else if (c === 'L') { x = num(); y = num(); pts.push([x, y]); }
    else if (c === 'Q') {
      const cx = num(), cy = num(), nx = num(), ny = num();
      for (let t = 1; t <= 24; t++) {
        const u = t / 24;
        const px = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * cx + u * u * nx;
        const py = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * cy + u * u * ny;
        pts.push([px, py]);
      }
      x = nx; y = ny;
    } else if (c === 'Z') { if (start) pts.push(start.slice()); x = start[0]; y = start[1]; }
    else if (/[a-z]/.test(c)) { /* 不支持相对指令 */ }
  }
  return pts;
}

/** 生成 RGBA 像素（不依赖 canvas：用扫描线填充 + 4×4 超采样抗锯齿）。 */
function render(shapes, size) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 3;
  const scale = size / 1024;
  const paint = (x, y, rgb) => {
    const o = (y * size + x) * 4;
    buf[o] = rgb[0]; buf[o + 1] = rgb[1]; buf[o + 2] = rgb[2]; buf[o + 3] = 255;
  };
  const hex = (c) => {
    if (!c || c === 'none' || c === '#00000000') return null;
    const h = c.replace('#', '');
    if (h.length === 6) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    if (h.length === 8) return [parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), parseInt(h.slice(6, 8), 16)];
    return null;
  };
  const gradColor = (fillStr, x, y, w, h) => {
    const m = /^url\(#([^)]+)\)$/.exec(fillStr || '');
    if (!m || !shapes.grads || !shapes.grads[m[1]]) return null;
    const g = shapes.grads[m[1]];
    const t = Math.min(1, Math.max(0,
      ((x / w - g.x1) * (g.x2 - g.x1) + (y / h - g.y1) * (g.y2 - g.y1)) /
      ((g.x2 - g.x1) ** 2 + (g.y2 - g.y1) ** 2 || 1)));
    for (let i = 0; i + 1 < g.stops.length; i++) {
      const a = g.stops[i], b = g.stops[i + 1];
      if (t >= a.off && t <= b.off) {
        const u = b.off > a.off ? (t - a.off) / (b.off - a.off) : 0;
        const ca = hex(a.color), cb = hex(b.color);
        return [Math.round(ca[0] + (cb[0] - ca[0]) * u),
                Math.round(ca[1] + (cb[1] - ca[1]) * u),
                Math.round(ca[2] + (cb[2] - ca[2]) * u)];
      }
    }
    return hex(g.stops[g.stops.length - 1].color);
  };
  const inRoundRect = (px, py, s) => {
    const x = px / scale, y = py / scale;
    if (x < s.x || y < s.y || x > s.x + s.w || y > s.y + s.h) return false;
    const r = s.rx;
    if (r <= 0) return true;
    const cx = Math.min(Math.max(x, s.x + r), s.x + s.w - r);
    const cy = Math.min(Math.max(y, s.y + r), s.y + s.h - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r || (x >= s.x + r && x <= s.x + s.w - r) || (y >= s.y + r && y <= s.y + s.h - r);
  };
  for (const s of shapes) {
    if (s.kind === 'rect') {
      const c0 = hex(s.fill);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (inRoundRect(x, y, s)) {
        const c = c0 || gradColor(s.fill, x * scale, y * scale, 1024, 1024);
        if (c) paint(x, y, c);
      }
    } else if (s.kind === 'circle') {
      const c0 = hex(s.fill);
      const isGrad = /^url\(#/.test(s.fill || '');
      if (!c0 && !isGrad) continue;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const dx = x / scale - s.cx, dy = y / scale - s.cy;
        if (dx * dx + dy * dy <= s.r * s.r) {
          const c = c0 || gradColor(s.fill, x * scale, y * scale, 1024, 1024);
          if (c) paint(x, y, c);
        }
      }
    } else if (s.kind === 'path') {
      const pts = flatten(s.d);
      const fill = hex(s.fill);
      const isGradFill = /^url\(#/.test(s.fill || '');
      const stroke = hex(s.stroke);
      const sw = s.sw * scale;
      // 扫描线填充（奇偶规则）
      if (fill || isGradFill) {
        for (let y = 0; y < size; y++) {
          const sy = y / scale + 0.5 / scale;
          const xs = [];
          for (let k = 0; k < pts.length; k++) {
            const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length];
            if ((y1 <= sy && y2 > sy) || (y2 <= sy && y1 > sy)) xs.push(x1 + (sy - y1) / (y2 - y1) * (x2 - x1));
          }
          xs.sort((a, b) => a - b);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const xa = Math.max(0, Math.floor(xs[k] * scale)), xb = Math.min(size - 1, Math.ceil(xs[k + 1] * scale));
            for (let x = xa; x <= xb; x++) {
              const c = fill || gradColor(s.fill, x * scale, y * scale, 1024, 1024);
              if (c) paint(x, y, c);
            }
          }
        }
      }
      if (stroke && sw > 0) {
        const r = Math.max(1, sw / 2);
        for (let k = 0; k < pts.length; k++) {
          const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length];
          const xa = Math.max(0, Math.floor(Math.min(x1, x2) * scale - r)), xb = Math.min(size - 1, Math.ceil(Math.max(x1, x2) * scale + r));
          const ya = Math.max(0, Math.floor(Math.min(y1, y2) * scale - r)), yb = Math.min(size - 1, Math.ceil(Math.max(y1, y2) * scale + r));
          const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
          for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
            const px = x / scale, py = y / scale;
            let t = ((px - x1) * dx + (py - y1) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            const qx = x1 + t * dx - px, qy = y1 + t * dy - py;
            if (qx * qx + qy * qy <= (r / scale) ** 2) paint(x, y, stroke);
          }
        }
      }
    }
  }
  return buf;
}

/** 极简 PNG 编码（RGBA8，无滤波）。 */
function png(buf, size) {
  const zlib = require('zlib');
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    buf.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const table = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const SVG = process.argv[2] || path.join(ROOT, 'tools/gen/dsfc.svg');
const svg = fs.readFileSync(SVG, 'utf8');
const shapes = parseSvg(svg);

// 光栅化：优先用 cairosvg（完整支持渐变/透明度），失败再退回内置渲染器
function rasterize(size, outPath) {
  try {
    execFileSync('python3', ['-c',
      'import sys, cairosvg; cairosvg.svg2png(url=sys.argv[1], write_to=sys.argv[2], output_width=' + size + ', output_height=' + size + ')',
      SVG, outPath], { stdio: 'ignore' });
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 0) return true;
  } catch (e) { /* fall through */ }
  return false;
}

// 传统图标（圆角渐变底）
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [d, px] of Object.entries(densities)) {
  const out = path.join(RES, 'mipmap-' + d, 'ic_launcher.png');
  if (!rasterize(px, out)) fs.writeFileSync(out, png(render(shapes, px), px));
}
// 启动器可能忽略 anydpi 的自适应图标时，drawable 里也放一张高分辨率图
{
  const out = path.join(RES, 'drawable/ic_launcher.png');
  if (!rasterize(192, out)) fs.writeFileSync(out, png(render(shapes, 192), 192));
}

// 自适应图标：背景层用渐变（drawable/ic_launcher_background.xml），前景层只放主体
// 主体按 phi 比例缩放：主气泡宽 476 / 高 294 = 1.618，占安全区（72dp）的约 62%
const scale = 72 / 1024, tx = (108 - 1024 * scale) / 2;
const group = (inner) => '<group android:translateX="' + tx.toFixed(2) + '" android:translateY="' + tx.toFixed(2) +
  '" android:scaleX="' + scale.toFixed(5) + '" android:scaleY="' + scale.toFixed(5) + '">' + inner + '</group>';
const pathOf = (s2) => s2.d.replace(/<[^>]*>/g, '');
const dot = shapes.filter((s2) => s2.kind === 'circle');
const paths = shapes.filter((s2) => s2.kind === 'path');
const fg = group(paths.map((p) => {
  const fill = p.fill && p.fill !== 'none' ? (p.fill === '#FFFFFF' || p.fill === '#ffffff' ? '#FFFFFFFF' : p.fill) : '#00000000';
  const stroke = p.stroke ? p.stroke : null;
  return '<path android:pathData="' + pathOf(p).replace(/\s+/g, ' ').trim() + '" android:fillColor="' + (fill.startsWith('url') ? '#FFFFFFFF' : fill) + '"' +
    (stroke ? ' android:strokeColor="' + stroke + '" android:strokeWidth="' + p.sw + '" android:strokeLineJoin="round"' : '') + '/>';
}).join('\n        '));
const dots = group(dot.map((c) => '<path android:pathData="M' + (c.cx - c.r) + ',' + c.cy + ' a' + c.r + ',' + c.r +
  ' 0 1,0 ' + (2 * c.r) + ',0 a' + c.r + ',' + c.r + ' 0 1,0 ' + (-2 * c.r) + ',0 Z" android:fillColor="' + (c.fill.startsWith('url') ? '#3A67FE' : c.fill) + '"/>').join('\n        '));
const head = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n' +
  '    android:width="108dp" android:height="108dp"\n    android:viewportWidth="108" android:viewportHeight="108">\n';
fs.writeFileSync(path.join(RES, 'drawable/ic_launcher_foreground.xml'), head + '        ' + fg + '\n        ' + dots + '\n</vector>\n');
// monochrome 用纯黑前景（系统按主题着色）
const mono = head + '        ' + fg.replace(/#FFFFFF/g, '#000000') + '\n        ' +
  dots.replace(/fillColor="#3A67FE"/g, 'fillColor="#000000"').replace(/fillColor="#FFFFFF"/g, 'fillColor="#000000"') + '\n</vector>\n';
fs.writeFileSync(path.join(RES, 'drawable/ic_launcher_monochrome.xml'), mono);
// 自适应背景：渐变
const bg = '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n' +
  '    xmlns:aapt="http://schemas.android.com/aapt"\n' +
  '    android:width="108dp" android:height="108dp"\n' +
  '    android:viewportWidth="108" android:viewportHeight="108">\n' +
  '  <path android:pathData="M0,0h108v108h-108z">\n' +
  '    <aapt:attr name="android:fillColor">\n' +
  '      <gradient android:type="linear" android:startX="0" android:startY="0"\n' +
  '          android:endX="108" android:endY="108"\n' +
  '          android:startColor="#5B8CFF" android:centerColor="#3A67FE" android:endColor="#2A4FE6" />\n' +
  '    </aapt:attr>\n' +
  '  </path>\n' +
  '</vector>\n';
fs.writeFileSync(path.join(RES, 'drawable/ic_launcher_background.xml'), bg);
// 自适应图标清单：背景层 + 前景层 + 单色层
const adaptive = '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '  <background android:drawable="@drawable/ic_launcher_background" />\n' +
  '  <foreground android:drawable="@drawable/ic_launcher_foreground" />\n' +
  '  <monochrome android:drawable="@drawable/ic_launcher_monochrome" />\n' +
  '</adaptive-icon>\n';
fs.mkdirSync(path.join(RES, 'mipmap-anydpi-v26'), { recursive: true });
fs.writeFileSync(path.join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptive);
fs.writeFileSync(path.join(RES, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive);
console.log('icons written');
