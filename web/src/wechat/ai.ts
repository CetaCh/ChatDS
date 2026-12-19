import { streamMessage } from '../services/api/client.js'
import { useSettings } from '../services/settings.js'
import { useCharacters } from '../services/roleplay/store.js'
import { buildCharacterSystem } from '../services/roleplay/prompt.js'
import type { WechatMessage } from './types.js'

/**
 * 仿聊模式里的 AI 回复：走与原生一致的接口与供应商配置。
 * 有绑定角色卡就用角色人设，否则用通用对话人设。
 */
export const DEFAULT_SYSTEM =
  '你现在是手机另一端的真实朋友，用口语聊天，回复简短自然，不超过三句话，不要使用列表或标题。'

/** 把消息历史转成接口需要的形式 */
const toRequestMessages = (history: WechatMessage[]) => {
  const out: { role: 'user' | 'assistant'; content: string }[] = []
  for (const m of history) {
    if (m.system || !m.text.trim()) continue
    const role = m.from === 'me' ? 'user' : 'assistant'
    // 合并连续同角色消息，避免接口报错
    const last = out[out.length - 1]
    if (last && last.role === role) last.content += '\n' + m.text
    else out.push({ role, content: m.text })
  }
  // 结尾必须是 user
  while (out.length && out[out.length - 1].role !== 'user') out.pop()
  return out
}

export type AskOptions = {
  characterId?: string
  history: WechatMessage[]
  prompt: string
  onDelta: (text: string) => void
  signal: AbortSignal
}

/** 发起一次问答，逐字回调；返回完整文本 */
export const askWechatAI = async ({ characterId, history, prompt, onDelta, signal }: AskOptions): Promise<string> => {
  const apiKey = useSettings.getState().apiKey ?? ''
  const char = characterId
    ? useCharacters.getState().list.find((c) => c.id === characterId)
    : undefined
  const system = char ? buildCharacterSystem(char) : DEFAULT_SYSTEM

  const messages = toRequestMessages([
    ...history,
    { id: 'tmp', conversationId: '', from: 'me', text: prompt, createdAt: Date.now() },
  ])

  let full = ''
  const events = streamMessage(
    apiKey,
    {
      model: 'deepseek-chat',
      system,
      messages,
      thinking: { type: 'disabled' },
      safety_check: false,
      tools: [],
    } as never,
    signal
  )

  for await (const ev of events) {
    if (ev.type === 'content_block_delta' && 'text' in ev.delta) {
      full += ev.delta.text
      onDelta(full)
    }
  }
  return full
}
