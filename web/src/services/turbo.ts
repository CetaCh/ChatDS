/**
 * ChatDS Turbo：与 Enhancer 同级的输出编排功能。
 *
 * 开启后，提示词要求模型把「压缩指令 / 界面指令」写在正文里：
 *   ///chatds_ai_turbo:<指令>; <指令>; ...///
 * 客户端解析并执行（展开重复、注入 CSS、弹窗提醒等），指令块本身不显示在正文中。
 * 这样既省 token（重复内容用指令表达），又能做输出增强（CSS 注入、应用内弹窗等）。
 *
 * 每个能力独立开关，可全局启用，也可在会话里单独覆盖。
 */

export type TurboFeatureId =
  | 'pad'
  | 'prefix'
  | 'suffix'
  | 'indent'
  | 'wrap'
  | 'numlist'
  | 'bullet'
  | 'join'
  | 'split'
  | 'dedup'
  | 'trimm'
  | 'wrapcase'
  | 'divider'
  | 'mark'
  | 'strike'
  | 'underline'
  | 'italic'
  | 'bold'
  | 'quote'
  | 'emoji'
  | 'space'
  | 'center'
  | 'color'
  | 'bgcolor'
  | 'size'
  | 'shimmer'
  | 'glitch'
  | 'neon'
  | 'grid'
  | 'columns'
  | 'row'
  | 'stack'
  | 'card'
  | 'section'
  | 'accordion'
  | 'spacerline'
  | 'indentBlock'
  | 'panel'
  | 'button'
  | 'input'
  | 'toggle'
  | 'slider'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'timer'
  | 'counter'
  | 'rating'
  | 'gauge'
  | 'spinner'
  | 'battery'
  | 'screen'
  | 'deviceInfo'
  | 'clipboard'
  | 'clipboardWrite'
  | 'share'
  | 'vibrate'
  | 'notify'
  | 'openApp'
  | 'flashlight'
  | 'wifi'
  | 'htmlDialog'
  | 'htmlBlock'
  | 'cssBlock'
  | 'memory'
  | 'stop'
  | 'repeat'
  | 'macro'
  | 'echo'
  | 'range'
  | 'loop'
  | 'template'
  | 'lineRepeat'
  | 'wordRepeat'
  | 'charRepeat'
  | 'pattern'
  | 'lorem'
  | 'placeholder'
  | 'mirror'
  | 'sequence'
  | 'count'
  | 'summaryLine'
  | 'title'
  | 'caption'
  | 'highlight'
  | 'badge'
  | 'callout'
  | 'inlineNote'
  | 'toast'
  | 'dialog'
  | 'confirm'
  | 'alertStyle'
  | 'banner'
  | 'particle'
  | 'css'
  | 'cssVar'
  | 'cssTheme'
  | 'cssFont'
  | 'cssAnimation'
  | 'cssLayout'
  | 'cssHide'
  | 'cssShow'
  | 'cssScroll'
  | 'cssHighlight'
  | 'cssPrint'
  | 'cssMark'
  | 'cssGlow'
  | 'cssCard'
  | 'cssTable'
  | 'cssCode'
  | 'copyBlock'
  | 'download'
  | 'link'
  | 'progress'
  | 'steps'
  | 'checklist'
  | 'table'
  | 'tabs'
  | 'keyboard'
  | 'shortcut'
  | 'confetti'
  | 'timeNow'
  | 'locationRead'
  | 'weather'
  | 'fileRead'
  | 'fileList'
  | 'fileWrite'
  | 'camera'
  | 'heartRate'
  | 'imageRead'
  | 'imageShow'
  | 'imageList'
  | 'immersive'
  | 'story'

export type TurboCategory = 'compress' | 'visual' | 'interact' | 'layout' | 'system'

export type TurboFeatureMeta = {
  id: TurboFeatureId
  /** 英文名（品牌/搜索） */
  en: string
  /** 中文名 */
  zh: string
  category: TurboCategory
  /** 中文描述 */
  descZh: string
  /** 英文描述 */
  descEn: string
  /** 额外搜索关键词（中英） */
  keywords: string[]
  /** 指令语法示例（展示用） */
  syntax: string
}

/**
 * 52 个能力：压缩类（省 token）+ 视觉/交互/布局类（输出增强）。
 * 指令统一写成 ///chatds_ai_turbo:<name> ...///，由客户端解析。
 */
