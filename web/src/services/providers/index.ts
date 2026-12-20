import { create } from 'zustand'
import { useSettings } from '../settings.js'

/** 能力类型 */
export type Capability = 'chat' | 'tts' | 'asr'

/** 供应商预设：DeepSeek 官方 + 常见兼容服务 */
export type ProviderKind =
  | 'deepseek'
  | 'openai'
  | 'anthropic'
  | 'siliconflow'
  | 'custom'
  | 'disabled'

export type ProviderConfig = {
  kind: ProviderKind
  /** 自定义 base URL（kind=custom 时使用，也可用来覆盖预设） */
  baseUrl: string
  apiKey: string
  /** 聊天模型名（chat 用） */
  model: string
  /** TTS 音色（tts 用） */
  voice: string
  /** 是否启用流式输出（chat 用，默认开） */
  stream?: boolean
}

const DEFAULTS: Record<Capability, ProviderConfig> = {
  chat: { kind: 'deepseek', baseUrl: '', apiKey: '', model: '', voice: '' },
  // voice 留空表示跟随设置页的「朗读音色」，非空时才覆盖
  tts: { kind: 'deepseek', baseUrl: '', apiKey: '', model: '', voice: '' },
  asr: { kind: 'deepseek', baseUrl: '', apiKey: '', model: '', voice: '' },
}

export const PROVIDER_LABELS: Record<ProviderKind, string> = {
  deepseek: 'DeepSeek 官方',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  siliconflow: '硅基流动',
  custom: '自定义（OpenAI 兼容）',
  disabled: '禁用',
}

/** 各预设的默认地址 */
export const PROVIDER_BASE: Partial<Record<ProviderKind, string>> = {
  deepseek: 'https://api.deepseek.com',
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  siliconflow: 'https://api.siliconflow.cn/v1',
}

const KEY = 'chat-demo:providers'
const ADVANCED_KEY = 'chat-demo:advanced-providers'

/** 是否开启「第三方接入（高级）」：关闭时只显示 DeepSeek Key 一个输入框 */
export const useAdvancedProviders = create<{ enabled: boolean }>(() => ({
  enabled: (() => {
    try {
      return localStorage.getItem(ADVANCED_KEY) === 'true'
    } catch {
      return false
    }
  })(),
}))

export const setAdvancedProviders = (enabled: boolean) => {
  useAdvancedProviders.setState({ enabled })
  try {
    localStorage.setItem(ADVANCED_KEY, String(enabled))
  } catch {
    /* ignore */
  }
}

type ProviderState = {
  chat: ProviderConfig
  tts: ProviderConfig
  asr: ProviderConfig
}

const read = (): ProviderState => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProviderState>
      const ttsMerged = { ...DEFAULTS.tts, ...(parsed.tts ?? {}) }
      // 旧版本把 voice 默认写成 'stella' 存了下来，会永久覆盖「朗读音色」设置。
      // 这里清掉这种"看起来像用户设置、其实是旧默认值"的情况。
      if (ttsMerged.voice === 'stella' && !(parsed.tts as { voiceSet?: boolean } | undefined)?.voiceSet) {
        ttsMerged.voice = ''
      }
      return {
        chat: { ...DEFAULTS.chat, ...(parsed.chat ?? {}) },
        tts: ttsMerged,
        asr: { ...DEFAULTS.asr, ...(parsed.asr ?? {}) },
      }
    }
  } catch {
    /* ignore */
  }
  return { ...DEFAULTS }
}

export const useProviders = create<ProviderState>(() => read())

export const setProvider = (cap: Capability, patch: Partial<ProviderConfig>) => {
  const next = { ...useProviders.getState(), [cap]: { ...useProviders.getState()[cap], ...patch } }
  useProviders.setState({ [cap]: next[cap] })
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

/** 从服务商的 /models 接口获取模型列表（DeepSeek 官方也支持） */
export const fetchModels = async (cap: Capability): Promise<string[]> => {
  const base = resolveBaseUrl(cap)
  const key = resolveApiKey(cap, useSettings.getState().apiKey)
  const url = base.replace(/\/$/, '') + '/models'
  const res = await fetch(url, {
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error('获取模型失败：' + res.status)
  const json = (await res.json()) as { data?: { id?: string }[] }
  const ids = (json.data ?? []).map((m) => m?.id).filter((x): x is string => !!x)
  if (ids.length === 0) throw new Error('服务商没有返回模型列表')
  return ids
}

/** 该能力是否被禁用 */
export const isDisabled = (cap: Capability) => useProviders.getState()[cap].kind === 'disabled'

/** 解析出该能力实际使用的 base URL */
export const resolveBaseUrl = (cap: Capability): string => {
  const cfg = useProviders.getState()[cap]
  if (cfg.baseUrl.trim()) return cfg.baseUrl.trim().replace(/\/$/, '')
  return PROVIDER_BASE[cfg.kind] ?? 'https://api.deepseek.com'
}

/** 解析出该能力实际使用的 API Key（留空则回落到全局 DeepSeek Key） */
export const resolveApiKey = (cap: Capability, fallback: string | null): string => {
  const cfg = useProviders.getState()[cap]
  // DeepSeek 官方能力只用全局 DeepSeek Key，不采用第三方供应商遗留的 Key
  if (cfg.kind === 'deepseek') return fallback || ''
  return cfg.apiKey.trim() || fallback || ''
}
