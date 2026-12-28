/**
 * 当前版本的更新日志：直接写死在 APK 里，随版本更新（发版时改这里）。
 * 与 version.txt 的 update_log 保持一致；关于页「更新日志」直接展示，不联网。
 */
export const CURRENT_CHANGELOG = `# ChatDS Release 1.0.3.03 更新说明

## 新增
- 模型/渠道页：DeepSeek、OpenAI、Claude 统一为官方公共 API 渠道，填自己的 API Key 即可使用，渠道页支持自动获取模型
- 对话内搜索（Ctrl+F 风格）：顶部搜索栏、关键词高亮、上下跳转
- 消息收藏：助手消息和用户消息都可收藏，设置 → 书签统一浏览并点击跳转到对应消息
- 回车换行设置：可切换回车是发送还是换行

## 修复
- 渠道页文字对齐问题
- 设置里的手动位置选择已移除，统一使用真实 GPS 定位

## 优化
- 低端机流畅模式：关闭动画与毛玻璃
`

export const CHANGELOG_IS_MARKDOWN = true