export const TURBO_FEATURES: TurboFeatureMeta[] = [
  { id: 'repeat', en: 'Repeat', zh: '重复展开', category: 'compress', descZh: '用 repeat_100 这样的指令表达重复文本，客户端展开，节省重复内容的 token。', descEn: 'Express repeated text with a repeat_100 directive; the client expands it to save tokens.', keywords: ['repeat', '重复', '循环', '复制'], syntax: 'repeat_100(text)' },
  { id: 'macro', en: 'Macro', zh: '宏定义', category: 'compress', descZh: '用短宏名代替长句，客户端还原成完整文本。', descEn: 'Define a short macro name for a long phrase and restore it on the client.', keywords: ['macro', '宏', '变量', '缩写'], syntax: 'let(name)=value; use(name)' },
  { id: 'echo', en: 'Echo', zh: '回显', category: 'compress', descZh: '把指定文本回显 N 次，不重复写原文。', descEn: 'Echo the given text N times without repeating the source.', keywords: ['echo', '回显', '重复'], syntax: 'echo_20(text)' },
  { id: 'range', en: 'Range', zh: '区间展开', category: 'compress', descZh: '用区间指令生成数字/字母序列。', descEn: 'Generate numeric or alphabetic sequences with a range directive.', keywords: ['range', '区间', '序列', '数字'], syntax: 'range(1,100)' },
  { id: 'loop', en: 'Loop', zh: '循环生成', category: 'compress', descZh: '按模板循环生成条目，只写一次模板。', descEn: 'Generate items from one template in a loop.', keywords: ['loop', '循环', '模板'], syntax: 'loop_30(- item {i})' },
  { id: 'template', en: 'Template', zh: '模板复用', category: 'compress', descZh: '定义一次模板，多处引用展开。', descEn: 'Define a template once and reuse it in multiple places.', keywords: ['template', '模板', '复用'], syntax: 'tpl=...; use tpl' },
  { id: 'lineRepeat', en: 'Line Repeat', zh: '整行重复', category: 'compress', descZh: '重复整行文本而不重复书写。', descEn: 'Repeat a whole line without retyping it.', keywords: ['line', '整行', '重复'], syntax: 'line_repeat_50(text)' },
  { id: 'wordRepeat', en: 'Word Repeat', zh: '词重复', category: 'compress', descZh: '重复单个词或短语。', descEn: 'Repeat a single word or phrase.', keywords: ['word', '词', '重复'], syntax: 'word_repeat_10(ha)' },
  { id: 'charRepeat', en: 'Char Repeat', zh: '字符重复', category: 'compress', descZh: '重复单个字符，常用于分隔线。', descEn: 'Repeat a single character, useful for separators.', keywords: ['char', '字符', '分隔线'], syntax: 'char_repeat_40(-)' },
  { id: 'pattern', en: 'Pattern', zh: '模式生成', category: 'compress', descZh: '按模式生成重复结构。', descEn: 'Generate repeated structures from a pattern.', keywords: ['pattern', '模式', '结构'], syntax: 'pattern_10(ab)' },
  { id: 'lorem', en: 'Lorem', zh: '占位文本', category: 'compress', descZh: '生成占位段落，省去长文本输出。', descEn: 'Generate placeholder paragraphs instead of long text.', keywords: ['lorem', '占位', '填充'], syntax: 'lorem_3' },
  { id: 'placeholder', en: 'Placeholder', zh: '占位符', category: 'compress', descZh: '插入占位符，客户端替换内容。', descEn: 'Insert placeholder tokens replaced on the client.', keywords: ['placeholder', '占位符', '替换'], syntax: 'placeholder(USER_NAME)' },
  { id: 'mirror', en: 'Mirror', zh: '镜像重复', category: 'compress', descZh: '把一段文本正反镜像输出。', descEn: 'Mirror a text forwards and backwards.', keywords: ['mirror', '镜像', '反向'], syntax: 'mirror(abc)' },
  { id: 'sequence', en: 'Sequence', zh: '序列生成', category: 'compress', descZh: '生成递增/递减序列。', descEn: 'Generate increasing or decreasing sequences.', keywords: ['sequence', '序列', '递增'], syntax: 'seq(0,50,5)' },
  { id: 'count', en: 'Count', zh: '计数', category: 'compress', descZh: '展示计数，不输出重复明细。', descEn: 'Show a count without emitting repeated details.', keywords: ['count', '计数', '数量'], syntax: 'count_500' },
  { id: 'summaryLine', en: 'Summary Line', zh: '摘要行', category: 'compress', descZh: '把重复内容压缩成一行摘要。', descEn: 'Compress repeated content into one summary line.', keywords: ['summary', '摘要', '压缩'], syntax: 'summary(100 items)' },
  { id: 'title', en: 'Title', zh: '标题修饰', category: 'visual', descZh: '给回答加标题样式。', descEn: 'Style the reply with a title.', keywords: ['title', '标题', '样式'], syntax: 'title(标题)' },
  { id: 'caption', en: 'Caption', zh: '说明文字', category: 'visual', descZh: '插入小号说明文字。', descEn: 'Insert a small caption.', keywords: ['caption', '说明', '小字'], syntax: 'caption(说明)' },
  { id: 'highlight', en: 'Highlight', zh: '高亮', category: 'visual', descZh: '高亮关键词。', descEn: 'Highlight key words.', keywords: ['highlight', '高亮', '重点'], syntax: 'highlight(keyword)' },
  { id: 'badge', en: 'Badge', zh: '徽标', category: 'visual', descZh: '显示小徽标标签。', descEn: 'Show a small badge.', keywords: ['badge', '徽标', '标签'], syntax: 'badge(NEW)' },
  { id: 'callout', en: 'Callout', zh: '提示块', category: 'visual', descZh: '显示配色提示块。', descEn: 'Show a colored callout block.', keywords: ['callout', '提示', '强调'], syntax: 'callout(info, text)' },
  { id: 'inlineNote', en: 'Inline Note', zh: '行内注解', category: 'visual', descZh: '插入行内注解样式。', descEn: 'Insert an inline note.', keywords: ['note', '注解', '行内'], syntax: 'note(注解)' },
  { id: 'toast', en: 'Toast', zh: 'App 弹窗提醒', category: 'interact', descZh: '让应用弹出居中/顶部提醒。', descEn: 'Trigger an in-app toast alert.', keywords: ['toast', '弹窗', '提醒', '通知'], syntax: 'toast(提醒内容)' },
  { id: 'dialog', en: 'Dialog', zh: '应用弹窗', category: 'interact', descZh: '弹出一个对话框，可带确认按钮。', descEn: 'Open a dialog box, optionally with a confirm button.', keywords: ['dialog', '弹窗', '对话框', '提醒'], syntax: 'dialog(title; body)' },
  { id: 'confirm', en: 'Confirm', zh: '确认框', category: 'interact', descZh: '弹出确认框让用户选择。', descEn: 'Show a confirmation prompt.', keywords: ['confirm', '确认', '选择'], syntax: 'confirm(要确认的内容)' },
  { id: 'alertStyle', en: 'Alert Style', zh: '警告样式', category: 'interact', descZh: '让应用展示警告样式提醒。', descEn: 'Display an alert-styled notice.', keywords: ['alert', '警告', '提醒'], syntax: 'alert!(重要提醒)' },
  { id: 'banner', en: 'Banner', zh: '顶部横幅', category: 'visual', descZh: '在页面顶部显示横幅。', descEn: 'Show a banner at the top of the page.', keywords: ['banner', '横幅', '顶部'], syntax: 'banner(公告)' },
  { id: 'particle', en: 'Particle', zh: '粒子效果', category: 'visual', descZh: '在页面加入轻量粒子效果。', descEn: 'Add a lightweight particle effect to the page.', keywords: ['particle', '粒子', '特效'], syntax: 'particle(star)' },
  { id: 'css', en: 'CSS Inject', zh: '插入 CSS', category: 'visual', descZh: '把 CSS 注入到当前对话，直接改变界面样式。', descEn: 'Inject CSS into the current conversation to restyle the UI.', keywords: ['css', '样式', '注入', '主题'], syntax: 'css(.bubble{...})' },
  { id: 'cssBlock', en: 'CSS Block', zh: 'CSS 区块', category: 'visual', descZh: '在两行文字之间插入一个带自定义 CSS 的区块（边框、背景、圆角等），作用范围只是这一段内容。', descEn: 'Insert a block with custom CSS between lines of text (border, background, radius); the CSS only affects that block.', keywords: ['css', 'block', '区块', '插入', '行间'], syntax: 'cssbox(内容| 背景=#eee| 边框=1px solid #999| 圆角=12px)' },
  { id: 'htmlBlock', en: 'HTML Block', zh: '可交互 HTML 区', category: 'visual', descZh: '在正文中插入一个可交互的 HTML 区块（按钮、输入框、简易小工具等），沙箱运行不影响主界面。', descEn: 'Insert an interactive HTML block in the message (buttons, inputs, small widgets); runs sandboxed so it cannot affect the main UI.', keywords: ['html', 'interactive', '可交互', '区块', '按钮'], syntax: 'html(<button onclick="this.textContent=\'clicked\'">click</button>)' },
  { id: 'htmlDialog', en: 'HTML Dialog', zh: 'HTML 弹窗', category: 'interact', descZh: '弹出一个弹窗，用可交互 HTML 渲染内容（按钮、输入框、小工具等），沙箱运行。', descEn: 'Show a dialog rendering interactive HTML (buttons, inputs, widgets); runs sandboxed.', keywords: ['html', 'dialog', '弹窗', '交互'], syntax: 'htmlDialog(<h3>标题</h3><button onclick="this.textContent=\'ok\'">按钮</button>)' },
  { id: 'svg', en: 'SVG', zh: '插入 SVG', category: 'visual', descZh: '在正文中插入一段静态 SVG 图形。', descEn: 'Insert a static SVG graphic into the message.', keywords: ['svg', '图形', '图标', '矢量'], syntax: 'svg(<svg viewBox="0 0 24 6">...</svg>| 宽=120| 高=120)' },
  { id: 'svgAnim', en: 'Animated SVG', zh: '动态 SVG', category: 'visual', descZh: '在正文中插入一段带动画的 SVG（SMIL 或 CSS 动画）。', descEn: 'Insert an animated SVG (SMIL or CSS animation) into the message.', keywords: ['svg', '动画', '调色板', 'dyn'], syntax: 'svganim(<svg>...</svg>| 宽=120| 高=120)' },
  { id: 'cssVar', en: 'CSS Variable', zh: 'CSS 变量', category: 'visual', descZh: '设置 CSS 变量改变配色等全局样式。', descEn: 'Set CSS variables to change colors and global styles.', keywords: ['var', '变量', '配色'], syntax: 'cssvar(--accent=#ff0)' },
  { id: 'cssTheme', en: 'CSS Theme', zh: 'CSS 主题', category: 'visual', descZh: '切换或覆盖界面主题色。', descEn: 'Switch or override the UI theme colors.', keywords: ['theme', '主题', '皮肤'], syntax: 'theme(dark)' },
  { id: 'cssFont', en: 'CSS Font', zh: '字体样式', category: 'visual', descZh: '临时更换对话字体/字号。', descEn: 'Temporarily change the conversation font/size.', keywords: ['font', '字体', '字号'], syntax: 'font(serif, 18px)' },
  { id: 'cssAnimation', en: 'CSS Animation', zh: '动画效果', category: 'visual', descZh: '给界面元素添加动画。', descEn: 'Add animations to UI elements.', keywords: ['animation', '动画', '过渡'], syntax: 'animate(fade)' },
  { id: 'cssLayout', en: 'CSS Layout', zh: '布局调整', category: 'visual', descZh: '调整聊天气泡、输入框等布局。', descEn: 'Adjust the layout of bubbles, input, etc.', keywords: ['layout', '布局', '排版'], syntax: 'layout(compact)' },
  { id: 'cssHide', en: 'Hide Element', zh: '隐藏元素', category: 'visual', descZh: '隐藏指定界面元素。', descEn: 'Hide a specified UI element.', keywords: ['hide', '隐藏', '元素'], syntax: 'hide(selector)' },
  { id: 'cssShow', en: 'Show Element', zh: '显示元素', category: 'visual', descZh: '显示默认隐藏的界面元素。', descEn: 'Show an element hidden by default.', keywords: ['show', '显示', '元素'], syntax: 'show(selector)' },
  { id: 'cssScroll', en: 'Scroll Style', zh: '滚动条样式', category: 'visual', descZh: '美化滚动条。', descEn: 'Style the scrollbar.', keywords: ['scroll', '滚动条', '美化'], syntax: 'scrollbar(thin)' },
  { id: 'cssHighlight', en: 'CSS Highlight', zh: '选区高亮', category: 'visual', descZh: '设置文本选区高亮色。', descEn: 'Set the text selection highlight color.', keywords: ['selection', '选区', '高亮'], syntax: 'selection(#6f9bff)' },
  { id: 'cssPrint', en: 'Print Style', zh: '打印样式', category: 'visual', descZh: '为打印/导出优化样式。', descEn: 'Optimize styles for printing/export.', keywords: ['print', '打印', '导出'], syntax: 'print(clean)' },
  { id: 'cssMark', en: 'Equation Mark', zh: '公式强调', category: 'visual', descZh: '给公式或数字加强调样式。', descEn: 'Emphasize formulas or numbers.', keywords: ['mark', '公式', '数字'], syntax: 'mark(#f00)' },
  { id: 'cssGlow', en: 'Glow', zh: '光晕效果', category: 'visual', descZh: '给元素加光晕效果。', descEn: 'Add a glow effect to elements.', keywords: ['glow', '光晕', '发光'], syntax: 'glow(#6f9bff)' },
  { id: 'cssCard', en: 'Card', zh: '卡片样式', category: 'visual', descZh: '把内容渲染成卡片样式。', descEn: 'Render content as cards.', keywords: ['card', '卡片', '容器'], syntax: 'card(rounded)' },
  { id: 'cssTable', en: 'Table Style', zh: '表格样式', category: 'visual', descZh: '美化表格样式。', descEn: 'Style tables.', keywords: ['table', '表格', '美化'], syntax: 'table(striped)' },
  { id: 'cssCode', en: 'Code Style', zh: '代码块样式', category: 'visual', descZh: '给代码块加特殊样式。', descEn: 'Apply special styles to code blocks.', keywords: ['code', '代码', '样式'], syntax: 'code(compact)' },
  { id: 'copyBlock', en: 'Copy Block', zh: '一键复制块', category: 'interact', descZh: '生成带复制按钮的内容块。', descEn: 'Generate a block with a copy button.', keywords: ['copy', '复制', '剪贴板'], syntax: 'copy(text)' },
  { id: 'download', en: 'Download', zh: '下载按钮', category: 'interact', descZh: '生成下载内容的按钮/链接。', descEn: 'Generate a button/link to download content.', keywords: ['download', '下载', '导出'], syntax: 'download(filename.csv)' },
  { id: 'link', en: 'Link Button', zh: '链接按钮', category: 'interact', descZh: '生成可点击链接按钮。', descEn: 'Generate a clickable link button.', keywords: ['link', '链接', '按钮'], syntax: 'link(url, text)' },
  { id: 'progress', en: 'Progress', zh: '进度条', category: 'layout', descZh: '显示进度条。', descEn: 'Show a progress bar.', keywords: ['progress', '进度', '进度条'], syntax: 'progress(60%)' },
  { id: 'steps', en: 'Steps', zh: '步骤条', category: 'layout', descZh: '把流程渲染成步骤条。', descEn: 'Render a process as steps.', keywords: ['steps', '步骤', '流程'], syntax: 'steps(1;2;3)' },
  { id: 'checklist', en: 'Checklist', zh: '清单', category: 'layout', descZh: '生成可勾选清单。', descEn: 'Generate a checklist.', keywords: ['checklist', '清单', '待办'], syntax: 'checklist(item1;item2)' },
  { id: 'table', en: 'Compact Table', zh: '紧凑表格', category: 'layout', descZh: '生成紧凑表格。', descEn: 'Generate a compact table.', keywords: ['table', '表格', '紧凑'], syntax: 'table(a|b;c|d)' },
  { id: 'tabs', en: 'Tabs', zh: '选项卡', category: 'layout', descZh: '把内容分组成选项卡。', descEn: 'Group content into tabs.', keywords: ['tabs', '选项卡', '切换'], syntax: 'tabs(A:...;B:...)' },
  { id: 'keyboard', en: 'Keyboard Hint', zh: '按键提示', category: 'layout', descZh: '渲染按键提示样式。', descEn: 'Render keyboard key hints.', keywords: ['key', '按键', '快捷键'], syntax: 'key(Ctrl+S)' },
  { id: 'shortcut', en: 'Shortcut', zh: '快捷操作', category: 'interact', descZh: '生成快捷操作按钮。', descEn: 'Generate a shortcut action button.', keywords: ['shortcut', '快捷', '操作'], syntax: 'shortcut(refresh)' },
  { id: 'confetti', en: 'Confetti', zh: '彩带庆祝', category: 'visual', descZh: '触发庆祝彩带效果。', descEn: 'Trigger a confetti celebration effect.', keywords: ['confetti', '彩带', '庆祝', '特效'], syntax: 'confetti()' },
  { id: 'timeNow', en: 'Time', zh: '读取时间', category: 'system', descZh: '读取设备当前日期与时间并显示。', descEn: 'Read the device current date and time and show it.', keywords: ['time', 'now', '时间', '日期', '时钟'], syntax: 'time()' },
  { id: 'locationRead', en: 'Location', zh: '读取位置', category: 'system', descZh: '读取当前位置（需要用户授权）。', descEn: 'Read the current location (requires user approval).', keywords: ['location', 'gps', '位置', '定位', '经纬度'], syntax: 'location()' },
  { id: 'weather', en: 'Weather', zh: '查询天气', category: 'system', descZh: '按地点查询当前天气（走公开天气接口）。', descEn: 'Query current weather for a place via a public weather API.', keywords: ['weather', '天气', '气温', '下雨'], syntax: 'weather(北京)' },
  { id: 'fileList', en: 'List Files', zh: '读取目录', category: 'system', descZh: '读取手机目录内容（需要用户授权）。', descEn: 'List a phone directory (requires user approval).', keywords: ['file', 'dir', 'list', '目录', '文件', '浏览'], syntax: 'list(Download)' },
  { id: 'fileRead', en: 'Read File', zh: '读取文件', category: 'system', descZh: '读取指定文件内容（需要用户授权）。', descEn: 'Read a specific file (requires user approval).', keywords: ['read', 'file', '读取', '文件', '内容'], syntax: 'read(Download/note.txt)' },
  { id: 'memory', en: 'Long-term Memory', zh: '跨会话大记忆', category: 'system', descZh: '在用户弹窗同意后，读取全部会话的聊天记录 JSON，可按时间范围与深度筛选，便于回顾历史（会消耗较多 token）。', descEn: 'With user approval, read all conversations as JSON, filtered by time range and depth (may consume more tokens).', keywords: ['memory', 'history', '记忆', '历史', '回顾', '全部聊天'], syntax: 'memory(天范围=7; 深度=200)' },
  { id: 'fileWrite', en: 'Write File', zh: '写入文件', category: 'system', descZh: '写入文件到指定路径（需要用户授权）。', descEn: 'Write a file to a path (requires user approval).', keywords: ['write', 'save', '写入', '保存', '文件'], syntax: 'write(Download/a.txt; 内容)' },
  { id: 'stop', en: 'Stop', zh: '结束输出', category: 'interact', descZh: '主动结束本次回复，客户端不再继续回传工具结果。', descEn: 'End this reply voluntarily; the client will not continue calling tools.', keywords: ['stop', 'end', '结束', '停止'], syntax: 'stop()' },
  { id: 'camera', en: 'Camera', zh: '摄像头拍照', category: 'system', descZh: '调用摄像头拍照（高危权限，需要用户确认）。', descEn: 'Capture a photo with the camera (high-risk permission, requires user approval).', keywords: ['camera', 'photo', '摄像头', '拍照', '相机'], syntax: 'camera()' },
  { id: 'imageList', en: 'List Images', zh: '列出图片', category: 'system', descZh: '列出 Download/ChatDS 目录下的图片文件（需要用户授权）。', descEn: 'List image files under Download/ChatDS (requires user approval).', keywords: ['image', 'photo', 'picture', '图片', '照片', '相册', '壁纸'], syntax: 'images(.)' },
  { id: 'imageRead', en: 'Read Image', zh: '读取图片信息', category: 'system', descZh: '读取图片的元信息（尺寸、格式、大小），不返回像素数据（需要用户授权）。', descEn: 'Read image metadata (dimensions, format, size) without pixel data (requires user approval).', keywords: ['image', 'photo', '图片', '照片', '信息', '尺寸'], syntax: 'image(Download/pic.png)' },
  { id: 'imageShow', en: 'Show Image', zh: '显示图片', category: 'visual', descZh: '在回复里显示一张本地图片（需要用户授权）。', descEn: 'Show a local image inside the reply (requires user approval).', keywords: ['image', 'photo', 'picture', '图片', '照片', '显示', '预览'], syntax: 'imageview(Download/pic.png)' },
  { id: 'pad', en: 'Pad', zh: '补齐宽度', category: 'compress', descZh: '用 pad 补齐文本到指定宽度（空格/字符）。', descEn: 'Pad text to a target width.', keywords: ['pad', '补齐', '宽度'], syntax: 'pad(8, hi)' },
  { id: 'prefix', en: 'Prefix', zh: '加前缀', category: 'compress', descZh: '给每行加前缀。', descEn: 'Add a prefix to every line.', keywords: ['prefix', '前缀'], syntax: 'prefix(8, - )' },
  { id: 'suffix', en: 'Suffix', zh: '加后缀', category: 'compress', descZh: '给每行加后缀。', descEn: 'Add a suffix to every line.', keywords: ['suffix', '后缀'], syntax: 'suffix(8, !)' },
  { id: 'indent', en: 'Indent', zh: '缩进', category: 'compress', descZh: '给每行加缩进。', descEn: 'Indent every line.', keywords: ['indent', '缩进'], syntax: 'indent(4, line)' },
  { id: 'wrap', en: 'Wrap', zh: '折行', category: 'compress', descZh: '按宽度折行。', descEn: 'Wrap text to a width.', keywords: ['wrap', '折行'], syntax: 'wrap(20, ...)' },
  { id: 'numlist', en: 'Numbered List', zh: '编号列表', category: 'compress', descZh: '生成编号列表。', descEn: 'Generate a numbered list.', keywords: ['numlist', '编号'], syntax: 'numlist(3, item)' },
  { id: 'bullet', en: 'Bullet List', zh: '无序列表', category: 'compress', descZh: '生成无序列表。', descEn: 'Generate a bullet list.', keywords: ['bullet', '列表'], syntax: 'bullet(3, item)' },
  { id: 'join', en: 'Join', zh: '连接', category: 'compress', descZh: '用分隔符连接多项。', descEn: 'Join items with a separator.', keywords: ['join', '连接'], syntax: 'join(sep, a, b, c)' },
  { id: 'split', en: 'Split', zh: '拆分', category: 'compress', descZh: '按分隔符拆分成行。', descEn: 'Split text into lines.', keywords: ['split', '拆分'], syntax: 'split(,)' },
  { id: 'dedup', en: 'Dedup', zh: '去重', category: 'compress', descZh: '去掉重复行。', descEn: 'Remove duplicate lines.', keywords: ['dedup', '去重'], syntax: 'dedup(text)' },
  { id: 'trimm', en: 'Trim', zh: '去空白', category: 'compress', descZh: '去掉首尾空白和多余空行。', descEn: 'Trim whitespace and blank lines.', keywords: ['trim', '空白'], syntax: 'trim(text)' },
  { id: 'wrapcase', en: 'Wrap Case', zh: '大小写', category: 'compress', descZh: '转换大小写。', descEn: 'Convert text case.', keywords: ['case', '大小写'], syntax: 'case(upper, text)' },
  { id: 'divider', en: 'Divider', zh: '分隔线', category: 'visual', descZh: '插入一条分隔线。', descEn: 'Insert a divider line.', keywords: ['divider', '分隔线'], syntax: 'divider(1)' },
  { id: 'mark', en: 'Mark Text', zh: '高亮文本', category: 'visual', descZh: '给文本加高亮标记。', descEn: 'Mark text with highlight.', keywords: ['mark', '高亮'], syntax: 'mark(text)' },
  { id: 'strike', en: 'Strike', zh: '删除线', category: 'visual', descZh: '给文本加删除线。', descEn: 'Strike through text.', keywords: ['strike', '删除线'], syntax: 'strike(text)' },
  { id: 'underline', en: 'Underline', zh: '下划线', category: 'visual', descZh: '给文本加下划线。', descEn: 'Underline text.', keywords: ['underline', '下划线'], syntax: 'underline(text)' },
  { id: 'italic', en: 'Italic', zh: '斜体', category: 'visual', descZh: '给文本加斜体。', descEn: 'Italicize text.', keywords: ['italic', '斜体'], syntax: 'italic(text)' },
  { id: 'bold', en: 'Bold', zh: '粗体', category: 'visual', descZh: '给文本加粗。', descEn: 'Bold text.', keywords: ['bold', '粗体'], syntax: 'bold(text)' },
  { id: 'quote', en: 'Quote', zh: '引用块', category: 'visual', descZh: '插入引用块。', descEn: 'Insert a blockquote.', keywords: ['quote', '引用'], syntax: 'quote(text)' },
  { id: 'emoji', en: 'Emoji', zh: '表情符号', category: 'visual', descZh: '插入表情符号。', descEn: 'Insert an emoji.', keywords: ['emoji', '表情'], syntax: 'emoji(smile)' },
  { id: 'space', en: 'Spacer', zh: '空行', category: 'visual', descZh: '插入空白间隔。', descEn: 'Insert a spacer.', keywords: ['space', '空行'], syntax: 'space(2)' },
  { id: 'center', en: 'Center', zh: '居中', category: 'visual', descZh: '让文本居中显示。', descEn: 'Center text.', keywords: ['center', '居中'], syntax: 'center(text)' },
  { id: 'color', en: 'Color', zh: '文字颜色', category: 'visual', descZh: '设置文字颜色。', descEn: 'Set text color.', keywords: ['color', '颜色'], syntax: 'color(#f33, text)' },
  { id: 'bgcolor', en: 'Background Color', zh: '背景色', category: 'visual', descZh: '设置文字背景色。', descEn: 'Set text background color.', keywords: ['bgcolor', '背景色'], syntax: 'bgcolor(#ff0, text)' },
  { id: 'size', en: 'Font Size', zh: '字号', category: 'visual', descZh: '设置字号大小。', descEn: 'Set font size.', keywords: ['size', '字号'], syntax: 'size(18, text)' },
  { id: 'shimmer', en: 'Shimmer', zh: '流光文字', category: 'visual', descZh: '让文字带流光效果。', descEn: 'Shimmer text.', keywords: ['shimmer', '流光'], syntax: 'shimmer(text)' },
  { id: 'glitch', en: 'Glitch', zh: '故障风', category: 'visual', descZh: '让文字带故障效果。', descEn: 'Glitch text effect.', keywords: ['glitch', '故障'], syntax: 'glitch(text)' },
  { id: 'neon', en: 'Neon', zh: '霓虹文字', category: 'visual', descZh: '让文字带霓虹发光效果。', descEn: 'Neon glow text.', keywords: ['neon', '霓虹'], syntax: 'neon(text)' },
  { id: 'grid', en: 'Grid', zh: '网格布局', category: 'layout', descZh: '生成网格布局。', descEn: 'Generate a grid layout.', keywords: ['grid', '网格'], syntax: 'grid(2, a|b|c|d)' },
  { id: 'columns', en: 'Columns', zh: '分栏', category: 'layout', descZh: '生成多栏布局。', descEn: 'Generate a columns layout.', keywords: ['columns', '分栏'], syntax: 'columns(2, a|b)' },
  { id: 'row', en: 'Row', zh: '横向排列', category: 'layout', descZh: '生成横排内容。', descEn: 'Lay out items in a row.', keywords: ['row', '横排'], syntax: 'row(a|b|c)' },
  { id: 'stack', en: 'Stack', zh: '纵向堆叠', category: 'layout', descZh: '生成纵排内容。', descEn: 'Stack items vertically.', keywords: ['stack', '纵排'], syntax: 'stack(a; b; c)' },
  { id: 'card', en: 'Card', zh: '卡片', category: 'layout', descZh: '生成卡片容器。', descEn: 'Generate a card container.', keywords: ['card', '卡片'], syntax: 'card(标题; 内容)' },
  { id: 'section', en: 'Section', zh: '分区', category: 'layout', descZh: '生成分区标题和内容。', descEn: 'Generate a section.', keywords: ['section', '分区'], syntax: 'section(标题; 内容)' },
  { id: 'accordion', en: 'Accordion', zh: '折叠面板', category: 'layout', descZh: '生成可展开的折叠面板。', descEn: 'Generate a collapsible panel.', keywords: ['accordion', '折叠'], syntax: 'accordion(标题; 内容)' },
  { id: 'spacerline', en: 'Spacer Line', zh: '间隔线', category: 'layout', descZh: '插入带间隔的分隔线。', descEn: 'Insert a spaced line.', keywords: ['spacer', '间隔'], syntax: 'spacerline()' },
  { id: 'indentBlock', en: 'Indent Block', zh: '缩进块', category: 'layout', descZh: '生成缩进块。', descEn: 'Generate an indented block.', keywords: ['indent', '缩进'], syntax: 'indentblock(内容)' },
  { id: 'panel', en: 'Panel', zh: '面板', category: 'layout', descZh: '生成带边框的面板。', descEn: 'Generate a bordered panel.', keywords: ['panel', '面板'], syntax: 'panel(内容)' },
  { id: 'button', en: 'Button', zh: '按钮', category: 'interact', descZh: '生成一个可点击按钮（以链接形式）。', descEn: 'Generate a clickable button.', keywords: ['button', '按钮'], syntax: 'button(文本, https://...)' },
  { id: 'input', en: 'Input', zh: '输入框', category: 'interact', descZh: '生成一个输入框（在 HTML 区块里）。', descEn: 'Generate an input field.', keywords: ['input', '输入框'], syntax: 'input(placeholder)' },
  { id: 'toggle', en: 'Toggle', zh: '开关', category: 'interact', descZh: '生成一个开关（在 HTML 区块里）。', descEn: 'Generate a toggle.', keywords: ['toggle', '开关'], syntax: 'toggle(on)' },
  { id: 'slider', en: 'Slider', zh: '滑块', category: 'interact', descZh: '生成一个滑块。', descEn: 'Generate a slider.', keywords: ['slider', '滑块'], syntax: 'slider(50)' },
  { id: 'select', en: 'Select', zh: '下拉选择', category: 'interact', descZh: '生成下拉选择框。', descEn: 'Generate a select.', keywords: ['select', '下拉'], syntax: 'select(a|b|c)' },
  { id: 'radio', en: 'Radio', zh: '单选', category: 'interact', descZh: '生成单选项。', descEn: 'Generate radio buttons.', keywords: ['radio', '单选'], syntax: 'radio(a|b)' },
  { id: 'checkbox', en: 'Checkbox', zh: '复选', category: 'interact', descZh: '生成复选项。', descEn: 'Generate checkboxes.', keywords: ['checkbox', '多选'], syntax: 'checkbox(a|b)' },
  { id: 'timer', en: 'Timer', zh: '计时器', category: 'interact', descZh: '生成一个倒计时器。', descEn: 'Generate a countdown timer.', keywords: ['timer', '计时'], syntax: 'timer(60)' },
  { id: 'counter', en: 'Counter', zh: '计数器', category: 'interact', descZh: '生成一个计数器。', descEn: 'Generate a counter.', keywords: ['counter', '计数'], syntax: 'counter(0)' },
  { id: 'rating', en: 'Rating', zh: '评分', category: 'interact', descZh: '生成一个评分控件。', descEn: 'Generate a rating widget.', keywords: ['rating', '评分'], syntax: 'rating(5)' },
  { id: 'gauge', en: 'Gauge', zh: '仪表盘', category: 'interact', descZh: '生成一个仪表盘。', descEn: 'Generate a gauge.', keywords: ['gauge', '仪表'], syntax: 'gauge(70)' },
  { id: 'spinner', en: 'Spinner', zh: '加载中', category: 'interact', descZh: '生成一个加载动画。', descEn: 'Generate a spinner.', keywords: ['spinner', '加载'], syntax: 'spinner()' },
  { id: 'battery', en: 'Battery', zh: '电池状态', category: 'system', descZh: '读取设备电池状态。', descEn: 'Read device battery status.', keywords: ['battery', '电量'], syntax: 'battery()' },
  { id: 'screen', en: 'Screen', zh: '屏幕信息', category: 'system', descZh: '读取屏幕尺寸与设备信息。', descEn: 'Read screen size and device info.', keywords: ['screen', '屏幕'], syntax: 'screen()' },
  { id: 'deviceInfo', en: 'Device Info', zh: '设备信息', category: 'system', descZh: '读取设备电量、屏幕分辨率、系统版本、CPU、GPU、内存等控制信息。', descEn: 'Read device battery, screen resolution, OS version, CPU, GPU and memory info.', keywords: ['device', 'deviceinfo', 'device控制', '设备', '硬件', 'cpu', 'gpu', '内存', '分辨率'], syntax: 'deviceinfo()' },
  { id: 'immersive', en: 'Immersive Card', zh: '沉浸状态卡', category: 'interact', descZh: '更新沉浸模式下的角色状态卡片（姓名/情绪/时间/位置等）；可添加新字段。', descEn: 'Update the immersive character status card (name/emotion/time/place etc).', keywords: ['immersive', '沉浸', '状态', '情绪', '位置'], syntax: 'immersive(情绪=开心; 位置=房间)' },
  { id: 'story', en: 'Story', zh: '剧情推进', category: 'interact', descZh: '推进剧情模式：设置当前场景描述与可点击选项（AI 灵感回复）。', descEn: 'Advance story mode: set the scene text and clickable choices.', keywords: ['story', '剧情', '场景', '选项', 'galgame'], syntax: 'story(场景描述 | 选项1 | 选项2)' },
  { id: 'clipboard', en: 'Clipboard', zh: '剪贴板', category: 'system', descZh: '读取剪贴板内容（需确认）。', descEn: 'Read clipboard content (requires approval).', keywords: ['clipboard', '剪贴板'], syntax: 'clipboard()' },
  { id: 'clipboardWrite', en: 'Clipboard Write', zh: '写剪贴板', category: 'system', descZh: '写入剪贴板内容（需确认）。', descEn: 'Write clipboard content (requires approval).', keywords: ['clipboard', '写入'], syntax: 'clipboardwrite(text)' },
  { id: 'share', en: 'Share', zh: '分享', category: 'system', descZh: '调用系统分享。', descEn: 'Invoke system share.', keywords: ['share', '分享'], syntax: 'share(文本)' },
  { id: 'vibrate', en: 'Vibrate', zh: '震动', category: 'system', descZh: '让设备震动（无需弹窗确认）。', descEn: 'Vibrate the device (no confirmation needed).', keywords: ['vibrate', '震动'], syntax: 'vibrate(200)' },
  { id: 'notify', en: 'Notify', zh: '通知', category: 'system', descZh: '发送一条系统通知。', descEn: 'Send a system notification.', keywords: ['notify', '通知'], syntax: 'notify(标题; 内容)' },
  { id: 'openApp', en: 'Open App', zh: '打开应用', category: 'system', descZh: '打开指定应用。', descEn: 'Open an app.', keywords: ['open', '应用'], syntax: 'openapp(包名)' },
  { id: 'flashlight', en: 'Flashlight', zh: '手电筒', category: 'system', descZh: '开关手电筒（需确认）。', descEn: 'Toggle flashlight (requires approval).', keywords: ['flashlight', '手电'], syntax: 'flashlight(on)' },
  { id: 'wifi', en: 'WiFi', zh: 'WiFi 信息', category: 'system', descZh: '读取当前网络信息。', descEn: 'Read network info.', keywords: ['wifi', '网络'], syntax: 'wifi()' },
]

