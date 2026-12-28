import { useEffect } from 'react'
import { create } from 'zustand'
import { APPEARANCE_ITEMS, type AppearanceItem } from './registry.js'

export type AppearanceValues = Record<string, string | number | boolean>

const KEY = 'chat-demo:appearance'

/** 读取默认值表 */
const defaults = (): AppearanceValues => {
  const out: AppearanceValues = {}
  for (const item of APPEARANCE_ITEMS) out[item.id] = item.default
  return out
}

const readSaved = (): AppearanceValues => {
  const base = defaults()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return base
    for (const item of APPEARANCE_ITEMS) {
      if (Object.hasOwn(parsed, item.id)) {
        base[item.id] = coerce(item, parsed[item.id])
      }
    }
  } catch {
    /* ignore */
  }
  return base
}

const coerce = (item: AppearanceItem, raw: unknown): string | number | boolean => {
  if (item.kind === 'number') {
    const n = Number(raw)
    if (!Number.isFinite(n)) return item.default
    let v = n
    if (item.min !== undefined) v = Math.max(item.min, v)
    if (item.max !== undefined) v = Math.min(item.max, v)
    return v
  }
  if (item.kind === 'toggle') return !!raw
  return typeof raw === 'string' ? raw : String(raw ?? item.default)
}

type AppearanceState = {
  values: AppearanceValues
  set: (id: string, value: string | number | boolean) => void
  resetAll: () => void
  resetGroup: (group: string) => void
}

export const useAppearance = create<AppearanceState>((set, get) => ({
  values: readSaved(),
  set: (id, value) => {
    const item = APPEARANCE_ITEMS.find((x) => x.id === id)
    if (!item) return
    const v = coerce(item, value)
    const values = { ...get().values, [id]: v }
    set({ values })
    persist(values)
    applyAppearance(values)
  },
  resetAll: () => {
    const values = defaults()
    set({ values })
    persist(values)
    applyAppearance(values)
  },
  resetGroup: (group) => {
    const values = { ...get().values }
    for (const item of APPEARANCE_ITEMS) {
      if (item.group === group) values[item.id] = item.default
    }
    set({ values })
    persist(values)
    applyAppearance(values)
  },
}))

const persist = (values: AppearanceValues) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(values))
  } catch {
    /* ignore */
  }
}

/** 随机亮色/暗色，用于给文字颜色一个可读的默认 */
const mix = (hex: string, alpha: number) => {
  if (!hex) return ''
  const h = hex.replace('#', '')
  if (h.length !== 6 && h.length !== 3) return hex
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}

