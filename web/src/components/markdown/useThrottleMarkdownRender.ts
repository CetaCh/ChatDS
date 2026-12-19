import { useEffect, useRef, useState } from 'react'

/**
 * 流式渲染节流：固定小间隔更新，保证文字平滑增长。
 * 官方原版按"渲染耗时 × 2"动态延长间隔，长回复时会导致大块文字突然出现，
 * 这里改为固定 50ms，兼顾流畅与性能。
 */
const MIN_INTERVAL = 50

export const useThrottleMarkdownRender = (content: string, enable: boolean) => {
  const lastAtRef = useRef(0)
  const [output, setOutput] = useState(content)

  useEffect(() => {
    if (!enable) {
      return
    }
    const now = performance.now()
    const delay = Math.max(0, MIN_INTERVAL - (now - lastAtRef.current))
    if (delay === 0) {
      lastAtRef.current = now
      setOutput(content)
      return
    }
    const timer = setTimeout(() => {
      lastAtRef.current = performance.now()
      setOutput(content)
    }, delay)
    return () => clearTimeout(timer)
  }, [content, enable])

  // 流式结束后立刻同步到最新内容
  useEffect(() => {
    if (!enable) setOutput(content)
  }, [content, enable])

  return enable ? output : content
}
