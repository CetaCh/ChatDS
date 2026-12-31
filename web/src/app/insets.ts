/** 原生外壳通过 __dsfcInsets 把安全区（dp）传进来，写进 CSS 变量 --safe-top / --safe-bottom。 */
type InsetFn = (top: number, bottom: number, left?: number, right?: number, ime?: number) => void

declare global {
  interface Window {
    __dsfcInsets?: InsetFn
  }
}

/** 启动时注册一次：原生侧每次 inset 变化都会调用 window.__dsfcInsets(top, bottom, left, right) */
export const setupInsets = () => {
  window.__dsfcInsets = (top, bottom, left = 0, right = 0, ime = 0) => {
    const root = document.documentElement.style
    root.setProperty('--safe-top', top + 'px')
    // bottom 只含导航栏；键盘高度单独给 --ime-bottom，避免被当成安全区垫在页面底部
    root.setProperty('--safe-bottom', bottom + 'px')
    root.setProperty('--safe-left', left + 'px')
    root.setProperty('--safe-right', right + 'px')
    root.setProperty('--ime-bottom', ime + 'px')
    root.setProperty('--keyboard-open', ime > 0 ? '1' : '0')
    // 供 JS 判断键盘是否打开（如消息列表暂停自动回到底部）
    if (ime > 0) document.documentElement.setAttribute('data-keyboard-open', '1')
    else document.documentElement.removeAttribute('data-keyboard-open')
  }
}
