import { useState } from 'react'
import { useChatStore } from '../../services/chat/store.js'
import { useCharacters } from '../../services/roleplay/store.js'
import { getSessionRole } from '../../services/roleplay/session.js'
import { useConversations, createConversation, useMessages, pushMessage } from '../store.js'
import { openImport, gotoChat } from '../mode.js'
import styles from './SimpleList.module.css'
import form from './FormPage.module.css'

/** 从原生会话导入到仿聊模式：由用户勾选，普通对话默认不选 */
export const ImportPage = () => {
  const sessions = useChatStore((s) => s.sessions)
  const chars = useCharacters((s) => s.list)
  const convs = useConversations((s) => s.list)
  const imported = new Set(convs.map((c) => c.sourceSessionId).filter(Boolean))

  // 已导入的默认不勾选
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [done, setDone] = useState<number | null>(null)

  const toggle = (id: string) => {
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  const confirm = () => {
    let count = 0
    for (const id of picked) {
      const s = sessions.find((x) => x.id === id)
      if (!s) continue
      const role = getSessionRole(id)
      const char = role && role.kind === 'char' ? chars.find((c) => c.id === role.characterId) : undefined
      const conv = createConversation(
        s.title || char?.name || '未命名会话',
        char?.avatar ?? ''
      )
      // 记录来源与角色绑定
      useConversations.setState((st) => ({
        list: st.list.map((c) =>
          c.id === conv.id
            ? { ...c, sourceSessionId: id, characterId: char?.id }
            : c
        ),
      }))
      count++
    }
    setDone(count)
    setTimeout(() => openImport(false), 900)
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => openImport(false)} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className={styles.title}>导入会话</h1>
        <button type="button" className={styles.addTop} onClick={confirm} disabled={picked.size === 0}>
          <span style={{ fontSize: 14 }}>导入</span>
        </button>
      </header>

      <div className={styles.scroll}>
        <div className={styles.hint}>
          勾选要导入到仿聊模式的会话。角色对话会带上人设，普通对话默认不选，你可以自己决定。
        </div>

        {sessions.length === 0 ? (
          <div className={styles.empty}>原生界面还没有任何会话</div>
        ) : (
          sessions.map((s) => {
            const role = getSessionRole(s.id)
            const char = role && role.kind === 'char' ? chars.find((c) => c.id === role.characterId) : undefined
            const isRole = Boolean(char)
            const was = imported.has(s.id)
            const on = picked.has(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className={styles.row}
                onClick={() => !was && toggle(s.id)}
                disabled={was}
              >
                <span className={styles.check}>
                  {was ? (
                    <span className={styles.checkDone}>已导入</span>
                  ) : (
                    <span className={on ? `${styles.box} ${styles.boxOn}` : styles.box}>
                      {on ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                          <path d="M5 12.5l4.5 4.5L19 7" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : null}
                    </span>
                  )}
                </span>
                <span className={styles.main}>
                  <span className={styles.name}>{s.title || '未命名会话'}</span>
                  <span className={styles.desc}>
                    {isRole ? `角色 · ${char!.name}` : '普通对话'}
                  </span>
                </span>
              </button>
            )
          })
        )}
      </div>

      {done !== null ? <div className={form.toast}>已导入 {done} 个会话</div> : null}
    </div>
  )
}
