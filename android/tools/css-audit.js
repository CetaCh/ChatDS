/**
 * CSS 规则冲突审计：模拟浏览器的层叠规则，找出针对某元素最终生效的声明。
 * 用法: node tools/css-audit.js <selector> <property>
 */
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'app/src/main/assets/www');

function parse(css) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m, order = 0;
  while ((m = re.exec(css))) {
    const sels = m[1].split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean);
    for (const sel of sels) out.push({ sel, decls, order: order++ });
  }
  return out;
}

function specificity(sel) {
  const id = (sel.match(/#[\w-]+/g) || []).length;
  const cls = (sel.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+(?:\([^)]*\))?/g) || []).length;
  const el = (sel.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return id * 100 + cls * 10 + el;
}

function matches(el, sel) {
  const parts = sel.split(/\s+/).filter(Boolean);
  // 从右往左，逐个在后代链上找匹配
  let idx = parts.length - 1;
  let node = el;
  if (!matchSimple(node, parts[idx])) return false;
  idx--;
  node = node.parent;
  while (idx >= 0 && node) {
    if (matchSimple(node, parts[idx])) idx--;
    node = node.parent;
  }
  return idx < 0;
}
function matchSimple(node, p) {
  if (!node) return false;
  const tokens = p.match(/^([a-zA-Z][\w-]*)?((?:[.#][\w-]+)*)$/);
  if (!tokens) return false;
  if (tokens[1] && node.tag !== tokens[1]) return false;
  const cls = (tokens[2].match(/\.[\w-]+/g) || []).map((x) => x.slice(1));
  const ids = (tokens[2].match(/#[\w-]+/g) || []).map((x) => x.slice(1));
  if (ids.length && !ids.every((i) => node.id === i)) return false;
  return cls.every((c) => node.classes.has(c));
}

function audit(targetSel, prop) {
  const css = fs.readFileSync(path.join(dir, 'assets/app.css'), 'utf8');
  const rules = parse(css);
  // 构造目标元素链：body.is-shell > #app > .main > .topbar(等)
  const chain = { tag: 'html', classes: new Set(), parent: null };
  const body = { tag: 'body', classes: new Set(['is-shell']), parent: chain };
  const app = { tag: 'div', id: 'app', classes: new Set(), parent: body };
  const main = { tag: 'main', classes: new Set(['main']), parent: app };
  const tcls = (targetSel.match(/\.[\w-]+/g) || []).map((x) => x.slice(1));
  // sysbar / topbar 直接挂在 #app 下；composer 在 .main > .composer-wrap 内
  const isDirectApp = tcls.some((c) => c === 'sysbar' || c === 'topbar' || c === 'sidebar');
  const wrap = { tag: 'div', classes: new Set(['composer-wrap']), parent: main };
  const el = { tag: 'div', classes: new Set(tcls), parent: isDirectApp ? app : wrap };

  const hits = [];
  for (const r of rules) {
    if (!matches(el, r.sel)) continue;
    for (const d of r.decls) {
      const [k, ...rest] = d.split(':');
      if (!k || k.trim() !== prop) continue;
      const v = rest.join(':').trim();
      hits.push({ sel: r.sel, value: v, spec: specificity(r.sel), important: /!important/.test(v), order: r.order });
    }
  }
  hits.sort((a, b) => {
    if (a.important !== b.important) return a.important ? 1 : -1;
    if (a.spec !== b.spec) return a.spec - b.spec;
    return a.order - b.order;
  });
  return hits;
}

const sel = process.argv[2], prop = process.argv[3];
const hits = audit(sel, prop);
console.log('目标:', sel, '属性:', prop);
for (const h of hits) {
  console.log(`  ${h.important ? '!' : ' '} spec=${h.spec} order=${h.order} ${h.sel} => ${h.value}`);
}
if (hits.length) console.log('>>> 最终生效:', hits[hits.length - 1].value, ' (来自', hits[hits.length - 1].sel + ')');
else console.log('>>> 无匹配规则');
