import { useState } from 'react'
import { useConversations, createConversation, useMessages } from '../store.js'
import { openContactSub, gotoChat } from '../mode.js'
import styles from './SimpleList.module.css'
import form from './FormPage.module.css'

const TITLES = {
  new: '新的朋友',
  groups: '群聊',
  tags: '标签',
  official: '公众号',
} as const

/** 通讯录子页：新的朋友可添加，群聊可创建，其余为占位说明 */
export const ContactSubPage = ({ kind }: { kind: keyof typeof TITLES }) => {
  const convs = useConversations((s) => s.list)
  const groups = convs.filter((c) => c.isGroup)

  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [err, setErr] = useState('')

  const submit = () => {
    const n = name.trim()
    if (!n) { setErr('请输入昵称'); return }
    if (convs.some((c) => c.name === n)) { setErr('已经有这个名字的联系人了'); return }
    const conv = createConversation(n, '')
    setName(''); setErr(''); setAdding(false)
    gotoChat(conv.id)
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => openContactSub(null)} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className={styles.title}>{TITLES[kind]}</h1>
        {kind === 'new' || kind === 'groups' ? (
          <button type="button" className={styles.addTop} onClick={() => { setAdding(true); setErr('') }} aria-label="添加">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        ) : (
          <span className={styles.side} />
        )}
      </header>

      <div className={styles.scroll}>
        {kind === 'groups' ? (
          groups.length ? groups.map((g) => (
            <button key={g.id} type="button" className={styles.row} onClick={() => gotoChat(g.id)}>
              <span className={styles.avatarFallback}>{g.name.slice(0, 1)}</span>
              <span className={styles.main}>
                <span className={styles.name}>{g.name}</span>
                <span className={styles.desc}>群聊</span>
              </span>
            </button>
          )) : <Empty text="还没有群聊" />
        ) : kind === 'new' ? (
          <NewFriends onAdd={() => setAdding(true)} />
        ) : kind === 'tags' ? (
          <Empty text="还没有标签" />
        ) : (
          <Empty text="还没有关注的公众号" />
        )}
      </div>

      {adding ? (
        <div className={form.overlay} onMouseDown={(e) => e.target === e.currentTarget && setAdding(false)}>
          <div className={form.sheet}>
            <div className={form.sheetHead}>
              <button type="button" className={form.cancel} onClick={() => setAdding(false)}>取消</button>
              <span className={form.sheetTitle}>{kind === 'new' ? '添加朋友' : '新建群聊'}</span>
              <button type="button" className={form.done} onClick={submit}>确定</button>
            </div>
            {err ? <div className={form.error}>{err}</div> : null}
            <label className={form.field} style={{ marginTop: 14 }}>
              <span className={form.fieldLabel}>{kind === 'new' ? '昵称' : '群聊名称'}</span>
              <input
                className={form.input}
                value={name}
                onChange={(e) => { setName(e.target.value); setErr('') }}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                placeholder="输入名称"
                autoFocus
                maxLength={24}
              />
            </label>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** 新的朋友：列出可添加的推荐联系人 */
const NewFriends = ({ onAdd }: { onAdd: () => void }) => {
  const convs = useConversations((s) => s.list)

  return (
    <div>
      <button type="button" className={styles.actionRow} onClick={onAdd}>
        <span className={styles.actionIcon}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="10" cy="8" r="3.4" stroke="#fff" strokeWidth="1.7" />
            <path d="M4 19c0-3 2.7-4.8 6-4.8s6 1.8 6 4.8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M18 8h4M20 6v4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </span>
        <span className={styles.actionLabel}>添加朋友</span>
      </button>

      {convs.length === 0 ? (
        <div className={styles.empty}>还没有联系人，点上面「添加朋友」开始</div>
      ) : (
        convs.map((c) => (
          <button key={c.id} type="button" className={styles.row} onClick={() => gotoChat(c.id)}>
            {c.avatar ? (
              <img className={styles.avatar} src={c.avatar} alt="" />
            ) : (
              <span className={styles.avatarFallback}>{c.name.slice(0, 1)}</span>
            )}
            <span className={styles.main}>
              <span className={styles.name}>{c.name}</span>
              <span className={styles.desc}>{c.preview || '已添加'}</span>
            </span>
          </button>
        ))
      )}
    </div>
  )
}

const Empty = ({ text }: { text: string }) => <div className={styles.empty}>{text}</div>
