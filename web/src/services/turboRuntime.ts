/**
 * ChatDS Turbo 运行时：把解析出的效果真正应用到界面上。
 *
 * - 指令块在正文渲染前被去掉（见 services/turbo.ts 的 parseTurboResponse）
 * - CSS 注入到 <style data-turbo-session="...">，只在该对话容器内生效，切换对话会自动替换
 * - toast / dialog / banner / confetti 等走轻量的事件通道，由 TurboOverlay 组件展示
 */
import { create } from 'zustand'
import type { TurboEffect } from './turbo.js'
import { haptic } from './haptics.js'
import { readDeviceInfo, formatDeviceInfo, vibrateDevice } from './deviceControl.js'
import {
  fetchWeather,
  listDirectory,
  readCurrentTime,
  readFile,
  readHeartRate,
  readLocation,
  requestTurboPermission,
  takeCameraPhoto,
  writeFile,
  setTurboSystemResult,
} from './turboSystem.js'

export type TurboDialog = {
  id: number
  title: string
  body?: string
  /** 可交互 HTML（沙箱 iframe 渲染） */
  html?: string
}

export type TurboBanner = {
  id: number
  text: string
}

export type TurboCardItem =
  | { kind: 'badge'; text: string }
  | { kind: 'callout'; text: string }
  | { kind: 'highlight'; text: string }
  | { kind: 'title'; text: string }
  | { kind: 'caption'; text: string }
  | { kind: 'note'; text: string }
  | { kind: 'alert'; text: string }
  | { kind: 'confirm'; text: string }
  | { kind: 'steps'; items: string[] }
  | { kind: 'checklist'; items: string[] }
  | { kind: 'table'; rows: string[][] }
  | { kind: 'tabs'; tabs: { label: string; content: string }[] }
  | { kind: 'key'; text: string }
  | { kind: 'shortcut'; text: string }
  | { kind: 'slider'; value: number }
  | { kind: 'select'; options: string[] }
  | { kind: 'radio'; options: string[] }
  | { kind: 'checkbox'; options: string[] }
  | { kind: 'input'; placeholder: string }
  | { kind: 'toggle'; on: boolean }
  | { kind: 'timer'; seconds: number }
  | { kind: 'counter'; start: number }
  | { kind: 'rating'; max: number }
  | { kind: 'gauge'; value: number }
  | { kind: 'spinner' }
  | { kind: 'button'; label: string; url: string }
  | { kind: 'battery' }

type TurboRuntimeState = {
  /** 每个对话当前注入的 CSS */
  sessionCss: Record<string, string>
  /** 当前显示的弹窗 */
  dialog: TurboDialog | null
  /** 顶部横幅 */
  banner: TurboBanner | null
  /** 当前对话 CSS 里的自定义变量 */
  variables: Record<string, string>
  /** 粒子效果：触发计数（变化时播放一次） */
  particleTick: number
  /** 粒子样式（star/dot 等） */
  particleKind: string
  /** 内容卡片（徽标、提示、步骤、表格等） */
  card: { id: number; items: TurboCardItem[] } | null
}

export const useTurboRuntime = create<TurboRuntimeState>(() => ({
  sessionCss: {},
  dialog: null,
  banner: null,
  variables: {},
  particleTick: 0,
  particleKind: 'star',
  card: null,
}))

let seq = 0

/**
 * 给指定对话注入 CSS；同一对话重复注入会替换上一次的样式。
 * 样式放一个全局 <style> 里、用 data-turbo-scope 限定范围，避免影响其他对话。
 */
