import { useEffect, useRef, useState } from 'react'
import { useConversations, useMessages, useProfile, pushMessage, clearUnread, updateMessageText } from '../store.js'
import { gotoTab } from '../mode.js'
import { askWechatAI } from '../ai.js'
import type { WechatMessage } from '../types.js'
import styles from './ChatDetailPage.module.css'

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

const formatDay = (ts: number) => {
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const ChatDetailPage = ({ conversationId }: { conversationId: string }) => {
  const conv = useConversations((s) => s.list.find((c) => c.id === conversationId))
  const msgs = useMessages((s) => s.map[conversationId] ?? [])
  const profile = useProfile((s) => s.profile)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    clearUnread(conversationId)
  }, [conversationId])

  // 离开页面时中断未完成的请求
  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [msgs.length])

  if (!conv) return null

  /** 发消息：先进本地，再请求真实 AI 回复 */
  const send = async () => {
    const text = draft.trim()
    if (!text || sending) return
    setDraft('')
    const mine: WechatMessage = {
      id: uid(), conversationId, from: 'me', text, createdAt: Date.now(),
    }
    pushMessage(mine)
    setSending(true)

    const replyId = uid()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    // 先插入空消息占位，边收边更新
    pushMessage({
      id: replyId, conversationId, from: 'other',
      senderName: conv.name, senderAvatar: conv.avatar,
      text: '', createdAt: Date.now(),
    })

    try {
      await askWechatAI({
        characterId: conv.characterId,
        history: msgs,
        prompt: text,
        signal: ctrl.signal,
        onDelta: (t) => updateMessageText(conversationId, replyId, t),
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      updateMessageText(conversationId, replyId, `（发送失败：${msg}）`)
    } finally {
      setSending(false)
      abortRef.current = null
    }
  }

  /** 把连续消息按时间分组，超过 5 分钟插入时间条 */
  const blocks: { day: string; items: WechatMessage[] }[] = []
  let lastTs = 0
  for (const m of msgs) {
    const needNew = !blocks.length || m.createdAt - lastTs > 5 * 60 * 1000
    if (needNew) blocks.push({ day: formatDay(m.createdAt), items: [m] })
    else blocks[blocks.length - 1].items.push(m)
    lastTs = m.createdAt
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.backBtn} onClick={() => gotoTab('chats')} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className={styles.title}>{conv.name}</h1>
        <button type="button" className={styles.moreBtn} aria-label="更多">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" />
          </svg>
        </button>
      </header>

      <div className={styles.scroll}>
        {msgs.length === 0 ? (
          <div className={styles.empty}>还没有消息，说点什么吧</div>
        ) : (
          blocks.map((b, bi) => (
            <div key={bi}>
              <div className={styles.timeDivider}>{b.day}</div>
              {b.items.map((m) => (
                <div key={m.id} className={m.from === 'me' ? styles.rowMe : styles.rowOther}>
                  {m.from === 'other' ? (
                    m.senderAvatar ? (
                      <img className={styles.avatar} src={m.senderAvatar} alt="" />
                    ) : (
                      <span className={styles.avatarFallback}>{(m.senderName ?? conv.name).slice(0, 1)}</span>
                    )
                  ) : null}
                  <div className={m.from === 'me' ? styles.bubbleMe : styles.bubbleOther}>{m.text}</div>
                  {m.from === 'me' ? (
                    profile.avatar ? (
                      <img className={styles.avatar} src={profile.avatar} alt="" />
                    ) : (
                      <span className={styles.avatarFallback}>{profile.name.slice(0, 1)}</span>
                    )
                  ) : null}
                </div>
              ))}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className={styles.inputBar}>
        <button type="button" className={styles.iconBtn} aria-label="语音">
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.5" />
            <path d="M9.5 10v4M12 8.5v7M14.5 10v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        <div className={styles.inputBox}>
          <textarea
            className={styles.input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send()
              }
            }}
            placeholder=""
            rows={1}
          />
          <button type="button" className={styles.micBtn} aria-label="语音输入">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <rect x="9.2" y="3" width="5.6" height="10.5" rx="2.8" stroke="currentColor" strokeWidth="1.5" />
              <path d="M6 11.5a6 6 0 0012 0M12 17.5V21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <button type="button" className={styles.iconBtn} aria-label="表情">
          <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="9" cy="10" r="1.15" fill="currentColor" />
            <circle cx="15" cy="10" r="1.15" fill="currentColor" />
            <path d="M8.4 14.2c.9 1.4 2.1 2.1 3.6 2.1s2.7-.7 3.6-2.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          className={draft.trim() ? styles.sendBtn : styles.plusBtn}
          onClick={() => (draft.trim() ? void send() : undefined)}
          aria-label={draft.trim() ? '发送' : '更多'}
        >
          {draft.trim() ? (
            <span>发送</span>
          ) : (
            <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M12 7.6v8.8M7.6 12h8.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  )
}
