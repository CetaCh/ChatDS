/**
 * 调试日志：内存里保留最近若干条，界面可实时查看和复制。
 * 只在调试版里开启（构建时 __DEBUG_LOG__ 为 true）。
 */
export type LogEntry = { t: number; tag: string; msg: string }

declare const __DEBUG_LOG__: boolean

export const DEBUG_LOG_ENABLED = typeof __DEBUG_LOG__ === 'boolean' ? __DEBUG_LOG__ : false

const MAX = 500
let items: LogEntry[] = []
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((f) => f())

export const dlog = (tag: string, msg: string) => {
  if (!DEBUG_LOG_ENABLED) return
  items.push({ t: Date.now(), tag, msg })
  if (items.length > MAX) items = items.slice(-MAX)
  emit()
}

export const dlogError = (tag: string, e: unknown) => {
  const m = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  dlog(tag, '✗ ' + m)
}

export const subscribeLog = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const getLog = () => items

export const clearLog = () => {
  items = []
  emit()
}

export const logText = () =>
  items
    .map((e) => {
      const d = new Date(e.t)
      const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`
      return `[${time}] [${e.tag}] ${e.msg}`
    })
    .join('\n')
