import { openDB } from 'idb'

/** 单个会话的占用明细 */
export type SessionUsage = {
  id: string
  title: string
  updatedAt: number
  messageCount: number
  messageBytes: number
  fileBytes: number
  /** 该会话引用的文件数 */
  fileCount: number
}

/** 存储占用总览 */
export type StorageUsage = {
  sessions: SessionUsage[]
  messages: number
  files: number
  ttsCache: number
  /** 导入对话时下载的临时文件（原生缓存目录） */
  downloadCache: number
  config: number
  total: number
}

const bytesOf = (v: unknown): number => {
  try {
    const s = typeof v === 'string' ? v : JSON.stringify(v, (_k, val) => (val instanceof Blob ? undefined : val))
    return new Blob([s ?? '']).size
  } catch {
    return 0
  }
}

const lsBytes = (key: string): number => {
  try {
    const v = localStorage.getItem(key)
    return v ? new Blob([v]).size : 0
  } catch {
    return 0
  }
}

/** 统计：按会话拆分 + 全局分类 */
export const measureStorage = async (): Promise<StorageUsage> => {
  const sessions: SessionUsage[] = []
  let files = 0
  try {
    const db = await openDB('chat-demo')
    const fileSizes = new Map<string, number>()
    if (db.objectStoreNames.contains('files')) {
      const all = (await db.getAll('files')) as { id: string; blob: Blob }[]
      for (const f of all) {
        const size = f.blob?.size ?? 0
        fileSizes.set(f.id, size)
        files += size
      }
    }
    if (db.objectStoreNames.contains('sessions')) {
      const all = await db.getAll('sessions')
      for (const s of all as {
        id: string
        title?: string
        updatedAt?: number
        messages?: unknown[]
      }[]) {
        const msgBytes = bytesOf(s)
        // 该会话引用的文件：从消息里提取 fileId
        let fileBytes = 0
        let fileCount = 0
        const seen = new Set<string>()
        const visit = (node: unknown) => {
          if (!node || typeof node !== 'object') return
          if (Array.isArray(node)) {
            node.forEach(visit)
            return
          }
          const o = node as Record<string, unknown>
          if (typeof o.fileId === 'string' && !seen.has(o.fileId)) {
            seen.add(o.fileId)
            const size = fileSizes.get(o.fileId)
            if (size != null) {
              fileBytes += size
              fileCount++
            }
          }
          Object.values(o).forEach(visit)
        }
        visit(s.messages ?? [])
        sessions.push({
          id: s.id,
          title: s.title || '未命名对话',
          updatedAt: s.updatedAt ?? 0,
          messageCount: s.messages?.length ?? 0,
          messageBytes: msgBytes,
          fileBytes,
          fileCount,
        })
      }
    }
  } catch {
    /* ignore */
  }
  const messages = sessions.reduce((a, b) => a + b.messageBytes, 0)
  const ttsCache = lsBytes('chat-demo:tts-cache')
  // 下载缓存在原生缓存目录，通过桥读取
  let downloadCache = 0
  try {
    const n = (window as unknown as { DSFC_NATIVE?: { downloadCacheSize?: () => number } })
      .DSFC_NATIVE?.downloadCacheSize?.()
    if (typeof n === 'number') downloadCache = n
  } catch {
    /* ignore */
  }
  let config = 0
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || !k.startsWith('chat-demo:')) continue
      if (k === 'chat-demo:tts-cache') continue
      config += lsBytes(k)
    }
  } catch {
    /* ignore */
  }
  sessions.sort((a, b) => b.updatedAt - a.updatedAt)
  return {
    sessions, messages, files, ttsCache, downloadCache, config,
    total: messages + files + ttsCache + downloadCache + config,
  }
}

/** 删除指定会话（含其独占文件） */
export const deleteSessions = async (ids: string[]) => {
  if (!ids.length) return
  try {
    const db = await openDB('chat-demo')
    const tx = db.transaction(['sessions', 'files'], 'readwrite')
    for (const id of ids) {
      await tx.objectStore('sessions').delete(id)
      // 对应文件也一起删
      const idx = (tx.objectStore('files') as unknown as {
        index?: (n: string) => { getAll: (k: string) => Promise<unknown[]> }
      }).index
      if (idx) {
        try {
          const keys = await idx('fileIds').getAll(id)
          for (const k of keys) {
            await tx.objectStore('files').delete(k as string)
          }
        } catch {
          /* 没有该索引就跳过 */
        }
      }
    }
    await tx.done
  } catch {
    /* ignore */
  }
}

/** 清空下载缓存 */
export const clearDownloadCache = () => {
  try {
    ;(window as unknown as { DSFC_NATIVE?: { clearDownloadCache?: () => number } })
      .DSFC_NATIVE?.clearDownloadCache?.()
  } catch {
    /* ignore */
  }
}

/** 清空语音缓存 */
export const clearTtsCache = () => {
  try {
    localStorage.removeItem('chat-demo:tts-cache')
  } catch {
    /* ignore */
  }
}

/** 清空除凭据外的全部配置 */
export const clearConfig = () => {
  const KEEP = new Set([
    'chat-demo:api-key',
    'chat-demo:providers',
    'chat-demo:advanced-providers',
  ])
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith('chat-demo:') && !KEEP.has(k)) keys.push(k)
    }
    keys.forEach((k) => localStorage.removeItem(k))
  } catch {
    /* ignore */
  }
}

/** 全部清除：会话、文件、语音缓存、配置（保留凭据） */
export const clearAll = async () => {
  try {
    const db = await openDB('chat-demo')
    if (db.objectStoreNames.contains('sessions')) await db.clear('sessions')
    if (db.objectStoreNames.contains('files')) await db.clear('files')
  } catch {
    /* ignore */
  }
  clearTtsCache()
  clearConfig()
}
