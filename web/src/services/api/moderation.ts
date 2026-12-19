import { useSettings } from '../settings.js'
import { useProviders, resolveBaseUrl, resolveApiKey } from '../providers/index.js'
import { applyRawHeaders } from './rawRequest.js'

/**
 * 内容审查（设置 → 内容审查）。
 * 官方接口就是请求体里的 `safety_check` 参数：
 *   low  = API 默认的内容检查（不传等价于此）
 *   high = 开启基础风控，输入或输出命中风险时返回 400 Content Exists Risk，
 *          或响应以拒答（stop_reason=refusal）结束。
 * 本模块只负责：1) 自定义屏蔽词的本地拦截；2) 设置页的「测试审查接口」。
 * 每轮对话的审查由 chat/store.ts 按设置带上 safety_check，交给官方服务端判定。
 */
export type ModerationResult = {
  level: string
  blocked: boolean
  reason: string
  raw?: unknown
}

const LEVEL_LABELS: Record<string, string> = {
  off: '关闭',
  lenient: '宽松',
  standard: '标准',
  strict: '严格',
  custom: '自定义',
}

export const MODERATION_LEVELS = LEVEL_LABELS

/** 自定义屏蔽词本地拦截：命中返回原因，未命中返回空字符串 */
export const localModerationBlock = (text: string): string => {
  const s = useSettings.getState()
  if (!s.moderationEnabled) return ''
  if (s.moderationLevel !== 'custom' || !s.moderationCustomWords) return ''
  const words = s.moderationCustomWords.split(/[\n,，]/).map((w) => w.trim()).filter(Boolean)
  for (const w of words) {
    if (w && text.includes(w)) return '命中自定义屏蔽词：' + w
  }
  return ''
}

/** 设置里的审查强度 → 官方 safety_check 等级；null 表示关闭 */
export const safetyCheckLevelOf = (
  level: string
): 'low' | 'high' | null => {
  if (level === 'off') return null
  if (level === 'strict' || level === 'custom') return 'high'
  return 'low'
}

/** 设置页「测试审查接口」：用官方 safety_check=high 发一次最小请求，看官方如何回应 */
export const moderateText = async (text: string): Promise<ModerationResult> => {
  const s = useSettings.getState()
  const result: ModerationResult = { level: s.moderationLevel, blocked: false, reason: '' }
  if (!s.moderationEnabled) return result

  const custom = localModerationBlock(text)
  if (custom) {
    return { level: 'custom', blocked: true, reason: custom }
  }

  const cfg = useProviders.getState().chat
  const base = resolveBaseUrl('chat')
  const key = resolveApiKey('chat', useSettings.getState().apiKey ?? '')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (key) headers.Authorization = `Bearer ${key}`
  applyRawHeaders(headers)

  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: cfg.model || 'deepseek-chat',
        messages: [{ role: 'user', content: text.slice(0, 500) }],
        max_tokens: 32,
        stream: false,
        safety_check: { level: 'high' },
      }),
    })
    let j: unknown = null
    try {
      j = await r.json()
    } catch {
      /* ignore */
    }
    if (!r.ok) {
      const msg = String(
        (j as { error?: { message?: string } } | null)?.error?.message ?? ''
      )
      const blocked = r.status === 400 && /content exists risk|risk/i.test(msg)
      return {
        ...result,
        blocked,
        reason: msg || '接口返回 HTTP ' + r.status,
        raw: j,
      }
    }
    const d = j as {
      choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }[]
    } | null
    const choice = d?.choices?.[0]
    const refusal = choice?.message?.refusal
    const content = choice?.message?.content ?? ''
    const blocked =
      !!refusal || choice?.finish_reason === 'content_filter' || !content
    return {
      ...result,
      blocked,
      reason: blocked
        ? refusal || choice?.finish_reason || '官方返回拒答/空回复'
        : '',
      raw: j,
    }
  } catch (e) {
    return { ...result, reason: '无法连接审查接口：' + (e instanceof Error ? e.message : String(e)) }
  }
}
