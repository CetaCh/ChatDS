import { create } from 'zustand'
import { createId } from '../../utils/id.js'
import { ApiError, streamMessage } from '../api/client.js'
import { localModerationBlock } from '../api/moderation.js'
import type { ChatModel, CreateMessageRequest } from '../api/types.js'
import { extractFileIds, getFileErrorCode, isRetryableApiError } from '../api/errors.js'
import { cancelUpload, checkImageFileIds, describeUploadError, uploadAttachment, useUploads } from '../attachments.js'
import { useSettings } from '../settings.js'
import { getEnhancePrompt, type EnhanceScene } from '../enhance.js'
import { getTurboPrompt, extractTurboBlocks, type TurboFeatureId } from '../turbo.js'
import { isWebOnlyRuntime } from '../webPlatform.js'
import { findPausableTurboBlock, performTurboStep } from '../turboLoop.js'
import { cancelAllTurboPermissions } from '../turboSystem.js'
import { getAbortReason, throwIfAborted } from '../../utils/abort.js'
import { logApi, logTool } from '../debug/log.js'
import { clearTurboCss } from '../turboRuntime.js'
import { appendBranch, getVisibleMessages, normalizeSession, selectVersion } from './branches.js'
import * as db from './db.js'
import {
  clearAllDrafts,
  clearDraft,
  clearSentDraft,
  getDraft,
  prepareDraftMessage,
  setDraftText,
} from './drafts.js'
import { createLatestReminder } from './latestReminder.js'
import {
  applyEvent,
  canContinueReply,
  getContextRounds,
  getReplyText,
  settleReply,
  toRequestMessages,
} from './reply.js'
import {
  toSessionSummary,
  type AssistantMessage,
  type FileAttachment,
  type ImmersiveField,
  type Message,
  type Session,
  type SessionSummary,
  type StoryChoice,
  type UserMessage,
} from './types.js'

/** deepseek-flash 同时支持深度思考与图片输入 */
const MODEL: ChatModel = 'deepseek-flash'
/** 所有生成请求统一携带的助手身份说明 */
const SYSTEM_PROMPT = '该助手为DeepSeek，由深度求索公司创造。'

// 角色扮演：会话绑定了角色/群组时用它的人设替代默认系统提示
import { roleContext, takePendingRole, setSessionRole } from '../roleplay/session.js'
import { parseGroupReply, expandGroupReply } from '../roleplay/groupReply.js'
import { parseSegments, joinSegments } from './segments.js'
/** 保留最近打开的详情；当前会话、生成中及尚未成功保存的会话不淘汰。 */
const SESSION_CACHE_LIMIT = 5
/** 官方内容安全参数（safety_check）：按设置里的内容审查强度取 low/high，关闭则不传 */
const safetyCheckOf = (): { level: 'low' | 'high' } | undefined => {
  const s = useSettings.getState()
  if (!s.moderationEnabled) return undefined
  switch (s.moderationLevel) {
    case 'off':
      return undefined
    case 'strict':
      return { level: 'high' }
    case 'custom':
      return { level: 'high' }
    default:
      // 宽松 / 标准 → 官方默认检查（low）
      return { level: 'low' }
  }
}
/** 服务端判定 file_id 失效后，重新补传并重发的最多次数（不含首次请求） */
const FILE_RETRY_LIMIT = 2
/** 退避基数，第 n 次重试等待 2^n 倍；连续失败达到上限就放弃，把原始报错展示出来 */
const FILE_RETRY_BASE_DELAY = 1000

/** 阅读链接始终开启，智能搜索开关控制是否另行声明搜索工具（含边想边搜）。 */
const serverTools = (search: boolean): CreateMessageRequest['tools'] => {
  const tools: CreateMessageRequest['tools'] = [
    { type: 'deepseek_read_url', name: 'deepseek_read_url' },
  ]
  if (search) {
    tools.push({ type: 'deepseek_web_search', name: 'deepseek_web_search' })
  }
  return tools
}

/** 允许自动补标题的请求；手动重命名后取消本轮标题写入，包含主动清空标题的情况。 */
const titleRequests = new Set<AbortController>()

type ChatState = {
  ready: boolean
  initError: boolean
  /** 历史导入或全部删除期间锁定交互，提交成功前仍展示原有记录。 */
  importingHistory: boolean
  /** 仅列表元数据，按 updatedAt 降序；流式消息更新不会改变此数组。 */
  sessions: SessionSummary[]
  sessionCache: Record<string, Session>
  sessionLoadErrors: Record<string, boolean>
  sessionSaveErrors: Record<string, boolean>
  /** null 表示新对话（欢迎页） */
  activeId: string | null
  /** 正在生成回复的会话 */
  streaming: Record<string, AbortController>
}

export const useChatStore = create<ChatState>(() => ({
  ready: false,
  initError: false,
  importingHistory: false,
  sessions: [],
  sessionCache: {},
  sessionLoadErrors: {},
  sessionSaveErrors: {},
  activeId: null,
  streaming: {},
}))

const { getState: get, setState: set } = useChatStore

const sortSessions = (sessions: SessionSummary[]) =>
  [...sessions].sort((a, b) => b.updatedAt - a.updatedAt)

const getSession = (id: string) => {
  const cache = get().sessionCache
  return Object.hasOwn(cache, id) ? cache[id] : undefined
}

const getStreamController = (id: string) => {
  const streams = get().streaming
  return Object.hasOwn(streams, id) ? streams[id] : undefined
}

const sameSummary = (a: SessionSummary, b: SessionSummary) =>
  a.title === b.title && a.createdAt === b.createdAt && a.updatedAt === b.updatedAt

const sessionAccess = new Map<string, number>()
const unsavedSessions = new Set<string>()
/** 保存失败时保留原件，重试成功后才释放。 */
const pendingFiles = new Map<string, db.StoredFile[]>()
const deletingSessions = new Set<string>()
const deletionTasks = new Set<Promise<boolean>>()
const streamFlushes = new Map<string, () => void>()
let accessSequence = 0
let historyEpoch = 0
let initTask: Promise<void> | undefined
const sessionLoads = new Map<string, { promise: Promise<void> }>()

const touchSession = (id: string) => sessionAccess.set(id, ++accessSequence)

const trimSessionCache = () => {
  const state = get()
  const ids = Object.keys(state.sessionCache)
  if (ids.length <= SESSION_CACHE_LIMIT) {
    return
  }
  const removable = ids
    .filter(
      (id) =>
        id !== state.activeId &&
        !Object.hasOwn(state.streaming, id) &&
        !unsavedSessions.has(id) &&
        !deletingSessions.has(id)
    )
    .sort((a, b) => (sessionAccess.get(a) ?? 0) - (sessionAccess.get(b) ?? 0))
  const evicted = new Set(removable.slice(0, ids.length - SESSION_CACHE_LIMIT))
  for (const id of evicted) {
    sessionAccess.delete(id)
  }
  if (evicted.size > 0) {
    set({
      sessionCache: Object.fromEntries(
        Object.entries(state.sessionCache).filter(([id]) => !evicted.has(id))
      ),
    })
  }
}

const updateSession = (id: string, update: (session: Session) => Session) =>
  set((state) => {
    const previous = Object.hasOwn(state.sessionCache, id) ? state.sessionCache[id] : undefined
    if (!previous) {
      return state
    }
    const session = update(previous)
    if (session === previous) {
      return state
    }
    return {
      sessionCache: { ...state.sessionCache, [id]: session },
      sessions: sameSummary(previous, session)
        ? state.sessions
        : sortSessions(
            state.sessions.map((summary) =>
              summary.id === id ? toSessionSummary(session) : summary
            )
          ),
    }
  })