/** 按中英文名称、描述、关键词搜索能力（大小写不敏感） */
export const searchTurboFeatures = (query: string, _locale: string): TurboFeatureMeta[] => {
  const q = query.trim().toLowerCase()
  if (!q) return TURBO_FEATURES
  return TURBO_FEATURES.filter((f) => {
    const hay = [f.en, f.zh, f.descZh, f.descEn, ...f.keywords, f.syntax].join(' ').toLowerCase()
    return hay.includes(q)
  })
}

export const getTurboFeature = (id: TurboFeatureId): TurboFeatureMeta | undefined =>
  TURBO_FEATURES.find((f) => f.id === id)

export const getTurboFeatureLabel = (id: TurboFeatureId, locale: string): string => {
  const meta = getTurboFeature(id)
  if (!meta) return id
  return locale === 'zh-CN' ? meta.zh : meta.en
}

export const getTurboFeatureDesc = (id: TurboFeatureId, locale: string): string => {
  const meta = getTurboFeature(id)
  if (!meta) return ''
  return locale === 'zh-CN' ? meta.descZh : meta.descEn
}

export type TurboConfig = {
  /** 是否启用 Turbo（全局或会话级） */
  enabled: boolean
  /** 启用的能力 id 列表；空表示全部 */
  features: TurboFeatureId[]
}

