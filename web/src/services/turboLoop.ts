/**
 * ChatDS Turbo 步数策略：把模型输出的 Turbo 指令当成“客户端工具调用”。
 *
 * 流程（由 streamReply 驱动）：
 *   1. 流式读取模型回复，一旦出现完整的 ///chatds_ai_turbo:.../// 指令块
 *   2. 中断本轮生成（只停止本次流，不改状态为用户停止）
 *   3. 解析指令并执行工具（弹窗、CSS、天气、心率、文件等）
 *   4. 把「工具名 + 参数 + 执行结果」写进 toolSteps，连同结果文本回传给 AI
 *   5. 模型基于结果继续输出下一步，直到没有新指令或达到步数上限
 *
 * 普通文本（repeat/echo 等）不需要停顿：直接展开即可。
 */
import {
  TURBO_FEATURES,
  executeTurboBlocks,
  extractTurboBlocks,
  type TurboDirectiveBlock,
  type TurboEffect,
  type TurboFeatureId,
} from './turbo.js'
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
} from './turboSystem.js'
import { runTurboEffect, useTurboRuntime } from './turboRuntime.js'
import { useChatStore } from './chat/store.js'
import { logTool, logToolStart } from './debug/log.js'
import type { ToolStep } from './chat/types.js'

/** 一次工具执行的结果 */
export type ToolExecution = {
  /** 指令名（repeat_100 → repeat） */
  name: string
  /** 原始参数 */
  args: string
  /** 给 AI 和界面展示的结果文本 */
  result: string
  /** 是否成功 */
  ok: boolean
}

/** 指令别名：语法里常用的短名 → 实际能力 id */
const ALIASES: Record<string, TurboFeatureId> = {
  list: 'fileList',
  read: 'fileRead',
  write: 'fileWrite',
  images: 'imageList',
  image: 'imageRead',
  imageview: 'imageShow',
  time: 'timeNow',
  location: 'locationRead',
  camera: 'camera',
  device: 'deviceInfo',
  deviceinfo: 'deviceInfo',
  screen: 'screen',
  battery: 'battery',
}

/** 把指令名归一为能力 id：repeat_100 → repeat / cssvar → cssVar */
const toFeatureId = (name: string): TurboFeatureId | null => {
  const base = name.replace(/_\d+$/, '').toLowerCase()
  if (ALIASES[base]) return ALIASES[base]
  const camel = base.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
  return (
    TURBO_FEATURES.find((f) => f.id.toLowerCase() === base || f.id === camel)?.id ?? null
  ) as TurboFeatureId | null
}

/** 需要等待执行（涉及网络 / 权限确认 / 原生调用）的指令 */
const ASYNC_KINDS = new Set([
  'location',
  'weather',
  'list',
  'read',
  'write',
  'images',
  'image',
  'imageview',
  'camera',
  'memory',
  'deviceInfo',
])

const makeStep = (name: string, args: string, status: ToolStep['status'], result?: string): ToolStep => ({
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  name,
  args,
  status,
  result,
})

/** 读取会话的聊天记录 JSON（按时间范围、深度与用户勾选的会话筛选），返回给 AI */
const readAllSessionsJson = async (
  days: number,
  depth: number,
  confirm: (choices: { id: string; label: string }[], summary: string) => Promise<string[]>
): Promise<string> => {
  const state = useChatStore.getState()
  const since = days > 0 ? Date.now() - days * 24 * 60 * 60 * 1000 : 0
  const sessions = (state.sessions ?? [])
    .filter((s) => !since || (s.updatedAt ?? 0) >= since)
    .slice()
  sessions.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  const cached = state.sessionCache ?? {}
  const totalMessages = sessions.reduce((n, s) => n + ((cached[s.id]?.messages?.length ?? 0)), 0)
  const capped = Math.min(totalMessages, depth)
  // 弹窗里让用户勾选允许共享的会话
  const choices = sessions.map((s) => ({
    id: s.id,
    label: s.title || '未命名对话',
  }))
  const selected = await confirm(choices, `约 ${sessions.length} 个会话 / ${capped} 条消息`)
  const allowed = new Set(selected)
  const chosen = sessions.filter((s) => allowed.has(s.id))
  // 按 DeepSeek API 文档的换算比例：1 中文字符 ≈ 0.6 token，1 英文字符 ≈ 0.3 token
  const estimateTokens = (t: string) => {
    let cjk = 0
    let other = 0
    for (const ch of t) {
      if (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch)) cjk += 1
      else other += 1
    }
    return Math.ceil(cjk * 0.6 + other * 0.3)
  }
  const contextLimit = 1000000
  const tokenCap = Math.floor(contextLimit * 0.25) // 最多占上下文窗口的 1/4
  const payload: { id: string; title: string; updatedAt: number; messages: { role?: string; createdAt?: number; text: string }[] }[] = []
  let budget = tokenCap
  let truncated = false
  let included = 0
  for (const summary of chosen) {
    const sess = cached[summary.id] ?? state.sessions.find((x) => x.id === summary.id)
    const sess2 = sess as unknown as { messages?: { role?: string; blocks?: { type?: string; text?: string }[]; createdAt?: number }[] } | undefined
    const msgs = (sess2?.messages ?? []).map((m) => ({
      role: m.role,
      createdAt: m.createdAt,
      text: Array.isArray(m.blocks) ? m.blocks.map((b) => (b.type === 'text' ? b.text : '')).join('') : '',
    })).slice(-depth)
    const kept: typeof msgs = []
    for (const m of msgs) {
      const cost = estimateTokens(m.text) + 8
      if (cost > budget) {
        truncated = true
        break
      }
      budget -= cost
      kept.push(m)
    }
    if (kept.length === 0) {
      if (msgs.length > 0) truncated = true
      continue
    }
    included += kept.length
    payload.push({ id: summary.id, title: summary.title, updatedAt: summary.updatedAt, messages: kept })
  }
  const text = JSON.stringify(payload)
  return (
    (truncated
      ? `【已按上下文预算截断：返回约 ${included} 条消息，剩余内容未返回；可缩小时间范围或深度后重试】\n`
      : '') + text
  )
}

