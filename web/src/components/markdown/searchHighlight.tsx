import { createContext, useContext } from 'react'

/** 会话内搜索（Ctrl+F）命中关键词，Markdown 文本按它做荧光笔高亮 */
export const SearchHighlightContext = createContext<string>('')

export const useSearchHighlight = () => useContext(SearchHighlightContext)

/** 把文本按关键词拆开，命中部分包 <mark>；无关键词或未命中时原样返回 */
export const highlightText = (text: string, query: string): import('react').ReactNode[] => {
  const q = query.trim()
  if (!q) return [text]
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const out: import('react').ReactNode[] = []
  let last = 0
  let idx = lower.indexOf(needle)
  while (idx >= 0) {
    if (idx > last) out.push(text.slice(last, idx))
    out.push(
      <mark key={idx} className="ds-search-highlight">
        {text.slice(idx, idx + q.length)}
      </mark>
    )
    last = idx + q.length
    idx = lower.indexOf(needle, last)
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}
