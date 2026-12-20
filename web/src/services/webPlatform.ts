/**
 * 网页版平台分流：
 * - 入口页 webapp.html：非完整功能，所有设备可用
 * - 入口页 webkitapp.html：WebKit 设备（iPhone / iPad / Safari，含无构建环境的 Apple 设备）完整功能，
 *   支持 Safari 添加到主屏幕全屏展示和左侧边缘侧滑返回
 *
 * 两个入口用同一份构建产物，只在入口 HTML 里标记当前页面，前端据此决定是否重定向。
 */

/** 页面入口类型，由入口 HTML 的 data 属性标注 */
export type WebEntry = 'webapp' | 'webkitapp'

/** 当前展示的是哪个入口页 */
export const getWebEntry = (): WebEntry =>
  document.documentElement.getAttribute('data-web-entry') === 'webkitapp' ? 'webkitapp' : 'webapp'

/**
 * 是否 WebKit 内核设备。
 * iPhone / iPad / iPod 全系是 WebKit；其他平台的 Safari/Firefox 可能混入 WebKit UA，
 * 用 `AppleWebKit` 且不是 Blink（Chrome/Edge 的 UA 也含 AppleWebKit）来判断。
 */
export const isWebKitDevice = (): boolean => {
  const ua = navigator.userAgent || ''
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua)
  const isSafari =
    /Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|Android/i.test(ua)
  // Blink 内核的 UA 同样含 AppleWebKit，要排除
  const isWebKit = /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|OPR/i.test(ua)
  return isAppleMobile || isSafari || isWebKit
}

/** 入口分流结果：redirect 表示应当跳到另一个入口页 */
export type EntryDecision =
  | { action: 'stay' }
  | { action: 'redirect'; to: WebEntry; toast: 'webkitOnly' | 'suggestWebkit' }

export const decideEntry = (entry: WebEntry, webkit: boolean): EntryDecision => {
  if (entry === 'webkitapp' && !webkit) {
    // 非 WebKit 设备进了 WebKit 专用页 → 跳回通用网页版，并提示仅 WebKit 兼容
    return { action: 'redirect', to: 'webapp', toast: 'webkitOnly' }
  }
  if (entry === 'webapp' && webkit) {
    // WebKit 设备进了通用页 → 提示前往 WebKit 完整版
    return { action: 'redirect', to: 'webkitapp', toast: 'suggestWebkit' }
  }
  return { action: 'stay' }
}

/** 另一个入口页的地址（保持相对路径，兼容子目录部署） */
export const entryHref = (to: WebEntry): string =>
  to === 'webkitapp' ? 'webkitapp.html' : 'webapp.html'

/** 运行时判断：当前入口是否为「网页版（非完整功能）」。
 * WebKit 完整版（webkitapp.html）视为完整功能，不走 App 独占提示。 */
export const isWebOnlyRuntime = (): boolean => {
  try {
    if (typeof __WEB_ONLY__ !== 'boolean' || !__WEB_ONLY__) return false
  } catch {
    return false
  }
  try {
    return getWebEntry() === 'webapp'
  } catch {
    return true
  }
}