const updateReply = (sessionId: string, reply: AssistantMessage) =>
  updateSession(sessionId, (session) => ({
    ...session,
    messages: session.messages.map((message) =>
      message.id === reply.id
        ? { ...reply, parentId: message.parentId, selectedChildId: message.selectedChildId }
        : message
    ),
  }))

const persist = (sessionId: string) => {
  const session = getSession(sessionId)
  if (session) {
    unsavedSessions.add(sessionId)
    if (deletingSessions.has(sessionId)) {
      return
    }
    const epoch = historyEpoch
    const files = pendingFiles.get(sessionId)
    void db
      .saveSession(session, files)
      .then(() => {
        if (epoch !== historyEpoch || !getSession(sessionId)) {
          return
        }
        if (pendingFiles.get(sessionId) === files) {
          pendingFiles.delete(sessionId)
        }
        if (getSession(sessionId) === session) {
          unsavedSessions.delete(sessionId)
          set((state) => ({
            sessionSaveErrors: Object.fromEntries(
              Object.entries(state.sessionSaveErrors).filter(([id]) => id !== sessionId)
            ),
          }))
          trimSessionCache()
        }
      })
      .catch((error: unknown) => {
        db.reportStorageError('save session')(error)
        if (epoch === historyEpoch && getSession(sessionId)) {
          set((state) => ({
            sessionSaveErrors: { ...state.sessionSaveErrors, [sessionId]: true },
          }))
        }
      })
  }
}

export const retrySaveSessions = () => {
  if (!get().importingHistory) {
    unsavedSessions.forEach(persist)
  }
}

/** 离开前先合并尚未绘制的增量；隐藏期间浏览器可能暂停动画帧。 */
export const bindChatPersistence = () => {
  const save = () => {
    if (get().importingHistory) {
      return
    }
    for (const [id, flush] of streamFlushes) {
      flush()
      persist(id)
    }
    for (const id of unsavedSessions) {
      if (!streamFlushes.has(id)) {
        persist(id)
      }
    }
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      save()
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', save)
  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', save)
  }
}

/** 按当前开关创建回复：深度思考对应 thinking，智能搜索控制 deepseek_web_search。 */
const createReply = (): AssistantMessage => {
  const { thinking, search } = useSettings.getState()
  return {
    id: createId(),
    role: 'assistant',
    createdAt: Date.now(),
    model: MODEL,
    thinking,
    search,
    prefix: true,
    status: 'pending',
    blocks: [],
  }
}

/** 仍在生成中的回复（页面关闭或导出时未结束）按「已停止」处理 */
const settleInterrupted = (session: Session): Session => {
  if (
    !session.messages.some(
      (m) => m.role === 'assistant' && (m.status === 'pending' || m.status === 'streaming')
    )
  ) {
    return session
  }
  return {
    ...session,
    messages: session.messages.map((m) =>
      m.role === 'assistant' && (m.status === 'pending' || m.status === 'streaming')
        ? settleReply(m, 'stopped', session.updatedAt)
        : m
    ),
  }
}

export const initChat = (): Promise<void> => {
  if (get().ready) {
    return Promise.resolve()
  }
  if (initTask) {
    return initTask
  }
  const epoch = historyEpoch
  set({ initError: false })
  initTask = (async () => {
    try {
      const summaries = await db.loadSessionSummaries()
      if (epoch === historyEpoch) {
        set({ ready: true, sessions: sortSessions(summaries) })
      }
    } catch (error) {
      if (epoch === historyEpoch) {
        set({ initError: true })
        db.reportStorageError('read local sessions')(error)
      }
    } finally {
      if (epoch === historyEpoch) {
        initTask = undefined
      }
    }
  })()
  return initTask
}

/** 同一会话合并并发读取；切换只改变 activeId，旧请求不会把界面切回去。 */
const ensureSessionLoaded = (id: string): Promise<void> => {
  if (getSession(id)) {
    return Promise.resolve()
  }
  const pending = sessionLoads.get(id)
  if (pending) {
    return pending.promise
  }
  const epoch = historyEpoch
  set((state) => ({ sessionLoadErrors: { ...state.sessionLoadErrors, [id]: false } }))
  const load = { promise: Promise.resolve() }
  sessionLoads.set(id, load)
  load.promise = (async () => {
    try {
      const stored = await db.loadSession(id)
      if (epoch !== historyEpoch || sessionLoads.get(id) !== load) {
        return
      }
      const summary = get().sessions.find((session) => session.id === id)
      if (!summary) {
        return
      }
      if (!stored) {
        throw new Error(`Session ${id} is missing from local storage`)
      }
      const settled = settleInterrupted(normalizeSession(stored))
      // 读取期间可能已在列表重命名，保留最新元数据，不能让旧读取覆盖它。
      const session = sameSummary(settled, summary) ? settled : { ...settled, ...summary }
      touchSession(id)
      set((state) => ({ sessionCache: { ...state.sessionCache, [id]: session } }))
      if (session !== stored) {
        persist(id)
      }
      trimSessionCache()
    } catch (error) {
      if (epoch === historyEpoch && sessionLoads.get(id) === load) {
        set((state) => ({ sessionLoadErrors: { ...state.sessionLoadErrors, [id]: true } }))
        db.reportStorageError('read session')(error)
      }
    } finally {
      if (sessionLoads.get(id) === load) {
        sessionLoads.delete(id)
      }
    }
  })()
  return load.promise
}

/** 等所有回复的收尾（落盘）完成 */
const waitForIdle = (sessionId?: string) =>
  new Promise<void>((resolve) => {
    const isIdle = (state: ChatState) =>
      sessionId === undefined
        ? Object.keys(state.streaming).length === 0
        : !Object.hasOwn(state.streaming, sessionId)
    if (isIdle(get())) {
      resolve()
      return
    }
    const unsubscribe = useChatStore.subscribe((state) => {
      if (isIdle(state)) {
        unsubscribe()
        resolve()
      }
    })
  })

/**
 * 替换历史对话：先写入暂存，成功后原子替换旧记录；写入为空即删除全部会话与附件。
 * 期间停止生成并禁止修改会话；失败时清除暂存，保留原有记录。
 */
export const replaceHistory = async (write: () => Promise<void>): Promise<number> => {
  if (get().importingHistory) {
    throw new Error('History replacement is already in progress')
  }
  set({ importingHistory: true })
  try {
    for (const controller of Object.values(get().streaming)) {
      controller.abort()
    }
    // 已开始的单条删除先同步到内存，避免本次替换失败后列表残留已被删除的记录。
    await Promise.all(deletionTasks)
    historyEpoch += 1
    initTask = undefined
    sessionLoads.clear()
    await waitForIdle()
    await db.clearStaging()
    let summaries: SessionSummary[]
    try {
      await write()
      summaries = await db.commitStaging()
    } catch (error) {
      await db.clearStaging().catch(db.reportStorageError('clear unfinished history replacement'))
      throw error
    }
    sessionAccess.clear()
    unsavedSessions.clear()
    pendingFiles.clear()
    clearAllDrafts()
    set({
      ready: true,
      initError: false,
      sessions: sortSessions(summaries),
      sessionCache: {},
      sessionLoadErrors: {},
      sessionSaveErrors: {},
      activeId: null,
    })
    return summaries.length
  } finally {
    set({ importingHistory: false })
    retrySaveSessions()
    const { activeId, ready } = get()
    // 替换失败时恢复被取消的详情读取，原有记录继续可用。
    if (activeId !== null) {
      void ensureSessionLoaded(activeId)
    } else if (!ready) {
      void initChat()
    }
  }
}

export const newChat = () => {
  if (!get().importingHistory) {
    set({ activeId: null })
    trimSessionCache()
  }
}

export const selectSession = (id: string) => {
  if (!get().importingHistory && get().sessions.some((session) => session.id === id)) {
    touchSession(id)
    set({ activeId: id })
    void ensureSessionLoaded(id)
    trimSessionCache()
  }
}

