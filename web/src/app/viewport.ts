import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { useSettings } from '../services/settings.js'

/** 窄于 768px 按移动端布局 */
const query = window.matchMedia('not all and (min-width: 768px)')

const subscribe = (onChange: () => void) => {
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const useNarrowScreen = () => useSyncExternalStore(subscribe, () => query.matches)

/**
 * 是否使用移动端布局：默认按屏幕宽度自动判断，
 * 用户可在设置里指定「手机 / 平板」来覆盖（平板横屏时也能强制拿宽屏布局）。
 */
export const useIsMobile = () => {
  const deviceType = useSettings((state) => state.deviceType)
  const narrow = useNarrowScreen()
  if (deviceType === 'phone') return true
  if (deviceType === 'tablet') return false
  return narrow
}

const preventPageScroll = (event: TouchEvent) => {
  if (event.touches.length !== 1) {
    return
  }
  for (
    let element = event.target instanceof Element ? event.target : null;
    element && element !== document.body;
    element = element.parentElement
  ) {
    const style = getComputedStyle(element)
    const scrollsY =
      /auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight
    const scrollsX =
      /auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth
    if (scrollsY || scrollsX) {
      return
    }
  }
  event.preventDefault()
}

/** 阻止移动端整页滚动，保留内部可滚动区域的滚动和双指缩放。 */
export const usePreventPageScroll = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) {
      return
    }
    document.addEventListener('touchmove', preventPageScroll, { passive: false })
    return () => document.removeEventListener('touchmove', preventPageScroll)
  }, [enabled])
}

/** 移动端页面跟随视觉视口，键盘弹出后顶栏和输入框仍留在可见区域。 */
export const useMobileViewport = (enabled: boolean) => {
  const frameRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!enabled || !frame) {
      return
    }
    const viewport = window.visualViewport
    const inputSelector = 'textarea, input:not([type="file"])'
    let animationFrame = 0
    // 无键盘时的窗口高度基线：键盘弹出（overlay）或 adjustResize 时都能正确算出可用高度
    let baseHeight = window.innerHeight || document.documentElement.clientHeight
    const reset = () => {
      frame.style.removeProperty('--app-viewport-height')
      frame.style.removeProperty('--app-viewport-top')
      // 键盘关闭时更新基线（此时窗口回到了无键盘高度）
      const h = window.innerHeight || document.documentElement.clientHeight
      if (h > 0) baseHeight = Math.max(baseHeight, h)
    }
    const update = () => {
      // 双指缩放由浏览器处理，保持当前布局尺寸。
      if (viewport && viewport.scale !== 1) {
        return
      }
      // 失焦后直接恢复 CSS 的全高布局，不等 Safari 收键盘后的 resize。
      // 但键盘仍开着（--ime-bottom > 0）时即使焦点瞬时丢失也不恢复，避免输入框被键盘盖住。
      const imeNow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ime-bottom')) || 0
      if (!document.activeElement?.matches(inputSelector) && imeNow <= 0) {
        reset()
        return
      }
      // 低版本 WebView（Android 11 / WebView 83）里 visualViewport.height 不随键盘缩小，
      // 用原生传入的 --ime-bottom（键盘高度）兜底：高度 = 窗口高度 - 键盘高度
      const ime = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ime-bottom')) || 0
      const innerH = window.innerHeight || document.documentElement.clientHeight
      const vvH = viewport?.height ?? innerH
      // 窗口已被 adjustResize 缩小（innerH < 基线）时，可用高度就是 innerH，不能再减一次 ime；
      // 否则（overlay 键盘，窗口高度不变）用 基线 - ime 把输入框顶到键盘上方。
      const shrunk = innerH < baseHeight - 1
      // shrink（adjustResize）时窗口高度已经是键盘上沿，直接用 innerH；
      // 不能和 visualViewport.height 取 min（WebView 的 vvH 在键盘弹出后会偏小，导致高度被减两次）
      const height = shrunk ? innerH : Math.max(0, baseHeight - ime)
      frame.style.setProperty('--app-viewport-height', `${height}px`)
      // 只调整高度；offsetTop 在 WebView 里不稳定，可能把整个页面顶到屏幕外
      frame.style.setProperty('--app-viewport-top', '0px')
    }
    const scheduleFrame = () => {
      cancelAnimationFrame(animationFrame)
      animationFrame = requestAnimationFrame(update)
    }
    const schedule = () => {
      // 先同步跟上键盘动画，下一帧再校准 Safari 延迟更新的视口读数。
      update()
      scheduleFrame()
    }
    const onFocusIn = () => {
      if (document.activeElement?.matches(inputSelector)) {
        schedule()
      }
    }

    update()
    viewport?.addEventListener('resize', schedule)
    viewport?.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    document.addEventListener('focusin', onFocusIn)
    // 等点击和焦点切换完成，避免按钮移动、或切换输入框时短暂恢复全高。
    document.addEventListener('focusout', scheduleFrame)
    // 原生壳通过 __dsfcInsets 写入 --ime-bottom：键盘高度变化时没有任何 DOM 事件，
    // 所以监听 html 的 style 属性，确保输入框能随键盘高度顶上来（overlay 模式下窗口不 resize）。
    const imeObserver = new MutationObserver(() => schedule())
    imeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    return () => {
      cancelAnimationFrame(animationFrame)
      imeObserver.disconnect()
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', scheduleFrame)
      reset()
    }
  }, [enabled])

  return frameRef
}
