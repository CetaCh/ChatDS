/**
 * 自定义美化设置注册表。
 * 每一项都必须真正生效：通过 CSS 变量（var）或由 applyAppearance 生成的样式规则落到页面上。
 */

export type AppearanceKind = 'color' | 'number' | 'toggle' | 'text' | 'select' | 'image'

/** 分组名 */
export type AppearanceGroup = 'background' | 'bubble' | 'text' | 'border' | 'animation' | 'misc'

export type AppearanceItem = {
  id: string
  label: string
  group: AppearanceGroup
  kind: AppearanceKind
  default: string | number | boolean
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: { value: string; label: string }[]
  /** 该设置写入的 CSS 变量名（--dsf-*），或由 apply 函数自行处理 */
  cssVar?: string
  hint?: string
}

/** 帮助函数：数值默认值 */
const N = (v: number) => v

export const APPEARANCE_ITEMS: AppearanceItem[] = [
  // ================= 背景（22） =================
  { id: 'bg.image', label: '背景图片', group: 'background', kind: 'image', default: '' },
  { id: 'bg.imageSize', label: '背景图尺寸', group: 'background', kind: 'select', default: 'cover',
    options: [{ value: 'cover', label: '覆盖' }, { value: 'contain', label: '包含' }, { value: 'auto', label: '原始' }, { value: '100% 100%', label: '拉伸' }] },
  { id: 'bg.imagePosition', label: '背景图位置', group: 'background', kind: 'select', default: 'center',
    options: [{ value: 'center', label: '居中' }, { value: 'top', label: '顶部' }, { value: 'bottom', label: '底部' }, { value: 'left', label: '左侧' }, { value: 'right', label: '右侧' }] },
  { id: 'bg.imageRepeat', label: '背景图重复', group: 'background', kind: 'select', default: 'no-repeat',
    options: [{ value: 'no-repeat', label: '不重复' }, { value: 'repeat', label: '重复' }, { value: 'repeat-x', label: '横向' }, { value: 'repeat-y', label: '纵向' }] },
  { id: 'bg.baseColor', label: '背景主色', group: 'background', kind: 'color', default: '' },
  { id: 'bg.overlayColor', label: '背景覆盖层颜色', group: 'background', kind: 'color', default: '#000000' },
  { id: 'bg.overlayOpacity', label: '覆盖层不透明度', group: 'background', kind: 'number', default: N(0), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bg.imageOpacity', label: '背景图不透明度', group: 'background', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bg.imageBlur', label: '背景图模糊', group: 'background', kind: 'number', default: N(0), min: 0, max: 40, step: 0.5, unit: 'px' },
  { id: 'bg.imageBrightness', label: '背景图亮度', group: 'background', kind: 'number', default: N(100), min: 0, max: 200, step: 1, unit: '%' },
  { id: 'bg.imageContrast', label: '背景图对比度', group: 'background', kind: 'number', default: N(100), min: 0, max: 200, step: 1, unit: '%' },
  { id: 'bg.imageSaturate', label: '背景图饱和度', group: 'background', kind: 'number', default: N(100), min: 0, max: 200, step: 1, unit: '%' },
  { id: 'bg.overlayBlur', label: '覆盖层模糊', group: 'background', kind: 'number', default: N(0), min: 0, max: 60, step: 0.5, unit: 'px' },
  { id: 'bg.panelColor', label: '面板底色', group: 'background', kind: 'color', default: '' },
  { id: 'bg.panelOpacity', label: '面板不透明度', group: 'background', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bg.siderColor', label: '侧栏底色', group: 'background', kind: 'color', default: '' },
  { id: 'bg.siderOpacity', label: '侧栏不透明度', group: 'background', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bg.headerColor', label: '顶栏底色', group: 'background', kind: 'color', default: '' },
  { id: 'bg.headerOpacity', label: '顶栏不透明度', group: 'background', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bg.inputColor', label: '输入框底色', group: 'background', kind: 'color', default: '' },
  { id: 'bg.inputOpacity', label: '输入框不透明度', group: 'background', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bg.pattern', label: '背景纹理', group: 'background', kind: 'select', default: 'none',
    options: [{ value: 'none', label: '无' }, { value: 'dots', label: '波点' }, { value: 'grid', label: '网格' }, { value: 'noise', label: '噪点' }, { value: 'stripes', label: '斜纹' }, { value: 'cross', label: '交叉' }] },

  // ================= 气泡（24） =================
  { id: 'bubble.radius', label: '气泡圆角', group: 'bubble', kind: 'number', default: N(22), min: 0, max: 40, step: 1, unit: 'px' },
  { id: 'bubble.paddingX', label: '气泡左右内边距', group: 'bubble', kind: 'number', default: N(16), min: 0, max: 40, step: 1, unit: 'px' },
  { id: 'bubble.paddingY', label: '气泡上下内边距', group: 'bubble', kind: 'number', default: N(10), min: 0, max: 40, step: 1, unit: 'px' },
  { id: 'bubble.maxWidth', label: '气泡最大宽度', group: 'bubble', kind: 'number', default: N(88), min: 30, max: 100, step: 1, unit: '%' },
  { id: 'bubble.userBg', label: '用户气泡颜色', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userOpacity', label: '用户气泡不透明度', group: 'bubble', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.userBorderColor', label: '用户气泡描边颜色', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userBorderWidth', label: '用户气泡描边宽度', group: 'bubble', kind: 'number', default: N(0), min: 0, max: 8, step: 0.5, unit: 'px' },
  { id: 'bubble.userBorderStyle', label: '用户气泡描边样式', group: 'bubble', kind: 'select', default: 'solid',
    options: [{ value: 'solid', label: '实线' }, { value: 'dashed', label: '虚线' }, { value: 'dotted', label: '点线' }] },
  { id: 'bubble.userShadow', label: '用户气泡阴影强度', group: 'bubble', kind: 'number', default: N(0), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.userBlur', label: '用户气泡高斯模糊', group: 'bubble', kind: 'number', default: N(0), min: 0, max: 30, step: 0.5, unit: 'px' },
  { id: 'bubble.assistantBg', label: '助手气泡颜色', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantOpacity', label: '助手气泡不透明度', group: 'bubble', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.assistantBorderColor', label: '助手气泡描边颜色', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantBorderWidth', label: '助手气泡描边宽度', group: 'bubble', kind: 'number', default: N(0), min: 0, max: 8, step: 0.5, unit: 'px' },
  { id: 'bubble.assistantBorderStyle', label: '助手气泡描边样式', group: 'bubble', kind: 'select', default: 'solid',
    options: [{ value: 'solid', label: '实线' }, { value: 'dashed', label: '虚线' }, { value: 'dotted', label: '点线' }] },
  { id: 'bubble.assistantShadow', label: '助手气泡阴影强度', group: 'bubble', kind: 'number', default: N(0), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.assistantBlur', label: '助手气泡高斯模糊', group: 'bubble', kind: 'number', default: N(0), min: 0, max: 30, step: 0.5, unit: 'px' },
  { id: 'bubble.gap', label: '消息间距', group: 'bubble', kind: 'number', default: N(16), min: 0, max: 48, step: 1, unit: 'px' },
  { id: 'bubble.radiusTopLeft', label: '气泡左上圆角', group: 'bubble', kind: 'number', default: N(-1), min: -1, max: 40, step: 1, unit: 'px', hint: '-1 表示跟随统一圆角' },
  { id: 'bubble.radiusTopRight', label: '气泡右上圆角', group: 'bubble', kind: 'number', default: N(-1), min: -1, max: 40, step: 1, unit: 'px', hint: '-1 表示跟随统一圆角' },
  { id: 'bubble.radiusBottomLeft', label: '气泡左下圆角', group: 'bubble', kind: 'number', default: N(-1), min: -1, max: 40, step: 1, unit: 'px', hint: '-1 表示跟随统一圆角' },
  { id: 'bubble.radiusBottomRight', label: '气泡右下圆角', group: 'bubble', kind: 'number', default: N(-1), min: -1, max: 40, step: 1, unit: 'px', hint: '-1 表示跟随统一圆角' },
  { id: 'bubble.outlineColor', label: '消息描边颜色', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.backdropTint', label: '气泡毛玻璃色调', group: 'bubble', kind: 'color', default: '' },

  // ===== kelivo 风格：样式模式 / 亮暗双色 / 按目标精细控制 =====
  { id: 'bubble.styleMode', label: '气泡样式模式', group: 'bubble', kind: 'select', default: 'default',
    options: [{ value: 'default', label: '默认' }, { value: 'frosted', label: '毛玻璃' }, { value: 'solid', label: '实色' }],
    hint: '选择毛玻璃或实色后，下面关于气泡的覆盖项才会更明显地作用' },
  { id: 'bubble.userBgLight', label: '用户气泡颜色（浅色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userBgDark', label: '用户气泡颜色（深色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userTextLight', label: '用户气泡文字（浅色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userTextDark', label: '用户气泡文字（深色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userBorderLight', label: '用户气泡描边（浅色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.userBorderDark', label: '用户气泡描边（深色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantBgLight', label: '助手气泡颜色（浅色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantBgDark', label: '助手气泡颜色（深色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantTextLight', label: '助手气泡文字（浅色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantTextDark', label: '助手气泡文字（深色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantBorderLight', label: '助手气泡描边（浅色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.assistantBorderDark', label: '助手气泡描边（深色主题）', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.frostedOpacity', label: '毛玻璃气泡不透明度', group: 'bubble', kind: 'number', default: N(66), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.solidOpacity', label: '实色气泡不透明度', group: 'bubble', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.blurSigma', label: '毛玻璃模糊强度', group: 'bubble', kind: 'number', default: N(14), min: 0, max: 30, step: 1, unit: 'px' },
  { id: 'bubble.borderOpacity', label: '气泡描边不透明度', group: 'bubble', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.textOpacity', label: '气泡文字不透明度', group: 'bubble', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.showAssistantBody', label: '显示助手气泡背景', group: 'bubble', kind: 'toggle', default: true, hint: '关闭后助手回复直接显示在背景上' },
  { id: 'bubble.assistantFitContent', label: '助手气泡适应内容宽度', group: 'bubble', kind: 'toggle', default: false },
  { id: 'bubble.assistantSplitParagraphs', label: '助手气泡按段落拆分', group: 'bubble', kind: 'toggle', default: false },
  { id: 'bubble.thinkingCardCustom', label: '思考/工具卡独立样式', group: 'bubble', kind: 'toggle', default: false, hint: '开启后思考块与工具卡使用独立气泡样式' },
  { id: 'bubble.thinkingBg', label: '思考/工具卡背景色', group: 'bubble', kind: 'color', default: '' },
  { id: 'bubble.thinkingOpacity', label: '思考/工具卡不透明度', group: 'bubble', kind: 'number', default: N(66), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'bubble.thinkingRadius', label: '思考/工具卡圆角', group: 'bubble', kind: 'number', default: N(16), min: 0, max: 28, step: 1, unit: 'px' },

  // ================= 文字（18） =================
  { id: 'text.color', label: '正文颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.secondaryColor', label: '次要文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.tertiaryColor', label: '弱化文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.headingColor', label: '标题颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.linkColor', label: '链接颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.codeColor', label: '代码文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.codeBg', label: '代码块背景', group: 'text', kind: 'color', default: '' },
  { id: 'text.quoteColor', label: '引用颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.selectionColor', label: '选中文字背景', group: 'text', kind: 'color', default: '' },
  { id: 'text.lineHeight', label: '消息行高', group: 'text', kind: 'number', default: N(1.6), min: 1, max: 2.4, step: 0.05 },
  { id: 'text.letterSpacing', label: '字距', group: 'text', kind: 'number', default: N(0), min: -1, max: 3, step: 0.05, unit: 'px' },
  { id: 'text.weight', label: '字重', group: 'text', kind: 'select', default: 'inherit',
    options: [{ value: 'inherit', label: '默认' }, { value: '400', label: '细' }, { value: '500', label: '中等' }, { value: '600', label: '粗' }, { value: '700', label: '加粗' }] },
  { id: 'text.userColor', label: '用户消息文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.assistantColor', label: '助手消息文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.boldColor', label: '加粗文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.italicColor', label: '斜体文字颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.searchHighlightColor', label: '搜索高亮颜色', group: 'text', kind: 'color', default: '' },
  { id: 'text.placeholderColor', label: '输入框占位文字颜色', group: 'text', kind: 'color', default: '' },

  // ================= 描边与面板（18） =================
  { id: 'panel.borderColor', label: '面板描边颜色', group: 'border', kind: 'color', default: '' },
  { id: 'panel.borderWidth', label: '面板描边宽度', group: 'border', kind: 'number', default: N(0), min: 0, max: 6, step: 0.5, unit: 'px' },
  { id: 'panel.radius', label: '面板圆角', group: 'border', kind: 'number', default: N(0), min: 0, max: 40, step: 1, unit: 'px' },
  { id: 'panel.shadow', label: '面板阴影强度', group: 'border', kind: 'number', default: N(0), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'input.borderColor', label: '输入框描边颜色', group: 'border', kind: 'color', default: '' },
  { id: 'input.borderWidth', label: '输入框描边宽度', group: 'border', kind: 'number', default: N(0), min: 0, max: 6, step: 0.5, unit: 'px' },
  { id: 'input.radius', label: '输入框圆角', group: 'border', kind: 'number', default: N(-1), min: -1, max: 40, step: 1, unit: 'px', hint: '-1 表示跟随默认' },
  { id: 'input.focusColor', label: '输入框聚焦描边颜色', group: 'border', kind: 'color', default: '' },
  { id: 'button.radius', label: '按钮圆角', group: 'border', kind: 'number', default: N(-1), min: -1, max: 999, step: 1, unit: 'px', hint: '-1 表示跟随默认' },
  { id: 'button.primaryColor', label: '主按钮颜色', group: 'border', kind: 'color', default: '' },
  { id: 'button.primaryTextColor', label: '主按钮文字颜色', group: 'border', kind: 'color', default: '' },
  { id: 'button.ghostColor', label: '次要按钮颜色', group: 'border', kind: 'color', default: '' },
  { id: 'button.borderColor', label: '按钮描边颜色', group: 'border', kind: 'color', default: '' },
  { id: 'sider.borderColor', label: '侧栏分割线颜色', group: 'border', kind: 'color', default: '' },
  { id: 'header.borderColor', label: '顶栏分割线颜色', group: 'border', kind: 'color', default: '' },
  { id: 'scroll.color', label: '滚动条颜色', group: 'border', kind: 'color', default: '' },
  { id: 'scroll.width', label: '滚动条宽度', group: 'border', kind: 'number', default: N(8), min: 2, max: 20, step: 1, unit: 'px' },
  { id: 'divider.color', label: '通用分割线颜色', group: 'border', kind: 'color', default: '' },

  // ================= 动效（22） =================
  { id: 'anim.bubbleEnter', label: '气泡冒出动效', group: 'animation', kind: 'select', default: 'none',
    options: [{ value: 'none', label: '无' }, { value: 'fade', label: '淡入' }, { value: 'pop', label: '弹出' }, { value: 'slideUp', label: '上滑' }, { value: 'slideRight', label: '右滑' }, { value: 'slideLeft', label: '左滑' }, { value: 'zoom', label: '缩放' }, { value: 'bounce', label: '弹跳' }] },
  { id: 'anim.bubbleEnterDuration', label: '冒出动效时长', group: 'animation', kind: 'number', default: N(0.24), min: 0.05, max: 2, step: 0.01, unit: 's' },
  { id: 'anim.bubbleEnterDelay', label: '冒出动效延迟', group: 'animation', kind: 'number', default: N(0), min: 0, max: 1, step: 0.01, unit: 's' },
  { id: 'anim.bubbleEnterEase', label: '冒出动效缓动', group: 'animation', kind: 'select', default: 'ease',
    options: [{ value: 'ease', label: 'ease' }, { value: 'ease-out', label: 'ease-out' }, { value: 'ease-in-out', label: 'ease-in-out' }, { value: 'cubic-bezier(.22,.9,.25,1)', label: 'Q弹' }, { value: 'linear', label: 'linear' }, { value: 'spring', label: '弹性弹簧' }] },
  { id: 'anim.bubbleEnterScale', label: '弹出初始缩放', group: 'animation', kind: 'number', default: N(0.9), min: 0.2, max: 1.2, step: 0.01 },
  { id: 'anim.bubbleEnterOffset', label: '滑入距离', group: 'animation', kind: 'number', default: N(16), min: 0, max: 80, step: 1, unit: 'px' },
  { id: 'anim.bubbleEnterRotate', label: '冒出入场旋转', group: 'animation', kind: 'number', default: N(0), min: -30, max: 30, step: 1, unit: 'deg' },
  { id: 'anim.bubbleHoverLift', label: '气泡悬停上浮', group: 'animation', kind: 'number', default: N(0), min: 0, max: 12, step: 1, unit: 'px' },
  { id: 'anim.bubbleHoverScale', label: '气泡悬停缩放', group: 'animation', kind: 'number', default: N(100), min: 90, max: 110, step: 1, unit: '%' },
  { id: 'anim.bubblePressScale', label: '气泡按下缩放', group: 'animation', kind: 'number', default: N(98), min: 90, max: 100, step: 1, unit: '%' },
  { id: 'anim.pageEnter', label: '页面切换动效', group: 'animation', kind: 'select', default: 'slide',
    options: [{ value: 'none', label: '无' }, { value: 'slide', label: '滑动' }, { value: 'fade', label: '淡入' }, { value: 'zoom', label: '缩放' }, { value: 'slideUp', label: '上滑' }] },
  { id: 'anim.pageDuration', label: '页面切换时长', group: 'animation', kind: 'number', default: N(0.2), min: 0.05, max: 1, step: 0.01, unit: 's' },
  { id: 'anim.pageDistance', label: '页面滑动距离', group: 'animation', kind: 'number', default: N(12), min: 0, max: 80, step: 1, unit: 'px' },
  { id: 'anim.modalEnter', label: '弹窗动效', group: 'animation', kind: 'select', default: 'zoom',
    options: [{ value: 'none', label: '无' }, { value: 'fade', label: '淡入' }, { value: 'zoom', label: '缩放' }, { value: 'slideUp', label: '上滑' }] },
  { id: 'anim.modalDuration', label: '弹窗动效时长', group: 'animation', kind: 'number', default: N(0.2), min: 0.05, max: 1, step: 0.01, unit: 's' },
  { id: 'anim.modalScale', label: '弹窗初始缩放', group: 'animation', kind: 'number', default: N(0.96), min: 0.5, max: 1.2, step: 0.01 },
  { id: 'anim.buttonPressScale', label: '按钮按下缩放', group: 'animation', kind: 'number', default: N(97), min: 85, max: 100, step: 1, unit: '%' },
  { id: 'anim.buttonPressDuration', label: '按钮按压时长', group: 'animation', kind: 'number', default: N(0.12), min: 0.02, max: 0.6, step: 0.01, unit: 's' },
  { id: 'anim.buttonHoverScale', label: '按钮悬停缩放', group: 'animation', kind: 'number', default: N(100), min: 95, max: 110, step: 1, unit: '%' },
  { id: 'anim.marquee', label: '标题滚动动效', group: 'animation', kind: 'toggle', default: false },
  { id: 'anim.marqueeSpeed', label: '标题滚动速度', group: 'animation', kind: 'number', default: N(12), min: 2, max: 60, step: 1, unit: 's' },
  { id: 'anim.typing', label: '等待动画开关', group: 'animation', kind: 'toggle', default: true },
  { id: 'anim.spinSpeed', label: '加载动画速度', group: 'animation', kind: 'number', default: N(1), min: 0.1, max: 4, step: 0.05, unit: 'x' },

  // ================= 其他（18） =================
  { id: 'misc.radiusGlobal', label: '全局圆角倍率', group: 'misc', kind: 'number', default: N(100), min: 0, max: 200, step: 5, unit: '%' },
  { id: 'misc.shadowGlobal', label: '全局阴影强度', group: 'misc', kind: 'number', default: N(0), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'misc.borderGlobal', label: '全局描边浓度', group: 'misc', kind: 'number', default: N(100), min: 0, max: 300, step: 5, unit: '%' },
  { id: 'misc.filterGlobal', label: '全局模糊强度', group: 'misc', kind: 'number', default: N(0), min: 0, max: 20, step: 0.5, unit: 'px' },
  { id: 'misc.backdropSaturation', label: '毛玻璃饱和度', group: 'misc', kind: 'number', default: N(100), min: 0, max: 300, step: 5, unit: '%' },
  { id: 'misc.backdropBrightness', label: '毛玻璃亮度', group: 'misc', kind: 'number', default: N(100), min: 0, max: 200, step: 5, unit: '%' },
  { id: 'misc.backdropContrast', label: '毛玻璃对比度', group: 'misc', kind: 'number', default: N(100), min: 0, max: 200, step: 5, unit: '%' },
  { id: 'misc.backdropHue', label: '毛玻璃色相', group: 'misc', kind: 'number', default: N(0), min: -180, max: 180, step: 5, unit: 'deg' },
  { id: 'misc.glassColor', label: '毛玻璃底色', group: 'misc', kind: 'color', default: '' },
  { id: 'misc.glassOpacity', label: '毛玻璃不透明度', group: 'misc', kind: 'number', default: N(100), min: 0, max: 100, step: 1, unit: '%' },
  { id: 'misc.siderWidth', label: '侧栏宽度', group: 'misc', kind: 'number', default: N(260), min: 180, max: 420, step: 1, unit: 'px' },
  { id: 'misc.avatarRadius', label: '头像圆角', group: 'misc', kind: 'number', default: N(50), min: 0, max: 50, step: 1, unit: '%' },
  { id: 'misc.iconColor', label: '图标颜色', group: 'misc', kind: 'color', default: '' },
  { id: 'misc.mutedIconColor', label: '弱化图标颜色', group: 'misc', kind: 'color', default: '' },
  { id: 'misc.toastBg', label: '提示条背景色', group: 'misc', kind: 'color', default: '' },
  { id: 'misc.toastText', label: '提示条文字色', group: 'misc', kind: 'color', default: '' },
  { id: 'misc.codeRadius', label: '代码块圆角', group: 'misc', kind: 'number', default: N(-1), min: -1, max: 40, step: 1, unit: 'px' },
  { id: 'misc.inputFontSize', label: '输入框字号', group: 'misc', kind: 'number', default: N(0), min: 0, max: 30, step: 1, unit: 'px' },
  { id: 'misc.controlScale', label: '控件大小', group: 'misc', kind: 'number', default: N(100), min: 80, max: 130, step: 1, unit: '%', hint: '按钮、输入框、图标等控件的整体尺寸' },
  { id: 'misc.buttonHeight', label: '按钮高度', group: 'misc', kind: 'number', default: N(0), min: 0, max: 80, step: 1, unit: 'px', hint: '0 表示跟随控件大小' },
  { id: 'misc.inputHeight', label: '输入框高度', group: 'misc', kind: 'number', default: N(0), min: 0, max: 120, step: 1, unit: 'px', hint: '0 表示跟随控件大小' },
  { id: 'misc.iconSize', label: '图标大小', group: 'misc', kind: 'number', default: N(16), min: 10, max: 36, step: 1, unit: 'px' },
  { id: 'misc.iconPadding', label: '图标内边距', group: 'misc', kind: 'number', default: N(0), min: 0, max: 16, step: 1, unit: 'px' },
]