/** 会话级 Turbo 开关：true/false 覆盖全局，undefined 跟随全局 */
export const setSessionTurbo = (id: string, turbo: boolean | undefined) => {
  if (get().importingHistory || deletingSessions.has(id)) return
  if (getSession(id)) {
    updateSession(id, (session) => ({ ...session, turbo }))
    persist(id)
  } else {
    set((state) => ({
      sessions: state.sessions.map((session) =>
        session.id === id ? { ...session, turbo } : session
      ),
    }))
  }
}

export const setEnhanceScene = (id: string, scene: string | undefined) => {
  if (get().importingHistory || deletingSessions.has(id)) return
  if (getSession(id)) {
    updateSession(id, (session) => ({ ...session, enhance: scene }))
    persist(id)
  } else {
    // 会话未加载时只更新摘要，场景在下次加载/保存会话时随对象一起写入
    set((state) => ({
      sessions: state.sessions.map((session) =>
        session.id === id ? { ...session, enhance: scene } : session
      ),
    }))
  }
}

export const renameSession = (id: string, title: string) => {
  if (get().importingHistory || deletingSessions.has(id)) {
    return
  }
  const controller = getStreamController(id)
  if (controller) {
    titleRequests.delete(controller)
  }
  if (getSession(id)) {
    updateSession(id, (session) => ({ ...session, title }))
    persist(id)
  } else {
    set((state) => ({
      sessions: state.sessions.map((session) =>
        session.id === id ? { ...session, title } : session
      ),
    }))
    void db.renameSession(id, title).catch(db.reportStorageError('rename session'))
  }
}

/**
 * 删除会话；本地原件仅在没有其他会话引用时清理。远端文件不删：导入、编辑、重新生成都会复用同一个附件，
 * 同一服务端文件可能被多个会话引用，不维护引用计数。
 */
export const removeSession = (id: string): Promise<boolean> => {
  const task = removeSessionData(id).finally(() => deletionTasks.delete(task))
  deletionTasks.add(task)
  return task
}

const removeSessionData = async (id: string): Promise<boolean> => {
  if (get().importingHistory || deletingSessions.has(id)) {
    return false
  }
  const epoch = historyEpoch
  deletingSessions.add(id)
  try {
    getStreamController(id)?.abort()
    // 删除会话时一并清掉它注入过的 Turbo CSS
    clearTurboCss(id)
    // 等本会话的流收尾，避免删除之后又被收尾保存写回来。
    await waitForIdle(id)
    if (epoch !== historyEpoch) {
      return false
    }
    await db.deleteSession(id)
    if (epoch !== historyEpoch) {
      return true
    }
    sessionLoads.delete(id)
    sessionAccess.delete(id)
    unsavedSessions.delete(id)
    pendingFiles.delete(id)
    clearDraft(id)
    set((state) => ({
      sessions: state.sessions.filter((session) => session.id !== id),
      sessionCache: Object.fromEntries(
        Object.entries(state.sessionCache).filter(([key]) => key !== id)
      ),
      sessionLoadErrors: Object.fromEntries(
        Object.entries(state.sessionLoadErrors).filter(([key]) => key !== id)
      ),
      sessionSaveErrors: Object.fromEntries(
        Object.entries(state.sessionSaveErrors).filter(([key]) => key !== id)
      ),
      activeId: state.activeId === id ? null : state.activeId,
    }))
    return true
  } catch (error) {
    db.reportStorageError('delete session')(error)
    return false
  } finally {
    deletingSessions.delete(id)
    // 删除失败时保留会话，并保存停止生成后的最新状态。
    if (getSession(id)) {
      if (get().importingHistory) {
        unsavedSessions.add(id)
      } else {
        persist(id)
      }
    }
  }
}

export const stopReply = (sessionId: string) => {
  // 停止时一并取消正在等待用户确认的 Turbo 权限请求，避免工具调用一直挂起
  cancelAllTurboPermissions()
  getStreamController(sessionId)?.abort()
}

/**
 * 提交指定会话的最新草稿；null 表示新建会话。
 * 同步接收成功才清空草稿，附件原件由会话接管；保存失败仍通过保存入口重试。
 */
/**
 * 发送语音消息：音频只存本地 IndexedDB（不上传服务端），转写文本作为消息内容；
 * 助手照常以文字回复。
 */
export const sendVoiceMessage = async (
  targetSessionId: string | null,
  audio: Blob,
  transcript: string,
  duration: number
): Promise<boolean> => {
  if (get().importingHistory || !get().ready) return false
  const text = transcript.trim()
  if (!text) return false
  // 先把音频保存为本地文件（不进入消息 files，不参与上传）
  const fileId = createId()
  try {
    await db.saveFiles([{ id: fileId, blob: audio }])
  } catch {
    /* 保存失败仍然可以发文字 */
  }
  setDraftText(targetSessionId, text)
  const ok = sendMessage(targetSessionId)
  if (!ok) return false
  // 找到刚创建的用户消息，标记语音
  const sid = get().activeId
  if (sid) {
    const session = getSession(sid)
    const msgs = session?.messages ?? []
    const lastUser = [...msgs].reverse().find((m) => m.role === 'user')
    if (lastUser) {
      updateSession(sid, (s2) => ({
        ...s2,
        messages: s2.messages.map((m) =>
          m.id === lastUser.id ? { ...m, voice: { fileId, duration } } : m
        ),
      }))
      persist(sid)
    }
  }
  return true
}

export const sendMessage = (targetSessionId: string | null) => {
  if (get().importingHistory || !get().ready) {
    return false
  }
  const prepared = prepareDraftMessage(getDraft(targetSessionId), useUploads.getState().tasks)
  if (!prepared) {
    return false
  }
  const { text, files } = prepared
  const now = Date.now()
  let sessionId = targetSessionId
  if (
    sessionId !== null &&
    (deletingSessions.has(sessionId) || getStreamController(sessionId) || !getSession(sessionId))
  ) {
    return false
  }
  if (sessionId === null) {
    const session: Session = {
      id: createId(),
      title: '',
      createdAt: now,
      updatedAt: now,
      messages: [],
      rootMessageId: null,
    }
    sessionId = session.id
    // 新会话若来自角色/群组选择，把上下文绑定上去
    try {
      const pending = takePendingRole()
      if (pending) setSessionRole(session.id, pending)
    } catch {
      /* ignore */
    }
    touchSession(session.id)
    set((state) => ({
      sessions: [toSessionSummary(session), ...state.sessions],
      sessionCache: { ...state.sessionCache, [session.id]: session },
      activeId: session.id,
    }))
  }
  const current = getSession(sessionId)
  if (!current) {
    return false
  }
  const history = getVisibleMessages(current)
  const question: UserMessage = {
    id: createId(),
    role: 'user',
    content: text,
    files: files.map(({ id, serverId, name, size, isImage, mimeType }) => ({
      id,
      serverId,
      // 草稿附件已上传成功，每张图片都在上传前检查过长边，超限的已缩小。
      imageSizeChecked: isImage,
      name,
      size,
      isImage,
      mimeType,
    })),
    createdAt: now,
  }
  const reply = createReply()
  updateSession(sessionId, (session) => ({
    ...appendBranch(session, history.at(-1)?.id ?? null, [question, reply]),
    updatedAt: now,
  }))
  if (files.length > 0) {
    pendingFiles.set(sessionId, [
      ...(pendingFiles.get(sessionId) ?? []),
      ...files.map(({ id, blob }) => ({ id, blob })),
    ])
  }
  persist(sessionId)
  clearSentDraft(targetSessionId)
  void streamReply(sessionId, reply, { history, question })
  return true
}