/** 把数值与颜色转成 CSS 变量字符串 */
const buildCss = (v: AppearanceValues): string => {
  const isDark = typeof document !== 'undefined' && document.body.classList.contains('dark')
  /** 流畅模式不跑 backdrop-filter：把模糊转成半透明支撑 */
  const isLite = typeof document !== 'undefined' && document.documentElement.getAttribute('data-lite') === '1'
  const liteAlpha = (opacity: number, blurPx: number): number =>
    isLite && blurPx > 0 ? Math.max(0.35, Math.min(0.92, opacity * 0.75 + Math.min(0.3, blurPx / 60))) : opacity
  /** 按当前主题取亮/暗色：暗色优先用 dark 项，没有则用 light */
  const pick = (lightId: string, darkId: string): string => {
    const light = s(lightId)
    const dark = s(darkId)
    return isDark ? (dark || light) : (light || dark)
  }
  const n = (id: string): number => Number(v[id])
  const s = (id: string): string => String(v[id] ?? '')
  /** 该设置是否被用户改过（默认值不输出任何覆写） */
  const defOf = (id: string) => APPEARANCE_ITEMS.find((x) => x.id === id)?.default
  const changed = (id: string): boolean => v[id] !== defOf(id)
  const css: string[] = []

  // ---------- 背景 ----------
  if (s('bg.baseColor')) {
    css.push(`--dsw-alias-bg-base:${s('bg.baseColor')};`)
  }
  // 覆盖层、背景图等由 _appearance.css 的 #appearanceRoot 使用
  const overlay = s('bg.overlayColor')
  const overlayOpacity = n('bg.overlayOpacity') / 100
  if (overlay) {
    css.push(`--dsf-bg-overlay:${mix(overlay, overlayOpacity)};`)
  }
  if (s('bg.image')) {
    css.push(`--dsf-bg-image:url("${s('bg.image').replace(/"/g, '\\"')}");`)
  }
  css.push(`--dsf-bg-image-size:${s('bg.imageSize')};`)
  css.push(`--dsf-bg-image-position:${s('bg.imagePosition')};`)
  css.push(`--dsf-bg-image-repeat:${s('bg.imageRepeat')};`)
  css.push(`--dsf-bg-image-opacity:${n('bg.imageOpacity') / 100};`)
  css.push(`--dsf-bg-image-filter:blur(${n('bg.imageBlur')}px) brightness(${n('bg.imageBrightness')}%) contrast(${n('bg.imageContrast')}%) saturate(${n('bg.imageSaturate')}%);`)
  css.push(`--dsf-bg-overlay-blur:${isLite ? 0 : n('bg.overlayBlur')}px;`)
  if (s('bg.panelColor')) {
    css.push(`--dsf-panel-bg:${mix(s('bg.panelColor'), n('bg.panelOpacity') / 100)};`)
  }
  if (s('bg.siderColor')) {
    css.push(`--dsf-sider-bg:${mix(s('bg.siderColor'), n('bg.siderOpacity') / 100)};`)
  }
  if (s('bg.headerColor')) {
    css.push(`--dsf-header-bg:${mix(s('bg.headerColor'), n('bg.headerOpacity') / 100)};`)
  }
  if (s('bg.inputColor')) {
    css.push(`--dsf-input-bg:${mix(s('bg.inputColor'), n('bg.inputOpacity') / 100)};`)
  }
  const pattern = s('bg.pattern')
  css.push(`--dsf-bg-pattern:${pattern};`)

  // ---------- 气泡 ----------
  if (changed('bubble.radius')) css.push(`--dsf-bubble-radius:${n('bubble.radius')}px;`)
  css.push(`--dsf-bubble-radius-tl:${n('bubble.radiusTopLeft') >= 0 ? n('bubble.radiusTopLeft') : n('bubble.radius')}px;`)
  css.push(`--dsf-bubble-radius-tr:${n('bubble.radiusTopRight') >= 0 ? n('bubble.radiusTopRight') : n('bubble.radius')}px;`)
  css.push(`--dsf-bubble-radius-bl:${n('bubble.radiusBottomLeft') >= 0 ? n('bubble.radiusBottomLeft') : n('bubble.radius')}px;`)
  css.push(`--dsf-bubble-radius-br:${n('bubble.radiusBottomRight') >= 0 ? n('bubble.radiusBottomRight') : n('bubble.radius')}px;`)
  if (changed('bubble.paddingX')) css.push(`--dsf-bubble-padding-x:${n('bubble.paddingX')}px;`)
  if (changed('bubble.paddingY')) css.push(`--dsf-bubble-padding-y:${n('bubble.paddingY')}px;`)
  if (changed('bubble.maxWidth')) css.push(`--dsf-bubble-max-width:calc(100% - ${100 - n('bubble.maxWidth')}%);`)
  if (changed('bubble.gap')) css.push(`--dsf-bubble-gap:${n('bubble.gap')}px;`)
  if (s('bubble.userBg')) {
    css.push(`--dsw-specific-bubble:${mix(s('bubble.userBg'), n('bubble.userOpacity') / 100)};`)
  }
  if (n('bubble.userBorderWidth') > 0 || s('bubble.userBorderColor')) {
    css.push(`--dsf-bubble-user-border:${n('bubble.userBorderWidth')}px ${s('bubble.userBorderStyle') || 'solid'} ${s('bubble.userBorderColor') || 'transparent'};`)
  }
  if (n('bubble.userShadow') > 0) {
    css.push(`--dsf-bubble-user-shadow:0 ${Math.round(2 + n('bubble.userShadow') / 12)}px ${Math.round(6 + n('bubble.userShadow') / 3)}px rgba(0,0,0,${0.06 + n('bubble.userShadow') / 500});`)
  }
  css.push(`--dsf-bubble-user-blur:${isLite ? 0 : n('bubble.userBlur')}px;`)
  if (s('bubble.assistantBg')) {
    css.push(`--dsf-bubble-assistant-bg:${mix(s('bubble.assistantBg'), n('bubble.assistantOpacity') / 100)};`)
  }
  if (n('bubble.assistantBorderWidth') > 0 || s('bubble.assistantBorderColor')) {
    css.push(`--dsf-bubble-assistant-border:${n('bubble.assistantBorderWidth')}px ${s('bubble.assistantBorderStyle') || 'solid'} ${s('bubble.assistantBorderColor') || 'transparent'};`)
  }
  if (n('bubble.assistantShadow') > 0) {
    css.push(`--dsf-bubble-assistant-shadow:0 ${Math.round(2 + n('bubble.assistantShadow') / 12)}px ${Math.round(6 + n('bubble.assistantShadow') / 3)}px rgba(0,0,0,${0.06 + n('bubble.assistantShadow') / 500});`)
  }
  css.push(`--dsf-bubble-assistant-blur:${isLite ? 0 : n('bubble.assistantBlur')}px;`)
  if (s('bubble.outlineColor')) {
    css.push(`--dsf-outline-color:${s('bubble.outlineColor')};`)
  }
  if (s('bubble.backdropTint')) {
    css.push(`--dsf-bubble-backdrop:${s('bubble.backdropTint')};`)
  }

  // ---------- 文字 ----------
  if (s('text.color')) css.push(`--dsw-alias-label-primary:${s('text.color')};`)
  if (s('text.secondaryColor')) css.push(`--dsw-alias-label-secondary:${s('text.secondaryColor')};`)
  if (s('text.tertiaryColor')) css.push(`--dsw-alias-label-tertiary:${s('text.tertiaryColor')};`)
  if (s('text.headingColor')) css.push(`--dsf-heading-color:${s('text.headingColor')};`)
  if (s('text.linkColor')) css.push(`--dsf-link-color:${s('text.linkColor')};`)
  if (s('text.codeColor')) css.push(`--dsf-code-color:${s('text.codeColor')};`)
  if (s('text.codeBg')) css.push(`--dsf-code-bg:${s('text.codeBg')};`)
  if (s('text.quoteColor')) css.push(`--dsf-quote-color:${s('text.quoteColor')};`)
  if (s('text.selectionColor')) css.push(`--dsf-selection-color:${s('text.selectionColor')};`)
  if (changed('text.lineHeight')) css.push(`--dsf-line-height:${n('text.lineHeight')};`)
  css.push(`--dsf-letter-spacing:${n('text.letterSpacing')}px;`)
  css.push(`--dsf-font-weight:${s('text.weight')};`)
  if (s('text.userColor')) css.push(`--dsf-user-text:${s('text.userColor')};`)
  if (s('text.assistantColor')) css.push(`--dsf-assistant-text:${s('text.assistantColor')};`)
  if (s('text.boldColor')) css.push(`--dsf-bold-color:${s('text.boldColor')};`)
  if (s('text.italicColor')) css.push(`--dsf-italic-color:${s('text.italicColor')};`)
  if (s('text.searchHighlightColor')) css.push(`--dsf-search-highlight:${s('text.searchHighlightColor')};`)
  if (s('text.placeholderColor')) css.push(`--dsf-placeholder-color:${s('text.placeholderColor')};`)

  // ---------- 描边与面板 ----------
  if (s('panel.borderColor')) css.push(`--dsf-panel-border-color:${s('panel.borderColor')};`)
  if (changed('panel.borderWidth')) css.push(`--dsf-panel-border-width:${n('panel.borderWidth')}px;`)
  if (changed('panel.radius')) css.push(`--dsf-panel-radius:${n('panel.radius')}px;`)
  css.push(`--dsf-panel-shadow:${n('panel.shadow') > 0 ? `0 4px ${Math.round(10 + n('panel.shadow') / 3)}px rgba(0,0,0,${0.05 + n('panel.shadow') / 500})` : 'none'};`)
  if (s('input.borderColor')) css.push(`--dsf-input-border-color:${s('input.borderColor')};`)
  if (changed('input.borderWidth')) css.push(`--dsf-input-border-width:${n('input.borderWidth')}px;`)
  if (n('input.radius') >= 0) css.push(`--dsf-input-radius:${n('input.radius')}px;`)
  if (s('input.focusColor')) css.push(`--dsf-input-focus-color:${s('input.focusColor')};`)
  if (n('button.radius') >= 0) css.push(`--dsf-button-radius:${n('button.radius')}px;`)
  if (s('button.primaryColor')) css.push(`--dsw-alias-button-primary-fill:${s('button.primaryColor')};`)
  if (s('button.primaryTextColor')) css.push(`--dsf-button-text:${s('button.primaryTextColor')};`)
  if (s('button.ghostColor')) css.push(`--dsf-button-ghost:${s('button.ghostColor')};`)
  if (s('button.borderColor')) css.push(`--dsf-button-border:${s('button.borderColor')};`)
  if (s('sider.borderColor')) css.push(`--dsf-sider-border:${s('sider.borderColor')};`)
  if (s('header.borderColor')) css.push(`--dsf-header-border:${s('header.borderColor')};`)
  if (s('scroll.color')) css.push(`--scroll-color:${s('scroll.color')};`)
  if (changed('scroll.width')) css.push(`--dsf-scroll-width:${n('scroll.width')}px;`)
  if (s('divider.color')) css.push(`--dsf-divider:${s('divider.color')};`)

  // ---------- kelivo 风格气泡 ----------
  css.push(`--dsf-bubble-style-mode:${s('bubble.styleMode') || 'default'};`)
  // 流畅模式半透明补偿：按气泡模糊/毛玻璃强度换算
  const liteBlurMax = Math.max(n('bubble.userBlur'), n('bubble.assistantBlur'), n('bubble.blurSigma'), n('misc.filterGlobal'))
  css.push(`--dsf-lite-opacity:${liteAlpha(0.85, liteBlurMax)};`)
  if (s('bg.overlayColor')) {
    css.push(`--dsf-bg-overlay-lite:${mix(s('bg.overlayColor'), liteAlpha(n('bg.overlayOpacity') / 100, n('bg.overlayBlur')))};`)
  }
  if (changed('bubble.frostedOpacity') || changed('bubble.blurSigma')) css.push(`--dsf-frosted-opacity:${liteAlpha(n('bubble.frostedOpacity') / 100, n('bubble.blurSigma'))};`)
  if (changed('bubble.solidOpacity')) css.push(`--dsf-solid-opacity:${n('bubble.solidOpacity') / 100};`)
  if (changed('bubble.blurSigma')) css.push(`--dsf-blur-sigma:${isLite ? 0 : n('bubble.blurSigma')}px;`)
  if (changed('bubble.borderOpacity')) css.push(`--dsf-border-opacity:${n('bubble.borderOpacity') / 100};`)
  if (changed('bubble.textOpacity')) css.push(`--dsf-text-opacity:${n('bubble.textOpacity') / 100};`)
  const userLight = pick('bubble.userBgLight', 'bubble.userBgDark')
  if (userLight) css.push(`--dsf-user-bg-themed:${mix(userLight, 1)};`)
  const userText = pick('bubble.userTextLight', 'bubble.userTextDark')
  if (userText) css.push(`--dsf-user-text-themed:${userText};`)
  const userBorder = pick('bubble.userBorderLight', 'bubble.userBorderDark')
  if (userBorder) css.push(`--dsf-user-border-themed:${userBorder};`)
  const asstLight = pick('bubble.assistantBgLight', 'bubble.assistantBgDark')
  if (asstLight) css.push(`--dsf-assistant-bg-themed:${mix(asstLight, 1)};`)
  const asstText = pick('bubble.assistantTextLight', 'bubble.assistantTextDark')
  if (asstText) css.push(`--dsf-assistant-text-themed:${asstText};`)
  const asstBorder = pick('bubble.assistantBorderLight', 'bubble.assistantBorderDark')
  if (asstBorder) css.push(`--dsf-assistant-border-themed:${asstBorder};`)
  if (s('bubble.thinkingBg')) css.push(`--dsf-thinking-bg:${mix(s('bubble.thinkingBg'), n('bubble.thinkingOpacity') / 100)};`)
  if (changed('bubble.thinkingOpacity')) css.push(`--dsf-thinking-opacity:${n('bubble.thinkingOpacity') / 100};`)
  if (changed('bubble.thinkingRadius')) css.push(`--dsf-thinking-radius:${n('bubble.thinkingRadius')}px;`)
  css.push(`--dsf-show-assistant-body:${v['bubble.showAssistantBody'] ? '1' : '0'};`)
  css.push(`--dsf-assistant-fit-content:${v['bubble.assistantFitContent'] ? '1' : '0'};`)
  css.push(`--dsf-thinking-card:${v['bubble.thinkingCardCustom'] ? '1' : '0'};`)

  // ---------- 动漫 ----------
  if (changed('anim.bubbleEnter')) css.push(`--dsf-bubble-anim:${s('anim.bubbleEnter')};`)
  if (changed('anim.bubbleEnterDuration')) css.push(`--dsf-bubble-anim-duration:${n('anim.bubbleEnterDuration')}s;`)
  if (changed('anim.bubbleEnterDelay')) css.push(`--dsf-bubble-anim-delay:${n('anim.bubbleEnterDelay')}s;`)
  const ease = s('anim.bubbleEnterEase')
  css.push(`--dsf-bubble-anim-ease:${ease === 'spring' ? 'cubic-bezier(.2,1.5,.45,1)' : ease};`)
  if (changed('anim.bubbleEnterScale')) css.push(`--dsf-bubble-anim-scale:${n('anim.bubbleEnterScale')};`)
  if (changed('anim.bubbleEnterOffset')) css.push(`--dsf-bubble-anim-offset:${n('anim.bubbleEnterOffset')}px;`)
  if (changed('anim.bubbleEnterRotate')) css.push(`--dsf-bubble-anim-rotate:${n('anim.bubbleEnterRotate')}deg;`)
  if (changed('anim.bubbleHoverLift')) css.push(`--dsf-bubble-hover-lift:${n('anim.bubbleHoverLift')}px;`)
  if (changed('anim.bubbleHoverScale')) css.push(`--dsf-bubble-hover-scale:${n('anim.bubbleHoverScale') / 100};`)
  if (changed('anim.bubblePressScale')) css.push(`--dsf-bubble-press-scale:${n('anim.bubblePressScale') / 100};`)
  css.push(`--dsf-page-anim:${s('anim.pageEnter')};`)
  if (changed('anim.pageDuration')) css.push(`--dsf-page-anim-duration:${n('anim.pageDuration')}s;`)
  if (changed('anim.pageDistance')) css.push(`--dsf-page-anim-distance:${n('anim.pageDistance')}px;`)
  css.push(`--dsf-modal-anim:${s('anim.modalEnter')};`)
  if (changed('anim.modalDuration')) css.push(`--dsf-modal-anim-duration:${n('anim.modalDuration')}s;`)
  if (changed('anim.modalScale')) css.push(`--dsf-modal-anim-scale:${n('anim.modalScale')};`)
  if (changed('anim.buttonPressScale')) css.push(`--dsf-button-press-scale:${n('anim.buttonPressScale') / 100};`)
  if (changed('anim.buttonPressDuration')) css.push(`--dsf-button-press-duration:${n('anim.buttonPressDuration')}s;`)
  if (changed('anim.buttonHoverScale')) css.push(`--dsf-button-hover-scale:${n('anim.buttonHoverScale') / 100};`)
  css.push(`--dsf-marquee:${v['anim.marquee'] ? '1' : '0'};`)
  if (changed('anim.marqueeSpeed')) css.push(`--dsf-marquee-duration:${n('anim.marqueeSpeed')}s;`)
  css.push(`--dsf-typing:${v['anim.typing'] ? '1' : '0'};`)
  if (changed('anim.spinSpeed')) css.push(`--dsf-spin-duration:${Math.max(0.1, 1 / Math.max(0.1, n('anim.spinSpeed')))}s;`)

  // ---------- 其他 ----------
  if (changed('misc.radiusGlobal')) css.push(`--dsf-radius-scale:${n('misc.radiusGlobal') / 100};`)
  css.push(`--dsf-shadow-scale:${n('misc.shadowGlobal') / 100};`)
  if (changed('misc.borderGlobal')) css.push(`--dsf-border-scale:${n('misc.borderGlobal') / 100};`)
  if (changed('misc.filterGlobal')) css.push(`--dsf-filter-strength:${isLite ? 0 : n('misc.filterGlobal')}px;`)
  if (changed('misc.backdropSaturation')) css.push(`--dsf-backdrop-saturation:${n('misc.backdropSaturation')}%;`)
  if (changed('misc.backdropBrightness')) css.push(`--dsf-backdrop-brightness:${n('misc.backdropBrightness')}%;`)
  if (changed('misc.backdropContrast')) css.push(`--dsf-backdrop-contrast:${n('misc.backdropContrast')}%;`)
  css.push(`--dsf-backdrop-hue:${n('misc.backdropHue')}deg;`)
  if (s('misc.glassColor')) css.push(`--dsf-glass-color:${mix(s('misc.glassColor'), n('misc.glassOpacity') / 100)};`)
  if (changed('misc.siderWidth')) css.push(`--dsf-sider-width:${n('misc.siderWidth')}px;`)
  if (changed('misc.avatarRadius')) css.push(`--dsf-avatar-radius:${n('misc.avatarRadius')}%;`)
  if (s('misc.iconColor')) css.push(`--dsf-icon-color:${s('misc.iconColor')};`)
  if (s('misc.mutedIconColor')) css.push(`--dsf-muted-icon-color:${s('misc.mutedIconColor')};`)
  if (s('misc.toastBg')) css.push(`--dsf-toast-bg:${s('misc.toastBg')};`)
  if (s('misc.toastText')) css.push(`--dsf-toast-text:${s('misc.toastText')};`)
  css.push(`--dsf-code-radius:${n('misc.codeRadius') >= 0 ? n('misc.codeRadius') + 'px' : '12px'};`)
  css.push(`--dsf-input-font-size:${n('misc.inputFontSize') > 0 ? n('misc.inputFontSize') + 'px' : 'inherit'};`)
  // 控件大小：倍率 + 具体尺寸（未改动时不输出，避免改变默认界面）
  const cs = n('misc.controlScale') / 100
  if (changed('misc.controlScale')) {
    css.push(`--dsf-control-scale:${cs};`)
    css.push(`--dsf-control-height-xl:${Math.round(44 * cs)}px;`)
    css.push(`--dsf-control-height-l:${Math.round(40 * cs)}px;`)
    css.push(`--dsf-control-height-m:${Math.round(36 * cs)}px;`)
    css.push(`--dsf-control-height-s:${Math.round(32 * cs)}px;`)
    css.push(`--dsf-control-height-xs:${Math.round(28 * cs)}px;`)
  }
  if (n('misc.buttonHeight') > 0) {
    css.push(`--dsf-control-height-xl:${n('misc.buttonHeight')}px;`)
    css.push(`--dsf-control-height-l:${n('misc.buttonHeight')}px;`)
  }
  if (n('misc.inputHeight') > 0) css.push(`--dsf-control-height-m:${n('misc.inputHeight')}px;`)
  if (changed('misc.iconSize')) css.push(`--dsf-icon-size:${n('misc.iconSize')}px;`)
  css.push(`--dsf-icon-padding:${n('misc.iconPadding')}px;`)

  return css.join('')
}

