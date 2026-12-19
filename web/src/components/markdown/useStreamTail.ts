import { useEffect, useRef, useState } from 'react'

/**
 * 流式收尾高亮：把正在生成的最后 N 个字单独标记出来，
 * 由 CSS 做轻微模糊 + 淡入，前面的文字保持清晰。
 *
 * 按输出速度自适应：速度快时尾巴短一点（避免大片糊），
 * 慢时尾巴长一点（保持可见的动态感）。
 */
const TAIL_MIN = 4
const TAIL_MAX = 10
/** 统计速度用的时间窗口 */
const WINDOW_MS = 400

export const useStreamTail = (content: string, streaming: boolean) => {
  // 记录最近若干次长度变化，用来估算字/秒
  const samplesRef = useRef<{ t: number; len: number }[]>([])
  const [tailLen, setTailLen] = useState(TAIL_MAX)
  const [speed, setSpeed] = useState(0)

  useEffect(() => {
    if (!streaming) {
      samplesRef.current = []
      return
    }
    const now = performance.now()
    const samples = samplesRef.current
    samples.push({ t: now, len: content.length })
    // 丢掉窗口外的样本
    while (samples.length > 2 && now - samples[0].t > WINDOW_MS) {
      samples.shift()
    }
    if (samples.length >= 2) {
      const first = samples[0]
      const last = samples[samples.length - 1]
      const dt = Math.max(1, last.t - first.t)
      const speedVal = ((last.len - first.len) / dt) * 1000 // 字/秒
      setSpeed(speedVal)
      const speed = speedVal
      // 速度越快 → 尾巴越短；越慢 → 越长，范围 TAIL_MIN..TAIL_MAX
      const ratio = Math.min(1, Math.max(0, speed / 120))
      const len = Math.round(TAIL_MAX - (TAIL_MAX - TAIL_MIN) * ratio)
      setTailLen(len)
    }
  }, [content, streaming])

  // 输出越快，模糊收得越快（0.08s ~ 0.16s）
  const dur = Math.max(0.08, 0.16 - Math.min(0.08, speed / 3000))
  return { tailLen: streaming ? tailLen : 0, dur }
}
