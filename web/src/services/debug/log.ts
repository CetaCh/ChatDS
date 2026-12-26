/**
 * 调试日志：内存里保留最近若干条，界面可实时查看和复制。
 *
 * 默认始终记录（压缩/生产构建也会开），是否展示由界面决定；
 * 打开方式：设置 → 调试 → 日志。日志分三类：
 *   ui    —— 界面点击/交互
 *   tool  —— Turbo 工具调用与结果
 *   api   —— AI 请求发起与返回
 */
export type LogKind = 'ui' | 'tool' | 'api'

export type LogEntry = {
  t: number
  kind: LogKind
  tag: string
  msg: string
  /** 额外详情（例如请求体片段、工具参数），展开时查看 */
  detail?: string
  /** 工具调用专用：指令名、参数、结果与状态 */
  tool?: {
    name: string
    args: string
    result?: string
    ok: boolean
    /** 执行耗时（毫秒） */
    ms?: number
  }
}

const MAX = 1200
let items: LogEntry[] = []
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((f) => f())

const push = (e: LogEntry) => {
  items.push(e)
  if (items.length > MAX) items = items.slice(-MAX)
  emit()
}

/** 兼容旧调用：dlog(tag, msg) */
export const dlog = (tag: string, msg: string, detail?: string) => {
  push({ t: Date.now(), kind: 'ui', tag, msg, detail })
}

export const dlogError = (tag: string, e: unknown) => {
  const m = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  push({ t: Date.now(), kind: 'ui', tag, msg: '✗ ' + m })
}

/** 界面点击等交互日志 */
export const logUi = (label: string, detail?: string) => {
  push({ t: Date.now(), kind: 'ui', tag: 'ui', msg: label, detail })
}

/** Turbo 工具调用日志：记录完整调用信息（参数 + 结果），支持展开查看 */
export const logTool = (
  name: string,
  args: string,
  result: string,
  ok: boolean,
  ms?: number
) => {
  const head = ok ? '工具调用' : '工具调用失败'
  const cost = typeof ms === 'number' ? `（${ms}ms）` : ''
  push({
    t: Date.now(),
    kind: 'tool',
    tag: 'tool',
    msg: `${head}：${name}${cost}`,
    detail:
      `指令：${name}\n` +
      `参数：${args || '(空)'}\n` +
      `状态：${ok ? '成功' : '失败'}${cost}\n` +
      `结果：${result || '(无输出)'}`,
    tool: { name, args, result, ok, ms },
  })
}

/** 工具调用开始记录（用于看到调用时序，配合 logTool 完成记录） */
export const logToolStart = (name: string, args: string) => {
  push({
    t: Date.now(),
    kind: 'tool',
    tag: 'tool',
    msg: `开始调用：${name}`,
    detail: `指令：${name}\n参数：${args || '(空)'}`,
    tool: { name, args, ok: true },
  })
}

/** AI 请求日志：发起 / 返回 / 失败 */
export const logApi = (msg: string, detail?: string) => {
  push({ t: Date.now(), kind: 'api', tag: 'api', msg, detail })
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

const pad2 = (n: number) => String(n).padStart(2, '0')
const pad3 = (n: number) => String(n).padStart(3, '0')

export const formatTime = (t: number) => {
  const d = new Date(t)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${pad3(d.getMilliseconds())}`
}

export const logText = (kind?: LogKind) =>
  items
    .filter((e) => !kind || e.kind === kind)
    .map((e) => {
      const head = `[${formatTime(e.t)}] [${e.kind}/${e.tag}] ${e.msg}`
      const detail = e.detail ? '\n    ' + e.detail.replace(/\n/g, '\n    ') : ''
      return head + detail
    })
    .join('\n')

/** 统计各类型条数 */
export const logCounts = () => items.reduce(
  (acc, e) => {
    acc[e.kind] += 1
    return acc
  },
  { ui: 0, tool: 0, api: 0 } as Record<LogKind, number>
)