let styleEl: HTMLStyleElement | null = null

/** 将美化设置写入 :root 的样式表（挂载一次，之后只改内容） */
export const applyAppearance = (values: AppearanceValues) => {
  if (typeof document === 'undefined') return
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.id = 'dsf-appearance'
    document.head.appendChild(styleEl)
  }
  styleEl.textContent = `:root{${buildCss(values)}}`
  // 自定义美化是否生效：有任意一项偏离默认值才打开，默认界面保持原样
  const root = document.documentElement
  const anyChanged = APPEARANCE_ITEMS.some((x) => values[x.id] !== x.default)
  if (anyChanged) root.setAttribute('data-dsf-on', '1')
  else root.removeAttribute('data-dsf-on')
  // 纹理开关：给 html 打标记，CSS 用 [data-dsf-pattern] 应用
  for (const p of ['none', 'dots', 'grid', 'noise', 'stripes', 'cross']) root.removeAttribute(`data-dsf-pattern-${p}`)
  root.setAttribute(`data-dsf-pattern-${String(values['bg.pattern'] ?? 'none')}`, '1')
  const anim = String(values['anim.bubbleEnter'] ?? 'none')
  for (const a of ['fade', 'pop', 'slideUp', 'slideRight', 'slideLeft', 'zoom', 'bounce']) root.removeAttribute(`data-dsf-bubble-${a}`)
  root.setAttribute(`data-dsf-bubble-${anim}`, '1')
  const pageAnim = String(values['anim.pageEnter'] ?? 'slide')
  for (const a of ['none', 'slide', 'fade', 'zoom', 'slideUp']) root.removeAttribute(`data-dsf-page-anim-${a}`)
  root.setAttribute(`data-dsf-page-anim-${pageAnim}`, '1')
  const modalAnim = String(values['anim.modalEnter'] ?? 'zoom')
  for (const a of ['none', 'fade', 'zoom', 'slideUp']) root.removeAttribute(`data-dsf-modal-anim-${a}`)
  root.setAttribute(`data-dsf-modal-anim-${modalAnim}`, '1')
  root.setAttribute('data-dsf-marquee', values['anim.marquee'] ? '1' : '0')
  root.setAttribute('data-dsf-typing', values['anim.typing'] ? '1' : '0')
  // kelivo 风格气泡模式
  const bubbleMode = String(values['bubble.styleMode'] ?? 'default')
  for (const m of ['default', 'frosted', 'solid']) root.removeAttribute(`data-dsf-bubble-mode-${m}`)
  root.setAttribute('data-dsf-bubble-mode-' + bubbleMode, '1')
  root.setAttribute('data-dsf-show-assistant-body', values['bubble.showAssistantBody'] ? '1' : '0')
  root.setAttribute('data-dsf-assistant-fit-content', values['bubble.assistantFitContent'] ? '1' : '0')
  root.setAttribute('data-dsf-thinking-card', values['bubble.thinkingCardCustom'] ? '1' : '0')
  const num = (id: string): number => Number(values[id])
  root.setAttribute('data-dsf-button-radius', num('button.radius') >= 0 ? '1' : '0')
  root.setAttribute('data-dsf-input-radius', num('input.radius') >= 0 ? '1' : '0')
  root.setAttribute('data-dsf-code-radius', num('misc.codeRadius') >= 0 ? '1' : '0')
}

