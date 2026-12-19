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

export const openMobileSider = () => {
  useSiderDrag.setState({ dragging: false, progress: 1 })
  useMobileSider.setState({ open: true })
}

export const closeMobileSider = () => {
  useSiderDrag.setState({ dragging: false, progress: 0 })
  useMobileSider.setState({ open: false })
}