/** 重新生成当前路径上的回答：在原问题下新增版本，不覆盖旧回答和后续对话。 */
export const regenerateReply = (sessionId: string, messageId?: string) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) {
    return
  }
  const session = getSession(sessionId)
  if (!session || getStreamController(sessionId)) {
    return
  }
  const path = getVisibleMessages(session)
  const index =
    messageId === undefined ? path.length - 1 : path.findIndex((m) => m.id === messageId)
  const question = path[index - 1]
  if (question?.role !== 'user' || path[index]?.role !== 'assistant') {
    return
  }
  const history = path.slice(0, index - 1)
  const reply = createReply()
  updateSession(sessionId, (s) => ({
    ...appendBranch(s, question.id, [reply]),
    updatedAt: Date.now(),
  }))
  persist(sessionId)
  void streamReply(sessionId, reply, { history, question })
}

/** 编辑提问后新增同父版本，保留原文件；旧问题的所有回答与后续对话仍可切回。 */
export const editMessage = (sessionId: string, messageId: string, content: string): boolean => {
  if (get().importingHistory || deletingSessions.has(sessionId)) {
    return false
  }
  const session = getSession(sessionId)
  if (!session || getStreamController(sessionId)) {
    return false
  }
  const path = getVisibleMessages(session)
  const index = path.findIndex((message) => message.id === messageId)
  const previous = path[index]
  const text = content.trim()
  if (previous?.role !== 'user' || (!text && previous.files.length === 0)) {
    return false
  }
  const question: UserMessage = {
    id: createId(),
    role: 'user',
    content: text,
    files: previous.files,
    createdAt: Date.now(),
  }
  const reply = createReply()
  updateSession(sessionId, (s) => ({
    ...appendBranch(s, path[index - 1]?.id ?? null, [question, reply]),
    updatedAt: Date.now(),
  }))
  persist(sessionId)
  void streamReply(sessionId, reply, { history: path.slice(0, index), question })
  return true
}

/** 改写对方（助手）回复的文本内容：只改文本块，保留思考块/工具块；不重新请求。 */
export const editAssistantMessage = (sessionId: string, messageId: string, content: string): boolean => {
  if (get().importingHistory || deletingSessions.has(sessionId)) {
    return false
  }
  const session = getSession(sessionId)
  if (!session || getStreamController(sessionId)) {
    return false
  }
  const text = content.trim()
  let changed = false
  updateSession(sessionId, (s) => ({
    ...s,
    messages: s.messages.map((m) => {
      if (m.id !== messageId || m.role !== 'assistant') return m
      changed = true
      // 替换第一个文本块的内容（没有文本块就追加一个）
      let replaced = false
      const blocks = m.blocks.map((b) => {
        if (!replaced && b.type === 'text') {
          replaced = true
          return { ...b, text }
        }
        return b
      })
      if (!replaced) blocks.push({ type: 'text', text })
      return { ...m, blocks }
    }),
    updatedAt: Date.now(),
  }))
  if (!changed) return false
  persist(sessionId)
  return true
}

export const selectMessageVersion = (sessionId: string, messageId: string) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) {
    return
  }
  if (getStreamController(sessionId)) {
    return
  }
  updateSession(sessionId, (session) => selectVersion(session, messageId))
  persist(sessionId)
}

/** 继续最后一条未完成的回答：保留原消息与开关，仅将新流的内容追加到原块之后。 */
export const continueReply = (sessionId: string, messageId: string) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) {
    return
  }
  const session = getSession(sessionId)
  if (!session || getStreamController(sessionId)) {
    return
  }
  const path = getVisibleMessages(session)
  const question = path.at(-2)
  const previous = path.at(-1)
  if (
    question?.role !== 'user' ||
    previous?.role !== 'assistant' ||
    previous.id !== messageId ||
    !canContinueReply(previous)
  ) {
    return
  }
  const { thinking, search } = useSettings.getState()
  const reply: AssistantMessage = {
    ...previous,
    // 未记录请求配置的回复，续写时使用默认模型和当前开关。
    model: previous.model ?? MODEL,
    thinking: previous.thinking ?? thinking,
    search: previous.search ?? search,
    status: 'pending',
    stopReason: undefined,
    stopDetails: undefined,
    error: undefined,
  }
  updateReply(sessionId, reply)
  updateSession(sessionId, (s) => ({ ...s, updatedAt: Date.now() }))
  persist(sessionId)
  void streamReply(sessionId, reply, { history: path.slice(0, -2), question, prefix: previous })
}

/** 附件补传失败后重试：保留原回答位置，重新补传并请求 */
export const retryUpload = (sessionId: string, messageId: string) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) {
    return
  }
  const session = getSession(sessionId)
  if (!session || getStreamController(sessionId)) {
    return
  }
  const path = getVisibleMessages(session)
  const index = path.findIndex((message) => message.id === messageId)
  const question = path[index - 1]
  const previous = path[index]
  if (
    question?.role !== 'user' ||
    previous?.role !== 'assistant' ||
    previous.error?.kind !== 'upload'
  ) {
    return
  }
  const reply: AssistantMessage = { ...previous, status: 'pending', error: undefined }
  updateReply(sessionId, reply)
  persist(sessionId)
  void streamReply(sessionId, reply, { history: path.slice(0, index - 1), question })
}

type Request = {
  history: Message[]
  question: UserMessage
  prefix?: AssistantMessage
  /** Turbo 步数循环：已执行工具的结果，会在下一轮请求里回传给 AI */
  toolResults?: string[]
}

/** 把补传得到的 serverId 写回会话里所有引用同一附件的消息（编辑、重新生成会共用附件） */
const saveServerIds = (sessionId: string, serverIds: Map<string, string | null>) => {
  if (serverIds.size === 0) {
    return
  }
  updateSession(sessionId, (session) => ({
    ...session,
    messages: session.messages.map((message) =>
      message.role === 'user' && message.files.some((file) => serverIds.has(file.id))
        ? {
            ...message,
            files: message.files.map((file) =>
              serverIds.has(file.id)
                ? {
                    ...file,
                    serverId: serverIds.get(file.id) ?? null,
                    imageSizeChecked: file.isImage && serverIds.get(file.id) != null,
                  }
                : file
            ),
          }
        : message
    ),
  }))
  persist(sessionId)
}

/**
 * 附件的服务端 id：已有直接用；正在上传的等待同一任务；否则读取本地原件补传。
 * 本地也没有原件（导入的文档附件只有元数据）时返回 null，该附件只展示、不进入请求。
 */
const ensureServerId = async (apiKey: string, file: FileAttachment): Promise<string | null> => {
  if (file.serverId) {
    return file.serverId
  }
  const task = useUploads.getState().tasks[file.id]
  if (task?.status === 'done') {
    return task.serverId
  }
  const blob = await db.loadFile(file.id)
  if (!blob) {
    return null
  }
  return uploadAttachment(apiKey, file.id, blob, file.name, file.isImage)
}

/** 用会话里的最新消息替换请求快照：重传前会重置附件的 serverId，快照必须跟着更新 */
const refreshRequest = (sessionId: string, request: Request): Request => {
  const session = getSession(sessionId)
  if (!session) {
    return request
  }
  const byId = new Map(session.messages.map((message) => [message.id, message]))
  const pick = <T extends Message>(message: T): T =>
    (byId.get(message.id) as T | undefined) ?? message
  return {
    history: request.history.map(pick),
    question: pick(request.question),
    prefix: request.prefix,
  }
}

/**
 * 发送前补齐附件的 serverId。
 * - 本轮提问的附件并行补齐，任一失败则整体失败，已成功的照常写回，重试时复用成功结果；
 * - 历史轮次（仅进入上下文的）中没有 serverId 的附件，多为导入的图片：从最新的消息往前逐张补传，
 *   失败静默跳过，该附件不进入本次请求，下次发送时再试。
 */
