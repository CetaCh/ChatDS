import { memo, useMemo, useRef } from 'react'
import type { Source } from '../../services/chat/view.js'
import { toMdAst } from '../../services/markdown/parse.js'
import { useScrollToBottom } from '../messages/scrollContext.js'
import { MarkdownAstRenderer } from './MarkdownAstRenderer.js'
import { SearchHighlightContext } from './searchHighlight.js'
import { useSessionSearch } from '../../services/chat/sessionSearch.js'
import { useThrottleMarkdownRender } from './useThrottleMarkdownRender.js'
import './markdown.css'
import './highlight.css'

/**
 * 渲染链路：节流 → 解析 AST → 渲染。
 * 传入 sources 时把正文里的 [citation:N] 渲染为角标。
 */
export const Markdown = memo(function Markdown({
  content,
  loading,
  cacheKey,
  className,
  disableLink,
  sources,
}: {
  content: string
  loading: boolean
  cacheKey: string
  className?: string
  disableLink: boolean
  sources?: Source[]
}) {
  const scrollToBottom = useScrollToBottom()
  const searchOpen = useSessionSearch((st) => st.open)
  const searchQuery = useSessionSearch((st) => st.query)
  const highlight = searchOpen ? searchQuery : ''
  const throttledMarkdown = useThrottleMarkdownRender(content, loading)
  const hostRef = useRef<HTMLDivElement>(null)

  const ast = useMemo(
    () => (throttledMarkdown ? toMdAst(throttledMarkdown, { sources, disableLink }) : null),
    [throttledMarkdown, sources, disableLink]
  )
  return ast ? (
    <SearchHighlightContext.Provider value={highlight}>
      <div ref={hostRef}>
        <MarkdownAstRenderer
          key={cacheKey}
          className={className}
          ast={ast}
          loading={loading}
          onUpdate={scrollToBottom}
        />
      </div>
    </SearchHighlightContext.Provider>
  ) : null
})
