import { createElement, memo, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import clsx from 'clsx'
import type {
  BlockContent,
  DefinitionContent,
  List as ListNode,
  PhrasingContent,
  Root,
  Table as TableNode,
} from 'mdast'
import { CitationLink } from '../search/CitationLink.js'
import { CodeBlock } from './CodeBlock.js'
import { ImageAsLink, Link } from './Link.js'
import { InlineMath, MathBlock } from './MathFormula.js'
import { InlineToolTag } from './InlineToolTag.js'
import { SearchHighlightContext, highlightText, useSearchHighlight } from './searchHighlight.js'

const Html = memo(function Html({ value }: { value: string }) {
  if (/^<br\s*\/?>$/i.test(value)) {
    return <br />
  }
  return <span className="ds-markdown-html">{value}</span>
})

const List = memo(function List({ node, loading }: { node: ListNode; loading: boolean }) {
  const ListTag = node.ordered ? 'ol' : 'ul'
  return (
    <ListTag start={node.ordered ? node.start || undefined : undefined}>
      {node.children.map((child, index) => {
        // GFM: task item 的 checked 为 boolean；普通 listItem 为 null
        const checked = child.checked
        const isTaskItem = typeof checked === 'boolean'
        return (
          <li key={index} className={isTaskItem ? 'ds-markdown-task-list-item' : undefined}>
            {isTaskItem ? (
              // □ U+25A1 / ☑ U+2611
              <span className="ds-markdown-task-checkbox">{checked ? '☑  ' : '□  '}</span>
            ) : null}
            <MarkdownBlockContentOrDefinitionContent nodes={child.children} loading={loading} />
          </li>
        )
      })}
    </ListTag>
  )
})

const Table = memo(function Table({ node }: { node: TableNode }) {
  const columnCount = node.children[0]?.children.length
  return (
    <div className="markdown-table-wrapper">
      <table>
        {node.children[0] ? (
          <thead>
            <tr>
              {node.children[0].children.map((cell, cellIndex) => {
                return (
                  <th key={cellIndex}>
                    <MarkdownPhrasingContent nodes={cell.children} />
                  </th>
                )
              })}
            </tr>
          </thead>
        ) : null}
        {node.children[1] ? (
          <tbody>
            {node.children.slice(1).map((row, rowIndex) => {
              const curColumnCount = row.children.length || 0
              return (
                <tr key={rowIndex}>
                  {row.children.map((cell, cellIndex) => {
                    return (
                      <td key={cellIndex}>
                        <MarkdownPhrasingContent nodes={cell.children} />
                      </td>
                    )
                  })}
                  {/* 补齐到列数 */}
                  {Array.from({ length: columnCount - curColumnCount }).map((_, idx) => (
                    <td key={`ptd_${idx}`} />
                  ))}
                </tr>
              )
            })}
          </tbody>
        ) : null}
      </table>
    </div>
  )
})

const MarkdownPhrasingContent = memo(function MarkdownPhrasingContent({
  nodes,
}: {
  nodes: PhrasingContent[]
}) {
  return (
    <>
      {nodes.map((node, index) => {
        return <MarkdownPhrasingContentItem key={index} node={node} />
      })}
    </>
  )
})

const MarkdownPhrasingContentItem = memo(function MarkdownPhrasingContentItem({
  node,
}: {
  node: PhrasingContent
}) {
  switch (node.type) {
    case 'inlineMath':
      return <InlineMath value={node.value} />
    case 'break':
      return <br />
    case 'emphasis':
      return (
        <em>
          <MarkdownPhrasingContent nodes={node.children} />
        </em>
      )
    case 'image':
      return <ImageAsLink node={node} />
    case 'html':
      return <Html value={node.value} />
    case 'inlineCode':
      return <code>{node.value}</code>
    case 'link':
      return (
        <Link node={node}>
          <MarkdownPhrasingContent nodes={node.children} />
        </Link>
      )
    case 'strong':
      return (
        <strong>
          <MarkdownPhrasingContent nodes={node.children} />
        </strong>
      )
    case 'text':
      return <TextContent>{node.value}</TextContent>
    case 'citation':
      return <CitationLink source={node.source} />
    default:
      // 删除线、脚注、引用式链接已在解析时换成文本
      return null
  }
})

// 行内 Turbo 工具标签：把 \u0001TOOL:id:index:args\u0001 占位符渲染成可点击的小标签
const TOOL_TOKEN = /\u0001TOOL:([\w-]+):(\d*):([^\u0001]*)\u0001/g
const renderInlineTool = (text: string, key: string): ReactNode[] => {
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  TOOL_TOKEN.lastIndex = 0
  while ((m = TOOL_TOKEN.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const id = m[1]
    const index = Number(m[2] || '0')
    let args = ''
    try {
      args = decodeURIComponent(m[3] || '')
    } catch {
      args = m[3] || ''
    }
    out.push(<InlineToolTag key={`${key}-t-${m.index}`} id={id} index={index} args={args} />)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// 行间 CSS 区块：把 \u0001BOX:content:style\u0001 渲染成带样式的块（位于两行文字之间）
const BOX_TOKEN = /\u0001BOX:([^\u0001]*):([^\u0001]*)\u0001/g
const renderInlineBox = (text: string, key: string): ReactNode[] => {
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  BOX_TOKEN.lastIndex = 0
  while ((m = BOX_TOKEN.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    let content = ''
    let style = ''
    try {
      content = decodeURIComponent(m[1] || '')
      style = decodeURIComponent(m[2] || '')
    } catch {
      content = m[1] || ''
      style = m[2] || ''
    }
    const css: React.CSSProperties = {}
    for (const decl of style.split(';')) {
      const i = decl.indexOf(':')
      if (i <= 0) continue
      const prop = decl.slice(0, i).trim()
      const val = decl.slice(i + 1).trim()
      if (!prop || !val) continue
      // 只允许常见样式属性，忽略脚本/危险值
      if (/^(background|color|border|border-radius|padding|margin|font-size|font-weight|font-family|line-height|text-align|display|gap|box-shadow|width|max-width|min-width|height|max-height|overflow|white-space|letter-spacing)$/i.test(prop) && !/javascript:|expression\(|url\(/i.test(val)) {
        css[prop] = val
      }
    }
    out.push(
      <div key={`${key}-box-${m.index}`} className="ds-markdown-box" style={css}>
        {content}
      </div>
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// 行内 SVG：\u0001SVG:内容\u0001 → 直接渲染为 svg（支持静态或带 SMIL/CSS 动画的动态 SVG）
const SVG_TOKEN = /\u0001SVG:([^\u0001:]*):([^\u0001:]*):([^\u0001]*)\u0001/g
const sanitizeSvg = (raw: string): string => {
  let svg = raw.trim()
  // 去掉脚本/危险属性
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '')
  svg = svg.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  svg = svg.replace(/(javascript:|data:text\/html)/gi, '')
  return svg
}
const renderInlineSvg = (text: string, key: string): ReactNode[] => {
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  SVG_TOKEN.lastIndex = 0
  while ((m = SVG_TOKEN.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    let raw = ''
    try {
      raw = decodeURIComponent(m[1] || '')
    } catch {
      raw = m[1] || ''
    }
    const w = m[2] || ''
    const h = m[3] || ''
    let clean = sanitizeSvg(raw)
    // 应用 AI 指定的尺寸：覆盖/补充 svg 的 width/height
    if (w || h) {
      clean = clean.replace(/<svg\b/i, (tag) => {
        let t = w ? tag.replace(/\swidth\s*=\s*["'][^"']*["']/i, ` width="${w}"`) : tag
        t = h ? t.replace(/\sheight\s*=\s*["'][^"']*["']/i, ` height="${h}"`) : t
        if (w && !/\swidth\s*=/i.test(t)) t = t + ` width="${w}"`
        if (h && !/\sheight\s*=/i.test(t)) t = t + ` height="${h}"`
        return t
      })
    }
    if (!/^<svg[\s>]/i.test(clean)) {
      out.push(<span key={`${key}-svg-${m.index}`}>{clean}</span>)
    } else {
      out.push(
        <span
          key={`${key}-svg-${m.index}`}
          className="ds-markdown-inline-svg"
          dangerouslySetInnerHTML={{ __html: clean }}
        />
      )
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// 可交互 HTML 区块：\u0001HTML:内容\u0001 → 沙箱 iframe（按钮/输入可交互，脚本不影响主界面）
const HTML_TOKEN = /\u0001HTML:([^\u0001]*)\u0001/g
const renderInlineHtml = (text: string, key: string): ReactNode[] => {
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  HTML_TOKEN.lastIndex = 0
  while ((m = HTML_TOKEN.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    let html = ''
    try {
      html = decodeURIComponent(m[1] || '')
    } catch {
      html = m[1] || ''
    }
    // 如果 AI 给的是完整 HTML 文档（含 <!doctype>/<html>），直接原样放入，不再嵌套
    const isFullDoc = /<!doctype|<html[\s>]/i.test(html)
    const doc = isFullDoc
      ? html
      : `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;font:14px -apple-system,system-ui,sans-serif;color:inherit}</style></head><body>${html}</body></html>`
    out.push(
      <iframe
        key={`${key}-html-${m.index}`}
        className="ds-markdown-htmlblock"
        title="html-block"
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        srcDoc={doc}
      />
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// 按 \n 拆行插 <br>：源文每个换行（含软换行）都渲染为视觉换行
const TextContent = memo(function TextContent({ children }: { children: string }) {
  const query = useSearchHighlight()
  const result: ReactNode[] = []
  children.split(/\r?\n/).forEach((line, index) => {
    const hasTool = line.includes('\u0001TOOL:')
    const hasBox = line.includes('\u0001BOX:')
    const hasHtml = line.includes('\u0001HTML:')
    const hasSvg = line.includes('\u0001SVG:')
    result.push(
      <span key={index + 's'}>
        {hasHtml
          ? renderInlineHtml(line, String(index))
          : hasSvg
            ? renderInlineSvg(line, String(index))
            : hasBox
              ? renderInlineBox(line, String(index))
              : hasTool
                ? renderInlineTool(line, String(index))
                : highlightText(line, query)}
      </span>,
      <br key={index + 'br'} />
    )
  })
  result.pop()
  return result
})

const MarkdownBlockContentOrDefinitionContent = memo(
  function MarkdownBlockContentOrDefinitionContent({
    nodes,
    loading,
  }: {
    nodes: Array<BlockContent | DefinitionContent>
    loading: boolean
  }) {
    return nodes.map((node, index) => {
      switch (node.type) {
        case 'math':
          return <MathBlock key={index} value={node.value} />
        case 'thematicBreak':
          return <hr key={index} />
        case 'blockquote':
          return (
            <blockquote key={index}>
              <MarkdownBlockContentOrDefinitionContent nodes={node.children} loading={loading} />
            </blockquote>
          )
        case 'html':
          return <Html key={index} value={node.value} />
        case 'heading':
          return node.children.length === 0
            ? null
            : createElement(
                `h${node.depth}`,
                { key: index },
                <MarkdownPhrasingContent nodes={node.children} />
              )
        case 'paragraph':
          return (
            <p key={index} className="ds-markdown-paragraph">
              <MarkdownPhrasingContent nodes={node.children} />
            </p>
          )
        case 'code':
          return (
            <CodeBlock
              key={index}
              code={node.value}
              infostring={node.lang || 'text'}
              loading={loading}
            />
          )
        case 'table':
          return <Table node={node} key={index} />
        case 'list':
          return <List key={index} node={node} loading={loading} />
        default:
          // 脚注与定义已在解析时换成段落
          return null
      }
    })
  }
)

export const MarkdownAstRenderer = memo(function MarkdownAstRenderer({
  ast,
  onUpdate,
  className,
  loading = false,
}: {
  ast: Root
  className?: string
  loading?: boolean
  /**
   * layoutEffect 之后触发 -> 进行页面滚动
   */
  onUpdate: () => void
}) {
  const onUpdateRef = useRef<() => void>(() => 0)
  onUpdateRef.current = onUpdate
  // 首次挂载（例如 Virtuoso 因视口变化/键盘弹出而卸载重建 item）不触发滚动，
  // 只在内容真的更新时通知，避免把用户滚上去的列表又拉回底部。
  const mountedRef = useRef(false)
  useLayoutEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    onUpdateRef.current()
  }, [ast.children])

  const searchQuery = useSearchHighlight()
  return useMemo(
    () => (
      <SearchHighlightContext.Provider value={searchQuery}>
        <div className={clsx('ds-markdown', className)}>
          {/* 解析器在根节点下产出块级内容。 */}
          <MarkdownBlockContentOrDefinitionContent
            nodes={ast.children as Array<BlockContent | DefinitionContent>}
            loading={loading}
          />
        </div>
      </SearchHighlightContext.Provider>
    ),
    [className, ast.children, loading, searchQuery]
  )
})