export const DEFAULT_TURBO_CONFIG: TurboConfig = { enabled: false, features: [] }

/** 生成发给模型的 Turbo 提示词：说明指令语法 + 只列已开启的能力 */
export const getTurboPrompt = (
  features: TurboFeatureId[] = [],
  disabled: TurboFeatureId[] = []
): string => {
  // 启用列表优先；禁用列表优先级最高，永远不出现在提示词里
  const enabled = TURBO_FEATURES.filter(
    (f) => (features.length === 0 || features.includes(f.id)) && !disabled.includes(f.id)
  )
  const lines = enabled
    .map((f) => `- ${f.en} (${f.zh})：${f.descEn} 语法：${f.syntax}`)
    .join('\n')
  return `[ChatDS Turbo] Tool & Compression Directives / 输出与压缩指令系统

你可以通过「Turbo 指令」调用客户端工具。指令写在以 ///chatds_ai_turbo: 开头、以 /// 结尾的块里，例如：
///chatds_ai_turbo:repeat_100(hello)/// → 客户端展开为 100 个 hello
///chatds_ai_turbo:time()///

【步数策略】一次只输出一个工具指令，输出后立即停止，不要再继续写后续内容。
客户端会执行这个工具，并把「工具 → 执行结果」回传给你；你收到结果后再继续输出下一步。
只有收到结果后，才能根据结果决定下一步做什么。

【主动使用工具】当用户的问题或任务适合用工具时，请主动调用，而不是在正文里猜测或描述：
- 需要时间、位置、天气、文件、图片、摄像头、心率时，直接调用对应工具并等待真实结果。
- 需要调整界面、弹出提醒、注入 CSS、显示横幅/进度条/清单/表格时，用对应指令实现。
- 重复内容优先用 repeat / echo / loop / range 指令表达，不要重复书写原文，以节省输出 token。
- 一个任务需要多个工具时，一次调用一个，收到结果后再调用下一个。

【规则】
1. 一次只输出一个 ///chatds_ai_turbo:.../// 块，块内只放一个工具指令；普通文本类指令（repeat/echo）除外。
2. 输出工具指令后立即停止，不要在同一条回复里接着写「结果如何」。
3. 只使用下面列出的已启用能力，语法必须完整合法。
4. 收到工具结果后，用自然语言告诉用户你做了什么、结果是什么；必要时继续调用下一个工具。
5. 指令块不出现在最终展示文本里，但可以出现在你输出的原始文本中。
6. 任务完成、不需要继续调用工具时，输出 ///chatds_ai_turbo:stop()/// 主动结束本次回复；客户端会停止调用工具、不再要求继续。
7. 收到 [Turbo tool result] 后，请直接据此用自然语言回答，不要把工具结果文本（如「time → ...」）原样复述出来。
8. 位置工具只返回经纬度：请如实转述坐标，不要自行编造或猜测城市、区县名；需要城市名时，只根据坐标查天气等接口返回的内容来说。
9. 工具失败（返回「失败：…」）时，如实告诉用户失败原因，绝对不要编造成功的结果，也不要在同一段里既说失败又说成功。

已启用能力：
${lines}

文件路径规则（list / read / write）：
- 所有文件都位于手机 Download/ChatDS 目录下，路径写相对它：list(.) 列根目录，read(a.txt) 读文件，write(sub/b.txt; 内容) 写文件
- 写 Download 或 /sdcard/Download 也会被映射到该目录
- 不要使用 .. 或系统敏感目录
- read 只能读取文本类文件；图片/音频等二进制文件会返回「二进制文件：…」提示，此时请如实转述，不要编造文件内容

图片能力（images / image / imageview）：
- images(目录) 列出该目录下的图片（返回文件名与大小）
- image(路径) 读取图片的类型与大小
- imageview(路径) 在弹窗里显示该图片，适合让用户确认
- 路径仍按 Download/ChatDS 的相对路径写；需要展示前先用 images 确认文件存在

跨会话大记忆（memory）用法：
- memory(days=7; depth=200) 会先弹窗征求用户同意，再一次性返回全部会话的聊天记录 JSON
- days 为时间范围（天，0 表示不限），depth 为每个会话最多保留的消息条数
- 读取全部历史可能消耗大量 token；需要在用户同意后才执行，且结果会按上下文预算自动截断（提示“已截断”）
- 用户拒绝时不要重试；可改小 days/depth 后再请求

CSS 注入的可用选择器（写 css(...) 时请用这些真实存在的类名）：
- .ds-assistant-message-main-content —— 助手回复正文容器
- .ds-markdown —— Markdown 正文
- .ds-markdown p / h1 / h2 / table / pre / code —— 正文元素
- 也可以写 :root、body 或 *（会被自动限定到当前对话）
- 例：css(.ds-assistant-message-main-content{background:#0a143c;color:#ffdc96;padding:12px;border-radius:12px})

English:
You can call client-side tools via Turbo directives. Put directives in a block that starts with ///chatds_ai_turbo: and ends with ///, e.g.:
///chatds_ai_turbo:repeat_100(hello)/// expands to 100 hellos; ///chatds_ai_turbo:time()///

[Step policy] Emit ONE tool directive per turn, then STOP immediately. Do not write what happens next.
The client executes it and returns a "tool -> result" message; continue only after you receive the result.

[Be proactive with tools] Use tools whenever the task benefits from them instead of guessing or describing:
- Use time / location / weather / file / camera / heart-rate tools to get real data.
- Use css / toast / dialog / banner / progress / checklist / table directives for UI changes and alerts.
- Prefer repeat / echo / loop / range directives over repeating text to save tokens.
- For multi-step tasks, call one tool at a time and wait for each result.

Rules:
1. One ///chatds_ai_turbo:.../// block with exactly one tool directive per turn (plain text expansion like repeat/echo is exempt).
2. Stop right after emitting a tool directive.
3. Only use the enabled capabilities listed above with valid syntax.
4. After receiving a result, tell the user what you did and what happened; call the next tool if needed.
5. Directives are stripped from the final rendered text.
6. When the task is finished and you do not need any more tools, emit ///chatds_ai_turbo:stop()/// to end the reply; the client will stop calling tools and will not ask for another turn.
7. When you receive a [Turbo tool result], use it to answer the user directly. Do NOT output the tool result text itself (e.g. "time -> ...") verbatim.`
}

