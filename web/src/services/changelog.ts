/**
 * 当前版本的更新日志：直接写死在 APK 里，随版本更新（发版时改这里）。
 * 与 version.txt 的 update_log 保持一致；关于页「更新日志」直接展示，不联网。
 */
export const CURRENT_CHANGELOG = `# ChatDS Release 1.0.3.01 更新说明

## 新增
- 角色卡市场：通过 gh-proxy 获取官网角色卡，支持搜索/筛选/详情，一键添加到本地角色库
- 新建 / 编辑角色改为全屏页面

## 修复
- 关于界面版本号显示不正确（会回退成构建默认版本）的问题
- 由版本号错误导致的自动更新提示异常
- 沉浸模式读不到当前角色状态（提示词已带上当前状态卡）
- 剧情模式选项可重复点击导致重复请求
`

export const CHANGELOG_IS_MARKDOWN = true
