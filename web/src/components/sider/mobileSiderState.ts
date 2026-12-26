import { create } from 'zustand'

/** 移动端侧边栏抽屉：顶栏菜单按钮打开，点遮罩、切换会话或开启新对话后关闭 */
export const useMobileSider = create(() => ({ open: false }))

/**
 * 抽屉位置状态：progress 0=完全收起，1=完全展开。
 * - dragging: 手指正在拖动，零延迟跟手
 * - 其余时间：位置变化用 CSS transition 平滑过渡（归位/展开/收起）
 * 只有这一个 progress 驱动抽屉与主页面，避免多套动画互相打架。
 */
export const useSiderDrag = create<{ dragging: boolean; progress: number }>(() => ({
  dragging: false,
  progress: 0,
}))

export const setSiderDrag = (next: Partial<{ dragging: boolean; progress: number }>) =>
  useSiderDrag.setState(next)

/** 打开抽屉：先让新挂载的 DOM 处于收起态，下一帧再推到展开态，否则首帧就是终态、transition 不触发 */
export const openMobileSider = () => {
  useSiderDrag.setState({ dragging: false, progress: 0 })
  useMobileSider.setState({ open: true })
  // 双 rAF：等 React 提交且浏览器完成一次样式计算，再开始过渡
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      // 期间用户可能已关闭（自动恢复前进/关闭检查），只在仍然打开时推进
      if (!useMobileSider.getState().open) return
      useSiderDrag.setState({ dragging: false, progress: 1 })
    })
  })
}

export const closeMobileSider = () => {
  useSiderDrag.setState({ dragging: false, progress: 0 })
  useMobileSider.setState({ open: false })
}
