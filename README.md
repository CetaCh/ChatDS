# ChatDS

![ChatDS](promo.png)

面向 DeepSeek API 的 AI 对话客户端，基于 DeepSeek 官方开源 chat-demo 构建。

支持 Android、iOS 与网页版，界面风格与 DeepSeek App 一致，填补了官方 Demo 在移动端的空白。

## 特性

- **任意 OpenAI 兼容 API**：OpenAI、DeepSeek、硅基流动、Kimi、智谱、百炼、火山方舟、Ollama、LM Studio 或自定义地址
- **请求原数据精细操作**：覆盖请求体 JSON（合并 / 替换）与额外请求头
- **官方内容审查**：接入 DeepSeek 官方 `safety_check` 参数（标准 = low，严格 = high）
- **角色卡系统**：角色与群组对话，支持一键复制导入
- **界面**：设计令牌取自官方 demo，浅色 / 深色主题、字体大小可调、设置页全本地化
- **本地存储**：所有对话、文件与密钥仅保存在本机，不上传任何服务器
- **语音输入**：按住说话、松手上滑取消，语音消息可点击播放并显示转写文字
- **Enhancer**：13 个增强场景，会话级选择、可搜索描述列表

![功能特性](promo-features.png)

![开箱即用](promo-showcase.png)

![深色模式](promo-dark.png)

## 界面

| 浅色 | 深色 |
| --- | --- |
| ![浅色](docs/shot-welcome.png) | ![深色](docs/shot-dark.png) |
| ![会话](docs/shot-chat.png) | ![设置](docs/shot-settings.png) |

## 目录结构

```
.
├── index.html          # 官网首页（GitHub Pages）
├── cards.html          # 角色卡合集
├── version.txt         # 版本与更新日志
├── group.txt           # 交流群信息
├── android/            # Android 客户端源码
│   ├── app/            #   Android 工程（java / res / assets）
│   └── tools/          #   构建脚本（aapt2 + javac + d8 + apksigner）
├── web/                # Web 前端源码（React + rspack）
├── ios/                # iOS 客户端源码与构建脚本
├── docs/               # README 界面截图
├── promo*.png          # 宣传图
└── .github/workflows/  # CI：iOS 构建、GitHub Pages 部署
```

## 下载

- Android：见 [Releases](https://github.com/CetaCh/ChatDS/releases)
- iOS：在 Actions 里下载未签名 ipa，用爱思助手 / AltStore / Sideloadly 自签
- 网页版：<https://cetach.github.io/ChatDS/>

## 构建

### Android

```bash
# 需要 JDK 17 与 aapt2；工具链（android.jar / d8 / apksigner）放在 android/tools/sdk/
cd android
node tools/build_std.js
```

### Web

```bash
cd web
pnpm install
pnpm build
```

### iOS

参见 `ios/README-构建说明.md`。

## 许可

基于 DeepSeek 官方开源 chat-demo（MIT License）构建，由 CetaCh 修改并打包。
