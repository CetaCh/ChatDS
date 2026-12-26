/**
 * AI 分段消息：模型输出 JSON（{"segments":["第一句","第二句",...]}），
 * 前端解析后按「仿V模式」决定呈现方式：
 *   - 开启仿V（WeUI）模式：拆成多条气泡消息（一条一句）。
 *   - 关闭仿V模式：用换行拼成一段文本（不暴露原始 JSON）。
 *
 * 容错：允许 ```json 代码块包裹、前后杂质、字段名 segments/messages/parts/replies。
 */

/** 从模型输出里解析分段；解析失败返回 null */
export const parseSegments = (raw: string): string[] | null => {
  if (!raw) return null
  let text = raw.trim()
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
  if (fence) text = fence[1].trim()
  const first = text.indexOf('{')
  const last = text.lastIndexOf('}')
  if (first < 0 || last <= first) return null
  let obj: unknown
  try {
    obj = JSON.parse(text.slice(first, last + 1))
  } catch {
    return null
  }
  if (!obj || typeof obj !== 'object') return null
  const o = obj as Record<string, unknown>
  let arr: unknown[] | null = null
  for (const key of ['segments', 'messages', 'parts', 'replies']) {
    const v = o[key]
    if (Array.isArray(v)) {
      arr = v
      break
    }
  }
  if (!arr || arr.length === 0) return null
  const out: string[] = []
  for (const item of arr) {
    let s = ''
    if (typeof item === 'string') s = item
    else if (item && typeof item === 'object') {
      const x = item as Record<string, unknown>
      s = String(x.text ?? x.content ?? x.message ?? '')
    }
    s = s.trim()
    if (s) out.push(s)
  }
  return out.length ? out : null
}

/** 关闭仿V模式时：多段用换行拼成一段文本 */
export const joinSegments = (segments: string[]): string => segments.join('\n')
