/**
 * 版本信息工具：区分正式 Release 与内部 Snapshot 测试版。
 *
 * 快照版版本名形如 "Snapshot Unstable 261225.00"（发布时写入 versionName），
 * 检查更新时若当前是快照版，则只提示“Snapshot 内部测试版本”，不与线上 Release 比较。
 */

declare const __APP_VERSION__: string
declare const __APP_VERSION_CODE__: number

/** 当前构建写的版本名（构建期常量，原生 info 取不到时回退用） */
export const builtVersionName = (): string =>
  typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : ''

/** 当前构建的版本码（构建期常量） */
export const builtVersionCode = (): number =>
  typeof __APP_VERSION_CODE__ === 'number' ? __APP_VERSION_CODE__ : 0

/** 版本名是否为 Snapshot 快照/内部测试版 */
export const isSnapshotName = (name: string | null | undefined): boolean =>
  typeof name === 'string' && /^snapshot\b/i.test(name.trim())

type NativeInfo = { version?: string; versionCode?: string | number; platform?: string }

/** 读取原生包信息（APK 安装环境），取不到返回 null */
export const readNativeInfo = (): NativeInfo | null => {
  try {
    const raw = (window as unknown as { DSFC_NATIVE?: { info?: () => string } }).DSFC_NATIVE?.info?.()
    if (!raw) return null
    const o = JSON.parse(raw) as NativeInfo
    if (!o || typeof o !== 'object') return null
    return o
  } catch {
    return null
  }
}

/** 当前运行版本名：原生包信息优先，其次构建期常量 */
export const currentVersionName = (): string => {
  const o = readNativeInfo()
  if (o?.version) return String(o.version)
  return builtVersionName()
}

/** 当前运行版本码：原生包信息优先，其次构建期常量 */
export const currentVersionCode = (): number => {
  const o = readNativeInfo()
  const code = parseInt(String(o?.versionCode ?? ''), 10)
  if (Number.isFinite(code) && code > 0) return code
  return builtVersionCode()
}

/** 当前是否为 Snapshot 内部测试版 */
export const isSnapshotBuild = (): boolean => isSnapshotName(currentVersionName())

/** 原生平台：'ios' / 'android' / 未知空字符串（网页版等） */
export const nativePlatform = (): string => {
  const o = readNativeInfo()
  return typeof o?.platform === 'string' ? o.platform.toLowerCase() : ''
}

/** 是否运行在 iOS 原生外壳（WKWebView）里 */
export const isIOSNative = (): boolean => nativePlatform() === 'ios'
