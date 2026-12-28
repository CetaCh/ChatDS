import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { useBookmarks } from '../../services/chat/bookmarks.js'
import { selectSession, useChatStore } from '../../services/chat/store.js'
import { jumpToBookmarkedMessage } from '../../services/chat/bookmarkJump.js'
import { loadSession } from '../../services/chat/db.js'
import type { Message } from '../../services/chat/types.js'
import { IconBookmarkFill16 } from '../base/icons.js'
import { closeSettings } from './settingsDialogState.js'
import styles from './BookmarksPage.module.css'

type Entry = {
  sessionId: string
  sessionTitle: string
  messageId: string
  role: 'user' | 'assistant'
  preview: string
  createdAt: number
}

const textOf = (m: Message): string => {
  if (m.role === 'user') return m.content
  return m.blocks
    .filter((b) => b.type === 'text')
    .map((b) => (b.type === 'text' ? b.text : ''))
    .join(' ')
}

/** 书签统一浏览：列出所有会话里被收藏的消息，点一条跳到对应会话并定位到该消息 */
export const BookmarksPage = () => {
  const t = useTranslate()
  const bySession = useBookmarks((s) => s.bySession)
  const sessions = useChatStore((s) => s.sessions)
  const cache = useChatStore((s) => s.sessionCache)
  const [loaded, setLoaded] = useState<Record<string, Message[]>>({})
  const sessionIds = useMemo(() => Object.keys(bySession), [bySession])

  useEffect(() => {
    let cancelled = false
    const missing = sessionIds.filter((id) => !cache[id] && !loaded[id])
    if (missing.length === 0) return () => { cancelled = true }
    void Promise.all(
      missing.map(async (id) => {
        try {
          const s = await loadSession(id)
          if (s && !cancelled) {
            setLoaded((prev) => ({ ...prev, [id]: s.messages }))
          }
        } catch {
          /* ignore */
        }
      })
    )
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionIds.join(','), cache])

  const entries: Entry[] = useMemo(() => {
    const out: Entry[] = []
    for (const sid of sessionIds) {
      const msgIds = bySession[sid] ?? []
      const msgs = cache[sid]?.messages ?? loaded[sid]
      const session = sessions.find((s) => s.id === sid)
      const title = session?.title || t('bookmarkUntitledSession')
      const byId = new Map((msgs ?? []).map((m) => [m.id, m]))
      for (const mid of msgIds) {
        const m = byId.get(mid)
        const text = m ? textOf(m) : ''
        out.push({
          sessionId: sid,
          sessionTitle: title,
          messageId: mid,
          role: m?.role === 'assistant' ? 'assistant' : 'user',
          preview: text.replace(/\s+/g, ' ').slice(0, 120),
          createdAt: m?.createdAt ?? session?.updatedAt ?? 0,
        })
      }
    }
    return out.sort((a, b) => b.createdAt - a.createdAt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bySession, sessionIds, sessions, cache, loaded])

  const open = (e: Entry) => {
    closeSettings()
    selectSession(e.sessionId)
    jumpToBookmarkedMessage(e.messageId)
  }

  if (entries.length === 0) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>{t('bookmarkEmpty')}</div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.count}>{t('bookmarkCount').replace('{n}', String(entries.length))}</div>
      <div className={styles.card}>
        {entries.map((e) => (
          <button
            key={`${e.sessionId}:${e.messageId}`}
            type="button"
            className={styles.row}
            onClick={() => open(e)}
          >
            <span className={styles.icon} aria-hidden="true">
              <IconBookmarkFill16 />
            </span>
            <span className={styles.main}>
              <span className={styles.titleRow}>
                <span className={styles.title}>{e.sessionTitle}</span>
                <span className={styles.role}>{e.role === 'user' ? t('bookmarkRoleUser') : t('bookmarkRoleAssistant')}</span>
              </span>
              <span className={styles.preview}>{e.preview || t('bookmarkNoPreview')}</span>
            </span>
            <span className={styles.chev}>›</span>
          </button>
        ))}
      </div>
    </div>
  )
}
