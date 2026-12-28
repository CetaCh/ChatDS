import { encodeTransfer, decodeTransfer, type TransferKind, type TransferPack } from './code.js'

/** localStorage 中属于「美化」的键：只导出这些就是美化导入码 */
const APPEARANCE_KEYS = ['chat-demo:appearance', 'chat-demo:appearance-session'] as const

/** 角色卡相关键 */
const CARD_KEYS = [
  'chat-demo:characters',
  'chat-demo:groups',
  'chat-demo:roleplay-me',
  'chat-demo:session-roles',
] as const

/** 换机时导出/导入的全部键（排除设备标识、缓存等） */
const FULL_KEYS = [
  'chat-demo:api-key',
  'chat-demo:locale',
  'chat-demo:theme-preference',
  'chat-demo:tts-voice',
  'chat-demo:thinking',
  'chat-demo:search',
  'chat-demo:sider-collapsed',
  'chat-demo:device-type',
  'chat-demo:font-scale',
  'chat-demo:font-scale-mode',
  'chat-demo:enhance',
  'chat-demo:enhance-scene',
  'chat-demo:turbo',
  'chat-demo:turbo-features',
  'chat-demo:turbo-disabled',
  'chat-demo:context-limit',
  'chat-demo:auto-collapse-thinking',
  'chat-demo:global-preference',
  'chat-demo:raw-request',
  'chat-demo:raw-headers',
  'chat-demo:raw-enabled',
  'chat-demo:raw-merge-mode',
  'chat-demo:moderation-enabled',
  'chat-demo:moderation-level',
  'chat-demo:moderation-custom-words',
  'chat-demo:haptics',
  'chat-demo:thinking-depth',
  'chat-demo:reply-word-limit',
  'chat-demo:step-token-limit',
  'chat-demo:segmented-reply',
  'chat-demo:lite-mode',
  'chat-demo:enter-to-newline',
  'chat-demo:providers',
  'chat-demo:advanced-providers',
  'chat-demo:channels',
  'chat-demo:channel-default',
  'chat-demo:bookmarks',
  'chat-demo:appearance',
  'chat-demo:appearance-session',
  'chat-demo:characters',
  'chat-demo:groups',
  'chat-demo:roleplay-me',
  'chat-demo:session-roles',
  'chat-demo:wechat-mode',
  'chat-demo:wechat-profile',
  'chat-demo:wechat-convs',
  'chat-demo:wechat-msgs',
  'chat-demo:wechat-moments',
  'chat-demo:turbo-css',
]

const readKeys = (keys: readonly string[]): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const k of keys) {
    try {
      const v = localStorage.getItem(k)
      if (v !== null) out[k] = v
    } catch {
      /* ignore */
    }
  }
  return out
}

/** 点选「换机」时，若勾选了携带 API Key 则带上 */
export const buildPack = (
  kind: TransferKind,
  opts: { withApiKey?: boolean; withSessions?: boolean; sessions?: unknown[] } = {}
): TransferPack => {
  const base = { v: 1 as const, createdAt: Date.now(), note: '' }
  if (kind === 'appearance') {
    return { ...base, kind, data: readKeys(APPEARANCE_KEYS) }
  }
  if (kind === 'cards') {
    return { ...base, kind, data: readKeys([...CARD_KEYS, 'chat-demo:appearance']) }
  }
  // full
  const keys = opts.withApiKey ? FULL_KEYS : FULL_KEYS.filter((k) => k !== 'chat-demo:api-key')
  const data = readKeys(keys)
  const apiKey = opts.withApiKey ? readKeys(['chat-demo:api-key'])['chat-demo:api-key'] : undefined
  const pack: TransferPack = { ...base, kind, data }
  if (apiKey) {
    pack.apiKey = apiKey
    delete pack.data['chat-demo:api-key']
  }
  if (opts.withSessions && opts.sessions) pack.sessions = opts.sessions
  return pack
}

export type TransferResult = {
  kind: TransferKind
  /** 写入了哪些键 */
  keys: string[]
  /** 附带说明/需要注意的点 */
  note: string
}

/**
 * 把导入码里的数据写回 localStorage。
 * - appearance：仅覆盖美化项（不动其它设置），并刷新界面
 * - cards：合并角色/群组（按 id 去重，保留本地已有的）
 * - full：写入全部键，需重新加载页面生效
 */
export const applyPack = (pack: TransferPack): TransferResult => {
  const keys: string[] = []
  let note = ''
  if (pack.kind === 'appearance') {
    for (const [k, v] of Object.entries(pack.data)) {
      try {
        localStorage.setItem(k, v)
        keys.push(k)
      } catch {
        /* ignore */
      }
    }
    note = '已应用美化设置；如果页面没有立即变化，刷新一次即可。'
    return { kind: 'appearance', keys, note }
  }
  if (pack.kind === 'cards') {
    // 合并：角色/群组按 id 合并
    for (const [k, v] of Object.entries(pack.data)) {
      if (k === 'chat-demo:characters' || k === 'chat-demo:groups') {
        const local = safeJson(localStorage.getItem(k)) as unknown
        const incoming = safeJson(v) as unknown
        const merged = mergeList(local, incoming)
        localStorage.setItem(k, JSON.stringify(merged))
        keys.push(k)
      } else {
        try {
          localStorage.setItem(k, v)
          keys.push(k)
        } catch {
          /* ignore */
        }
      }
    }
    note = '已导入角色卡，刷新后可在角色列表里看到。'
    return { kind: 'cards', keys, note }
  }
  // full
  for (const [k, v] of Object.entries(pack.data)) {
    try {
      localStorage.setItem(k, v)
      keys.push(k)
    } catch {
      /* ignore */
    }
  }
  if (pack.apiKey) {
    try {
      localStorage.setItem('chat-demo:api-key', pack.apiKey)
      keys.push('chat-demo:api-key')
    } catch {
      /* ignore */
    }
  }
  note = '已写入全部数据，需要刷新一次页面生效。'
  return { kind: 'full', keys, note }
}

const safeJson = (s: string | null): unknown => {
  if (!s) return null
  try {
    return JSON.parse(s)
  } catch {
    return null
  }
}

/** 合并两个列表（按 id），保留本地已有的同 id 项 */
const mergeList = (local: unknown, incoming: unknown): unknown[] => {
  const a = Array.isArray(local) ? (local as { id?: string }[]) : []
  const b = Array.isArray(incoming) ? (incoming as { id?: string }[]) : []
  const map = new Map<string, unknown>()
  for (const item of a) if (item && item.id) map.set(String(item.id), item)
  for (const item of b) if (item && item.id && !map.has(String(item.id))) map.set(String(item.id), item)
  return Array.from(map.values())
}

/** 解析并应用一个导入码 */
export const importPack = (text: string): TransferResult | null => {
  const pack = decodeTransfer(text)
  if (!pack) return null
  return applyPack(pack)
}

export const packToString = (pack: TransferPack): string => encodeTransfer(pack)
