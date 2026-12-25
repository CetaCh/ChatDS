# ChatDS

![Downloads](https://img.shields.io/github/downloads/CetaCh/ChatDS/total?style=flat-square)
![Release](https://img.shields.io/badge/release-1.0.1--rc1-blue?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-2ea043?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS%20%7C%20Web-blue?style=flat-square)

![ChatDS](docs/promo-8-landscape/01-welcome.png)

**装到手机上就能用的 DeepSeek 客户端。** 支持任意 OpenAI 兼容 API（DeepSeek、OpenAI、硅基流动、Kimi、智谱、Ollama……），内置角色卡、语音、ChatDS Turbo 与 1M 上下文管理。所有对话、文件与密钥只保存在本机，不上传任何第三方服务器。

> 基于 DeepSeek 官方开源的 chat-demo 构建，界面风格与官方 App 一致。

**下载 Android 版：**
[![下载 APK](https://img.shields.io/badge/下载-最新版%20APK-2ea043?style=for-the-badge&logo=android&logoColor=white)](https://github.com/CetaCh/ChatDS/releases/latest)

填入 API Key 即可开始对话，无需繁琐配置，开箱即用。

## 目录

- [介绍](#介绍)
- [特性总览](#特性总览)
- [界面一览](#界面一览)
- [功能详解](#功能详解)
- [使用指南](#使用指南)
- [下载](#下载)
- [配置示例](#配置示例)
- [开发者指南](#开发者指南)
- [构建](#构建)
- [接口说明](#接口说明)
- [技术实现](#技术实现)
- [常见问题](#常见问题)
- [隐私与安全](#隐私与安全)
- [许可](#许可)


## 介绍

### ChatDS 是什么

![主界面](docs/shot-welcome.png)

ChatDS 是一个面向 DeepSeek API 的 AI 对话客户端。它不是一个从零发明的新产品，而是把 DeepSeek 官方开源的 chat-demo 从浏览器搬到了手机上，并且补齐了官方 Demo 在移动端缺失的一切：完整的设置页、多服务商支持、角色卡、语音输入、增强场景、本地存储、更新机制。

它的界面风格与 DeepSeek App 保持一致——同样的配色、同样的圆角、同样的输入框、同样的深浅主题。你在官方 App 里熟悉的一切，在 ChatDS 里都能找到。但 ChatDS 又比官方 App 更自由：你可以接入任意 OpenAI 兼容接口，可以精细控制请求原数据，可以在本地管理自己的对话与文件。

### 它解决什么问题

![会话界面](docs/shot-chat.png)

官方 chat-demo 是一个网页 Demo，功能以展示为主。它默认只连 DeepSeek 一家，没有移动端应用，没有设置页，没有历史管理，没有语音，没有增强提示词。

对日常使用者来说，这意味着：

- 想在手机上用官方 Demo 的界面说话，做不到
- 想换模型，必须改代码
- 想保留自己的对话，只能自己存
- 想给某个场景加一点提示词，得自己拼请求

ChatDS 把这些都补齐了。它是一个可以直接装到手机上用的、完整的、可配置的客户端。

### 设计原则

![深色主题](docs/shot-dark.png)

**一致**。界面、交互、设计令牌都尽量贴近官方 demo，让熟悉官方 App 的人不需要重新学习。

**自由**。模型、接口、请求参数、提示词都可以改。不绑定任何一家服务商。

**本地优先**。所有数据都保存在本机。API Key、对话、文件，都不离开设备。需要联网时，只发往你配置的接口地址。

**克制**。没有多余的动画，没有花哨的装饰，没有强制的引导。界面干净，操作直接，响应迅速。

**可扩展**。设置项、Enhancer 场景、角色卡、服务商，都按可扩展的方式设计。想加什么，加就行。

### 适合谁

![设置页](docs/shot-settings.png)

- 想用 DeepSeek API 但不喜欢在浏览器里来回切换的人
- 有自己的 OpenAI 兼容接口、希望一个 App 通吃的人
- 想玩角色卡、群组对话的人
- 想用语音输入、语音消息的人
- 想要本地存储、自己掌握数据的人
- 想折腾、想改代码的开发者

### 核心能力一览

![功能特性](promo-features.png)

**对话**

- 流式输出，实时显示
- 深度思考与联网搜索开关
- 消息编辑、重试、继续生成
- 多版本回答切换

**模型**

- 任意 OpenAI 兼容 API
- 多服务商配置，各自独立的 Key 与模型
- 请求原数据覆盖（合并 / 替换）
- 官方内容审查 safety_check

**界面**

- 浅色 / 深色主题，可跟随系统
- 6 档字号可调
- 中英双语，即时切换
- 全屏沉浸、刘海屏适配

**语音**

![按住说话](docs/shot-hold-press.png)

- 按住说话，松手发送，上滑取消
- 实时声波与雾状光晕
- 语音消息可点击播放，附转写文字

**增强**

![Enhancer](docs/shot-personalize.png)

- ChatDS Enhancer：13 个场景
- 会话级选择
- 可搜索的描述列表

**角色**

![角色卡](docs/shot-roles.png)

- 角色卡与群组
- 导入码分享
- 一键导入

**数据**

- 本地 IndexedDB 存储
- 导出 / 导入 zip 归档
- 全部数据可删除

**其他**

- 角色头像、个人头像
- 状态栏调试日志
- 检查更新与更新日志

### 与官方 Demo 的关系

ChatDS 使用 DeepSeek 官方开源的 chat-demo 作为对话内核与界面基础，在其之上做了大量本地化与功能扩展。它不是官方产品，与 DeepSeek 官方没有隶属关系；名称仅用于说明接口兼容性。

## 特性总览

| 特性 | 说明 |
| --- | --- |
| 任意 OpenAI 兼容 API | OpenAI、DeepSeek、硅基流动、Kimi、智谱、百炼、火山方舟、Ollama、LM Studio 或自定义地址 |
| 请求原数据精细操作 | 覆盖请求体 JSON（合并 / 替换）与额外请求头 |
| 官方内容审查 | 接入 DeepSeek 官方 `safety_check` 参数（标准 = low，严格 = high） |
| 角色卡系统 | 角色与群组对话，支持一键复制导入 |
| 界面 | 设计令牌取自官方 demo，浅色 / 深色主题、字体大小可调、设置页全本地化 |
| 本地存储 | 所有对话、文件与密钥仅保存在本机，不上传任何服务器 |
| 语音输入 | 按住说话、松手上滑取消，语音消息可点击播放并显示转写文字 |
| Enhancer | 13 个增强场景，会话级选择、可搜索描述列表 |
| ChatDS Turbo | 130+ 能力：压缩/Turbo 指令、CSS 注入与 CSS 块、可交互 HTML、SVG、弹窗/横幅/粒子等；支持步数工具与用户确认 |
| 上下文管理 | 默认 1M 上下文（可改）、本地压缩、顶栏圆环显示占比，点击查看 token 明细 |
| 跨会话大记忆 | Turbo 指令读取全部聊天记录 JSON，弹窗同意并可选择会话，按时间/深度筛选 |
| HTML / CSS / SVG 区块 | 正文中插入可交互 HTML（沙箱）、CSS 区块、静态与动态 SVG（可指定尺寸） |
| Apple 风格弹窗 | 超椭圆圆角、毛玻璃、胶囊按钮 |

![功能特性](promo-features.png)

![开箱即用](promo-showcase.png)

![深色模式](promo-dark.png)

## 界面一览

### 界面（深色）

| 欢迎页 | 会话页 |
| --- | --- |
| ![深色欢迎](docs/shot-dark.png) | ![深色会话](docs/shot-chat.png) |

| 设置 | 个性化 |
| --- | --- |
| ![深色设置](docs/shot-settings-dark.png) | ![深色个性化](docs/shot-personalize-dark.png) |

### 宣传图

![ChatDS 宣传图](docs/promo-8-portrait/01-welcome.png)

| 对话与 Turbo | 设置中心 |
| --- | --- |
| ![对话与 Turbo](docs/promo-8-portrait/02-chat.png) | ![设置中心](docs/promo-8-portrait/03-settings.png) |

| ChatDS Turbo | 上下文上限 |
| --- | --- |
| ![Turbo](docs/promo-8-portrait/04-turbo.png) | ![上下文](docs/promo-8-portrait/05-context.png) |

### 设置各页

| 服务商与 API | 请求原数据 |
| --- | --- |
| ![服务商](docs/shot-providers.png) | ![原数据](docs/shot-raw.png) |

| 内容审查 | 字体大小 |
| --- | --- |
| ![内容审查](docs/shot-moderation.png) | ![字体大小](docs/shot-fontsize.png) |

| 数据管理 | 角色与群组 |
| --- | --- |
| ![数据管理](docs/shot-data.png) | ![角色与群组](docs/shot-roles.png) |

| 关于 | 状态栏日志 |
| --- | --- |
| ![关于](docs/shot-about.png) | ![日志](docs/shot-about-log.png) |

| 侧边栏 | — |
| --- | --- |
| ![侧边栏](docs/shot-drawer.png) | |

## 功能详解

### 1. 任意 OpenAI 兼容 API

ChatDS 原本面向 DeepSeek API，现已支持任意 OpenAI Chat Completions 兼容接口。你可以在「设置 → 服务商与 API」中配置：

- **OpenAI**：api.openai.com
- **DeepSeek**：api.deepseek.com
- **硅基流动**：siliconflow.cn
- **Kimi**：moonshot.cn
- **智谱**：bigmodel.cn
- **百炼**：dashscope.aliyuncs.com
- **火山方舟**：volces.com
- **Ollama / LM Studio**：本地部署
- **自定义地址**：任意兼容接口

每种服务商可以单独指定模型、API Key 与基础地址。支持一键测试连接。

![服务商与 API](docs/shot-providers.png)

### 2. 请求原数据精细操作

对于高级用户，ChatDS 提供请求体的原数据操作：

- 覆盖请求体 JSON（合并 / 替换两种模式）
- 添加额外请求头
- 在发送前查看最终请求内容

适合对接非标准接口、调试参数、注入自定义字段。

![请求原数据](docs/shot-raw.png)

### 3. 官方内容审查

ChatDS 接入 DeepSeek 官方的 `safety_check` 参数：

- **标准**（low）：默认，适合日常使用
- **严格**（high）：更严格的审查

同时支持本地自定义屏蔽词，命中后请求不会发出。所有审查策略集中在「设置 → 内容审查」。

![内容审查](docs/shot-moderation.png)

### 4. 角色卡系统

ChatDS 支持角色与群组对话：

- 创建多个角色，每个角色有完整人设、时间线与互动规则
- 多个角色可以组成群组，在一个会话里共同对话
- 支持一键复制导入码，粘贴到 App 即可开始
- 角色卡可以分享给他人

角色系统适合角色扮演、群聊模拟、陪伴对话等场景。

![角色与群组](docs/shot-roles.png)

### 5. 界面

界面设计令牌直接取自 DeepSeek 官方 demo，保证视觉一致：

- **浅色 / 深色主题**：可跟随系统，也可手动切换
- **字体大小**：6 档字号可调
- **设置页全本地化**：中文 / English 切换即时生效
- **全屏沉浸**：状态栏透明、刘海屏适配

![字体大小](docs/shot-fontsize.png)

### 6. 本地存储

所有数据保存在本机 IndexedDB，不经过任何服务器：

- 对话历史
- 上传的文件与图片
- API Key（仅保存在本机）
- 角色卡与群组

支持导出 / 导入对话归档（zip），方便迁移与备份。

![数据管理](docs/shot-data.png)

### 7. 按住说话与语音消息

手机端输入框默认「按住说话」模式：

- 按住录音，松手发送
- 上滑超过阈值进入取消态（红色光晕 + 「松手取消」）
- 底部升起正圆雾状光晕，伴随点阵声波，随音量实时变化
- 可点键盘图标切回打字模式

语音消息发送后：

- 用户气泡内显示播放按钮和点阵波形
- 下方显示语音转写文字
- 助手以文字回复

| 待机 | 按住 | 取消 |
| --- | --- | --- |
| ![待机](docs/shot-hold-idle.png) | ![按住](docs/shot-hold-press.png) | ![取消](docs/shot-hold-cancel.png) |

| 深色待机 | 深色按住 | 深色取消 |
| --- | --- | --- |
| ![深色待机](docs/shot-hold-idle-dark.png) | ![深色按住](docs/shot-hold-press-dark.png) | ![深色取消](docs/shot-hold-cancel-dark.png) |

![语音消息](docs/shot-voice-message.png)

### 8. ChatDS Enhancer

内置 13 个增强场景，每个场景有独立的中英双语提示词：

- 通用 / 代码 / 聊天 / 写作 / 角色扮演 / 翻译 / 学习
- 研究 / 总结 / 分析 / 创意 / 效率 / 虚拟约会

支持：

- 在「设置 → 个性化」开启 Enhancer
- 每个会话单独选择场景：会话标题下方显示当前增强类型
- 选择器为可搜索列表，每项带描述，支持按名称 / 描述 / 关键词搜索

![Enhancer 场景](docs/shot-personalize.png)

![Enhancer 选择器](docs/shot-enhancer.png)

![Enhancer 搜索](docs/shot-enhancer-search.png)


## 使用指南

### 首次启动

1. 安装 APK（或打开网页版）
2. 首次进入会看到开箱页，按提示填写 API Key
3. 也可以在「设置 → 服务商与 API」中配置任意 OpenAI 兼容接口
4. 填入 Key 后即可开始对话

### 输入与发送

- 手机端输入框默认「按住说话」模式：按住录音，松手发送，上滑取消
- 点击键盘图标切回打字模式
- 打字模式下，回车发送（Shift+Enter 换行）
- 支持粘贴图片与文件（拖拽或点回形针）

### 深度思考与联网搜索

输入框底部有两个胶囊开关：

- **深度思考**：开启后模型先思考再回答，回复中显示思考过程
- **联网搜索**：开启后模型可调用搜索工具获取实时信息

两个开关的状态会被记住，下次对话继续沿用。

### 会话管理

- 左侧边栏列出所有会话，支持搜索（按标题筛选）
- 点击会话切换，右上角「+」开启新对话
- 会话标题下方显示当前 Enhancer 增强类型

### Enhancer 使用

1. 「设置 → 个性化」开启 Enhancer 开关
2. 选择默认场景（13 个之一）
3. 进入任意会话，点击标题下方的 Enhancer 标签，可以为该会话单独选择场景
4. 选择器支持搜索：输入名称、描述或关键词（中英文都能搜）

### 9. ChatDS Turbo

ChatDS Turbo 与 Enhancer 同级：提示词里约定 `///chatds_ai_turbo:...///` 指令块，客户端解析并执行，指令块不出现在最终正文里。

- **压缩指令**：`repeat_100(hello)`、`echo_20(text)`、`loop_30(- item {i})`、`range(1,100)` 等由客户端展开，省 token
- **视觉/交互**：CSS 注入、CSS 区块 `cssbox(...)`、可交互 HTML `html(...)`（沙箱 iframe，支持完整 HTML 文档）、`svg(...)` / `svganim(...)`（可指定宽高、可作字符插入）、弹窗、横幅、toast、粒子、进度条、表格、步骤条、清单等
- **系统能力**：读取时间、位置、天气、目录与文件读写、摄像头、跨会话大记忆 `memory(...)`；高危能力每条指令先弹确认框，用户允许后才执行
- **跨会话大记忆**：`memory(days=7; depth=200)` 会弹窗征求同意，并可勾选允许共享的会话，返回聊天记录 JSON，按上下文预算自动截断
- **步数工具**：模型输出一个工具指令后客户端执行并把结果回传，`stop()` 可主动结束
- **设置**：`设置 → ChatDS Turbo` 卡片式开关与能力配置（按分类分组、每个能力有独立线框 SVG 图标），支持禁用某些指令、会话级开关（跟随全局/开启/关闭）
- **上下文管理**：默认 1M 上下文（`设置 → 上下文上限` 可改，含 32K~1M 预设），对话页顶栏圆环显示占比，点击查看已用 token、输入命中/未命中、输出、平均速度；支持本地压缩上下文
- 可与 Enhancer 同时开启，互不覆盖

### 角色卡

1. 在「设置 → 角色与群组」中创建角色
2. 填写角色名、人设、开场白
3. 多个角色可组成群组进行群聊
4. 支持复制导入码分享给他人

### 语音输入

- 需要麦克风权限
- Web 版需 HTTPS 或 localhost
- 录音上限 120 秒
- 语音识别结果会自动填入输入框（打字模式）或直接作为语音消息发送（按住说话模式）

### 更新

- 应用内「设置 → 关于 → 检查更新」会读取 `version.txt`
- 有新版本时显示更新日志与下载按钮
- 下载链接可通过 ghproxy 加速

### 导出与备份

- 「设置 → 数据管理 → 导出所有历史对话」生成 zip 归档
- 导入：数据管理里选择 zip 文件
- 归档包含所有会话、消息与附件

### 字体与主题

- 外观：跟随系统 / 浅色 / 深色
- 字体大小：6 档可调
- 界面字体：MiSans（子集化内嵌，约 1.4MB）
- Enhancer 品牌字样：Tourney 电竞斜体（SIL OFL）

## 下载

[![下载最新 APK](https://img.shields.io/badge/下载-最新版%20APK-2ea043?style=for-the-badge&logo=android&logoColor=white)](https://github.com/CetaCh/ChatDS/releases/latest)

- **Android**：[下载最新版 APK](https://github.com/CetaCh/ChatDS/releases/latest)（约 3.5 MB）
- **iOS**：在 Actions 里下载未签名 ipa，用爱思助手 / AltStore / Sideloadly 自签
- **网页版**：<https://cetach.github.io/ChatDS/>

### 版本信息

`version.txt` 记录当前版本号与下载链接，应用内的「检查更新」会读取它。


## 配置示例

### 接入 OpenAI

- 类型：OpenAI
- 基础地址：`https://api.openai.com`
- 模型：`gpt-4o-mini`、`gpt-4o`
- API Key：从 OpenAI 后台获取

### 接入 DeepSeek

- 类型：DeepSeek
- 基础地址：`https://api.deepseek.com`
- 模型：`deepseek-chat`、`deepseek-reasoner`
- API Key：从 DeepSeek 开放平台获取

### 接入硅基流动

- 类型：OpenAI 兼容
- 基础地址：`https://api.siliconflow.cn`
- 模型：按平台提供的模型名填写

### 接入 Ollama（本地）

- 类型：OpenAI 兼容
- 基础地址：`http://localhost:11434`
- 模型：本地已下载的模型

> 注意：Android 上访问 localhost 需设备与电脑同一局域网，用电脑 IP 代替。

### 接入 LM Studio（本地）

- 类型：OpenAI 兼容
- 基础地址：`http://localhost:1234`
- 模型：LM Studio 中加载的模型

## 开发者指南

### 目录说明

- `web/` 是 Web 前端源码，React + rspack
- `android/` 是 Android 外壳，`android/app` 为 Gradle 风格工程（实际用自定义构建脚本）
- `android/tools/` 放构建脚本与工具链
- `ios/` 为 iOS 工程与构建脚本

### 修改界面

1. 进入 `web/`
2. 修改 `src/components/` 下的组件
3. 运行 `pnpm build`
4. 产物 `dist/` 会同步到 Android assets

### 发布新版本

1. 修改 `rspack.config.ts` 里 `APP_VERSION_CODE` 与 `APP_VERSION`
2. 修改 `android/tools/build_std.js` 里默认版本
3. 运行构建，得到 APK
4. 上传 Release 资产
5. 更新 `version.txt` 的 `version:code`、`dl_link` 与 `update_log`

### 调试

- Android 上 WebView 可开启调试
- 状态栏日志：关于页里可以查看「状态栏调试日志」
- 导出对话归档用于分析

## 与其他客户端对比

| 能力 | ChatDS | 官方 Demo | 其他客户端 |
| --- | --- | --- | --- |
| 任意 OpenAI 兼容 API | 支持 | 仅 DeepSeek | 部分支持 |
| 官方内容审查 | 支持 | 支持 | 不完整 |
| 角色卡 | 支持 | 不支持 | 部分 |
| 语音消息 | 支持 | 不支持 | 部分 |
| 本地存储 | 支持 | 支持 | 部分 |
| 移动端 | Android / iOS | 仅 Web | 部分 |

## 使用场景

### 个人助手

把 ChatDS 当作日常 AI 助手：问答、写作、翻译、总结。

### 编程辅助

选择「代码」Enhancer 场景，配合任意模型的代码能力进行调试与重构。

### 角色扮演

创建或导入角色卡，与角色对话，或组建群组进行群聊。

### 学习与研究

选择「学习」「研究」场景，进行系统学习与资料整理。

### 效率工具

选择「效率」场景，快速拆解任务、制定计划。

## 常见问题补充

### 为什么流式输出变快了？

流式 Markdown 渲染改为真节流，去掉逐字浮现的模糊动画，文字直接清晰出现。

### 为什么文件名带 hash？

构建产物文件名带内容 hash，用于缓存控制。

### 怎么修改应用图标？

替换 `android/app/src/main/res/mipmap-*/ic_launcher.png` 与自适应前景位图。

### 为什么 APK 签名不一致？

使用同一签名才能覆盖安装，否则需卸载重装。

### 如何关闭增强提示词？

在「设置 → 个性化」关闭 Enhancer，或为单个会话选择「关闭」。

### Enhancer 提示词是多长的？

每个场景的提示词是完整的中英双语版本，用于约束输出质量与效率。
## 构建

### Android

需要 JDK 17 与 aapt2；工具链（android.jar / d8 / apksigner）放在 `android/tools/sdk/`。

```bash
cd android
node tools/build_std.js
```

输出为 `out/DS-FC.apk`。

### Web

```bash
cd web
pnpm install
pnpm build
```

构建产物在 `dist/`，包含 React + rspack 打包的整个 Web 应用。

### iOS

参见 `ios/README-构建说明.md`。

### 图标

图标资源存放于 `android/app/src/main/res/`：

- `mipmap-anydpi-v26/ic_launcher.xml`：自适应图标清单
- `drawable-*/ic_launcher_foreground.png`：带渐变的前景位图
- `drawable/ic_launcher_background.xml`：渐变背景


## 接口说明

### 对话接口

默认使用 DeepSeek 的 Anthropic 兼容接口（`/anthropic/v1/messages`），支持流式输出。

### 服务商配置

在「设置 → 服务商与 API」中可以为每种用途单独指定服务商：

| 用途 | 默认 | 说明 |
| --- | --- | --- |
| 对话 | DeepSeek | 主对话接口 |
| 语音识别 | DeepSeek 官方 | `/v1/tools/asr` |
| 语音合成 | DeepSeek 官方 | `/v1/tools/tts`，音色 stella / tide |
| 文件上传 | DeepSeek 官方 | Files API |

每个用途都可以单独配置：类型、基础地址、模型、API Key。

### OpenAI 兼容模式

当服务商类型选择「OpenAI」时：

- 对话调用 `/v1/chat/completions`
- 语音识别调用 `/v1/audio/transcriptions`
- 语音合成调用 `/v1/audio/speech`

这样就能对接任意 OpenAI 兼容接口。

### 请求原数据

「设置 → 请求原数据」可以：

- 以 JSON 覆盖请求体（merge 或 replace）
- 添加额外请求头
- 适合调试和对接非标准接口

## 技术实现

### 前端

- React 18 + Zustand 状态管理
- rspack 打包
- 设计令牌取自 DeepSeek 官方 demo
- 使用 CSS Modules，主题通过 `data-ds-dark-theme` 切换
- Markdown 渲染支持 GFM、代码高亮、KaTeX 公式、Mermaid 图表

### 存储

- IndexedDB 保存会话、消息、文件与角色卡
- 对话历史、附件统一由 db 模块管理
- 支持导入 / 导出 zip 归档

### Android 外壳

- WebView 加载内置 `assets/www/index.html`
- 原生桥 `DSFC_NATIVE` 提供：HTTP 请求、文件下载、保存文件、系统栏配色、触感反馈、版本信息、状态栏日志
- 适配刘海屏（insets）与输入法
- 自定义主题 `ChatDS.Light` / `ChatDS.Dark`

### 构建工具链

- `aapt2` 编译资源
- `javac` 编译 Java
- `d8` 转 dex
- `apksigner` 签名
- 版本号由 `DSFC_CODE`、版本名由 `DSFC_VERSION` 控制

### Web 版

- GitHub Pages 部署
- 官网首页、角色卡页、version.txt、group.txt 均在仓库根目录
- 通过相对路径读取

### iOS

- 提供 `ios/` 目录与构建脚本
- 在 GitHub Actions 里自动构建未签名 ipa

## 更新日志

版本更新记录在 `version.txt` 的 `update_log` 字段，应用内「更新日志」与更新弹窗都会展示。

最近版本 1.0.1-rc1 的主要内容：

1. ChatDS Turbo：130+ 能力（压缩指令、CSS 注入与 CSS 块、可交互 HTML、SVG、弹窗/横幅/粒子等）
2. 上下文管理：默认 1M 上下文可改、本地压缩、顶栏圆环占比与 token 明细
3. 跨会话大记忆：弹窗同意 + 可选会话，按时间范围/深度读取聊天记录 JSON
4. 行内工具标签可展开详情；stop() 指令；工具步数策略与截断
5. HTML 可交互区块（完整 HTML 文档）与 CSS 区块；静态/动态 SVG 可作字符插入
6. Apple 风格超椭圆弹窗与卡片毛玻璃
7. 运动健康改为「敬请期待」；定位/文件/目录等权限修正

先前版本 1.0.0-rc2 的主要内容：

1. 任意 OpenAI 兼容 API
2. 请求原数据精细操作
3. 官方内容审查 safety_check
4. 角色卡与群组
5. 界面本地化与主题
6. ChatDS Enhancer 13 场景 + 可搜索选择器
7. 按住说话与语音消息
8. 按住说话视觉细节（正圆雾状光晕、点阵声波）
9. 流式优化与图标渐变
10. 图标修正
11. MiSans 界面字体、Tourney 电竞品牌字

## 致谢

- DeepSeek 官方开源 chat-demo
- Tourney 字体项目（SIL OFL 1.1）
- MiSans 字体（小米，可商用）
- 所有开源社区的贡献者

## 常见问题

### 为什么我的 API Key 无效？

请检查：

1. API Key 是否为空或包含多余空格
2. 对应的服务商是否支持该 Key
3. 服务商地址是否正确（「设置 → 服务商与 API」）
4. 余额是否充足

### 为什么语音输入没有反应？

- 确认已授予麦克风权限
- Web 版需要 HTTPS 或 localhost 环境（浏览器安全上下文限制）
- 检查「设置 → 服务商与 API」中语音（ASR）与朗读（TTS）是否已配置
- 官方 TTS 音色只有 `stella`（海星）与 `tide`（暗潮）

### 为什么桌面图标和应用内不一样？

当前版本已统一：桌面图标使用自适应图标 + 带渐变前景位图，与应用内 logo 一致。

### 如何备份数据？

在「设置 → 数据管理」中导出所有历史对话，会生成一个 zip 归档。

### 如何切换语言？

「设置 → 应用 → 语言」中切换中文 / English，即时生效。

### 为什么构建出来的 APK 变大了？

界面字体 MiSans 已子集化内嵌（约 1.4 MB），保证在不支持系统字体的设备上也能一致显示。

## 隐私与安全

- 所有对话、文件、API Key 仅保存在本机
- 不上传任何第三方服务器
- 请求直接发往你配置的服务商地址
- 本地存储使用 IndexedDB，应用卸载后清除

### 数据删除

在「设置 → 数据管理」中可删除全部历史对话与文件。

### 第三方依赖

- DeepSeek 官方 chat-demo（MIT License）
- React / rspack
- Tourney 字体（SIL OFL 1.1）
- MiSans 字体（小米，可商用）

## 目录结构

```
.
├── index.html          # 官网首页（GitHub Pages）
├── cards.html          # 角色卡合集（搜索/筛选/详情）
├── cards.json          # 角色卡数据（女性向 100 + 男性向 100）
├── cardsver.txt        # 角色卡数据版本号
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

## 贡献

欢迎提交 issue 与 pull request。

## 路线图

- 更多 Enhancer 场景（目标 100+ 场景分组）
- 更多服务商的本地化接入
- 桌面端支持
- 更丰富的语音交互
- 主题与字体自定义

## 社区

- 问题反馈：GitHub Issues
- 交流群：见 `group.txt`
- 官网：<https://cetach.github.io/ChatDS/>

如果你觉得 ChatDS 有用，欢迎给仓库点一个 **Star** —— 这会让更多人发现它：

[![Star](https://img.shields.io/github/stars/CetaCh/ChatDS?style=social)](https://github.com/CetaCh/ChatDS)

## 更新说明

### 1.0.1-rc1 更新要点

**对话与上下文**

- 上下文管理：默认 1M 上下文（可在「设置 → 上下文上限」修改），对话顶栏圆环显示占比
- 点击圆环打开「用量」弹层：已用/上限、输入命中与未命中、输出、平均速度、DeepSeek 余额
- 本地非 AI 压缩上下文
- 行内工具标签点击展开详情（命令、参数、状态、输出）

**Turbo**

- ChatDS Turbo 新增 60 个能力（压缩、视觉、布局、交互、系统），共 130+
- 可交互 HTML 区块（支持完整 HTML 文档）、CSS 区块、静态/动态 SVG（可指定尺寸、可作字符插入）
- 跨会话大记忆 `memory(...)`：弹窗同意 + 可选会话 + 时间范围/深度
- `stop()` 指令；输出工具指令后立即截断等待下一步；用户未确认/拒绝不回传
- 新增 SVG 图标与动态图标

**界面**

- Apple 风格超椭圆弹窗（毛玻璃、胶囊按钮）
- 卡片高斯模糊适配；手势提示线透明并抬高底部内容

**修复**

- 定位权限主动申请；WebView 地理定位启用；坐标校验
- 修复工具结果重复回传/刷屏循环；修复 `pushBack` 缺失导致的崩溃

### 1.0.0-rc2 更新要点

**对话能力**

- 任意 OpenAI 兼容 API 接入
- 请求原数据可以覆盖请求体与请求头
- 官方内容审查 safety_check 支持

**界面**

- 浅色 / 深色主题
- 字体大小 6 档可调
- 设置页中英文全本地化
- 状态栏、导航栏全屏沉浸

**增强**

- 13 个 Enhancer 场景，每个场景独立提示词
- 会话级场景选择
- 可搜索的描述列表

**语音**

- 按住说话与松手发送
- 上滑取消
- 语音消息可点击播放并显示转写文字

**其他**

- 角色卡与群组
- 导出导入对话归档
- 本地存储与隐私保护

## 结语

ChatDS 的目标是：在移动端提供一个与官方 Demo 一致、但更灵活的 AI 对话客户端。你可以自由选择模型、自由定制请求、自由管理数据。希望它能成为你日常使用 AI 的好帮手。

## 许可

基于 DeepSeek 官方开源 chat-demo（MIT License）构建，由 CetaCh 修改并打包。

- 框架：DeepSeek chat-demo（MIT License）
- 修改与打包：CetaCh
- 许可证：MIT License
- 字体：Tourney（SIL OFL 1.1）、MiSans（小米，可商用）

本应用与各模型服务商、搜索服务商均无隶属关系，相关名称仅用于说明接口兼容性。

## 更多细节

### 主题令牌

界面使用 DeepSeek 官方 demo 的设计令牌，包含：

- 背景层：`bg-base`、`bg-layer-1`、`bg-layer-2`
- 文字：`label-primary`、`label-secondary`、`label-tertiary`、`label-caption`
- 边框：`border-l1`、`border-l2`
- 品牌色：`blue-450`、`blue-500`
- 交互：`interactive-bg-hover`、`interactive-bg-active`

深色主题通过 `[data-ds-dark-theme]` 切换。

### 存储结构

- `sessions`：会话对象（消息、元数据）
- `sessionSummaries`：会话摘要（侧边栏列表）
- `files`：附件原件（按 id 关联）
- `filesStaging` / `sessionsStaging`：导入暂存

### 设置项

- `chat-demo:api-key`：API Key
- `chat-demo:locale`：语言
- `chat-demo:theme`：主题
- `chat-demo:font-scale`：字号
- `chat-demo:enhance`：Enhancer 开关
- `chat-demo:enhance-scene`：默认场景
- `chat-demo:thinking`：深度思考
- `chat-demo:search`：联网搜索

### 快捷键

- 回车：发送
- Shift+Enter：换行
- Ctrl+Enter：桌面端发送
- Esc：取消编辑

### 无障碍

- 按钮带 aria-label
- 关键操作用 role 标注
- 支持减少动效偏好（prefers-reduced-motion）
