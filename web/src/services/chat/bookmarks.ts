import { create } from 'zustand'

/** 消息书签：按会话保存被标记的消息 id（localStorage 持久化） */
type BookmarkState = {
  /** sessionId -> messageId[] */
  bySession: Record<string, string[]>
}

const KEY = 'chat-demo:bookmarks'

const readAll = (): Record<string, string[]> => {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    const o = JSON.parse(raw)
    return o && typeof o === 'object' ? o : {}
  } catch {
    return {}
  }
}

const writeAll = (bySession: Record<string, string[]>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(bySession))
  } catch {
    /* ignore */
  }
}

export const useBookmarks = create<BookmarkState>(() => ({ bySession: readAll() }))

export const toggleBookmark = (sessionId: string, messageId: string) => {
  useBookmarks.setState((prev) => {
    const cur = prev.bySession[sessionId] ?? []
    const next = cur.includes(messageId)
      ? cur.filter((id) => id !== messageId)
      : [...cur, messageId]
    const bySession = { ...prev.bySession, [sessionId]: next }
    writeAll(bySession)
    return { bySession }
  })
}

export const isBookmarked = (sessionId: string, messageId: string): boolean =>
  (useBookmarks.getState().bySession[sessionId] ?? []).includes(messageId)