/** ===== 会话级覆盖：按会话单独设置一部分美化项 ===== */
const SESSION_KEY = 'chat-demo:appearance-session'

type SessionAppearance = Record<string, Partial<AppearanceValues>>

const readSessionOverrides = (): SessionAppearance => {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as SessionAppearance
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

let sessionOverrides: SessionAppearance = readSessionOverrides()

const persistSessionOverrides = () => {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionOverrides))
  } catch {
    /* ignore */
  }
}

/** 读取某个会话的覆盖值（没有则返回空对象） */
export const getSessionAppearance = (sessionId: string | null): Partial<AppearanceValues> =>
  sessionId ? { ...(sessionOverrides[sessionId] ?? {}) } : {}

/** 设置某个会话的一项覆盖值，并立即生效（若该会话正在显示） */
export const setSessionAppearanceItem = (sessionId: string, id: string, value: string | number | boolean) => {
  const item = APPEARANCE_ITEMS.find((x) => x.id === id)
  if (!item) return
  const v = coerce(item, value)
  sessionOverrides = { ...sessionOverrides, [sessionId]: { ...(sessionOverrides[sessionId] ?? {}), [id]: v } }
  persistSessionOverrides()
  if (activeSessionForAppearance === sessionId) {
    applyAppearance({ ...useAppearance.getState().values, ...(sessionOverrides[sessionId] ?? {}) } as AppearanceValues)
  }
}