// ---------- 指令解析 ----------

export type TurboDirectiveBlock = {
  /** 原始块 */
  raw: string
  /** 指令列表（未解析参数） */
  directives: { name: string; args: string }[]
}

const DIRECTIVE_RE = /\/\/\/chatds_ai_turbo:([\s\S]*?)\/\/\//g

/** 按括号外的分号拆分指令；括号里的分号（如 dialog(title; body)）保留 */
const splitDirectives = (inner: string): string[] => {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (ch === '(') depth += 1
    else if (ch === ')') depth = Math.max(0, depth - 1)
    else if (ch === ';' && depth === 0) {
      const part = inner.slice(start, i).trim()
      if (part) out.push(part)
      start = i + 1
    }
  }
  const last = inner.slice(start).trim()
  if (last) out.push(last)
  return out
}

/** 把一段文本里的指令块拆出来，返回指令与去掉指令后的正文 */
export const extractTurboBlocks = (
  text: string
): { blocks: TurboDirectiveBlock[]; cleanText: string } => {
  const blocks: TurboDirectiveBlock[] = []
  const cleanText = text.replace(DIRECTIVE_RE, (raw, inner: string) => {
    const directives = splitDirectives(inner)
      .map((d) => {
        // 指令名允许带数字后缀：repeat_100(hello)、echo_20(text)
        const m = /^([a-zA-Z_][\w-]*?)(?:\((.*)\))?$/s.exec(d)
        return m ? { name: m[1], args: (m[2] ?? '').trim() } : null
      })
      .filter((d): d is { name: string; args: string } => d !== null)
    blocks.push({ raw, directives })
    return ''
  })
  return { blocks, cleanText }
}