const prepareFiles = async (sessionId: string, request: Request, signal: AbortSignal) => {
  const epoch = historyEpoch
  // 服务端判定 file_id 失效时会清掉会话里的 serverId，先用最新消息替换请求快照，
  // 否则快照里仍是旧 id，补传会直接复用它。
  request = refreshRequest(sessionId, request)
  const apiKey = useSettings.getState().apiKey ?? ''
  const serverIds = new Map<string, string>()
  // 停止生成立即生效；上传本身不取消（输入框与其他消息可能共用同一任务），完成后照常写回 serverId
  const aborted = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(getAbortReason(signal)), { once: true })
  })
  // 旧图片超限时先清除 ID，交给下方已有的附件补传流程。
  const filesForSize = [
    ...request.question.files,
    ...getContextRounds(request.history).flatMap(([user]) => user.files),
  ]
  const checked = await Promise.race([checkImageFileIds(filesForSize, signal), aborted])
  if (checked.size > 0) {
    saveServerIds(sessionId, checked)
    request = refreshRequest(sessionId, request)
  }
  const uploads = Promise.allSettled(
    request.question.files.map(async (file) => {
      const serverId = await ensureServerId(apiKey, file)
      if (serverId && serverId !== file.serverId) {
        serverIds.set(file.id, serverId)
      }
    })
  )
  void uploads.then(() => {
    if (epoch === historyEpoch) {
      saveServerIds(sessionId, serverIds)
    }
  })
  const results = await Promise.race([uploads, aborted])
  const failed = results.find((result) => result.status === 'rejected')
  if (failed) {
    throw failed.reason
  }

  const pending = new Map<string, FileAttachment>()
  for (const [user] of getContextRounds(request.history).toReversed()) {
    for (const file of user.files) {
      if (!file.serverId && !serverIds.has(file.id) && !pending.has(file.id)) {
        pending.set(file.id, file)
      }
    }
  }
  for (const file of pending.values()) {
    throwIfAborted(signal)
    try {
      const serverId = await Promise.race([ensureServerId(apiKey, file), aborted])
      if (serverId) {
        serverIds.set(file.id, serverId)
        saveServerIds(sessionId, new Map([[file.id, serverId]]))
      }
    } catch {
      throwIfAborted(signal)
    }
  }

  // 用补齐后的会话重新取历史与提问，保证请求里都是 serverId
  const session = getSession(sessionId)
  const resolve = <T extends Message>(message: T): T =>
    (session?.messages.find((m) => m.id === message.id) as T | undefined) ?? message
  return {
    history: request.history.map(resolve),
    question: resolve(request.question),
    prefix: request.prefix,
  }
}

/** 本次请求实际会用到的服务端 file_id */
const collectServerFileIds = (request: Request): Set<string> => {
  const ids = new Set<string>()
  const add = (files: FileAttachment[]) => {
    for (const file of files) {
      if (file.serverId) {
        ids.add(file.serverId)
      }
    }
  }
  add(request.question.files)
  for (const [user] of getContextRounds(request.history)) {
    add(user.files)
  }
  return ids
}

/**
 * 服务端判定 file_id 失效时，清掉对应附件的 serverId 并丢弃旧的上传任务，
 * 下一次补齐会重新读取本地原件上传。报错里点名了 file_id 就只重置这些，
 * 没点名（如 invalid file_id）则重置本次请求用到的全部附件。
 */
const reuploadInvalidatedFiles = (sessionId: string, request: Request, error: unknown): boolean => {
  if (!(error instanceof ApiError) || !getFileErrorCode(error)) {
    return false
  }
  const mentioned = extractFileIds(error.message)
  // 重试时原始快照里还是上一轮已被清掉的 serverId，先换成会话里的最新消息
  const targets =
    mentioned.length > 0
      ? new Set(mentioned)
      : collectServerFileIds(refreshRequest(sessionId, request))
  const session = getSession(sessionId)
  if (targets.size === 0 || !session) {
    return false
  }
  const localIds: string[] = []
  const messages = session.messages.map((message) => {
    if (message.role !== 'user') {
      return message
    }
    let changed = false
    const files = message.files.map((file) => {
      if (!file.serverId || !targets.has(file.serverId)) {
        return file
      }
      localIds.push(file.id)
      changed = true
      return { ...file, serverId: null }
    })
    return changed ? { ...message, files } : message
  })
  if (localIds.length === 0) {
    return false
  }
  updateSession(sessionId, (current) => ({ ...current, messages }))
  // 上传任务里可能还留着同一个失效的 serverId，清掉后 ensureServerId 才会重新上传
  localIds.forEach(cancelUpload)
  persist(sessionId)
  return true
}

/** 重传前的退避等待；停止生成时立即返回，由调用方按已停止收尾 */
const waitForRetry = (attempt: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    function onAbort() {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(
      () => {
        signal.removeEventListener('abort', onAbort)
        resolve()
      },
      FILE_RETRY_BASE_DELAY * 2 ** attempt
    )
    signal.addEventListener('abort', onAbort, { once: true })
  })

/**
 * Turbo 步数循环单轮处理：从本轮回复文本里找出指令块并执行工具。
 * 返回 { reply, prefix, toolResults, continue }；没有工具指令时返回 null。
 *
 * 为避免重复执行：每个工具步骤记录到 reply.toolSteps，已执行过的同名+参数+结果不会再次执行。
 */
const runTurboTurn = async (
  sessionId: string,
  reply: AssistantMessage
): Promise<{
  reply: AssistantMessage
  prefix: AssistantMessage
  toolResults: string[]
  continue: boolean
} | null> => {
  const text = getReplyText(reply)
  const { blocks } = extractTurboBlocks(text)
  if (blocks.length === 0) return null

  const already = new Map((reply.toolSteps ?? []).map((s) => [`${s.name}(${s.args})`, s]))
  const pending: { name: string; args: string }[] = []
  const repeated: ToolStep[] = []
  for (const block of blocks) {
    for (const d of block.directives) {
      const key = `${d.name}(${d.args})`
      if (!already.has(key)) {
        pending.push(d)
        already.set(key, null as never)
      } else {
        // 同名的步骤已经执行过：不重复执行，但要把已有结果回传给 AI（否则它会以为没结果）
        const prev = already.get(key)
        if (prev) repeated.push(prev)
      }
    }
  }
  if (pending.length === 0) {
    // 本轮的指令都已执行过：只回传一次当前步骤的结果，不再触发续写循环
    if (repeated.length === 0) return null
    const last = repeated[repeated.length - 1]
    return {
      reply,
      prefix: reply,
      toolResults: [`${last.name} → ${last.result ?? '已执行'}`],
      continue: false,
    }
  }

  logTool('turbo-step', pending.map((d) => `${d.name}(${d.args})`).join(' ; '), `共 ${pending.length} 条工具指令`, true)
  const result = await performTurboStep(sessionId, pending)
  const newSteps = [...(reply.toolSteps ?? []), ...result.steps]
  const nextReply: AssistantMessage = { ...reply, toolSteps: newSteps }
  // AI 主动结束：本回复里出现过 stop() 指令时，无论前面执行了什么，都不再回传、不再续写
  const sawStop =
    result.stopped ||
    blocks.some((b) => b.directives.some((d) => d.name === 'stop'))
  if (sawStop) {
    return { reply: nextReply, prefix: nextReply, toolResults: [], continue: false }
  }
  if (!result.toolFeedback) {
    // 只有 repeat/echo 等文本展开，不需要继续
    return { reply: nextReply, prefix: nextReply, toolResults: [], continue: false }
  }
  return {
    reply: nextReply,
    prefix: nextReply,
    toolResults: [result.toolFeedback],
    continue: true,
  }
}

