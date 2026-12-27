/**
 * flex gap 兜底（Chrome < 84 / vivo Y31s WebView 83）。
 *
 * 这些浏览器不支持 flex 容器上的 gap，元素会贴在一起。
 * 实现要点（低端机性能敏感）：
 *  - 只处理 MutationObserver 报告的新增节点，不全量扫描 DOM
 *  - 用 data-fgap 记录已处理过的容器，跳过重复计算
 *  - 合并到一次 rAF，避免多个 Mutation 触发重复计算
 */

let installed = false

const supportsFlexGap = (): boolean => {
  try {
    const probe = document.createElement('div')
    probe.style.cssText =
      'display:flex;column-gap:10px;position:fixed;left:-9999px;top:-9999px;visibility:hidden;'
    const a = document.createElement('div')
    const b = document.createElement('div')
    a.style.cssText = 'width:10px;height:10px;'
    b.style.cssText = 'width:10px;height:10px;'
    probe.append(a, b)
    document.body.appendChild(probe)
    const gap = b.getBoundingClientRect().left - a.getBoundingClientRect().right
    probe.remove()
    return gap >= 5
  } catch {
    return true
  }
}

const STYLE_ID = 'dsfc-flex-gap'
let ruleSeq = 0

/** 收集一个元素（及其子树）里的 flex 容器并生成规则 */
const collectRules = (root: Element, css: string[]): void => {
  const candidates: Element[] = []
  const visit = (el: Element) => {
    candidates.push(el)
    const children = el.children
    for (let i = 0; i < children.length; i += 1) {
      visit(children[i])
    }
  }
  visit(root)

  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i] as HTMLElement
    if (el.hasAttribute('data-fgap')) {
      continue
    }
    const cs = getComputedStyle(el)
    if (cs.display !== 'flex' && cs.display !== 'inline-flex') {
      continue
    }
    const rowGap = parseFloat(cs.rowGap || '0') || 0
    const colGap = parseFloat(cs.columnGap || '0') || 0
    if (rowGap <= 0 && colGap <= 0) {
      continue
    }
    const cls = 'g' + (ruleSeq += 1).toString(36)
    el.setAttribute('data-fgap', cls)
    const dir = cs.flexDirection
    if (dir.startsWith('column')) {
      css.push(`[data-fgap="${cls}"]>*+*{margin-top:${rowGap}px!important}`)
    } else if (dir === 'row-reverse') {
      css.push(`[data-fgap="${cls}"]>*+*{margin-right:${colGap}px!important}`)
    } else {
      css.push(`[data-fgap="${cls}"]>*+*{margin-left:${colGap}px!important}`)
    }
  }
}

export const installFlexGapPatch = (): void => {
  if (installed) {
    return
  }
  installed = true
  if (supportsFlexGap()) {
    return
  }
  const style = document.createElement('style')
  style.id = STYLE_ID
  document.head.appendChild(style)

  // 把生成的新规则合并写入：批量 + rAF 节流
  const pending: Element[] = []
  let scheduled = false
  const flush = () => {
    scheduled = false
    if (pending.length === 0) {
      return
    }
    const css: string[] = []
    for (let i = 0; i < pending.length; i += 1) {
      collectRules(pending[i], css)
    }
    pending.length = 0
    if (css.length > 0) {
      style.appendChild(document.createTextNode(css.join('')))
    }
  }
  const queue = (els: ArrayLike<Node>) => {
    for (let i = 0; i < els.length; i += 1) {
      const n = els[i]
      if (n.nodeType === 1) {
        pending.push(n as Element)
      }
    }
    if (pending.length > 0 && !scheduled) {
      scheduled = true
      requestAnimationFrame(flush)
    }
  }

  if (document.body) {
    queue([document.body])
  }
  const observer = new MutationObserver((mutations) => {
    for (let i = 0; i < mutations.length; i += 1) {
      const added = mutations[i].addedNodes
      if (added.length > 0) {
        queue(added)
      }
    }
  })
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true })
  }
}
