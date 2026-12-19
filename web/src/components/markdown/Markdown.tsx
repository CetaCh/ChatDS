import { memo, useEffect, useMemo, useRef } from 'react'
import type { Source } from '../../services/chat/view.js'
import { toMdAst } from '../../services/markdown/parse.js'
import { useScrollToBottom } from '../messages/scrollContext.js'
import { MarkdownAstRenderer } from './MarkdownAstRenderer.js'
import { useThrottleMarkdownRender } from './useThrottleMarkdownRender.js'
import { useStreamTail } from './useStreamTail.js'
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
  const throttledMarkdown = useThrottleMarkdownRender(content, loading)
  const { tailLen, dur } = useStreamTail(content, loading)
  const hostRef = useRef<HTMLDivElement>(null)

  // 流式浮现：把尾部切成小片，新片挂一次动画，旧片直接清晰
  const seenRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (!loading) {
      // 结束后清掉所有标记，恢复纯文本
      host.querySelectorAll('.ds-fade').forEach((el) => {
        const p = el.parentNode
        if (!p) return
        p.replaceChild(document.createTextNode(el.textContent || ''), el)
        p.normalize()
      })
      return
    }
    if (tailLen <= 0) return
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    let last: Text | null = null
    let n: Node | null = walker.nextNode()
    while (n) {
      const t = n as Text
      if (t.nodeValue && t.nodeValue.trim().length) last = t
      n = walker.nextNode()
    }
    if (!last || !last.nodeValue) return
    const text = last.nodeValue
    const cut = Math.max(0, text.length - tailLen)
    const tail = text.slice(cut)
    if (!tail) return
    const parent = last.parentNode
    if (!parent) return

    const segSize = Math.max(2, Math.ceil(tailLen / 3))
    const frag = document.createDocumentFragment()
    frag.appendChild(document.createTextNode(text.slice(0, cut)))
    for (let i = 0; i < tail.length; i += segSize) {
      const seg = tail.slice(i, i + segSize)
      const span = document.createElement('span')
      span.className = 'ds-fade'
      span.textContent = seg
      // 只有首次出现才挂动画类，之后不再重播
      // 按内容去重：同样的文字第二次渲染不再播动画
      const keyText = cut + ':' + i + ':' + seg
      if (!seenRef.current.has(keyText)) {
        span.classList.add('ds-fade-in')
        seenRef.current.add(keyText)
        if (seenRef.current.size > 400) seenRef.current.clear()
      }
      frag.appendChild(span)
    }
    parent.replaceChild(frag, last)
  }, [throttledMarkdown, loading, tailLen])
  const ast = useMemo(
    () => (throttledMarkdown ? toMdAst(throttledMarkdown, { sources, disableLink }) : null),
    [throttledMarkdown, sources, disableLink]
  )
  return ast ? (
    <div ref={hostRef}>
      <MarkdownAstRenderer
        key={cacheKey}
        className={className}
        ast={ast}
        loading={loading}
        onUpdate={scrollToBottom}
      />
    </div>
  ) : null
})
