import { create } from 'zustand'
import { isWebOnlyRuntime } from './webPlatform.js'
import type { TtsVoice } from './api/speech.js'
import { normalizeLocation, type UserLocation } from './location.js'

export type Locale = 'zh-CN' | 'en-US'

/** 主题偏好；默认跟随系统 */
export type ThemePreference = 'light' | 'dark' | 'system'

/** 本机设置，存 localStorage：API Key、语言、主题、位置、朗读音色、深度思考与智能搜索开关、侧边栏收起状态 */
type Settings = {
  apiKey: string | null
  locale: Locale
  themePreference: ThemePreference
  location: UserLocation | null
  ttsVoice: TtsVoice
  thinking: boolean
  search: boolean
  siderCollapsed: boolean
  /** 设备类型：auto 按屏幕宽度自动判断，phone/tablet 手动指定布局 */
  deviceType: 'auto' | 'phone' | 'tablet'
  /** 请求原数据覆盖（设置 → 请求原数据） */
  rawRequest: string
  rawHeaders: string
  rawEnabled: boolean
  rawMergeMode: 'merge' | 'replace'
  /** 个人偏好：全局附加提示词，追加到系统提示词后 */
  globalPreference: string
  /** 内容审查调试（设置 → 内容审查） */
  moderationEnabled: boolean
  moderationLevel: 'off' | 'lenient' | 'standard' | 'strict' | 'custom'
  moderationCustomWords: string
  /** 字号系数（设置 → 字体大小） */
  fontScale: number
  /** 字号模式：manual 手动档位，system 跟随系统字体大小 */
  fontScaleMode: 'manual' | 'system'
  /** Enhance：效率提示词开关（不绕过安全规则；开启后作为永久记忆追加） */
  enhance: boolean
  /** 全局 Enhance 场景 */
  enhanceScene: string
  /** ChatDS Turbo：输出编排与压缩 */
  turbo: boolean
  /** Turbo 启用的能力 id；空表示全部 */
  turboFeatures: string[]
  /** Turbo 禁用的能力 id；优先级高于启用列表 */
  turboDisabled: string[]
  /** Turbo：兼容旧字段，会话级由 session.turbo 覆盖 */
  /** 上下文窗口上限（token），默认 1M，可用户修改 */
  contextLimit: number
  /** Liquid Glass（Android 原生毛玻璃）开关 */
  glassEnabled: boolean
  /** 触感反馈（按钮点按/长按震动） */
  haptics: boolean
  /** 思考深度：low / medium / high；空表示不传 */
  thinkingDepth: 'low' | 'medium' | 'high' | ''
  /** 回复字数上限（0 表示不限制） */
  replyWordLimit: number
  /** 单步 token 上限（0 表示不限制） */
  stepTokenLimit: number
  /** AI 分段消息：模型按 JSON 分段输出，拆成多条气泡 */
  segmentedReply: boolean
  /** 流畅模式：关闭动画与毛玻璃，适合低端机 */
  liteMode: boolean
}

