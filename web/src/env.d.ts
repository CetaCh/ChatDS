declare module '*.module.css' {
  const classes: Record<string, string>
  export default classes
}

declare module '*.css' {}

/** 公开 API 的地址，见 rspack.config.ts 的 createConfig */
declare const __API_ORIGIN__: string

/** 构建期标记：true 表示打包出的页面是只有聊天的网页版（App 独占功能隐藏） */
declare const __WEB_ONLY__: boolean

/** 构建期标记：true 表示内部测试版（Snapshot），WeUI 等未公开功能只在该构建启用 */
declare const __INTERNAL_BUILD__: boolean

/** Prism 语言包通过副作用注册到全局 Prism */
declare module 'prismjs/components/*' {}

/** KaTeX 化学公式扩展通过副作用注册到 KaTeX */
declare module 'katex/contrib/mhchem' {}
