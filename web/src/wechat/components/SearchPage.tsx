import { useMemo, useState } from 'react'
import { useConversations, useMessages } from '../store.js'
import { closeSearch, gotoChat } from '../mode.js'
import styles from './SimpleList.module.css'

/** 搜索：按昵称或消息内容过滤 */
export const SearchPage = () => {
  const convs = useConversations((s) => s.list)
  const msgs = useMessages((s) => s.map)
  const [q, setQ] = useState('')

  const result = useMemo(() => {
    const k = q.trim().toLowerCase()
    if (!k) return []
    return convs.filter((c) => {
      if (c.name.toLowerCase().includes(k)) return true
      return (msgs[c.id] ?? []).some((m) => m.text.toLowerCase().includes(k))
    })
  }, [q, convs, msgs])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={closeSearch} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <input
          className={styles.searchInput}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索"
          autoFocus
        />
        <span className={styles.side} />
      </header>

      <div className={styles.scroll}>
        {q.trim() === '' ? (
          <div className={styles.empty}>输入关键词搜索联系人与消息</div>
        ) : result.length === 0 ? (
          <div className={styles.empty}>没有找到相关内容</div>
        ) : (
          result.map((c) => (
            <button key={c.id} type="button" className={styles.row} onClick={() => gotoChat(c.id)}>
              {c.avatar ? (
                <img className={styles.avatar} src={c.avatar} alt="" />
              ) : (
                <span className={styles.avatarFallback}>{c.name.slice(0, 1)}</span>
              )}
              <span className={styles.main}>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.desc}>{c.preview || '点击查看'}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