/** 清除某个会话的全部覆盖 */
export const clearSessionAppearance = (sessionId: string) => {
  if (!Object.hasOwn(sessionOverrides, sessionId)) return
  const next = { ...sessionOverrides }
  delete next[sessionId]
  sessionOverrides = next
  persistSessionOverrides()
  if (activeSessionForAppearance === sessionId) {
    applyAppearance(useAppearance.getState().values)
  }
}

/** 当前正在显示会话（用于决定覆盖是否立即生效） */
let activeSessionForAppearance: string | null = null

/** 在会话页挂载时调用：全局值 + 该会话覆盖，叠加后应用；卸载时还原全局 */
export const useSessionAppearance = (sessionId: string) => {
  const globalValues = useAppearance((s) => s.values)
  useEffect(() => {
    activeSessionForAppearance = sessionId
    const merged = { ...globalValues, ...(sessionOverrides[sessionId] ?? {}) } as AppearanceValues
    applyAppearance(merged)
    return () => {
      if (activeSessionForAppearance === sessionId) {
        activeSessionForAppearance = null
        applyAppearance(useAppearance.getState().values)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, globalValues])
}

/** 启动时应用一次 */
export const initAppearance = () => {
  applyAppearance(useAppearance.getState().values)
}

/** 订阅 store，改动时自动应用到页面（在组件/入口里调用一次） */
export const useAppearanceSync = () => {
  const values = useAppearance((s) => s.values)
  useEffect(() => {
    applyAppearance(values)
  }, [values])
}