/**
 * 请求并消费流：先补齐附件的 serverId，再发请求；流式增量按动画帧刷新内存，完成、失败或停止后落盘。
 * 补传失败时回复记为 upload 错误，可重试。
 * 服务端判定 file_id 失效时重新补传后重发，退避重试且次数有上限，超过则按原始报错收尾。
 */
const streamReply = async (sessionId: string, initial: AssistantMessage, request: Request) => {
  const controller = new AbortController()
  if (!getSession(sessionId)?.title) {
    titleRequests.add(controller)
  }
  set((state) => ({ streaming: { ...state.streaming, [sessionId]: controller } }))
  let reply = initial
  let frame = 0
  // 流式期间定期落盘：进程被系统杀掉时，磁盘上至少是已收到的完整内容
  // （否则重启后只有更早的片段，还会显示"继续生成"）
  let lastPersistAt = 0
  const PERSIST_INTERVAL = 400
  const flush = () => {
    cancelAnimationFrame(frame)
    frame = 0
    updateReply(sessionId, reply)
    const now = Date.now()
    if (now - lastPersistAt >= PERSIST_INTERVAL) {
      lastPersistAt = now
      persist(sessionId)
    }
  }
  streamFlushes.set(sessionId, flush)

  try {
    let turboStepsDone = 0
    const TURBO_STEP_MAX = 6
    for (let attempt = 0; ; attempt += 1) {
      /** 附件补齐前出错属于上传失败，请求还没有发出 */
      let preparing = true
      let receivedContent = false
      try {
        const prepared = await prepareFiles(sessionId, request, controller.signal)
        preparing = false
        // 附件就绪后获取本轮信息；续写沿用原回答快照，重新生成的快照独立保存。
        const latestReminder = prepared.prefix
          ? prepared.prefix.latestReminder
          : createLatestReminder(useSettings.getState())
        reply = { ...reply, latestReminder }
        updateReply(sessionId, reply)
        persist(sessionId)
        const messages = toRequestMessages(
          prepared.history,
          prepared.question,
          prepared.prefix,
          initial.thinking ?? false,
          latestReminder,
          request.toolResults
        )
        // 内容审查：只有自定义屏蔽词需要本地拦截，其余交给官方 safety_check
        if (useSettings.getState().moderationEnabled) {
          const questionText = typeof prepared.question.content === 'string'
            ? prepared.question.content
            : ''
          if (questionText) {
            const local = localModerationBlock(questionText)
            if (local) {
              throw new ApiError('http', '内容审查拦截：' + local, 451)
            }
          }
        }
        // Token 与思考控制（设置 → 个性化 / 上下文）：
        // 思考深度走 reasoning_effort；回复字数 / 单步 token 上限限制输出。
        const settingsNow = useSettings.getState()
        const depth = settingsNow.thinkingDepth
        const wordLimit = settingsNow.replyWordLimit
        const tokenLimit = settingsNow.stepTokenLimit
        const systemNow = roleSystem(sessionId)
        const limitNotice =
          (wordLimit > 0 ? `\n【回复限制】请把本轮回复控制在约 ${wordLimit} 字以内。` : '') +
          (tokenLimit > 0 ? `\n【Token 限制】单步输出不超过约 ${tokenLimit} token。` : '')
        const requestBody = {
          model: initial.model ?? MODEL,
          system: systemNow + limitNotice,
          messages,
          thinking: { type: initial.thinking ? 'enabled' : 'disabled' },
          ...(depth ? { reasoning_effort: depth } : {}),
          ...(tokenLimit > 0 ? { max_tokens: tokenLimit } : {}),
          ...(safetyCheckOf() ? { safety_check: safetyCheckOf() } : {}),
          tools: serverTools(initial.search ?? false),
          ...(titleRequests.has(controller) ? { title: { enabled: true } } : {}),
        }
        logApi('发起 AI 请求', `session=${sessionId}\nmodel=${requestBody.model}\n消息数=${messages.length}\nthinking=${initial.thinking ? 'on' : 'off'}  search=${initial.search ? 'on' : 'off'}`)
        const events = streamMessage(
          useSettings.getState().apiKey ?? '',
          requestBody,
          controller.signal
        )
        const blockIndexes = new Map<number, number>()
        let toolStepReached = false
        // 本轮开始前已有文本：之后只检查新追加部分里的工具指令
        const existingText = getReplyText(reply)
        const freshStart = existingText.length
        let sawStartBlock = false
        for await (const event of events) {
          receivedContent ||= event.type === 'content_block_start'
          if (
            event.type === 'message_delta' &&
            (event.delta.stop_reason === 'end_turn' || event.delta.stop_reason === 'max_tokens') &&
            event.delta.title?.trim() &&
            titleRequests.has(controller) &&
            !controller.signal.aborted &&
            !get().importingHistory
          ) {
            const title = event.delta.title.trim()
            updateSession(sessionId, (session) => (session.title ? session : { ...session, title }))
            titleRequests.delete(controller)
          }
          reply = applyEvent(reply, event, Date.now(), blockIndexes)
          if (document.visibilityState === 'hidden') {
            flush()
          } else {
            frame ||= requestAnimationFrame(flush)
          }
          // 步数策略兜底：一旦出现完整的 Turbo 工具指令块，就停止这次流，
          // 先执行工具并把结果回传，再让 AI 继续下一步（不依赖模型自己停下）
          if (useSettings.getState().turbo || getSession(sessionId)?.turbo) {
            // 只看本轮新生成的文本（已有前缀里的历史指令块不算）
            const fullNow = getReplyText(reply)
            const fresh = fullNow.slice(freshStart)
            const block = findPausableTurboBlock(fresh)
            if (block) {
              toolStepReached = true
              // 把指令块之后模型继续写的内容截掉（本轮只保留到工具指令为止）
              const full = getReplyText(reply)
              const cutAt = full.indexOf(block.raw) + block.raw.length
              if (cutAt > 0) {
                let seen = 0
                reply = {
                  ...reply,
                  blocks: reply.blocks.map((b) => {
                    if (b.type !== 'text') return b
                    const start = seen
                    seen += b.text.length
                    if (start >= cutAt) return { ...b, text: '' }
                    if (seen > cutAt) return { ...b, text: b.text.slice(0, cutAt - start) }
                    return b
                  }),
                }
              }
              break
            }
          }
        }
        // 为执行工具而主动截断的流不算用户停止，状态仍按正常结束处理
        // 续写去重：模型若重复输出了已有正文的开头，把重复部分裁掉
        if (existingText && existingText.trim()) {
          const after = getReplyText(reply).slice(freshStart)
          const head = existingText.trimStart()
          if (after && head.startsWith(after.slice(0, Math.min(after.length, 40)))) {
            const dup = after.slice(0, head.length)
            if (head.startsWith(dup)) {
              // 把本轮追加的重复文本从末尾清掉
              let drop = after.length
              reply = {
                ...reply,
                blocks: reply.blocks.map((b) => {
                  if (b.type !== 'text' || drop <= 0) return b
                  if (b.text.length <= drop) {
                    drop -= b.text.length
                    return { ...b, text: '' }
                  }
                  const keep = b.text.slice(0, b.text.length - drop)
                  drop = 0
                  return { ...b, text: keep }
                }),
              }
            }
          }
        }
        reply = settleReply(reply, 'done', Date.now())
        logApi('AI 请求完成', `session=${sessionId} 文本长度=${getReplyText(reply).length}`)
        // Turbo 步数策略：本轮结束后检查是否有工具指令；有则执行并把结果回传给 AI 继续下一轮。
        // 模型被提示词要求一次只输出一个工具指令并停下，因此这里不需要主动中断流。
        // 用户点了停止：不再执行工具、不再续写下一轮
        if (controller.signal.aborted) {
          reply = settleReply(reply, 'stopped', Date.now())
          break
        }
        // 剧情/沉浸/人生模拟开启时，指令（story/immersive）即使 Turbo 总开关没开也执行
        const modeDirectives = Boolean(
          getSession(sessionId)?.storyEnabled || getSession(sessionId)?.immersiveEnabled
        )
        if (
          (useSettings.getState().turbo || getSession(sessionId)?.turbo || modeDirectives) &&
          turboStepsDone < TURBO_STEP_MAX
        ) {
          const turn = await runTurboTurn(sessionId, reply)
          // 工具执行期间用户可能点了停止，执行完也要再检查一次
          if (controller.signal.aborted) {
            reply = settleReply(reply, 'stopped', Date.now())
            break
          }
          if (turn) {
            reply = turn.reply
            updateReply(sessionId, reply)
            if (turn.continue) {
              turboStepsDone += 1
              request = {
                ...request,
                prefix: turn.prefix,
                toolResults: [...(request.toolResults ?? []), ...turn.toolResults],
              }
              attempt = -1
              continue
            }
          }
        } else if (turboStepsDone >= TURBO_STEP_MAX && (useSettings.getState().turbo || getSession(sessionId)?.turbo)) {
          // 达到步数上限：停止继续调用工具（不再标记 truncated，避免误显示“回答被中断”）
          updateReply(sessionId, reply)
        }
        // 群组对话：把 JSON 响应拆成多条带 speakerId 的消息
        try {
          const ctx = roleContext(sessionId)
          if (ctx.isGroup) {
            const raw = reply.blocks
              .map((b) => (b.type === 'text' ? b.text : ''))
              .join('')
            const parts = parseGroupReply(raw, ctx.members)
            if (parts.length >= 1) {
              reply = expandGroupReply(reply, parts, createId)
              // 多角色时把额外消息作为兄弟节点挂到会话里
              const extra = (reply as unknown as { __groupExtra?: typeof reply }).__groupExtra
              if (extra && extra.length) {
                const cur = getSession(sessionId)
                if (cur) {
                  updateSession(sessionId, (ss) => ({
                    ...ss,
                    messages: [...ss.messages, ...extra],
                  }))
                }
                delete (reply as unknown as { __groupExtra?: unknown }).__groupExtra
              }
            }
          }
        } catch {
          /* 解析失败就保留原始文本 */
        }
        // 普通对话 / 单角色：AI 分段消息（JSON 分段）
        //   - 仿V（WeUI）模式开启：拆成多条气泡消息；
        //   - 关闭：用换行拼成一段文本（不暴露原始 JSON）。
        try {
          const ctx = roleContext(sessionId)
          if (!ctx.isGroup && useSettings.getState().glassEnabled) {
            const raw = reply.blocks
              .filter((b) => b.type === 'text')
              .map((b) => (b.type === 'text' ? b.text : ''))
              .join('')
            const segs = parseSegments(raw)
            if (segs && segs.length > 0) {
              const weui = useSettings.getState().glassEnabled
              const template = reply.blocks.find((b) => b.type === 'text') ?? { type: 'text' as const, text: '' }
              if (weui && segs.length > 1) {
                const now = Date.now()
                // 保留思考块（以及其它非文本块），否则分段后思考区直接消失
                const keep = reply.blocks.filter((b) => b.type !== 'text')
                reply = { ...reply, blocks: [...keep, { ...template, type: 'text' as const, text: segs[0] }] }
                const extra = segs.slice(1).map((text, i) => ({
                  ...reply,
                  id: createId(),
                  createdAt: now + i + 1,
                  // 后续分段不带思考区（思考只在第一段显示）
                  thinking: undefined,
                  blocks: [{ ...template, type: 'text' as const, text }],
                  prefix: false,
                })) as typeof reply[]
                // 用 appendBranch 挂到分支链上，否则 getVisibleMessages 走 selectedChildId 链看不到后续段
                updateSession(sessionId, (ss) => appendBranch(ss, reply.id, extra))
              } else {
                reply = { ...reply, blocks: [{ ...template, type: 'text' as const, text: joinSegments(segs) }] }
              }
            }
          }
        } catch {
          /* 分段解析失败保留原文 */
        }
        break
      } catch (error) {
        if (controller.signal.aborted) {
          reply = settleReply(reply, 'stopped', Date.now())
          logApi('AI 请求已中止', `session=${sessionId}`)
          break
        }
        logApi('AI 请求失败', `session=${sessionId} 错误=${error instanceof Error ? error.message : String(error)}`)
        if (preparing) {
          reply = settleReply(reply, 'error', Date.now(), {
            kind: 'upload',
            message: '',
            localMessage: describeUploadError(error),
            retryable: isRetryableApiError(error),
          })
          break
        }
        // 附件失效：重新补传后重发。收到过内容块（含丢弃的客户端工具）后不自动重发。
        if (
          attempt < FILE_RETRY_LIMIT &&
          !receivedContent &&
          reuploadInvalidatedFiles(sessionId, request, error)
        ) {
          await waitForRetry(attempt, controller.signal)
          if (controller.signal.aborted) {
            reply = settleReply(reply, 'stopped', Date.now())
            break
          }
          continue
        }
        if (error instanceof ApiError && error.kind === 'interrupted' && reply.stopReason) {
          // 已收到 message_delta 的结束原因，只是缺了结尾的 message_stop
          reply = settleReply(reply, 'done', Date.now())
        } else if (error instanceof ApiError) {
          reply = settleReply(reply, 'error', Date.now(), {
            kind: error.kind,
            message: error.message,
            status: error.status,
            localMessage: error.localMessage,
          })
        } else {
          reply = settleReply(reply, 'error', Date.now(), {
            kind: 'protocol',
            message: error instanceof Error ? error.message : String(error),
          })
        }
        break
      }
    }
  } finally {
    titleRequests.delete(controller)
    streamFlushes.delete(sessionId)
    cancelAnimationFrame(frame)
    updateReply(sessionId, reply)
    set((state) => ({
      streaming: Object.fromEntries(
        Object.entries(state.streaming).filter(([id]) => id !== sessionId)
      ),
    }))
    persist(sessionId)
  }
}

