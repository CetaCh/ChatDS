/**
 * 设备控制：电量 / 分辨率 / 系统 / CPU / GPU / 内存 / 震动。
 *
 * 原生（DSFC）提供 deviceInfo() 与 vibrate(ms)；网页端用浏览器 API 兜底。
 * 所有读取都不弹窗；震动直接执行，无需确认。
 */

export type DeviceInfo = {
  battery?: number
  charging?: boolean
  screenWidth?: number
  screenHeight?: number
  density?: number
  sdk?: number
  osVersion?: string
  brand?: string
  model?: string
  device?: string
  manufacturer?: string
  cpuFreqMHz?: string
  cpuAbi?: string
  memTotal?: number
  memAvail?: number
  lowMemory?: boolean
  gpu?: string | null
}

type NativeBridge = {
  deviceInfo?: () => string
  vibrate?: (ms: number) => void
}

const native = (): NativeBridge | undefined =>
  (window as unknown as { DSFC_NATIVE?: NativeBridge }).DSFC_NATIVE

/** 读取设备信息：原生优先，取不到时尽量从 Web API 补 */
export const readDeviceInfo = (): DeviceInfo => {
  let info: DeviceInfo = {}
  try {
    const raw = native()?.deviceInfo?.()
    if (raw) info = JSON.parse(raw) as DeviceInfo
  } catch {
    /* ignore */
  }
  // Web 兜底：屏幕分辨率、UA 里的系统
  try {
    if (typeof window !== 'undefined' && window.screen) {
      info.screenWidth ??= window.screen.width
      info.screenHeight ??= window.screen.height
      const dpr = window.devicePixelRatio
      if (dpr && info.density == null) info.density = dpr
    }
  } catch {
    /* ignore */
  }
  try {
    if (!info.osVersion && typeof navigator !== 'undefined') {
      const m = /Android\s+([\d.]+)/.exec(navigator.userAgent)
      if (m) info.osVersion = m[1]
    }
  } catch {
    /* ignore */
  }
  return info
}

/** 格式化设备信息为可读文本（给 AI 工具结果与调试面板用） */
export const formatDeviceInfo = (info: DeviceInfo): string => {
  const lines: string[] = []
  if (info.battery != null) {
    lines.push(`电量：${info.battery}%${info.charging ? '（充电中）' : ''}`)
  }
  if (info.screenWidth != null && info.screenHeight != null) {
    lines.push(`分辨率：${info.screenWidth}×${info.screenHeight}`)
  }
  const os = [info.osVersion, info.sdk != null ? `API ${info.sdk}` : ''].filter(Boolean).join(' / ')
  if (os) lines.push(`系统：${os}`)
  const dev = [info.manufacturer, info.model].filter(Boolean).join(' ')
  if (dev) lines.push(`设备：${dev}`)
  if (info.cpuFreqMHz) lines.push(`CPU 频率：${info.cpuFreqMHz} MHz`)
  if (info.cpuAbi) lines.push(`CPU 架构：${info.cpuAbi}`)
  if (info.gpu) lines.push(`GPU：${info.gpu}`)
  if (info.memTotal != null) {
    const total = (info.memTotal / 1024 / 1024 / 1024).toFixed(1)
    const avail = info.memAvail != null ? (info.memAvail / 1024 / 1024 / 1024).toFixed(1) : null
    lines.push(`内存：${avail != null ? `可用 ${avail}GB / ` : ''}共 ${total}GB`)
  }
  return lines.length ? lines.join('\n') : '无法读取设备信息'
}

/** 震动：原生 vibrate 优先，网页兜底 navigator.vibrate；不弹窗 */
export const vibrateDevice = (ms = 200): void => {
  try {
    const n = native()
    if (n?.vibrate) {
      n.vibrate(ms)
      return
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms)
    }
  } catch {
    /* ignore */
  }
}

/** 是否可控制设备（运行在原生壳里） */
export const hasDeviceControl = (): boolean => {
  const n = native()
  return typeof n?.deviceInfo === 'function' || typeof n?.vibrate === 'function'
}
