import { useEffect, useRef, useState } from 'react'

/**
 * 流式渲染节流：固定小间隔更新，保证文字平滑增长。
 * 官方原版按"渲染耗时 × 2"动态延长间隔，长回复时会导致大块文字突然出现，
 * 这里改为固定 50ms，兼顾流畅与性能。
 */
const MIN_INTERVAL = 30

export const useThrottleMarkdownRender = (content: string, enable: boolean) => {
  const lastAtRef = useRef(0)
  const pendingRef = useRef<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [output, setOutput] = useState(content)

  useEffect(() => {
    if (!enable) {
      return
    }
    pendingRef.current = content
    const now = performance.now()
    const delay = Math.max(0, MIN_INTERVAL - (now - lastAtRef.current))
    if (delay === 0 && timerRef.current === null) {
      lastAtRef.current = now
      setOutput(content)
      return
    }
    // 真节流：已经在等待的 timer 不重置，避免高速流式时更新被一直推迟
    if (timerRef.current === null) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        lastAtRef.current = performance.now()
        if (pendingRef.current !== null) setOutput(pendingRef.current)
      }, delay)
    }
  }, [content, enable])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  // 流式结束后立刻同步到最新内容
  useEffect(() => {
    if (!enable) setOutput(content)
  }, [content, enable])

  return enable ? output : content
}