/** 会话的系统提示：角色卡/群组优先，否则用默认提示 */
/** 个人偏好（全局附加提示词）：追加到系统提示词之后 */
const withGlobalPreference = (base: string, sessionId?: string): string => {
  const settings = useSettings.getState()
  const extra = (settings.globalPreference || '').trim()
  // 会话级 Enhance 优先；未选时回退到全局 Enhance（general）
  const scene = isWebOnlyRuntime()
    ? undefined
    : sessionId
      ? (getSession(sessionId)?.enhance as EnhanceScene | undefined) ?? (settings.enhance ? 'general' : undefined)
      : settings.enhance ? 'general' : undefined
  const enhance = scene ? getEnhancePrompt(scene as EnhanceScene) : ''
  // Turbo：会话级优先，undefined 跟随全局
  const sessionTurbo = sessionId ? getSession(sessionId)?.turbo : undefined
  const turboOn = isWebOnlyRuntime() ? false : (sessionTurbo ?? settings.turbo)
  const turbo = turboOn
    ? getTurboPrompt(
        (settings.turboFeatures || []) as TurboFeatureId[],
        (settings.turboDisabled || []) as TurboFeatureId[]
      )
    : ''
  const tail = [extra, enhance, turbo].filter(Boolean).join('\n\n')
  return tail ? `${base}\n\n${tail}` : base
}

const SEGMENT_EXTRA =
  '\n\n【分段消息】请把本轮回复拆成多条气泡消息，按以下 JSON 输出：{"segments":["句1","句2"]}。每段是一条短消息；不要输出 JSON 以外的内容。'