/**
 * 执行单个指令（同步指令直接执行并返回结果文本；异步指令等待完成）。
 * 返回 null 表示该指令不是步数策略需要停顿执行的（例如 repeat 展开，由渲染端处理）。
 */
export const executeDirective = async (
  name: string,
  args: string,
  options: { silent?: boolean } = {}
): Promise<ToolExecution | null> => {
  const id = toFeatureId(name)
  if (!id) return null

  // 异步工具：需要权限确认或网络结果，返回真实结果给 AI
  if (ASYNC_KINDS.has(name) || ASYNC_KINDS.has(id)) {
    switch (id) {
      case 'locationRead': {
        const { lat, lon } = await new Promise<{ lat: number; lon: number }>((resolve, reject) => {
          requestTurboPermission('location', '读取当前位置（经纬度）', async () => {
            try {
              resolve(await readLocation())
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了定位')))
        }).catch((e) => {
          throw e
        })
        return { name, args, result: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, ok: true }
      }
      case 'weather': {
        const text = await fetchWeather(args)
        return { name, args, result: text, ok: true }
      }
      case 'fileList': {
        const text = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('file', `读取目录：${args || '下载目录'}`, async () => {
            try {
              resolve(await listDirectory(args))
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了读取目录')))
        })
        return { name, args, result: text, ok: true }
      }
      case 'fileRead': {
        const text = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('file', `读取文件：${args}`, async () => {
            try {
              let out = await readFile(args)
              // 原生端对二进制文件会返回 data:image/...;base64,... 形式的 data URL，
              // 这种内容不适合直接塞给模型；只回传类型与大小，让 AI 知情并引导用户用更合适的方式。
              if (/^data:([^;]+);base64,/.test(out)) {
                const mime = /^data:([^;]+);base64,/.exec(out)?.[1] ?? 'application/octet-stream'
                const bytes = Math.floor((out.length - out.indexOf(',') - 1) * 3 / 4)
                out = `[二进制文件：${mime}，约 ${bytes} 字节；无法作为文本读取]`
              }
              resolve(out)
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了读取文件')))
        })
        return { name, args, result: text, ok: true }
      }
      case 'fileWrite': {
        const [path, ...rest] = args.split(';')
        const text = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('file', `写入文件：${path.trim()}`, async () => {
            try {
              resolve(await writeFile(path.trim(), rest.join(';').trim()))
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了写入文件')))
        })
        return { name, args, result: text, ok: true }
      }
      case 'camera': {
        const path = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('camera', '调用摄像头拍照', async () => {
            try {
              resolve(await takeCameraPhoto())
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了摄像头')))
        })
        return { name, args, result: path, ok: true }
      }
      case 'imageList': {
        const text = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('file', `列出图片：${args || '下载目录'}`, async () => {
            try {
              const raw = await listDirectory(args)
              // 只留图片文件，避免把整个目录（含非图片）都回传给模型
              const items = JSON.parse(raw) as { name: string; dir: boolean; size: number }[]
              const images = items.filter((f) => !f.dir && /\.(png|jpe?g|gif|webp|bmp|svg|avif|heic)$/i.test(f.name))
              resolve(JSON.stringify(images.map((f) => ({ name: f.name, size: f.size }))))
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了读取目录')))
        })
        return { name, args, result: text, ok: true }
      }
      case 'imageRead': {
        const text = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('file', `读取图片信息：${args}`, async () => {
            try {
              const raw = await readFile(args)
              if (/^data:([^;]+);base64,/.test(raw)) {
                const mime = /^data:([^;]+);base64,/.exec(raw)?.[1] ?? 'image/*'
                const b64 = raw.slice(raw.indexOf(',') + 1)
                const bytes = Math.floor(b64.length * 3 / 4)
                resolve(JSON.stringify({ path: args, mime, bytes }))
              } else {
                resolve('不是图片文件，或无法读取为图片')
              }
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了读取图片')))
        })
        return { name, args, result: text, ok: true }
      }
      case 'imageShow': {
        const text = await new Promise<string>((resolve, reject) => {
          requestTurboPermission('file', `显示图片：${args}`, async () => {
            try {
              const dataUrl = await readFile(args)
              if (/^data:image\//.test(dataUrl)) {
                if (!options.silent) {
                  useTurboRuntime.setState({
                    dialog: {
                      id: Date.now(),
                      title: '图片',
                      html: '<img src="' + dataUrl.replace(/"/g, '&quot;') + '" style="max-width:100%;height:auto;border-radius:12px" />',
                    },
                  })
                }
                resolve('已显示图片')
              } else {
                resolve('无法显示：不是图片文件')
              }
            } catch (e) {
              reject(e)
            }
          }, () => reject(new Error('用户拒绝了显示图片')))
        })
        return { name, args, result: text, ok: true }
      }
      case 'memory': {
        // 跨会话大记忆：弹窗同意（可选会话）后返回聊天记录 JSON（可能消耗较多 token）
        const rangeMatch = /(?:range|days)\s*=\s*(\d+)/i.exec(args)
        const depthMatch = /depth\s*=\s*(\d+)/i.exec(args)
        const days = rangeMatch ? Math.max(0, Number(rangeMatch[1])) : 7
        const depth = depthMatch ? Math.max(1, Math.min(2000, Number(depthMatch[1]))) : 200
        const result = await readAllSessionsJson(days, depth, (choices, summary) =>
          new Promise<string[]>((resolve, reject) => {
            requestTurboPermission(
              'file',
              `读取已选会话的聊天记录（约 ${summary}，可能消耗较多 token）`,
              (selected) => resolve(selected ?? choices.map((c) => c.id)),
              () => reject(new Error('用户拒绝了读取历史记录')),
              choices
            )
          })
        )
        return { name, args, result, ok: true }
      }
      case 'deviceInfo': {
        // 设备控制信息：电量/分辨率/系统/CPU/GPU/内存，不弹窗直接读取
        const { readDeviceInfo, formatDeviceInfo } = await import('./deviceControl.js')
        return { name, args, result: formatDeviceInfo(readDeviceInfo()), ok: true }
      }
      default:
        break
    }
  }

  // 同步工具（界面效果）
  const block: TurboDirectiveBlock = { raw: '', directives: [{ name, args }] }
  const { effects, textReplacement } = executeTurboBlocks([block])
  if (id === 'timeNow') {
    return { name, args, result: readCurrentTime(), ok: true }
  }
  if (effects.length > 0) {
    for (const effect of effects) {
      // 由步数循环负责执行，调用方会传入 sessionId
      void effect
    }
    return { name, args, result: '已执行', ok: true, effects, textReplacement } as ToolExecution & {
      effects: TurboEffect[]
      textReplacement: string
    }
  }
  if (textReplacement) {
    // repeat/echo 等文本展开：直接返回展开文本，不需要停顿
    return { name, args, result: textReplacement, ok: true }
  }
  return null
}

export type TurboStepResult = {
  /** 需要执行的界面效果（按顺序） */
  effects: TurboEffect[]
  /** 需要回传给 AI 的工具结果文本 */
  toolFeedback: string
  /** 记录到消息里的工具步骤 */
  steps: ToolStep[]
}

/**
 * 执行一个指令块里的全部指令：同步文本类直接展开，界面/系统类作为工具执行并生成回传文本。
 * 返回需要执行的 effects、给 AI 的结果文本、以及界面展示用的步骤。
 */
export const performTurboStep = async (
  sessionId: string,
  directives: { name: string; args: string }[],
  options: { silent?: boolean } = {}
): Promise<TurboStepResult> => {
  const effects: TurboEffect[] = []
  const feedback: string[] = []
  const steps: ToolStep[] = []

  for (const { name, args } of directives) {
    const startedAt = Date.now()
    logToolStart(name, args)
    try {
      const block: TurboDirectiveBlock = { raw: '', directives: [{ name, args }] }
      const { effects: effs, textReplacement } = executeTurboBlocks([block])
      const id = toFeatureId(name)
      // 文本展开类（repeat/echo/...）：不产生工具结果，直接算作正文
      if (textReplacement) {
        continue
      }
      if (id === 'timeNow') {
        const result = readCurrentTime()
        feedback.push(`${name} → ${result}`)
        steps.push(makeStep(name, args, 'done', result))
        logTool(name, args, result, true, Date.now() - startedAt)
        continue
      }
      if (id === 'stop') {
        // AI 主动结束本次输出：不再回传工具结果、不再续写；不生成工具步骤卡片，界面不弹任何提示
        logTool(name, args, '已结束（不显示）', true, Date.now() - startedAt)
        return {
          effects,
          toolFeedback: '',
          steps,
          stopped: true,
        }
      }
      // 系统类（位置/天气/文件/心率/摄像头）：需要真实结果回传给 AI；
      // 必须在界面类之前处理，否则会被当成交互效果只返回“已执行”
      if (ASYNC_KINDS.has(name) || (id && ASYNC_KINDS.has(id))) {
        const res = await executeDirective(name, args, options)
        if (res) {
          steps.push(makeStep(name, args, 'done', res.result))
          feedback.push(`${name} → ${res.result}`)
          logTool(name, args, res.result, res.ok, Date.now() - startedAt)
        } else {
          steps.push(makeStep(name, args, 'done', '已处理'))
          logTool(name, args, '已处理', true, Date.now() - startedAt)
        }
        continue
      }
      // 界面类（弹窗/CSS/toast 等）：记录执行并执行效果
      if (effs.length > 0) {
        steps.push(makeStep(name, args, 'done', '已执行'))
        for (const e of effs) {
          effects.push(e)
          // 调试工具测试（silent）：只执行效果、不回传到界面，避免弹窗/横幅一起冒出来
          if (!options.silent) runTurboEffect(sessionId, e)
        }
        feedback.push(`${name} → 已执行`)
        logTool(name, args, '已执行（界面效果）', true, Date.now() - startedAt)
        continue
      }
      // 其他工具
      const res = await executeDirective(name, args, options)
      if (res) {
        steps.push(makeStep(name, args, 'done', res.result))
        feedback.push(`${name} → ${res.result}`)
        logTool(name, args, res.result, res.ok, Date.now() - startedAt)
      } else {
        steps.push(makeStep(name, args, 'done', '已处理'))
        logTool(name, args, '已处理', true, Date.now() - startedAt)
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      steps.push(makeStep(name, args, 'error', msg))
      logTool(name, args, msg, false, Date.now() - startedAt)
      if (msg.includes('用户拒绝')) {
        // 用户未确认/拒绝：不把结果回传给 AI，也不继续下一步
        return {
          effects,
          toolFeedback: '',
          steps,
          stopped: true,
        }
      }
      feedback.push(`${name} → 失败：${msg}`)
    }
  }

  return {
    effects,
    toolFeedback: feedback.join('\n'),
    steps,
  }
}

/** 从累积文本里找出第一个完整的指令块，用于流式过程中判断是否要中断 */
export const findCompleteTurboBlock = (
  text: string
): { raw: string; directives: { name: string; args: string }[] } | null => {
  const { blocks } = extractTurboBlocks(text)
  if (blocks.length === 0) return null
  // 认为只有以 /// 结尾的块才是完整的（extractTurboBlocks 的正则已要求）
  return blocks[0]
}

/** 该指令是否需要“停下来执行并回传结果”（工具类）；界面类效果（css/toast/html 等）不需要暂停 */
export const isStepToolDirective = (name: string): boolean => {
  const id = toFeatureId(name)
  if (id === 'timeNow' || id === 'stop') return true
  if (ASYNC_KINDS.has(name) || (id && ASYNC_KINDS.has(id))) return true
  // 文本展开类指令不暂停
  return false
}

/** 提取文本中第一个需要暂停的完整工具指令块 */
export const findPausableTurboBlock = (
  text: string
): { raw: string; directives: { name: string; args: string }[] } | null => {
  const { blocks } = extractTurboBlocks(text)
  for (const block of blocks) {
    if (block.directives.some((d) => isStepToolDirective(d.name))) return block
  }
  return null
}

export const TURBO_STEP_LIMIT = 6
