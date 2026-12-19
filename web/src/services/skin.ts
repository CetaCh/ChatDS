/**
 * 皮肤与系统栏同步
 * 页面背景变化时把真实颜色告诉原生，让状态栏、导航栏、窗口底色一致。
 */
const toRgb = (hex: string): number => {
  const m = hex.replace('#', '').trim()
  if (m.length === 3) {
    const [r, g, b] = m.split('').map((c) => parseInt(c + c, 16))
    return (r << 16) | (g << 8) | b
  }
  const v = parseInt(m.slice(0, 6), 16)
  return Number.isFinite(v) ? v : 0
}

/** 从某个元素读不透明背景色 */
const readColor = (el: Element | null): string => {
  if (!el) return ''
  const bg = getComputedStyle(el).backgroundColor
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(bg)
  if (!m) return ''
  // 完全透明则视为没有背景
  if (m[4] !== undefined && Number(m[4]) < 0.1) return ''
  return '#' + [1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('')
}

/** 依次尝试：皮肤容器 → body → html */
const pageColor = (): string =>
  readColor(document.querySelector('[data-skin]')) ||
  readColor(document.body) ||
  readColor(document.documentElement)

export const syncSystemBarColor = (): void => {
  try {
    const hex = pageColor()
    if (!hex) return
    // 用实际生效主题判断（用户手动选了深色时，系统可能还是浅色）
    const isDark =
      document.body.hasAttribute('data-ds-dark-theme') ||
      document.body.classList.contains('dark')
    const native = (window as unknown as {
      DSFC_NATIVE?: { setSystemBarsColor?: (dark: boolean, rgb: number) => void }
    }).DSFC_NATIVE
    native?.setSystemBarsColor?.(isDark, toRgb(hex))
  } catch {
    /* 网页端没有原生桥，忽略 */
  }
}

/** 监听皮肤开关、系统深浅色变化，自动同步 */
export const watchSystemBarColor = (): (() => void) => {
  const run = () => setTimeout(syncSystemBarColor, 80)
  run()
  // 皮肤切换后可能还有一次渲染，补一次
  setTimeout(run, 400)

  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', run)

  // 监听 data-skin 与 class 变化
  const mo = new MutationObserver(run)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-skin', 'data-theme'] })
  const rootEl = document.getElementById('root')
  if (rootEl) {
    mo.observe(rootEl, { attributes: true, subtree: true, attributeFilter: ['class', 'style', 'data-skin'] })
  }

  return () => {
    mq.removeEventListener('change', run)
    mo.disconnect()
  }
}
