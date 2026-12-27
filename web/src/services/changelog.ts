/**
 * 当前版本的更新日志：直接写死在 APK 里，随版本更新（发版时改这里）。
 * 与 version.txt 的 update_log 保持一致；关于页「更新日志」直接展示，不联网。
 */
export const CURRENT_CHANGELOG = `# ChatDS Release 1.0.3.02 更新说明

## 新增
- 角色卡市场滚动优化：列表项按视口延迟渲染（content-visibility），长列表滚动更流畅
- 低版本 WebView / 系统启动时提示「部分功能受限，请升级系统版本和 WebView 版本」

## 修复
- 设置页「外观」分段文字被图标边距顶歪、图标与文字不在同一行
- 低版本 WebView（Android 11 及以下）键盘弹起后输入框仍被遮挡的问题
- 各设置项图标重复使用同一 SVG 的问题，改为各自独立的图标
`

export const CHANGELOG_IS_MARKDOWN = true
