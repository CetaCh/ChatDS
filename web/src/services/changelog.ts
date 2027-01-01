/**
 * 当前版本的更新日志：直接写死在 APK 里，随版本更新（发版时改这里）。
 * 与 version.txt 的 update_log 保持一致；关于页「更新日志」直接展示，不联网。
 */
export const CURRENT_CHANGELOG = `# ChatDS Release 1.0.3.04 更新说明

## 修复
- 键盘弹出后输入框被遮挡：输入框会自动跟随键盘顶到上方，可边打字边看到内容
- 键盘弹开时消息列表可正常滑动，不再被自动拉回底部
- 打开输入框的瞬间自动贴到底部（仅当原本就在底部时）
- 消息列表新增「回到底部」悬浮按钮

## 优化
- 开关样式统一为 macOS 风格
- 侧边栏手势松手动画恢复
- 弹窗收起动画修复
`

export const CHANGELOG_IS_MARKDOWN = true
