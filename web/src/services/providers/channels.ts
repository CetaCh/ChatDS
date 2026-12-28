import { create } from 'zustand'
import { setProvider, type ProviderKind, type ProviderConfig } from './index.js'

/** 渠道协议：对应底层请求协议 */
export type ChannelProtocol = 'openai' | 'anthropic' | 'responses'

/** 一个模型渠道（对应截图里的渠道卡片/编辑页） */
export type Channel = {
  id: string
  name: string
  protocol: ChannelProtocol
  baseUrl: string
  apiKey: string
  /** 自定义请求头（可选） */
  headers: { name: string; value: string }[]
  /** 可用模型名列表 */
  models: string[]
  /** 是否可用（有 key + 有模型） */
  enabled: boolean
  /** 官方公共 API 渠道（DeepSeek/OpenAI/Claude） */
  official?: 'deepseek' | 'openai' | 'claude'
}

const KEY = 'chat-demo:channels'
const DEFAULT_KEY = 'chat-demo:channel-default'

const LEGACY_NEW_DEFAULT: { mode: 'last' | 'fixed'; channelId: string } = {
  mode: 'fixed',
  channelId: '',
}

type DefaultState = { mode: 'last' | 'fixed'; channelId: string }

export const useChannelDefault = create<DefaultState>(() => {
  try {
    const raw = localStorage.getItem(DEFAULT_KEY)
    if (raw) {
      const o = JSON.parse(raw) as Partial<DefaultState>
      return {
        mode: o.mode === 'last' ? 'last' : 'fixed',
        channelId: typeof o.channelId === 'string' ? o.channelId : '',
      }
    }
  } catch {
    /* ignore */
  }
  return { ...LEGACY_NEW_DEFAULT }
})

export const setChannelDefault = (patch: Partial<DefaultState>) => {
  const next = { ...useChannelDefault.getState(), ...patch }
  useChannelDefault.setState(next)
  try {
    localStorage.setItem(DEFAULT_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

const PROTO_TO_KIND: Record<ChannelProtocol, ProviderKind> = {
  openai: 'custom',
  anthropic: 'anthropic',
  responses: 'custom',
}

const seedChannels = (): Channel[] => [
  {
    id: 'deepseek-official',
    name: 'DeepSeek',
    protocol: 'anthropic',
    baseUrl: 'https://api.deepseek.com',
    apiKey: '',
    headers: [],
    models: [],
    enabled: false,
    official: 'deepseek',
  },
  {
    id: 'openai-official',
    name: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    headers: [],
    models: [],
    enabled: false,
    official: 'openai',
  },
  {
    id: 'claude-official',
    name: 'Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    apiKey: '',
    headers: [],
    models: [],
    enabled: false,
    official: 'claude',
  },
]

const readChannels = (): Channel[] => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as Channel[]
    }
  } catch {
    /* ignore */
  }
  return seedChannels()
}

export const useChannels = create<{ list: Channel[] }>(() => ({ list: readChannels() }))

export const saveChannels = (list: Channel[]) => {
  useChannels.setState({ list })
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
  syncActiveChannelToProvider()
}

/** 把当前「固定默认」渠道同步到 chat/tts/asr 的 provider 配置，保证请求链路不变 */
export const syncActiveChannelToProvider = () => {
  const st = useChannelDefault.getState()
  const list = useChannels.getState().list
  const active =
    st.mode === 'fixed' ? list.find((c) => c.id === st.channelId) : list.find((c) => c.enabled)
  if (!active) return
  const cfg: Partial<ProviderConfig> = {
    kind: PROTO_TO_KIND[active.protocol],
    baseUrl: active.baseUrl,
    apiKey: active.apiKey,
    model: active.models[0] ?? '',
  }
  ;(['chat', 'tts', 'asr'] as const).forEach((cap) => setProvider(cap, cfg))
}

export const addChannel = (c: Partial<Channel>): Channel => {
  const list = useChannels.getState().list
  const next: Channel = {
    id: 'ch-' + Date.now().toString(36),
    name: c.name ?? '新渠道',
    protocol: c.protocol ?? 'openai',
    baseUrl: c.baseUrl ?? '',
    apiKey: c.apiKey ?? '',
    headers: c.headers ?? [],
    models: c.models ?? [],
    enabled: false,
    ...(c.official ? { official: c.official } : {}),
  }
  saveChannels([...list, next])
  return next
}

export const updateChannel = (id: string, patch: Partial<Channel>) => {
  const list = useChannels.getState().list.map((c) =>
    c.id === id ? { ...c, ...patch } : c
  )
  saveChannels(list)
}

export const deleteChannel = (id: string) => {
  const list = useChannels.getState().list.filter((c) => c.id !== id)
  saveChannels(list)
}
