import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { pushBack } from '../../app/backStack.js'
import { newChat } from '../../services/chat/store.js'
import { useCharacters, useGroups } from '../../services/roleplay/store.js'
import { closeNewChatPicker, useNewChatPicker } from './newChatState.js'
import { startRoleplay, usePendingRole } from '../../services/roleplay/session.js'
import type { Character } from '../../services/roleplay/types.js'
import { CharacterEditor, blankCharacter } from './CharacterEditor.js'
import styles from './NewChatPicker.module.css'
import {
  IconChatOutline32,
  IconPersonOutline32,
  IconUsersOutline32,
  IconUsersOutline20,
} from '../base/icons.js'

/** 新建对话时先选类型：普通对话 / 角色聊天 / 群组 */
export const NewChatPicker = () => {
  const t = useTranslate()
  const open = useNewChatPicker((s) => s.open)
  const chars = useCharacters((s) => s.list)
  const groups = useGroups((s) => s.list)
  const [mode, setMode] = useState<'root' | 'char' | 'group'>('root')
  const [closing, setClosing] = useState(false)
  const [editingChar, setEditingChar] = useState<Character | null>(null)

  useEffect(() => {
    if (open) {
      setMode('root')
      setClosing(false)
    } else {
      setEditingChar(null)
    }
  }, [open])

  useEffect(() => (open ? pushBack(() => close()) : undefined), [open, mode, editingChar])

  if (!open) return null

  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(() => {
      closeNewChatPicker()
      setClosing(false)
    }, 180)
  }

  const pickPlain = () => {
    // 普通对话要清掉上一次「角色聊天」留下的待绑定角色，否则欢迎页还会显示那个角色
    usePendingRole.setState({ role: null })
    newChat()
    close()
  }
  const pickChar = (id: string) => {
    startRoleplay({ kind: 'char', characterId: id })
    close()
  }
  const pickGroup = (id: string) => {
    startRoleplay({ kind: 'group', groupId: id })
    close()
  }

  return createPortal(
    <div
      className={closing ? `${styles.overlay} ${styles.out}` : styles.overlay}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className={closing ? `${styles.sheet} ${styles.sheetOut}` : styles.sheet}>
        <div className={styles.handle} />
        <div className={styles.title}>
          {mode === 'root' ? '开始新对话' : mode === 'char' ? '选择角色' : '选择群组'}
        </div>

        {mode === 'root' ? (
          <div className={styles.cards}>
            <button type="button" className={styles.card} onClick={pickPlain}>
              <span className={styles.cardIcon}><IconChatOutline32 /></span>
              <span className={styles.cardTitle}>普通对话</span>
              <span className={styles.cardDesc}>直接和 AI 交流</span>
            </button>
            <button type="button" className={styles.card} onClick={() => setMode('char')}>
              <span className={styles.cardIcon}><IconPersonOutline32 /></span>
              <span className={styles.cardTitle}>角色聊天</span>
              <span className={styles.cardDesc}>
                {chars.length > 0 ? `${chars.length} 个角色` : '还没有角色'}
              </span>
            </button>
            <button type="button" className={styles.card} onClick={() => setMode('group')}>
              <span className={styles.cardIcon}><IconUsersOutline32 /></span>
              <span className={styles.cardTitle}>群组</span>
              <span className={styles.cardDesc}>
                {groups.length > 0 ? `${groups.length} 个群组` : '多角色同台'}
              </span>
            </button>
          </div>
        ) : null}

        {mode === 'char' ? (
          <div className={styles.list}>
            {chars.length === 0 ? (
              <div className={styles.empty}>还没有角色，创建一个开始吧</div>
            ) : (
              chars.map((c) => (
                <button key={c.id} type="button" className={styles.row} onClick={() => pickChar(c.id)}>
                  {c.avatar ? (
                    <img className={styles.avatar} src={c.avatar} alt="" />
                  ) : (
                    <span className={styles.avatarFallback}>{c.name.slice(0, 1)}</span>
                  )}
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{c.name}</span>
                    {c.tagline ? <span className={styles.rowDesc}>{c.tagline}</span> : null}
                  </span>
                </button>
              ))
            )}
            <button
              type="button"
              className={styles.createBtn}
              onClick={() => setEditingChar(blankCharacter())}
            >
              <span className={styles.createIcon}>+</span>
              新建角色
            </button>
            <button type="button" className={styles.back} onClick={() => setMode('root')}>
              返回
            </button>
          </div>
        ) : null}

        {mode === 'group' ? (
          <div className={styles.list}>
            {groups.length === 0 ? (
              <div className={styles.empty}>还没有群组，先到「设置 → 角色卡」创建</div>
            ) : (
              groups.map((g) => (
                <button key={g.id} type="button" className={styles.row} onClick={() => pickGroup(g.id)}>
                  <span className={styles.avatarFallback}><IconUsersOutline20 /></span>
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{g.name}</span>
                    <span className={styles.rowDesc}>
                      {(g.memberIds?.length ?? 0)} 位成员{g.scene ? ` · ${g.scene}` : ''}
                    </span>
                  </span>
                </button>
              ))
            )}
            <button type="button" className={styles.back} onClick={() => setMode('root')}>
              返回
            </button>
          </div>
        ) : null}

        <button type="button" className={styles.cancel} onClick={close}>
          {t('cancel')}
        </button>
      </div>
      {editingChar ? (
        <CharacterEditor
          value={editingChar}
          onClose={() => setEditingChar(null)}
          onSaved={(created) => {
            setEditingChar(null)
            if (created?.id) {
              startRoleplay({ kind: 'char', characterId: created.id })
              closeNewChatPicker()
            }
          }}
        />
      ) : null}
    </div>,
    document.body
  )
}
