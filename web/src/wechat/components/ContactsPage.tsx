import { useMemo } from 'react'
import { useState } from 'react'
import { useConversations, deleteConversation } from '../store.js'
import { gotoChat, openContactSub, openSearch, openImport } from '../mode.js'
import styles from './ContactsPage.module.css'

/** 取首字母，非中文按原字符大写 */
const initial = (name: string): string => {
  const c = name.trim()[0] ?? '#'
  if (/[a-zA-Z]/.test(c)) return c.toUpperCase()
  return c
}

const ENTRIES = [
  { label: '新的朋友', color: '#E8A33D', icon: 'user-add', kind: 'new' as const },
  { label: '群聊', color: '#3E9E5C', icon: 'group', kind: 'groups' as const },
  { label: '标签', color: '#4A85D6', icon: 'tag', kind: 'tags' as const },
  { label: '公众号', color: '#4A85D6', icon: 'book', kind: 'official' as const },
]

export const ContactsPage = () => {
  const convs = useConversations((s) => s.list)
  // 长按或点右边菜单删除联系人
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const target = confirmDel ? convs.find((c) => c.id === confirmDel) : null

  const grouped = useMemo(() => {
    const map = new Map<string, typeof convs>()
    for (const c of convs) {
      const k = initial(c.name)
      if (!map.has(k)) map.set(k, [])
      map.get(k)!.push(c)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh'))
  }, [convs])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerSide} />
        <h1 className={styles.title}>通讯录</h1>
        <span className={styles.headerSide}>
          <button type="button" className={styles.searchBtn} onClick={() => openImport(true)} aria-label="导入会话">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path d="M12 4v11M8 11l4 4 4-4M5 19h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" className={styles.searchBtn} onClick={openSearch} aria-label="搜索">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.7" />
              <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </span>
      </header>

      <div className={styles.scroll}>
        {ENTRIES.map((e) => (
          <button key={e.label} type="button" className={styles.entry} onClick={() => openContactSub(e.kind)}>
            <span className={styles.entryIcon} style={{ background: e.color }}>
              <EntryIcon kind={e.icon} />
            </span>
            <span className={styles.entryLabel}>{e.label}</span>
          </button>
        ))}

        {grouped.map(([letter, items]) => (
          <div key={letter}>
            <div className={styles.letter}>{letter}</div>
            {items.map((c) => (
              <div key={c.id} className={styles.personRow}>
                <button type="button" className={styles.person} onClick={() => gotoChat(c.id)}>
                  {c.avatar ? (
                    <img className={styles.avatar} src={c.avatar} alt="" />
                  ) : (
                    <span className={styles.avatarFallback}>{c.name.slice(0, 1)}</span>
                  )}
                  <span className={styles.name}>{c.name}</span>
                </button>
                <button
                  type="button"
                  className={styles.delBtn}
                  aria-label={`删除 ${c.name}`}
                  onClick={() => setConfirmDel(c.id)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M5 7h14M10 7V5h4v2M8 7l1 12h6l1-12" stroke="currentColor" strokeWidth="1.6"
                      strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        ))}

        {convs.length === 0 ? (
          <div className={styles.empty}>还没有联系人</div>
        ) : null}
      </div>

      {target ? (
        <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && setConfirmDel(null)}>
          <div className={styles.confirm}>
            <div className={styles.confirmTitle}>删除联系人</div>
            <div className={styles.confirmText}>
              删除「{target.name}」及其全部聊天记录？此操作不可恢复。
            </div>
            <div className={styles.confirmActions}>
              <button type="button" className={styles.cancelBtn} onClick={() => setConfirmDel(null)}>
                取消
              </button>
              <button
                type="button"
                className={styles.deleteBtn}
                onClick={() => {
                  deleteConversation(target.id)
                  setConfirmDel(null)
                }}
              >
                删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

const EntryIcon = ({ kind }: { kind: string }) => {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none' }
  if (kind === 'user-add')
    return (
      <svg {...common}>
        <circle cx="10" cy="8" r="3.4" stroke="#fff" strokeWidth="1.7" />
        <path d="M4 19c0-3 2.7-4.8 6-4.8s6 1.8 6 4.8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M18 8h4M20 6v4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    )
  if (kind === 'group')
    return (
      <svg {...common}>
        <circle cx="9" cy="9" r="3.2" stroke="#fff" strokeWidth="1.7" />
        <circle cx="16" cy="10" r="2.4" stroke="#fff" strokeWidth="1.7" />
        <path d="M3 19c0-2.8 2.6-4.5 6-4.5s6 1.7 6 4.5" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    )
  if (kind === 'tag')
    return (
      <svg {...common}>
        <path d="M4 11V5a1 1 0 011-1h6l8 8-7 7-8-8z" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="8" cy="8" r="1.3" fill="#fff" />
      </svg>
    )
  return (
    <svg {...common}>
      <path d="M4 5h7v13H4zM13 5h7v13h-7z" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  )
}