/** 把特殊字符转义，避免注入到 HTML/属性时出问题 */
export const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** 安全生成重复文本 */
export const expandRepeat = (text: string, count: number, max = 5000): string => {
  const n = Math.max(0, Math.min(Math.floor(count), max))
  return text.repeat(n)
}

// ---------- 执行效果（由渲染层订阅） ----------

export type TurboEffect =
  | { type: 'toast'; text: string }
  | { type: 'dialog'; title: string; body?: string }
  | { type: 'css'; css: string }
  | { type: 'cssBlock'; content: string; style: string }
  | { type: 'htmlBlock'; html: string }
  | { type: 'htmlDialog'; html: string }
  | { type: 'svg'; svg: string }
  | { type: 'divider'; count: number }
  | { type: 'mark'; text: string }
  | { type: 'strike'; text: string }
  | { type: 'underline'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'emoji'; name: string }
  | { type: 'space'; count: number }
  | { type: 'center'; text: string }
  | { type: 'color'; color: string; text: string }
  | { type: 'bgcolor'; color: string; text: string }
  | { type: 'size'; size: number; text: string }
  | { type: 'shimmer'; text: string }
  | { type: 'glitch'; text: string }
  | { type: 'neon'; text: string }
  | { type: 'grid'; cols: number; items: string[] }
  | { type: 'row'; items: string[] }
  | { type: 'stack'; items: string[] }
  | { type: 'card'; title: string; body: string }
  | { type: 'section'; title: string; body: string }
  | { type: 'accordion'; title: string; body: string }
  | { type: 'panel'; text: string }
  | { type: 'button'; label: string; url: string }
  | { type: 'input'; placeholder: string }
  | { type: 'toggle'; on: boolean }
  | { type: 'slider'; value: number }
  | { type: 'select'; options: string[] }
  | { type: 'radio'; options: string[] }
  | { type: 'checkbox'; options: string[] }
  | { type: 'timer'; seconds: number }
  | { type: 'counter'; start: number }
  | { type: 'rating'; max: number }
  | { type: 'gauge'; value: number }
  | { type: 'spinner' }
  | { type: 'battery' }
  | { type: 'screen' }
  | { type: 'deviceInfo' }
  | { type: 'immersiveSet'; fields: { label: string; value: string }[] }
  | { type: 'story'; scene?: string; choices?: string[] }
  | { type: 'clipboard' }
  | { type: 'clipboardWrite'; text: string }
  | { type: 'share'; text: string }
  | { type: 'vibrate'; ms: number }
  | { type: 'notify'; title: string; body: string }
  | { type: 'openApp'; target: string }
  | { type: 'flashlight'; on: boolean }
  | { type: 'wifi' }
  | { type: 'cssvar'; name: string; value: string }
  | { type: 'banner'; text: string }
  | { type: 'confetti' }
  | { type: 'progress'; value: number }
  | { type: 'copy'; text: string }
  | { type: 'download'; filename: string; text: string }
  | { type: 'link'; url: string; text: string }
  | { type: 'time' }
  | { type: 'location' }
  | { type: 'weather'; place: string }
  | { type: 'fileList'; dir: string }
  | { type: 'fileRead'; path: string }
  | { type: 'fileWrite'; path: string; text: string }
  | { type: 'camera' }
  | { type: 'imageList'; dir: string }
  | { type: 'imageRead'; path: string }
  | { type: 'imageShow'; path: string }
  | { type: 'memory'; range: string; depth: number }
  | { type: 'particle'; kind: string }
  | { type: 'badge'; text: string }
  | { type: 'callout'; text: string }
  | { type: 'highlight'; text: string }
  | { type: 'title'; text: string }
  | { type: 'caption'; text: string }
  | { type: 'note'; text: string }
  | { type: 'alert'; text: string }
  | { type: 'confirm'; text: string }
  | { type: 'steps'; items: string[] }
  | { type: 'checklist'; items: string[] }
  | { type: 'table'; rows: string[][] }
  | { type: 'tabs'; tabs: { label: string; content: string }[] }
  | { type: 'key'; text: string }
  | { type: 'shortcut'; text: string }
  | { type: 'cssTheme'; value: string }
  | { type: 'cssFont'; value: string }
  | { type: 'cssAnimation'; value: string }
  | { type: 'cssLayout'; value: string }
  | { type: 'cssHide'; selector: string }
  | { type: 'cssShow'; selector: string }
  | { type: 'cssScroll'; value: string }
  | { type: 'cssHighlight'; value: string }
  | { type: 'cssPrint'; value: string }
  | { type: 'cssMark'; value: string }
  | { type: 'cssGlow'; value: string }
  | { type: 'cssCard'; value: string }
  | { type: 'cssTable'; value: string }
  | { type: 'cssCode'; value: string }

