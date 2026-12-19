import type { Character } from './types.js'
import type { AssistantMessage } from '../chat/types.js'

export type GroupReply = { characterId: string; name: string; content: string }

/** 从模型输出里解析群组回复；容忍代码块包裹和前后杂质 */
export const parseGroupReply = (raw: string, members: Character[]): GroupReply[] => {
  let text = raw.trim()
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
  if (fence) text = fence[1].trim()
  const first = text.indexOf('{')
  const last = text.lastIndexOf('}')
  if (first >= 0 && last > first) text = text.slice(first, last + 1)

  let obj: unknown
  try {
    obj = JSON.parse(text)
  } catch {
    return []
  }
  const replies = (obj as { replies?: unknown })?.replies
  if (!Array.isArray(replies)) return []
  const byId = new Map(members.map((m) => [m.id, m]))
  const out: GroupReply[] = []
  for (const r of replies) {
    const id = String((r as { character_id?: unknown })?.character_id ?? '')
    const content = String((r as { content?: unknown })?.content ?? '').trim()
    const m = byId.get(id)
    if (m && content) out.push({ characterId: id, name: m.name, content })
  }
  return out
}

/**
 * 把群组 JSON 回复拆成多条带 speakerId 的消息。
 * 第一条复用原消息（保留操作按钮），其余追加为兄弟消息。
 */
export const expandGroupReply = (
  reply: AssistantMessage,
  parts: GroupReply[],
  createId: () => string
): AssistantMessage => {
  // 单条或解析失败时，只给原回复标上发言者
  if (parts.length <= 1) {
    return parts.length === 1 ? { ...reply, speakerId: parts[0].characterId } : reply
  }
  const now = Date.now()
  const [first, ...rest] = parts
  const head: AssistantMessage = {
    ...reply,
    speakerId: first.characterId,
    blocks: [{ type: 'text', text: first.content }],
  } as AssistantMessage
  // 其余角色作为紧跟其后的独立消息
  const extra = rest.map((p, i) => ({
    ...reply,
    id: createId(),
    speakerId: p.characterId,
    createdAt: now + i + 1,
    blocks: [{ type: 'text', text: p.content }],
    // 后续消息不提供重新生成等操作，避免重复触发同一轮
    prefix: false,
  })) as AssistantMessage[]
  ;(head as unknown as { __groupExtra?: AssistantMessage[] }).__groupExtra = extra
  return head
}