const KEYS = {
  apiKey: 'chat-demo:api-key',
  locale: 'chat-demo:locale',
  location: 'chat-demo:location',
  themePreference: 'chat-demo:theme-preference',
  ttsVoice: 'chat-demo:tts-voice',
  thinking: 'chat-demo:thinking',
  search: 'chat-demo:search',
  siderCollapsed: 'chat-demo:sider-collapsed',
  deviceType: 'chat-demo:device-type',
  fontScale: 'chat-demo:font-scale',
  fontScaleMode: 'chat-demo:font-scale-mode',
  enhance: 'chat-demo:enhance',
  enhanceScene: 'chat-demo:enhance-scene',
  turbo: 'chat-demo:turbo',
  turboFeatures: 'chat-demo:turbo-features',
  turboDisabled: 'chat-demo:turbo-disabled',
  contextLimit: 'chat-demo:context-limit',
  autoCollapseThinking: 'chat-demo:auto-collapse-thinking',
  globalPreference: 'chat-demo:global-preference',
  rawRequest: 'chat-demo:raw-request',
  rawHeaders: 'chat-demo:raw-headers',
  rawEnabled: 'chat-demo:raw-enabled',
  rawMergeMode: 'chat-demo:raw-merge-mode',
  moderationEnabled: 'chat-demo:moderation-enabled',
  moderationLevel: 'chat-demo:moderation-level',
  moderationCustomWords: 'chat-demo:moderation-custom-words',
  glassEnabled: 'chat-demo:glass-enabled',
  haptics: 'chat-demo:haptics',
  thinkingDepth: 'chat-demo:thinking-depth',
  replyWordLimit: 'chat-demo:reply-word-limit',
  stepTokenLimit: 'chat-demo:step-token-limit',
  segmentedReply: 'chat-demo:segmented-reply',
  liteMode: 'chat-demo:lite-mode',
} as const

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string | null) => {
  try {
    if (value === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // 存储不可用时只在内存中生效
  }
}

/** 位置选择模式跟随浏览器语言，与应用内选择的界面语言无关。 */
export const isChineseBrowser = (): boolean =>
  (typeof navigator === 'undefined' ? 'zh' : navigator.language).toLowerCase().startsWith('zh')

const initialLocale = (): Locale => {
  const saved = read(KEYS.locale)
  if (saved === 'zh-CN' || saved === 'en-US') {
    return saved
  }
  return isChineseBrowser() ? 'zh-CN' : 'en-US'
}

const initialLocation = (): UserLocation | null => {
  try {
    const location = normalizeLocation(JSON.parse(read(KEYS.location) ?? 'null'))
    if (!location) {
      return null
    }
    return isChineseBrowser()
      ? location.region === 'CN' && location.province
        ? location
        : null
      : { region: location.region }
  } catch {
    return null
  }
}

/** 未保存过时跟随系统 */
const initialThemePreference = (): ThemePreference => {
  const saved = read(KEYS.themePreference)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

/** 未保存过时使用服务端默认音色 stella（海星） */
const initialTtsVoice = (): TtsVoice => {
  const v = read(KEYS.ttsVoice)
  return v === 'tide' ? 'tide' : 'stella'
}

const initialDeviceType = (): 'auto' | 'phone' | 'tablet' => {
  const v = read(KEYS.deviceType)
  return v === 'phone' || v === 'tablet' ? v : 'auto'
}

export const useSettings = create<Settings>(() => ({
  apiKey: read(KEYS.apiKey),
  locale: initialLocale(),
  location: initialLocation(),
  themePreference: initialThemePreference(),
  ttsVoice: initialTtsVoice(),
  thinking: read(KEYS.thinking) === 'true',
  search: read(KEYS.search) === 'true',
  siderCollapsed: read(KEYS.siderCollapsed) === 'true',
  deviceType: initialDeviceType(),
  rawRequest: read(KEYS.rawRequest) ?? '',
  rawHeaders: read(KEYS.rawHeaders) ?? '',
  rawEnabled: read(KEYS.rawEnabled) === 'true',
  rawMergeMode: read(KEYS.rawMergeMode) === 'replace' ? 'replace' : 'merge',
  globalPreference: read(KEYS.globalPreference) ?? '',
  moderationEnabled: read(KEYS.moderationEnabled) === 'true',
  moderationLevel: (() => {
    const v = read(KEYS.moderationLevel)
    // 旧的「宽松」已并入官方 safety_check: low（标准档），读取时归到 standard
    if (v === 'lenient') return 'standard'
    return v === 'off' || v === 'standard' || v === 'strict' || v === 'custom' ? v : 'standard'
  })(),
  moderationCustomWords: read(KEYS.moderationCustomWords) ?? '',
  fontScale: (() => {
    const v = Number(read(KEYS.fontScale))
    return Number.isFinite(v) && v > 0 ? Math.min(1.6, Math.max(0.7, v)) : 1
  })(),
  fontScaleMode: read(KEYS.fontScaleMode) === 'system' ? 'system' : 'manual',
  enhance: read(KEYS.enhance) === 'true',
  enhanceScene: read(KEYS.enhanceScene) ?? 'general',
  turbo: (() => (isWebOnlyRuntime() ? false : read(KEYS.turbo) === 'true'))(),
  // WeUI 只对内部测试版开放：Release 构建强制关闭
  glassEnabled: __INTERNAL_BUILD__ && read(KEYS.glassEnabled) === 'true',
  haptics: read(KEYS.haptics) !== 'false',
  segmentedReply: read(KEYS.segmentedReply) === 'true',
  liteMode: read(KEYS.liteMode) === 'true',
  thinkingDepth: (() => {
    const v = read(KEYS.thinkingDepth)
    return v === 'low' || v === 'medium' || v === 'high' ? v : ''
  })(),
  replyWordLimit: (() => {
    const v = Number(read(KEYS.replyWordLimit))
    return Number.isFinite(v) && v > 0 ? Math.min(20000, Math.floor(v)) : 0
  })(),
  stepTokenLimit: (() => {
    const v = Number(read(KEYS.stepTokenLimit))
    return Number.isFinite(v) && v > 0 ? Math.min(100000, Math.floor(v)) : 0
  })(),
  contextLimit: (() => {
    const v = Number(read(KEYS.contextLimit))
    return Number.isFinite(v) && v >= 8000 ? Math.floor(v) : 1000000
  })(),
  turboFeatures: (() => {
    try {
      const raw = read(KEYS.turboFeatures)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
    } catch {
      return []
    }
  })(),
  turboDisabled: (() => {
    try {
      const raw = read(KEYS.turboDisabled)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
    } catch {
      return []
    }
  })(),
}))

export const setDeviceType = (deviceType: 'auto' | 'phone' | 'tablet') => {
  write(KEYS.deviceType, deviceType)
  useSettings.setState({ deviceType })
}

export const setLocale = (locale: Locale) => {
  write(KEYS.locale, locale)
  useSettings.setState({ locale })
}

export const setLocation = (value: UserLocation | null) => {
  const location = normalizeLocation(value)
  write(KEYS.location, location ? JSON.stringify(location) : null)
  useSettings.setState({ location })
}

export const setThemePreference = (themePreference: ThemePreference) => {
  write(KEYS.themePreference, themePreference)
  useSettings.setState({ themePreference })
}

export const setTtsVoice = (ttsVoice: TtsVoice) => {
  write(KEYS.ttsVoice, ttsVoice)
  useSettings.setState({ ttsVoice })
}

export const setContextLimit = (limit: number) => {
  const value = Number.isFinite(limit) && limit >= 8000 ? Math.floor(limit) : 1000000
  useSettings.setState({ contextLimit: value })
  write(KEYS.contextLimit, String(value))
}

/** 非 AI 压缩一段文本：去空行/去重复行/压缩空白，保留语义骨架 */
export const compressTextLocally = (text: string): { text: string; before: number; after: number } => {
  const before = text.length
  const lines = text.split(/\r?\n/)
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of lines) {
    const line = raw.replace(/[ \t]+/g, ' ').trimEnd()
    if (!line.trim()) continue
    if (seen.has(line)) continue
    seen.add(line)
    out.push(line)
  }
  const result = out.join('\n')
  return { text: result, before, after: result.length }
}

export const setApiKey = (apiKey: string | null) => {
  write(KEYS.apiKey, apiKey)
  useSettings.setState({ apiKey })
}

export const setThinking = (thinking: boolean) => {
  write(KEYS.thinking, String(thinking))
  useSettings.setState({ thinking })
}

export const setSearch = (search: boolean) => {
  write(KEYS.search, String(search))
  useSettings.setState({ search })
}

export const setSiderCollapsed = (siderCollapsed: boolean) => {
  write(KEYS.siderCollapsed, String(siderCollapsed))
  useSettings.setState({ siderCollapsed })
}

// ---------------- 字体大小 ----------------

/** 字号档位：与设置页滑块一一对应 */
export const FONT_SCALES = [0.85, 0.925, 1, 1.075, 1.15, 1.25] as const

export const readFontScale = (): number => {
  const v = Number(read(KEYS.fontScale))
  if (!Number.isFinite(v) || v <= 0) return 1
  return Math.min(1.6, Math.max(0.7, v))
}

export const readFontScaleMode = (): 'manual' | 'system' =>
  read(KEYS.fontScaleMode) === 'system' ? 'system' : 'manual'

/** 系统字体缩放：原生桥 info() 里的 fontScale（系统设置 → 字体大小） */
export const readSystemFontScale = (): number | null => {
  try {
    const native = (window as unknown as { DSFC_NATIVE?: { info?: () => string } }).DSFC_NATIVE
    const raw = native?.info?.()
    if (raw) {
      const v = Number(JSON.parse(raw).fontScale)
      if (Number.isFinite(v) && v > 0) return Math.min(1.6, Math.max(0.7, v))
    }
  } catch {
    /* ignore */
  }
  return null
}

/**
 * 把字号系数写到根节点。
 * CSS 里的 font-size 已统一写成 calc(Npx * var(--app-font-scale, 1))，
 * 改这个变量即可整体缩放字号；根字号 % 只影响 rem/em，作为补充。
 */
export const applyFontScale = (scale: number) => {
  try {
    document.documentElement.style.setProperty('--app-font-scale', String(scale))
    // 间距跟随字号一起放大/缩小（幅度小一些，避免大字时过松）
    const space = 1 + (scale - 1) * 0.6
    document.documentElement.style.setProperty('--app-space-scale', space.toFixed(4))
    document.documentElement.style.fontSize = `${scale * 100}%`
  } catch {
    /* ignore */
  }
}

export const setFontScale = (scale: number) => {
  write(KEYS.fontScale, String(scale))
  // 手动调档位时退出「跟随系统」
  write(KEYS.fontScaleMode, 'manual')
  useSettings.setState({ fontScale: scale, fontScaleMode: 'manual' })
  applyFontScale(scale)
}

/** 切换字号模式；跟随系统时立刻套用系统字体缩放 */
export const setFontScaleMode = (mode: 'manual' | 'system') => {
  write(KEYS.fontScaleMode, mode)
  useSettings.setState({ fontScaleMode: mode })
  if (mode === 'system') {
    const sys = readSystemFontScale()
    if (sys !== null) {
      applyFontScale(sys)
      useSettings.setState({ fontScale: sys })
    }
  } else {
    applyFontScale(useSettings.getState().fontScale)
  }
}

/** 启动时应用字号：跟随系统就取系统缩放，否则取手动档位 */
export const applyStoredFontScale = () => {
  const mode = readFontScaleMode()
  const sys = mode === 'system' ? readSystemFontScale() : null
  const scale = sys ?? readFontScale()
  applyFontScale(scale)
  if (sys !== null) useSettings.setState({ fontScale: sys })
}

// ---------------- 个性化 ----------------

/** 思考结束后自动折叠思考内容 */
export const readAutoCollapseThinking = (): boolean =>
  read(KEYS.autoCollapseThinking) === 'true'

export const setAutoCollapseThinking = (on: boolean) => {
  write(KEYS.autoCollapseThinking, on ? 'true' : 'false')
}

// ---------------- 请求原数据 ----------------

export const setRawEnabled = (rawEnabled: boolean) => {
  write(KEYS.rawEnabled, String(rawEnabled))
  useSettings.setState({ rawEnabled })
}

export const setRawRequest = (rawRequest: string) => {
  write(KEYS.rawRequest, rawRequest)
  useSettings.setState({ rawRequest })
}

export const setRawHeaders = (rawHeaders: string) => {
  write(KEYS.rawHeaders, rawHeaders)
  useSettings.setState({ rawHeaders })
}

export const setRawMergeMode = (rawMergeMode: 'merge' | 'replace') => {
  write(KEYS.rawMergeMode, rawMergeMode)
  useSettings.setState({ rawMergeMode })
}

// ---------------- 内容审查调试 ----------------

// ---------------- 个人偏好 ----------------

export const setGlobalPreference = (globalPreference: string) => {
  write(KEYS.globalPreference, globalPreference)
  useSettings.setState({ globalPreference })
}

export const setEnhance = (enhance: boolean) => {
  write(KEYS.enhance, String(enhance))
  useSettings.setState({ enhance })
}

export const setEnhanceScene = (enhanceScene: string) => {
  write(KEYS.enhanceScene, enhanceScene)
  useSettings.setState({ enhanceScene })
}

export const setSegmentedReply = (enabled: boolean) => {
  write(KEYS.segmentedReply, String(enabled))
  useSettings.setState({ segmentedReply: enabled })
}

export const setThinkingDepth = (depth: 'low' | 'medium' | 'high' | '') => {
  write(KEYS.thinkingDepth, depth)
  useSettings.setState({ thinkingDepth: depth })
}

export const setReplyWordLimit = (limit: number) => {
  const v = Number.isFinite(limit) && limit > 0 ? Math.min(20000, Math.floor(limit)) : 0
  write(KEYS.replyWordLimit, String(v))
  useSettings.setState({ replyWordLimit: v })
}

export const setStepTokenLimit = (limit: number) => {
  const v = Number.isFinite(limit) && limit > 0 ? Math.min(100000, Math.floor(limit)) : 0
  write(KEYS.stepTokenLimit, String(v))
  useSettings.setState({ stepTokenLimit: v })
}

export const setHaptics = (enabled: boolean) => {
  write(KEYS.haptics, String(enabled))
  useSettings.setState({ haptics: enabled })
}

export const setGlassEnabled = (enabled: boolean) => {
  // WeUI 只对内部测试版开放，Release 构建忽略该开关
  if (!__INTERNAL_BUILD__) return
  write(KEYS.glassEnabled, String(enabled))
  useSettings.setState({ glassEnabled: enabled })
}

export const setTurbo = (turbo: boolean) => {
  write(KEYS.turbo, String(turbo))
  useSettings.setState({ turbo })
}

export const setTurboFeatures = (turboFeatures: string[]) => {
  write(KEYS.turboFeatures, JSON.stringify(turboFeatures))
  useSettings.setState({ turboFeatures })
}

export const setTurboDisabled = (turboDisabled: string[]) => {
  write(KEYS.turboDisabled, JSON.stringify(turboDisabled))
  useSettings.setState({ turboDisabled })
}

export const setModerationEnabled = (moderationEnabled: boolean) => {
  write(KEYS.moderationEnabled, String(moderationEnabled))
  useSettings.setState({ moderationEnabled })
}

export const setModerationLevel = (moderationLevel: Settings['moderationLevel']) => {
  write(KEYS.moderationLevel, moderationLevel)
  useSettings.setState({ moderationLevel })
}

export const setModerationCustomWords = (moderationCustomWords: string) => {
  write(KEYS.moderationCustomWords, moderationCustomWords)
  useSettings.setState({ moderationCustomWords })
}

export const setLiteMode = (liteMode: boolean) => {
  write(KEYS.liteMode, String(liteMode))
  useSettings.setState({ liteMode })
}
