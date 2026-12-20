/**
 * 当前版本的更新日志：直接写死在 APK 里，随版本更新（发版时改这里）。
 * 与 version.txt 的 update_log 保持一致；关于页「更新日志」直接展示，不联网。
 */
export const CURRENT_CHANGELOG = `# ChatDS 1.0.1-rc3 更新说明

## 1.0.1-rc3 更新要点（1.0.1-rc2 → 1.0.1-rc3）

### 修复
- 修复 WebKit 版输入框无法弹出键盘
- 修复 WebKit 版整页可拖动、手势失效
- iOS 主屏幕图标黑边
- 网页版上传失败显示完整错误原因

### 新增
- WebKit 完整版设备检测、添加到主屏幕引导（开箱+设置）
- Turbo 交互控件补全：滑块/下拉/单选/复选/输入/开关/计时器/计数器/评分/进度/仪表/加载中/电量/按钮
- Turbo CSS 样式持久化
- 震动反馈
- 官网三个 Tab 下载站（介绍内嵌 README）
- 安卓 APK 内不再跳转 WebKit 页
`


export const CHANGELOG_IS_MARKDOWN = true
