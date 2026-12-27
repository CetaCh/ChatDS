/** 系统级触感反馈：走原生 performHapticFeedback（ROM 调校过的清脆反馈），Web 端回退到 navigator.vibrate 小脉冲。 */
type HapticKind = 'tick' | 'click' | 'long' | 'strong'

declare global {
  interface Window {
    DSFC_NATIVE?: { haptic?: (kind: string) => void }
  }
}

let installed = false

export const haptic = (kind: HapticKind = 'tick'): void => {
  try {
    // 设置里关闭触感反馈后不再震动
    if (typeof localStorage !== 'undefined' && localStorage.getItem('chat-demo:haptics') === 'false') {
      return
    }
    const native = window.DSFC_NATIVE
    if (native?.haptic) {
      native.haptic(kind)
      return
    }
    // 没有原生桥（网页版）：轻微震动兜底
    // iOS Safari 不支持 navigator.vibrate，触感由系统在用户手势中自带；能震就震
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ms = kind === 'tick' ? 6 : kind === 'click' ? 10 : kind === 'long' ? 18 : 24
      navigator.vibrate(ms)
    }
  } catch {
    /* ignore */
  }
}

/** 全局挂一次：按钮点按/长按自动给系统触感（不改变各组件行为） */
export const installHapticFeedback = (): void => {
  if (installed) return
  installed = true
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest('button, [role="button"], .haptic') : null
      if (!el) return
      if ((el as HTMLButtonElement).disabled) return
      haptic('click')
    },
    { capture: true, passive: true }
  )
  document.addEventListener(
    'contextmenu',
    () => {
      haptic('long')
    },
    { passive: true }
  )
}
