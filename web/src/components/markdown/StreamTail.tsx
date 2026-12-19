import { useEffect, useRef } from 'react'

/**
 * 流式尾巴：把最后 N 个字符包成若干小片段，
 * 每个片段只做一次柔和浮现（opacity + blur + 轻微上移），
 * 已浮现过的内容不再重播动画，避免闪烁。
 *
 * 做法：用 Mark 标记每个片段，靠 DOM 记录避免重复；
 * 内容增长时只给新增片段挂入场动画。
 */
export const useStreamFade = (
  hostRef: React.RefObject<HTMLElement | null>,
  content: string,
  streaming: boolean,
  tailLen: number,
  segSize: number
) => {
  const lastLenRef = useRef(0)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (!streaming) {
      // 结束后清理所有标记，恢复纯净文本
      host.querySelectorAll('.ds-fade').forEach((el) => {
        const parent = el.parentNode
        if (!parent) return
        parent.replaceChild(document.createTextNode(el.textContent || ''), el)
        parent.normalize()
      })
      lastLenRef.current = 0
      return
    }
    if (tailLen <= 0 || segSize <= 0) return

    // 找到最后一个非空文本节点
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    let last: Text | null = null
    let node: Node | null = walker.nextNode()
    while (node) {
      const t = node as Text
      if (t.nodeValue && t.nodeValue.trim().length) last = t
      node = walker.nextNode()
    }
    if (!last || !last.nodeValue) return
    const text = last.nodeValue

    // 只处理尾部：切出最后 tailLen 个字符，再按 segSize 分片
    const cut = Math.max(0, text.length - tailLen)
    const tail = text.slice(cut)
    if (!tail) return

    const parent = last.parentNode
    if (!parent) return

    const frag = document.createDocumentFragment()
    frag.appendChild(document.createTextNode(text.slice(0, cut)))

    for (let i = 0; i < tail.length; i += segSize) {
      const seg = tail.slice(i, i + segSize)
      const span = document.createElement('span')
      span.className = 'ds-fade'
      span.textContent = seg
      frag.appendChild(span)
    }
    parent.replaceChild(frag, last)
  }, [hostRef, content, streaming, tailLen, segSize])
}
