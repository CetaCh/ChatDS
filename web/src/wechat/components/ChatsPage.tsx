import { useConversations } from '../store.js'
import { gotoChat, gotoTab, openSearch } from '../mode.js'
import styles from './ChatsPage.module.css'

/** 相对时间：今天显示时分，昨天显示"昨天"，更早显示日期 */
const formatTime = (ts: number): string => {
  const d = new Date(ts)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return '昨天'
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export const ChatsPage = () => {
  const list = useConversations((s) => s.list)
  const total = list.reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerSide} />
        <h1 className={styles.title}>{total > 0 ? `消息(${total})` : '消息'}</h1>
        <span className={styles.headerSide}>
          <button type="button" className={styles.addBtn} aria-label="搜索" onClick={openSearch}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.7" />
              <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </span>
      </header>

      <div className={styles.list}>
        {list.length === 0 ? (
          <div className={styles.empty}>
            还没有会话
            <br />
            <span className={styles.emptyHint}>去通讯录里找个人开始聊</span>
            <button type="button" className={styles.emptyBtn} onClick={() => gotoTab('contacts')}>
              打开通讯录
            </button>
          </div>
        ) : (
          list.map((c) => (
            <button key={c.id} type="button" className={styles.row} onClick={() => gotoChat(c.id)}>
              <span className={styles.avatarWrap}>
                {c.avatar ? (
                  <img className={styles.avatar} src={c.avatar} alt="" />
                ) : (
                  <span className={styles.avatarFallback}>{c.name.slice(0, 1)}</span>
                )}
                {c.unread > 0 ? <span className={styles.badge}>{c.unread > 99 ? '99+' : c.unread}</span> : null}
              </span>
              <span className={styles.main}>
                <span className={styles.nameRow}>
                  <span className={styles.name}>{c.name}</span>
                  <span className={styles.time}>{formatTime(c.updatedAt)}</span>
                </span>
                <span className={styles.preview}>{c.preview || '　'}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