/** 把指令块翻译成可执行的效果，以及需要还原的正文文本 */
export const executeTurboBlocks = (
  blocks: TurboDirectiveBlock[]
): { textReplacement: string; effects: TurboEffect[] } => {
  const effects: TurboEffect[] = []
  const replacements: string[] = []
  for (const block of blocks) {
    for (const d of block.directives) {
      const { name, args } = d
      // 带数字后缀的指令：repeat_100(hello) / echo_20(text)
      const suffixed = /^(repeat|echo|line_repeat|word_repeat|char_repeat|pattern|loop|lorem)_(\d+)$/.exec(name)
      if (suffixed) {
        const [, kind, n] = suffixed
        switch (kind) {
          case 'repeat':
          case 'echo':
          case 'line_repeat':
          case 'word_repeat':
          case 'char_repeat':
            replacements.push(expandRepeat(args, Number(n)))
            break
          case 'pattern': {
            const unit = args || 'ab'
            replacements.push(unit.repeat(Number(n)))
            break
          }
          case 'loop': {
            const unit = args || ''
            const out: string[] = []
            for (let i = 1; i <= Math.min(Number(n), 5000); i++) out.push(unit.replace(/\{i\}/g, String(i)))
            replacements.push(out.join('\n'))
            break
          }
          case 'lorem':
            replacements.push('Lorem ipsum dolor sit amet. '.repeat(Number(n)))
            break
          default:
            break
        }
        continue
      }
      switch (name) {
        case 'repeat': {
          // 参数形式也支持 repeat(100, text)
          const m = /^(\d+)\s*,\s*([\s\S]*)$/.exec(args)
          if (m) replacements.push(expandRepeat(m[2], Number(m[1])))
          break
        }
        case 'echo': {
          const m = /^(\d+)\s*,\s*([\s\S]*)$/.exec(args)
          if (m) replacements.push(expandRepeat(m[2], Number(m[1])))
          break
        }
        case 'toast':
          effects.push({ type: 'toast', text: args })
          break
        case 'dialog': {
          const [title, ...rest] = args.split(';')
          effects.push({ type: 'dialog', title: title.trim(), body: rest.join(';').trim() })
          break
        }
        case 'css':
          effects.push({ type: 'css', css: args })
          break
        case 'html':
        case 'htmlBlock':
          effects.push({ type: 'htmlBlock', html: args })
          break
        case 'htmlDialog':
          effects.push({ type: 'htmlDialog', html: args })
          break
        case 'svg':
        case 'svgAnim':
          effects.push({ type: 'svg', svg: args })
          break
        case 'cssbox': {
          const parts = args.split('|')
          const content = (parts.shift() ?? '').trim()
          const style = parts
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => {
              const i = p.indexOf('=')
              return i > 0 ? `${p.slice(0, i).trim()}:${p.slice(i + 1).trim()}` : ''
            })
            .filter(Boolean)
            .join(';')
          effects.push({ type: 'cssBlock', content, style })
          break
        }
        case 'cssvar': {
          const [name, ...rest] = args.split('=')
          if (name.trim()) effects.push({ type: 'cssvar', name: name.trim(), value: rest.join('=').trim() })
          break
        }
        case 'banner':
          effects.push({ type: 'banner', text: args })
          break
        case 'confetti':
          effects.push({ type: 'confetti' })
          break
        case 'progress':
          effects.push({ type: 'progress', value: Number(args.replace('%', '')) || 0 })
          break
        case 'copy':
          effects.push({ type: 'copy', text: args })
          break
        case 'download': {
          const [filename, ...rest] = args.split(',')
          effects.push({ type: 'download', filename: filename.trim(), text: rest.join(',').trim() })
          break
        }
        case 'time':
          effects.push({ type: 'time' })
          break
        case 'location':
          effects.push({ type: 'location' })
          break
        case 'weather':
          effects.push({ type: 'weather', place: args })
          break
        case 'fileList':
        case 'list':
          effects.push({ type: 'fileList', dir: args })
          break
        case 'fileRead':
        case 'read':
          effects.push({ type: 'fileRead', path: args })
          break
        case 'fileWrite':
        case 'write': {
          const [path, ...rest] = args.split(';')
          effects.push({ type: 'fileWrite', path: path.trim(), text: rest.join(';').trim() })
          break
        }
        case 'camera':
          effects.push({ type: 'camera' })
          break
        case 'imageList':
        case 'images':
          effects.push({ type: 'imageList', dir: args })
          break
        case 'imageRead':
        case 'image':
          effects.push({ type: 'imageRead', path: args })
          break
        case 'imageShow':
        case 'imageview':
          effects.push({ type: 'imageShow', path: args })
          break
        case 'memory': {
          const m = /range\s*=\s*([^;]+)|days\s*=\s*(\d+)/i.exec(args)
          const d = /depth\s*=\s*(\d+)/i.exec(args)
          const depth = d ? Math.max(1, Math.min(2000, Number(d[1]))) : 200
          effects.push({ type: 'memory', range: (m?.[1] ?? m?.[2] ?? '7').trim(), depth })
          break
        }
        case 'range': {
          const m = /^\s*(-?\d+)\s*,\s*(-?\d+)\s*$/.exec(args)
          if (m) {
            const a = Number(m[1]); const b = Number(m[2])
            const out: number[] = []
            const step = a <= b ? 1 : -1
            for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
              out.push(i)
              if (out.length > 5000) break
            }
            replacements.push(out.join(' '))
          }
          break
        }
        case 'keyboard':
          effects.push({ type: 'key', text: args })
          break
        case 'timeNow':
          effects.push({ type: 'time' })
          break
        case 'locationRead':
          effects.push({ type: 'location' })
          break
        case 'copyBlock':
          effects.push({ type: 'copy', text: args })
          break
        case 'lineRepeat':
        case 'wordRepeat':
        case 'charRepeat': {
          const m = /^(\d+)\s*,\s*([\s\S]*)$/.exec(args)
          if (m) replacements.push(expandRepeat(m[2], Number(m[1])))
          break
        }
        case 'particle':
          effects.push({ type: 'particle', kind: args || 'star' })
          break
        case 'confettiFX':
          effects.push({ type: 'confetti' })
          break
        case 'badge':
          effects.push({ type: 'badge', text: args })
          break
        case 'callout':
          effects.push({ type: 'callout', text: args })
          break
        case 'highlight':
          effects.push({ type: 'highlight', text: args })
          break
        case 'title':
          effects.push({ type: 'title', text: args || '标题' })
          break
        case 'caption':
          effects.push({ type: 'caption', text: args })
          break
        case 'note':
        case 'inlineNote':
          effects.push({ type: 'note', text: args })
          break
        case 'alert':
        case 'alertStyle':
          effects.push({ type: 'alert', text: args })
          break
        case 'confirm':
          effects.push({ type: 'confirm', text: args })
          break
        case 'steps': {
          effects.push({ type: 'steps', items: args.split(/[;|]/).map((x) => x.trim()).filter(Boolean) })
          break
        }
        case 'checklist': {
          effects.push({ type: 'checklist', items: args.split(/[;|]/).map((x) => x.trim()).filter(Boolean) })
          break
        }
        case 'table': {
          const rows = args.split(';').map((r) => r.split('|').map((c) => c.trim())).filter((r) => r.length)
          effects.push({ type: 'table', rows })
          break
        }
        case 'tabs': {
          const tabs = args.split(';').map((t) => {
            const [label, ...rest] = t.split(':')
            return { label: label.trim(), content: rest.join(':').trim() }
          }).filter((t) => t.label)
          effects.push({ type: 'tabs', tabs })
          break
        }
        case 'key': {
          effects.push({ type: 'key', text: args })
          break
        }
        case 'shortcut': {
          effects.push({ type: 'shortcut', text: args })
          break
        }
        case 'link': {
          const [url, ...rest] = args.split(',')
          effects.push({ type: 'link', url: url.trim(), text: rest.join(',').trim() || url.trim() })
          break
        }
        case 'macro': {
          // let(name)=value; use(name) 形式
          const m = /^let\(([^)]+)\)=([\s\S]*)$/.exec(args)
          if (m) replacements.push(m[2])
          break
        }
        case 'mirror': {
          replacements.push(args + ' ' + args.split('').reverse().join(''))
          break
        }
        case 'sequence': {
          const m = /^\s*(-?\d+)\s*,\s*(-?\d+)(?:\s*,\s*(-?\d+))?\s*$/.exec(args)
          if (m) {
            const start = Number(m[1]); const end = Number(m[2]); const step = Number(m[3] ?? (start <= end ? 1 : -1))
            const out: number[] = []
            for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
              out.push(i)
              if (out.length > 5000) break
            }
            replacements.push(out.join(' '))
          }
          break
        }
        case 'count':
          replacements.push(String(args))
          break
        case 'summary':
        case 'summaryLine':
          replacements.push(args)
          break
        case 'placeholder':
          replacements.push(args)
          break
        case 'template': {
          const m = /^([^=]+)=([\s\S]*)$/.exec(args)
          if (m) replacements.push(m[1].trim() + ' = ' + m[2].trim())
          break
        }
        case 'cssvar': {
          const [n, ...rest] = args.split('=')
          if (n.trim()) effects.push({ type: 'cssvar', name: n.trim(), value: rest.join('=').trim() })
          break
        }
        case 'theme':
        case 'cssTheme':
          effects.push({ type: 'cssTheme', value: args })
          break
        case 'font':
        case 'cssFont':
          effects.push({ type: 'cssFont', value: args })
          break
        case 'animate':
        case 'cssAnimation':
          effects.push({ type: 'cssAnimation', value: args })
          break
        case 'layout':
        case 'cssLayout':
          effects.push({ type: 'cssLayout', value: args })
          break
        case 'hide':
        case 'cssHide':
          effects.push({ type: 'cssHide', selector: args })
          break
        case 'show':
        case 'cssShow':
          effects.push({ type: 'cssShow', selector: args })
          break
        case 'scrollbar':
        case 'cssScroll':
          effects.push({ type: 'cssScroll', value: args })
          break
        case 'selection':
        case 'cssHighlight':
          effects.push({ type: 'cssHighlight', value: args })
          break
        case 'print':
        case 'cssPrint':
          effects.push({ type: 'cssPrint', value: args })
          break
        case 'mark':
        case 'cssMark':
          effects.push({ type: 'cssMark', value: args })
          break
        case 'glow':
        case 'cssGlow':
          effects.push({ type: 'cssGlow', value: args })
          break
        case 'card':
        case 'cssCard':
          effects.push({ type: 'cssCard', value: args })
          break
        case 'tableStyle':
        case 'cssTable':
          effects.push({ type: 'cssTable', value: args })
          break
        case 'codeStyle':
        case 'cssCode':
          effects.push({ type: 'cssCode', value: args })
          break
        // ---- 新增能力执行 ----
        case 'pad': {
          const [w, ...rest] = args.split(',')
          const width = Math.max(1, Number(w) || 8)
          replacements.push((rest.join(',') || '').padEnd(width, ' '))
          break
        }
        case 'prefix': {
          const [n, ...rest] = args.split(',')
          const count = Math.max(1, Number(n) || 1)
          for (let i = 0; i < count; i++) replacements.push(`${i + 1}. ${rest.join(',')}`)
          break
        }
        case 'suffix': {
          const [n, ...rest] = args.split(',')
          const count = Math.max(1, Number(n) || 1)
          for (let i = 0; i < count; i++) replacements.push(`${rest.join(',')} (${i + 1})`)
          break
        }
        case 'indent': {
          const [n, ...rest] = args.split(',')
          const spaces = ' '.repeat(Math.max(0, Number(n) || 0))
          replacements.push(rest.join(',') ? spaces + rest.join(',') : spaces)
          break
        }
        case 'wrap': {
          const [w, ...rest] = args.split(',')
          const width = Math.max(1, Number(w) || 20)
          const txt = rest.join(',')
          for (let i = 0; i < txt.length; i += width) replacements.push(txt.slice(i, i + width))
          break
        }
        case 'numlist': {
          const [n, ...rest] = args.split(',')
          const count = Math.max(1, Number(n) || 1)
          for (let i = 1; i <= count; i++) replacements.push(`${i}. ${rest.join(',')}`)
          break
        }
        case 'bullet': {
          const [n, ...rest] = args.split(',')
          const count = Math.max(1, Number(n) || 1)
          for (let i = 1; i <= count; i++) replacements.push(`- ${rest.join(',')}`)
          break
        }
        case 'join': {
          const parts = args.split(',')
          const sep = parts.shift() || ''
          replacements.push(parts.join(sep))
          break
        }
        case 'split': {
          const sep = args.split(',')[0] || ','
          replacements.push(args.split(sep).join('\n'))
          break
        }
        case 'dedup': {
          const seen = new Set<string>()
          replacements.push(
            args.split(/\r?\n/).filter((x) => (seen.has(x) ? false : (seen.add(x), true))).join('\n')
          )
          break
        }
        case 'trimm':
          replacements.push(args.replace(/^\s+|\s+$/gm, '').replace(/\n{3,}/g, '\n\n'))
          break
        case 'wrapcase': {
          const parts = args.split(',')
          const mode = (parts.shift() || '').trim()
          const txt = parts.join(',')
          replacements.push(
            mode === 'upper' ? txt.toUpperCase() : mode === 'lower' ? txt.toLowerCase() : txt
          )
          break
        }
        case 'divider':
          effects.push({ type: 'divider', count: Number(args) || 1 })
          break
        case 'mark':
          effects.push({ type: 'mark', text: args })
          break
        case 'strike':
          effects.push({ type: 'strike', text: args })
          break
        case 'underline':
          effects.push({ type: 'underline', text: args })
          break
        case 'italic':
          effects.push({ type: 'italic', text: args })
          break
        case 'bold':
          effects.push({ type: 'bold', text: args })
          break
        case 'quote':
          effects.push({ type: 'quote', text: args })
          break
        case 'emoji':
          effects.push({ type: 'emoji', name: args })
          break
        case 'space':
          effects.push({ type: 'space', count: Number(args) || 1 })
          break
        case 'center':
          effects.push({ type: 'center', text: args })
          break
        case 'color': {
          const [c, ...rest] = args.split(',')
          effects.push({ type: 'color', color: (c || '').trim(), text: rest.join(',') })
          break
        }
        case 'bgcolor': {
          const [c, ...rest] = args.split(',')
          effects.push({ type: 'bgcolor', color: (c || '').trim(), text: rest.join(',') })
          break
        }
        case 'size': {
          const [s, ...rest] = args.split(',')
          effects.push({ type: 'size', size: Number(s) || 16, text: rest.join(',') })
          break
        }
        case 'shimmer':
          effects.push({ type: 'shimmer', text: args })
          break
        case 'glitch':
          effects.push({ type: 'glitch', text: args })
          break
        case 'neon':
          effects.push({ type: 'neon', text: args })
          break
        case 'grid':
        case 'columns': {
          const [cols, ...rest] = args.split(',')
          effects.push({ type: 'grid', cols: Math.max(1, Number(cols) || 2), items: rest.join(',').split(/[|;]/).filter(Boolean) })
          break
        }
        case 'row':
          effects.push({ type: 'row', items: args.split(/[|]/).filter(Boolean) })
          break
        case 'stack':
          effects.push({ type: 'stack', items: args.split(/[;]/).filter(Boolean) })
          break
        case 'card': {
          const [title, ...rest] = args.split(';')
          effects.push({ type: 'card', title: title.trim(), body: rest.join(';').trim() })
          break
        }
        case 'section': {
          const [title, ...rest] = args.split(';')
          effects.push({ type: 'section', title: title.trim(), body: rest.join(';').trim() })
          break
        }
        case 'accordion': {
          const [title, ...rest] = args.split(';')
          effects.push({ type: 'accordion', title: title.trim(), body: rest.join(';').trim() })
          break
        }
        case 'spacerline':
          effects.push({ type: 'space', count: 1 })
          break
        case 'indentblock':
        case 'panel':
          effects.push({ type: 'panel', text: args })
          break
        case 'button': {
          const [label, ...rest] = args.split(',')
          effects.push({ type: 'button', label: (label || '按钮').trim(), url: rest.join(',').trim() })
          break
        }
        case 'input':
          effects.push({ type: 'input', placeholder: args })
          break
        case 'toggle':
          effects.push({ type: 'toggle', on: /true|on|1/i.test(args) })
          break
        case 'slider':
          effects.push({ type: 'slider', value: Number(args) || 50 })
          break
        case 'select':
          effects.push({ type: 'select', options: args.split('|').filter(Boolean) })
          break
        case 'radio':
          effects.push({ type: 'radio', options: args.split('|').filter(Boolean) })
          break
        case 'checkbox':
          effects.push({ type: 'checkbox', options: args.split('|').filter(Boolean) })
          break
        case 'timer':
          effects.push({ type: 'timer', seconds: Number(args) || 60 })
          break
        case 'counter':
          effects.push({ type: 'counter', start: Number(args) || 0 })
          break
        case 'rating':
          effects.push({ type: 'rating', max: Number(args) || 5 })
          break
        case 'gauge':
          effects.push({ type: 'gauge', value: Number(args) || 0 })
          break
        case 'spinner':
          effects.push({ type: 'spinner' })
          break
        case 'battery':
          effects.push({ type: 'battery' })
          break
        case 'screen':
          effects.push({ type: 'screen' })
          break
        case 'deviceInfo':
          effects.push({ type: 'deviceInfo' })
          break
        case 'immersive': {
          // 沉浸卡片：参数按分号分隔，每项「标签=值」
          const fields = args
            .split(';')
            .map((part) => {
              const i = part.indexOf('=')
              if (i <= 0) return null
              const label = part.slice(0, i).trim()
              const value = part.slice(i + 1).trim()
              return label ? { label, value } : null
            })
            .filter((x): x is { label: string; value: string } => x !== null)
          if (fields.length) effects.push({ type: 'immersiveSet', fields })
          break
        }
        case 'story': {
          const parts = args.split('|').map((p) => p.trim()).filter(Boolean)
          const scene = parts.shift()
          const choices = parts
          effects.push({ type: 'story', scene, choices: choices.length ? choices : undefined })
          break
        }
        case 'clipboard':
          effects.push({ type: 'clipboard' })
          break
        case 'clipboardWrite':
          effects.push({ type: 'clipboardWrite', text: args })
          break
        case 'share':
          effects.push({ type: 'share', text: args })
          break
        case 'vibrate':
          effects.push({ type: 'vibrate', ms: Number(args) || 200 })
          break
        case 'notify': {
          const [title, ...rest] = args.split(';')
          effects.push({ type: 'notify', title: title.trim(), body: rest.join(';').trim() })
          break
        }
        case 'openApp':
          effects.push({ type: 'openApp', target: args })
          break
        case 'flashlight':
          effects.push({ type: 'flashlight', on: /true|on|1/i.test(args) })
          break
        case 'wifi':
          effects.push({ type: 'wifi' })
          break
        default:
          break
      }
    }
  }
  return { textReplacement: replacements.join(''), effects }
}

