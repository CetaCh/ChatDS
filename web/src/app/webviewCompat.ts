/**
 * 低版本 WebView / 系统检测：启动时提示「部分功能受限」。
 *
 * 阈值与兼容工作一致：WebView 83（vivo Y31s，Android 11）是已知最低要支持的版本，
 * 且 Android 11 及以下在键盘抬起、inset 等能力上本就受限。
 * 仅提示，不阻断使用。
 */

/** 低于这个 Chrome/WebView 主版本就提示 */
const MIN_CHROME_MAJOR = 85
/** Android 版本低于这个就提示 */
const MIN_ANDROID_MAJOR = 12

type NativeInfo = { platform?: string; sdk?: number }

const readNativeInfo = (): NativeInfo | null => {
  try {
    const raw = (window as unknown as { DSFC_NATIVE?: { info?: () => string } }).DSFC_NATIVE?.info?.()
    if (!raw) return null
    const o = JSON.parse(raw) as NativeInfo
    return o && typeof o === 'object' ? o : null
  } catch {
    return null
  }
}

/** WebView 主版本（Chromium 内核）；不是 Chromium 内核返回 0 */
export const chromiumMajor = (): number => {
  try {
    const ua = navigator.userAgent || ''
    // Chrome/120.0.6099.193 或 Android 的 wv 标识
    const m = /(?:Chrome|Chromium)\/(\d+)/.exec(ua)
    if (m) return parseInt(m[1], 10) || 0
  } catch {
    /* ignore */
  }
  return 0
}

/** Android 主版本（含次版本号的整数形式，如 11）；非 Android 或解析不到返回 0 */
export const androidMajor = (): number => {
  const n = readNativeInfo()
  if (typeof n?.sdk === 'number') {
    // API 31 = Android 12，API 30 = Android 11
    if (n.sdk >= 34) return 14
    if (n.sdk >= 33) return 13
    if (n.sdk >= 31) return 12
    if (n.sdk >= 30) return 11
    return 10
  }
  try {
    const m = /Android\s+(\d+)/.exec(navigator.userAgent || '')
    if (m) return parseInt(m[1], 10) || 0
  } catch {
    /* ignore */
  }
  return 0
}

/** 是否为低版本环境（WebView 低于 85 或 Android 低于 12） */
export const isLegacyWebView = (): boolean => {
  try {
    const chrome = chromiumMajor()
    if (chrome > 0 && chrome < MIN_CHROME_MAJOR) return true
    const n = readNativeInfo()
    if (typeof n?.sdk === 'number' && n.sdk < 31) return true
    const android = androidMajor()
    if (android > 0 && android < MIN_ANDROID_MAJOR) return true
  } catch {
    /* ignore */
  }
  return false
}