const WORLD_EXTRA = '\n\n【世界观扩展】\n'
const MODE_EXTRA =
  '\n\n【沉浸与剧情】用 ///chatds_ai_turbo:immersive(姓名=…; 情绪=…; 位置=…; 时间=…)/// 更新角色状态卡，可自由增加自定义字段（如 状态=…、好感度=…、持有物品=…），自定义字段只有在你声明后才会出现，不声明就只保留默认字段。用 ///chatds_ai_turbo:story(场景描述 | 选项1 | 选项2)/// 推进剧情并给出可点选项。指令必须写在 ///chatds_ai_turbo: 与 /// 之间，否则会被当作正文原样显示。需要回溯时由用户操作，不要自行回退。'

const roleSystem = (sessionId: string): string => {
  let base = SYSTEM_PROMPT
  try {
    const ctx = roleContext(sessionId)
    base = ctx.system || SYSTEM_PROMPT
  } catch {
    base = SYSTEM_PROMPT
  }
  const session = getSession(sessionId)
  let extra = ''
  if (session?.worldView?.trim()) extra += WORLD_EXTRA + session.worldView.trim()
  if (session?.immersiveEnabled || session?.storyEnabled) {
    extra += MODE_EXTRA
    // 把当前沉浸卡片状态告诉模型，否则它读不到自己上一轮写过的字段
    const fields = session.immersive?.fields ?? []
    if (fields.length > 0) {
      extra += '\n【当前角色状态】' + fields.map((f) => `${f.label}=${f.value}`).join('；')
    }
  }
  if (useSettings.getState().glassEnabled) extra += SEGMENT_EXTRA
  return withGlobalPreference(base + extra, sessionId)
}

/** 会话级：沉浸模式 / 剧情模式开关 */
export const setImmersiveEnabled = (sessionId: string, enabled: boolean) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) return
  const session = getSession(sessionId)
  if (!session) return
  // 打开时若还没有初始卡片，填入默认字段
  const next: Session = {
    ...session,
    immersiveEnabled: enabled,
    ...(!enabled
      ? {}
      : {
          immersive:
            session.immersive ??
            (() => {
              const member = roleContext(sessionId).members[0]
              const fields = DEFAULT_IMMERSIVE.map((f) => ({ ...f }))
              if (member?.name) {
                const nameField = fields.find((f) => f.label === '姓名')
                if (nameField) nameField.value = member.name
              }
              return { fields, history: [] }
            })(),
        }),
  }
  updateSession(sessionId, () => next)
  persist(sessionId)
}

export const setWorldView = (sessionId: string, worldView: string) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) return
  const session = getSession(sessionId)
  if (!session) return
  updateSession(sessionId, (s) => ({ ...s, worldView }))
  persist(sessionId)
}

export const setStoryEnabled = (sessionId: string, enabled: boolean) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) return
  const session = getSession(sessionId)
  if (!session) return
  const next: Session = {
    ...session,
    storyEnabled: enabled,
    ...(!enabled ? {} : { story: session.story ?? { sprites: [], choices: [], history: [] } }),
  }
  updateSession(sessionId, () => next)
  persist(sessionId)
}

/* ---------------- 沉浸模式 ---------------- */

/** 默认沉浸卡片（还没被 AI 修改时显示） */
export const DEFAULT_IMMERSIVE: ImmersiveField[] = [
  { label: '姓名', value: '未设定' },
  { label: '在线', value: '在线' },
  { label: '情绪', value: '平静' },
  { label: '时间', value: '未知' },
  { label: '位置', value: '未知' },
]

const IMMERSIVE_HISTORY_MAX = 30

/** 更新沉浸卡片字段（label 不存在则追加）；修改前压入快照以支持回溯 */
export const setImmersiveField = (sessionId: string, label: string, value: string) => {
  if (get().importingHistory || deletingSessions.has(sessionId)) return
  const session = getSession(sessionId)
  if (!session) return
  const cur = session.immersive ?? { fields: DEFAULT_IMMERSIVE.map((f) => ({ ...f })), history: [] }
  const fields = cur.fields.some((f) => f.label === label)
    ? cur.fields.map((f) => (f.label === label ? { ...f, value } : f))
    : [...cur.fields, { label, value }]
  const history = [...cur.history, cur.fields].slice(-IMMERSIVE_HISTORY_MAX)
  updateSession(sessionId, (s) => ({ ...s, immersive: { fields, history } }))
  persist(sessionId)
}

/** 撤销到上一次沉浸卡片状态 */
export const undoImmersive = (sessionId: string) => {
  const session = getSession(sessionId)
  const cur = session?.immersive
  if (!cur || cur.history.length === 0) return
  const prev = cur.history[cur.history.length - 1]
  const history = cur.history.slice(0, -1)
  updateSession(sessionId, (s) => ({ ...s, immersive: { fields: prev, history } }))
  persist(sessionId)
}

/** 重置沉浸卡片 */
export const resetImmersive = (sessionId: string) => {
  const session = getSession(sessionId)
  if (!session) return
  updateSession(sessionId, (s) => ({
    ...s,
    immersive: { fields: DEFAULT_IMMERSIVE.map((f) => ({ ...f })), history: [] },
  }))
  persist(sessionId)
}

/* ---------------- 剧情模式 ---------------- */

/** 设置剧情背景（dataURL） */
export const setStoryBackground = (sessionId: string, dataUrl: string | undefined) => {
  const session = getSession(sessionId)
  if (!session) return
  const cur = session.story ?? { sprites: [], choices: [], history: [] }
  const history = [...cur.history, { scene: cur.scene, choices: cur.choices, background: cur.background }].slice(-20)
  updateSession(sessionId, (s) => ({ ...s, story: { ...cur, background: dataUrl, history } }))
  persist(sessionId)
}

/** 新增立绘（dataURL） */
export const addStorySprite = (sessionId: string, name: string, dataUrl: string) => {
  const session = getSession(sessionId)
  if (!session) return
  const cur = session.story ?? { sprites: [], choices: [], history: [] }
  const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  updateSession(sessionId, (s) => ({ ...s, story: { ...cur, sprites: [...cur.sprites, { id, name, dataUrl }] } }))
  persist(sessionId)
}

/** 移除立绘 */
export const removeStorySprite = (sessionId: string, spriteId: string) => {
  const session = getSession(sessionId)
  if (!session?.story) return
  updateSession(sessionId, (s) => ({
    ...s,
    story: { ...s.story!, sprites: s.story!.sprites.filter((x) => x.id !== spriteId) },
  }))
  persist(sessionId)
}

/** 设置剧情选项（AI 生成或用户自定义） */
export const setStoryChoices = (sessionId: string, choices: StoryChoice[]) => {
  const session = getSession(sessionId)
  if (!session) return
  const cur = session.story ?? { sprites: [], choices: [], history: [] }
  const history = [...cur.history, { scene: cur.scene, choices: cur.choices, background: cur.background }].slice(-20)
  updateSession(sessionId, (s) => ({ ...s, story: { ...cur, choices, history } }))
  persist(sessionId)
}

/** 设置当前场景文本 */
export const setStoryScene = (sessionId: string, scene: string | undefined) => {
  const session = getSession(sessionId)
  if (!session) return
  const cur = session.story ?? { sprites: [], choices: [], history: [] }
  const history = [...cur.history, { scene: cur.scene, choices: cur.choices, background: cur.background }].slice(-20)
  updateSession(sessionId, (s) => ({ ...s, story: { ...cur, scene, history } }))
  persist(sessionId)
}

/** 回溯剧情到上一状态 */
export const undoStory = (sessionId: string) => {
  const session = getSession(sessionId)
  const cur = session?.story
  if (!cur || cur.history.length === 0) return
  const prev = cur.history[cur.history.length - 1]
  const history = cur.history.slice(0, -1)
  updateSession(sessionId, (s) => ({
    ...s,
    story: { ...cur, scene: prev.scene, choices: prev.choices, background: prev.background, history },
  }))
  persist(sessionId)
}
