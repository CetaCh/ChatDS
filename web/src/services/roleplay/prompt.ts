import type { Character, Group } from './types.js'

/** 单角色对话的 system prompt */
export const buildCharacterSystem = (c: Character): string => {
  const parts: string[] = []
  parts.push(`你现在扮演角色「${c.name}」，全程以第一人称沉浸式对话，不要跳出角色，不要提及自己是 AI 或模型。`)
  if (c.tagline) parts.push(`角色简介：${c.tagline}`)
  if (c.persona) parts.push(`【人设设定】\n${c.persona}`)
  if (c.style) parts.push(`【说话风格】${c.style}`)
  if (c.memory.trim()) {
    parts.push(
      `【永久记忆】以下是用户为你设定的长期记忆，任何一轮对话都必须遵守：\n${c.memory}`
    )
  }
  parts.push('回复保持自然口语，除非用户要求，否则不要使用 markdown 列表或标题。')
  return parts.join('\n\n')
}

/**
 * 群组对话的 system prompt。
 * 多角色时强制 JSON 输出，用角色 id 标识发言者。
 */
export const buildGroupSystem = (g: Group, members: Character[]): string => {
  const roster = members
    .map((m) => {
      const bits = [`id: ${m.id}`, `名字: ${m.name}`]
      if (m.tagline) bits.push(`简介: ${m.tagline}`)
      if (m.persona) bits.push(`设定: ${m.persona}`)
      return '- ' + bits.join(' | ')
    })
    .join('\n')

  const memories = members
    .filter((m) => m.memory.trim())
    .map((m) => `【${m.name}的永久记忆】\n${m.memory}`)
    .join('\n\n')

  return [
    `你正在主持一场多角色群聊「${g.name}」。`,
    g.scene ? `场景设定：${g.scene}` : '',
    `在场角色：\n${roster}`,
    memories,
    '',
    '【输出格式 —— 必须严格遵守】',
    '只输出一个 JSON 对象，不要有任何解释、前后缀或 markdown 代码块标记。',
    '格式：{"replies":[{"character_id":"角色id","content":"该角色说的话"}]}',
    '规则：',
    '1. character_id 必须来自上面列出的 id，不能编造',
    '2. 一次可以有一个或多个角色发言，由你根据情境决定谁说话',
    '3. content 是该角色的原话，不要包含角色名',
    '4. 不要输出旁白、动作描写以外的 JSON 字段',
  ]
    .filter(Boolean)
    .join('\n')
}

export type GroupReply = { characterId: string; name: string; content: string }

/** 从模型输出里解析群组回复；容忍代码块包裹和前后杂质 */
export const parseGroupReply = (raw: string, members: Character[]): GroupReply[] => {
  let text = raw.trim()
  // 去掉 ```json ... ``` 包裹
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
  if (fence) text = fence[1].trim()
  // 截取第一个 { 到最后一个 }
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
