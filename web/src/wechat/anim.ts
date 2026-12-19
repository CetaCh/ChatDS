import type { ReactNode } from 'react'
import { create } from 'zustand'

/**
 * 页面切换过渡：仿系统导航栈的推入 / 弹出。
 * 关键点：返回时要让上下两层同时可见，形成真正的滑动覆盖，
 * 否则动画期间下方是空白。
 */
export type NavAnim = 'push' | 'pop' | null

type AnimState = {
  anim: NavAnim
  /** 退出动画期间暂存的子页节点，动画结束再清空 */
  frozenSub: ReactNode | null
}

export const useNavAnim = create<AnimState>(() => ({ anim: null, frozenSub: null }))

let timer = 0

export const playNav = (kind: Exclude<NavAnim, null>) => {
  useNavAnim.setState({ anim: kind })
  clearTimeout(timer)
  // 动画播完必须把状态清干净：anim 归零 + 暂存页清空。
  // 之前只清 anim，暂存页残留会让上层一直留在 DOM 里，底层被永久左移。
  timer = window.setTimeout(() => {
    useNavAnim.setState({ anim: null, frozenSub: null })
  }, 320)
}

/** 强制复位，用于异常情况兜底 */
export const resetNav = () => {
  clearTimeout(timer)
  useNavAnim.setState({ anim: null, frozenSub: null })
}

export const playBack = () => playNav('pop')
export const playEnter = () => playNav('push')

/** 返回动画期间保留子页内容，避免出现空白帧 */
export const freezeSub = (node: ReactNode) => {
  useNavAnim.setState({ frozenSub: node })
  window.setTimeout(() => useNavAnim.setState({ frozenSub: null }), 320)
}

export const useKeepSub = () => {
  const anim = useNavAnim((s) => s.anim)
  const frozen = useNavAnim((s) => s.frozenSub)
  return anim === 'pop' ? frozen : null
}