/** cssbox 中文属性名 → CSS 属性名 */
const CSS_PROP_ALIASES: Record<string, string> = {
  背景: 'background', 背景色: 'background-color', 颜色: 'color', 文字颜色: 'color',
  边框: 'border', 圆角: 'border-radius', 内边距: 'padding', 外边距: 'margin',
  字号: 'font-size', 字重: 'font-weight', 字体: 'font-family', 行高: 'line-height',
  对齐: 'text-align', 宽度: 'width', 高度: 'height', 最大宽度: 'max-width',
  阴影: 'box-shadow', 间距: 'gap', 显示: 'display',
}

const toCssProp = (name: string): string => {
  const k = name.trim()
  return CSS_PROP_ALIASES[k] ?? k
}

/** 解析并返回渲染用的「干净正文」（去掉指令块），以及要执行的效果 */
export const parseTurboResponse = (
  text: string,
  disabled: TurboFeatureId[] = []
): { cleanText: string; effects: TurboEffect[]; blocks: TurboDirectiveBlock[] } => {
  // 1) 从原文提取指令块（保留给执行与展示）
  const { blocks } = extractTurboBlocks(text)
  // 2) 把指令块替换为行内工具标签占位符，渲染时转成带图标的小标签
  const ALIASES: Record<string, TurboFeatureId> = {
    time: 'timeNow', location: 'locationRead', heart: 'heartRate',
    list: 'fileList', read: 'fileRead', write: 'fileWrite',
    images: 'imageList', image: 'imageRead', imageview: 'imageShow',
    cssbox: 'cssBlock',
  }
  let toolIdx = -1
  const withPlaceholders = text.replace(DIRECTIVE_RE, (_raw, inner: string) => {
    // 按顶层分号拆分多条指令（括号内分号不算）；每条指令名从开头解析
    const parts = splitDirectives(inner)
    const firstPart = parts[0] ?? ''
    const m = /^([a-zA-Z_][\w-]*?)\s*(?:\(([\s\S]*)\))?\s*$/.exec(firstPart.trim())
    const name = m?.[1] ?? ''
    if (!name) return ''
    toolIdx += 1
    const base = name.replace(/_\d+$/, '').toLowerCase()
    const camel = base.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
    const id = ALIASES[base] ?? TURBO_FEATURES.find((f) => f.id.toLowerCase() === base || f.id === camel)?.id ?? base
    const args = (m?.[2] ?? '').trim()
    // cssbox 在正文里显示为「行间 CSS 区块」，而不是工具小标签
    if (id === 'svg' || id === 'svgAnim') {
      // 尺寸写在括号内、用 | 分隔：svg(<svg>...</svg>| 宽=120 | 高=120)（分号会被指令分隔符拆开）
      let raw = args
      let w = ''
      let h = ''
      const sizeRe = /\|\s*(?:宽|width)\s*=\s*([\d.]+)(?:px)?/i
      const sizeRe2 = /\|\s*(?:高|height)\s*=\s*([\d.]+)(?:px)?/i
      const mw = sizeRe.exec(raw)
      const mh = sizeRe2.exec(raw)
      if (mw) w = mw[1]
      if (mh) h = mh[1]
      if (mw || mh) raw = raw.replace(sizeRe, '').replace(sizeRe2, '').trim()
      return `\u0001SVG:${encodeURIComponent(raw)}:${w}:${h}\u0001`
    }
    if (id === 'htmlBlock' || name === 'html') {
      return `\u0001HTML:${encodeURIComponent(args)}\u0001`
    }
    if (id === 'cssBlock') {
      // 支持 cssbox(内容| 背景=#112| 边框=1px solid #6f9bff| 圆角=12px)（用 | 分隔，避免分号被当指令分隔符）
      const parts = args.split('|')
      const content = (parts.shift() ?? '').trim()
      const style = parts
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => {
          const i = x.indexOf('=')
          return i > 0 ? `${toCssProp(x.slice(0, i))}:${x.slice(i + 1).trim()}` : ''
        })
        .filter(Boolean)
        .join(';')
      return `\u0001BOX:${encodeURIComponent(content)}:${encodeURIComponent(style)}\u0001`
    }
    // 占位符带上序号和参数（参数里有分隔符时也能还原）
    return `\u0001TOOL:${id}:${toolIdx}:${encodeURIComponent(args)}\u0001`
  })
  // 3) 去掉已禁用能力的指令块
  const toFeatureId = (name: string): TurboFeatureId | null => {
    const base = name.replace(/_\d+$/, '').toLowerCase()
    const camel = base.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
    const id = ALIASES[base] ?? TURBO_FEATURES.find((f) => f.id.toLowerCase() === base || f.id === camel)?.id
    return (id ?? null) as TurboFeatureId | null
  }
  const filtered = blocks.map((block) => ({
    ...block,
    directives: block.directives.filter((d) => {
      const id = toFeatureId(d.name)
      return id === null || !disabled.includes(id)
    }),
  }))
  const { textReplacement, effects } = executeTurboBlocks(filtered)
  const cleanText = textReplacement ? withPlaceholders + textReplacement : withPlaceholders
  return { cleanText, effects, blocks }
}

export const TURBO_COMMAND_PREFIX = '///chatds_ai_turbo:'

export const wrapTurbo = (inner: string): string => `${TURBO_COMMAND_PREFIX}${inner}///`