/** 把 CSS 作用域化到当前对话容器，避免 body/html/* 这类全局选择器影响整个应用 */
export const scopeTurboCss = (sessionId: string, css: string): string => {
  const scope = `[data-turbo-session="${sessionId}"]`
  let out = ''
  let i = 0
  const n = css.length
  let buf = ''
  const flush = () => {
    const rule = buf.trim()
    buf = ''
    if (!rule) return
    // @ 开头的规则：@keyframes/@font-face/@media 等，@media 内部递归处理
    if (rule.startsWith('@')) {
      const m = /^@media[^{]*\{([\s\S]*)\}\s*$/i.exec(rule)
      if (m) {
        out += rule.slice(0, rule.length - m[1].length).trim() + scopeTurboCss(sessionId, m[1]) + '}'
      } else {
        out += rule
      }
      return
    }
    // 普通规则：选择器列表里的每个选择器加作用域前缀
    const brace = rule.indexOf('{')
    if (brace < 0) return
    const selector = rule.slice(0, brace).trim()
    const body = rule.slice(brace)
    const scoped = selector
      .split(',')
      .map((sel) => {
        const t = sel.trim()
        if (!t) return t
        // body / html 映射为对话容器，保持“插入对话”的范围
        const normalized = t.replace(/^(html|body)(\s|$)/i, '$1 $2').trim()
        if (/^(html|body|:root)$/i.test(normalized)) return scope
        return `${scope} ${t}`
      })
      .join(', ')
    out += `${scoped}${body}`
  }
  for (; i < n; i++) {
    const ch = css[i]
    buf += ch
    if (ch === '}') flush()
  }
  flush()
  return out
}

/** CSS 持久化：按会话存 localStorage，重启/刷新后恢复 */
const CSS_STORE_KEY = 'chat-demo:turbo-css'
const readStoredCss = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(CSS_STORE_KEY)
    const data = raw ? JSON.parse(raw) : null
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}
const persistCss = (map: Record<string, string>) => {
  try {
    localStorage.setItem(CSS_STORE_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

/** 刷新/启动时恢复已保存的会话 CSS */
export const restoreTurboCss = () => {
  if (typeof document === 'undefined') return
  const saved = readStoredCss()
  const sessions = Object.keys(saved)
  if (sessions.length === 0) return
  useTurboRuntime.setState({ sessionCss: saved })
  for (const sid of sessions) {
    const css = saved[sid]
    if (!css) continue
    const id = `turbo-css-${sid}`
    let el = document.getElementById(id) as HTMLStyleElement | null
    if (!el) {
      el = document.createElement('style')
      el.id = id
      el.setAttribute('data-turbo-scope', sid)
      document.head.appendChild(el)
    }
    el.textContent = scopeTurboCss(sid, css)
  }
}

export const injectTurboCss = (sessionId: string, css: string) => {
  if (typeof document === 'undefined') return
  const id = `turbo-css-${sessionId}`
  let el = document.getElementById(id) as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = id
    el.setAttribute('data-turbo-scope', sessionId)
    document.head.appendChild(el)
  }
  // 追加合并同会话的旧样式，再作用域化写入 <style>，并持久化到 localStorage
  const state = useTurboRuntime.getState()
  const merged = (state.sessionCss[sessionId] ? state.sessionCss[sessionId] + '\n' : '') + css
  el.textContent = scopeTurboCss(sessionId, merged)
  const next = { ...state.sessionCss, [sessionId]: merged }
  useTurboRuntime.setState({ sessionCss: next })
  persistCss(next)
}

/** 移除某个对话注入的 CSS（关闭 Turbo 或删除对话时调用） */
export const clearTurboCss = (sessionId: string) => {
  const el = typeof document !== 'undefined' ? document.getElementById(`turbo-css-${sessionId}`) : null
  el?.remove()
  useTurboRuntime.setState((state) => {
    const next = { ...state.sessionCss }
    delete next[sessionId]
    persistCss(next)
    return { sessionCss: next }
  })
}

/** 清空所有对话的 Turbo CSS */
export const clearAllTurboCss = () => {
  if (typeof document !== 'undefined') {
    document.querySelectorAll('style[data-turbo-scope]').forEach((el) => el.remove())
  }
  useTurboRuntime.setState({ sessionCss: {} })
  persistCss({})
}

/** 执行一条效果（由消息渲染时触发） */
export const runTurboEffect = (sessionId: string, effect: TurboEffect) => {
  switch (effect.type) {
    case 'css':
      injectTurboCss(sessionId, effect.css)
      break
    case 'dialog':
      seq += 1
      useTurboRuntime.setState({
        dialog: { id: seq, title: effect.title, body: effect.body },
      })
      break
    case 'htmlDialog':
      seq += 1
      useTurboRuntime.setState({
        dialog: { id: seq, title: '可交互', html: effect.html },
      })
      break
    case 'toast':
      showTurboToast(effect.text)
      break
    case 'banner':
      useTurboRuntime.setState({ banner: { id: ++seq, text: effect.text } })
      break
    case 'time':
      showTurboToast('当前时间：' + readCurrentTime())
      break
    case 'location':
      requestTurboPermission(
        'location',
        '读取当前位置（经纬度）',
        async () => {
          const { lat, lon } = await readLocation()
          showTurboToast(`当前位置：${lat.toFixed(5)}, ${lon.toFixed(5)}`)
        },
        () => showTurboToast('已拒绝定位')
      )
      break
    case 'weather':
      void fetchWeather(effect.place)
        .then((text) => showTurboToast(text))
        .catch((error) => {
          showTurboToast('天气查询失败：' + (error instanceof Error ? error.message : String(error)))
        })
      break
    case 'fileList':
      requestTurboPermission(
        'file',
        `读取目录：${effect.dir || '下载目录'}`,
        async () => {
          const text = await listDirectory(effect.dir)
          showTurboToast('目录内容：' + text)
        },
        () => showTurboToast('已拒绝读取目录')
      )
      break
    case 'fileRead':
      requestTurboPermission(
        'file',
        `读取文件：${effect.path}`,
        async () => {
          const text = await readFile(effect.path)
          setTurboSystemResult(text)
        },
        () => showTurboToast('已拒绝读取文件')
      )
      break
    case 'fileWrite':
      requestTurboPermission(
        'file',
        `写入文件：${effect.path}`,
        async () => {
          await writeFile(effect.path, effect.text)
          showTurboToast('已写入：' + effect.path)
        },
        () => showTurboToast('已拒绝写入文件')
      )
      break
    case 'camera':
      requestTurboPermission(
        'camera',
        '调用摄像头拍照',
        async () => {
          const result = await takeCameraPhoto()
          setTurboSystemResult(result)
        },
        () => showTurboToast('已拒绝摄像头')
      )
      break
    case 'imageList':
      requestTurboPermission(
        'file',
        `列出图片：${effect.dir || '下载目录'}`,
        async () => {
          const raw = await listDirectory(effect.dir)
          try {
            const items = JSON.parse(raw) as { name: string; dir: boolean; size: number }[]
            const names = items
              .filter((f) => !f.dir && /\.(png|jpe?g|gif|webp|bmp|svg|avif|heic)$/i.test(f.name))
              .map((f) => f.name)
            setTurboSystemResult(names.length ? names.join('\n') : '该目录没有图片')
          } catch {
            setTurboSystemResult(raw)
          }
        },
        () => showTurboToast('已拒绝读取目录')
      )
      break
    case 'imageRead':
      requestTurboPermission(
        'file',
        `读取图片：${effect.path}`,
        async () => {
          const raw = await readFile(effect.path)
          setTurboSystemResult(/^data:/.test(raw) ? '已读取图片（二进制内容不在这里展示）' : raw)
        },
        () => showTurboToast('已拒绝读取图片')
      )
      break
    case 'imageShow':
      requestTurboPermission(
        'file',
        `显示图片：${effect.path}`,
        async () => {
          const dataUrl = await readFile(effect.path)
          if (/^data:image\//.test(dataUrl)) {
            useTurboRuntime.setState({
              dialog: {
                id: Date.now(),
                title: '图片',
                html: '<img src="' + dataUrl.replace(/"/g, '&quot;') + '" style="max-width:100%;height:auto;border-radius:12px" />',
              },
            })
          } else {
            showTurboToast('不是图片文件')
          }
        },
        () => showTurboToast('已拒绝显示图片')
      )
      break
    case 'heartRate':
      requestTurboPermission(
        'bluetooth',
        '通过蓝牙连接心率带/手环读取实时心率',
        async () => {
          const bpm = await readHeartRate()
          showTurboToast('当前心率：' + bpm + ' bpm')
        },
        () => showTurboToast('已拒绝读取心率')
      )
      break
    case 'vibrate':
      // 无弹窗：原生震动优先，网页回退 navigator.vibrate
      vibrateDevice(effect.ms || 200)
      break
    case 'screen': {
      const info = readDeviceInfo()
      showTurboToast(`屏幕：${info.screenWidth ?? '?'}×${info.screenHeight ?? '?'}`)
      break
    }
    case 'deviceInfo':
      showTurboToast(formatDeviceInfo(readDeviceInfo()))
      break
    case 'immersiveSet': {
      // 沉浸卡片：AI 修改角色状态字段（异步导入避免与 store 的循环依赖）
      void import('./chat/store.js').then((m) => {
        for (const f of effect.fields) m.setImmersiveField(sessionId, f.label, f.value)
      })
      break
    }
    case 'story': {
      void import('./chat/store.js').then((m) => {
        if (effect.scene) m.setStoryScene(sessionId, effect.scene)
        if (effect.choices?.length) {
          m.setStoryChoices(
            sessionId,
            effect.choices.map((text, i) => ({ id: 'c' + i + '-' + Date.now().toString(36), text, source: 'ai' as const }))
          )
        }
      })
      break
    }
    case 'particle':
      useTurboRuntime.setState((st) => ({
        particleTick: st.particleTick + 1,
        particleKind: effect.kind || 'star',
      }))
      break
    case 'badge':
    case 'callout':
    case 'highlight':
    case 'title':
    case 'caption':
    case 'note':
    case 'alert':
    case 'confirm':
    case 'steps':
    case 'checklist':
    case 'table':
    case 'tabs':
    case 'key':
    case 'shortcut':
      useTurboRuntime.setState((st) => ({
        card: { id: st.particleTick + Date.now(), items: [effect as TurboCardItem] },
      }))
      break
    case 'slider':
    case 'select':
    case 'radio':
    case 'checkbox':
    case 'input':
    case 'toggle':
    case 'timer':
    case 'counter':
    case 'rating':
    case 'gauge':
    case 'spinner':
    case 'button':
    case 'battery':
      useTurboRuntime.setState((st) => ({
        card: { id: st.particleTick + Date.now(), items: [effect as unknown as TurboCardItem] },
      }))
      break
    case 'cssTheme':
      injectTurboCss(sessionId, `:root{color-scheme:${effect.value === 'dark' ? 'dark' : 'light'}}`)
      break
    case 'cssFont':
      injectTurboCss(sessionId, `[data-turbo-session]{font-family:${effect.value || 'inherit'}}`)
      break
    case 'cssAnimation':
      injectTurboCss(sessionId, `[data-turbo-session] *{animation:${effect.value || 'none'}}`)
      break
    case 'cssLayout':
      injectTurboCss(sessionId, `[data-turbo-session]{${effect.value || ''}}`)
      break
    case 'cssHide':
      if (effect.selector) injectTurboCss(sessionId, `${effect.selector}{display:none !important}`)
      break
    case 'cssShow':
      if (effect.selector) injectTurboCss(sessionId, `${effect.selector}{display:block !important}`)
      break
    case 'cssScroll':
      injectTurboCss(sessionId, `[data-turbo-session] *{scrollbar-width:${effect.value || 'thin'}}`)
      break
    case 'cssHighlight':
      injectTurboCss(sessionId, `[data-turbo-session] ::selection{background:${effect.value || '#6f9bff'}}`)
      break
    case 'cssPrint':
      injectTurboCss(sessionId, `@media print{[data-turbo-session] *{color:#000 !important;background:#fff !important}}`)
      break
    case 'cssMark':
      injectTurboCss(sessionId, `[data-turbo-session] mark{background:${effect.value || '#ff0'}}`)
      break
    case 'cssGlow':
      injectTurboCss(sessionId, `[data-turbo-session] *{text-shadow:0 0 12px ${effect.value || '#6f9bff'}}`)
      break
    case 'cssCard':
      injectTurboCss(sessionId, `[data-turbo-session] .ds-assistant-message-main-content{padding:12px;border-radius:12px;background:rgba(255,255,255,.04)}`)
      break
    case 'cssTable':
      injectTurboCss(sessionId, `[data-turbo-session] table{border-collapse:collapse}`)
      break
    case 'cssCode':
      injectTurboCss(sessionId, `[data-turbo-session] pre{font-size:12px}`)
      break
    default:
      break
  }
}

type TurboToastState = { id: number; text: string | null }
export const useTurboToast = create<TurboToastState>(() => ({ id: 0, text: null }))
let toastTimer = 0

export const showTurboToast = (text: string) => {
  window.clearTimeout(toastTimer)
  useTurboToast.setState((state) => ({ id: state.id + 1, text }))
  toastTimer = window.setTimeout(() => useTurboToast.setState({ text: null }), 3200)
}

export const closeTurboDialog = () => useTurboRuntime.setState({ dialog: null })
export const closeTurboBanner = () => useTurboRuntime.setState({ banner: null })
