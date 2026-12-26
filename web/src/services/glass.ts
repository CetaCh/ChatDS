/**
 * WeUI 模式开关（wechat-miniprogram/weui-miniprogram 视觉）。
 *
 * 开启时给 <html> 加 data-weui-on，由 global.css 中的 WeUI 风格覆盖
 * 把全局配色、卡片、按钮、输入框、弹窗、toast 等换成 WeUI 视觉；
 * 关闭时恢复 demo 原始样式。
 */

export const applyGlass = (enabled: boolean): void => {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-weui-on', enabled ? '1' : '0')
  document.body?.setAttribute('data-weui-on', enabled ? '1' : '0')
}

/** 是否支持（WebView / 浏览器均可用） */
export const supportsGlass = (): boolean => typeof document !== 'undefined'
