import { useEffect } from 'react'
import {
  setSiderDrag,
  useMobileSider,
} from '../components/sider/mobileSiderState.js'

/** 抽屉宽度：取实际渲染的抽屉元素宽度（排除遮罩） */
const getDrawerWidth = (): number => {
  const els = document.querySelectorAll<HTMLElement>('[class*="drawer"]')
  for (const el of els) {
    if (el.className.includes('drawerMask')) continue
    const w = el.getBoundingClientRect().width
    if (w > 0) return w
  }
  return Math.min(300, window.innerWidth - 48)
}

/**
 * 移动端侧边栏手势（简单状态机）：
 * - 关闭态：主页面任意位置向右滑，抽屉跟手拉出；松手超过 35% 或快速右滑 → 展开，否则平滑归位。
 * - 打开态：向左滑，抽屉跟手收起；松手超过 35% 或快速左滑 → 收起，否则平滑归位。
 * 拖动中零延迟跟手；松手后只改 progress，由 CSS transition 完成归位动画。
 */
export const useSwipeSider = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return
    const EDGE = 14 // 水平位移超过它才算拖动
    const COMMIT = 0.35 // 松手后超过这个进度就切换状态
    const FLICK = 0.45 // 快速滑动（px/ms）直接切换

    let tracking = false
    let decided = false
    let startX = 0
    let startY = 0
    let startT = 0
    let width = 1
    let startProgress = 0
    let fromOpen = false
    let lastProgress = 0

    const writeProgress = (p: number) => {
      lastProgress = p
      setSiderDrag({ dragging: true, progress: p })
    }

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        tracking = false
        return
      }
      // 输入框、滑块、下拉等可交互控件自身要响应拖动：不接管
      const target = e.target instanceof Element ? e.target : null
      if (
        target &&
        (target.closest('input, textarea, select, [role="slider"], [contenteditable="true"]'))
      ) {
        tracking = false
        return
      }
      const t = e.touches[0]
      tracking = true
      decided = false
      startX = t.clientX
      startY = t.clientY
      startT = performance.now()
      fromOpen = useMobileSider.getState().open
      // WebKit 版（webkitapp.html）：仅允许从左边缘向右滑出抽屉（侧滑返回）
      if (!fromOpen && __WEB_ONLY__ && document.documentElement.getAttribute('data-web-entry') === 'webkitapp') {
        const EDGE_START = 32
        const nearLeft = t.clientX <= EDGE_START
        if (!nearLeft) {
          tracking = false
          return
        }
        // 不在 touchstart 里 preventDefault：避免阻断点击聚焦（输入框弹不出键盘）
      }
      startProgress = fromOpen ? 1 : 0
      width = Math.max(1, getDrawerWidth())
      lastProgress = startProgress
    }

    const onMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return
      const t = e.touches[0]
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      if (!decided) {
        if (Math.abs(dx) < EDGE) return
        // 纵向为主：让页面滚动/选择文字，不抢
        if (Math.abs(dy) > Math.abs(dx) * 1.2) {
          tracking = false
          return
        }
        decided = true
      }
      if (e.cancelable) e.preventDefault()
      const next = fromOpen ? 1 + dx / width : dx / width
      writeProgress(Math.max(0, Math.min(1, next)))
    }

    const onEnd = () => {
      if (!tracking) return
      tracking = false
      if (!decided) {
        decided = false
        return
      }
      decided = false
      const p = lastProgress
      const dt = Math.max(1, performance.now() - startT)
      const velocity = Math.abs(p - startProgress) / dt // 每毫秒进度变化
      const switching = (fromOpen ? p < 1 - COMMIT : p > COMMIT) || velocity > FLICK
      // 松手后归位：先只关掉 dragging（保留当前 progress），下一帧再改 progress，
      // 这样 transition 才从本次渲染的进度开始播，否则 transition 与 transform 同帧变化不触发动画。
      const settle = () => {
        if (fromOpen) {
          if (switching) {
            // 收起：把进度推到 0，再关闭（保留当前 progress 起步，过渡更顺）
            setSiderDrag({ dragging: false, progress: 0 })
            useMobileSider.setState({ open: false })
          } else {
            setSiderDrag({ dragging: false, progress: 1 }) // 回弹到展开
          }
        } else {
          if (switching) {
            // 展开：先打开（保留当前 progress），下一帧推到 1
            useMobileSider.setState({ open: true })
            setSiderDrag({ dragging: false, progress: 1 })
          } else {
            setSiderDrag({ dragging: false, progress: 0 }) // 回弹到收起
          }
        }
      }
      // 关键：先只关掉 dragging（progress 保持松手瞬间的值），下一帧再改 progress，
      // 这样 transition 才能从松手时的位置平滑到目标值，否则同帧改 transition+transform 不触发动画。
      setSiderDrag({ dragging: false })
      requestAnimationFrame(settle)
    }

    document.addEventListener('touchstart', onStart, { passive: false })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd, { passive: true })
    document.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
    }
  }, [enabled])
}
