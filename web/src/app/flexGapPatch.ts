/**
 * flex gap 兜底（Chrome < 84 / vivo Y31s WebView 83）。
 *
 * 这些浏览器不支持 flex 容器上的 gap，元素会贴在一起。
 * 这里在运行时给所有 flex 容器生成一条 CSS 规则：
 * 用子元素的 margin 模拟 gap（margin 值读取该容器的 computed gap）。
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

/** 给容器生成唯一 class 并注入 margin 规则 */
const patchContainers = (root: ParentNode): void => {
  const style = document.getElementById('dsfc-flex-gap') as HTMLStyleElement | null
  if (!style) {
    return
  }
  let css = ''
  const els = root.querySelectorAll<HTMLElement>('*')
  for (let i = 0; i < els.length; i += 1) {
    const el = els[i]
    const cs = getComputedStyle(el)
    if (cs.display !== 'flex' && cs.display !== 'inline-flex') {
      continue
    }
    const rowGap = parseFloat(cs.rowGap || '0') || 0
    const colGap = parseFloat(cs.columnGap || '0') || 0
    if (rowGap <= 0 && colGap <= 0) {
      continue
    }
    const dir = cs.flexDirection
    let cls = el.getAttribute('data-fgap')
    if (!cls) {
      cls = 'g' + Math.random().toString(36).slice(2, 8)
      el.setAttribute('data-fgap', cls)
    }
    if (dir.startsWith('column')) {
      css += `[data-fgap="${cls}"] > * + *{margin-top:${rowGap}px !important}`
    } else if (dir === 'row-reverse') {
      css += `[data-fgap="${cls}"] > * + *{margin-right:${colGap}px !important}`
    } else {
      css += `[data-fgap="${cls}"] > * + *{margin-left:${colGap}px !important}`
    }
  }
  if (css) {
    style.appendChild(document.createTextNode(css))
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
  style.id = 'dsfc-flex-gap'
  document.head.appendChild(style)
  const run = () => {
    try {
      patchContainers(document)
    } catch {
      /* ignore */
    }
  }
  run()
  // 动态新增的元素也要处理（节流）
  let timer = 0
  const observer = new MutationObserver(() => {
    if (timer) {
      return
    }
    timer = window.setTimeout(() => {
      timer = 0
      run()
    }, 300)
  })
  observer.observe(document.body, { childList: true, subtree: true })
}
