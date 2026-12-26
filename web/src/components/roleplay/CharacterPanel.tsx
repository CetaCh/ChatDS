import { useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import {
  useCharacters, useGroups, saveCharacter, deleteCharacter,
  saveGroup, deleteGroup, buildShareText, decodeShare, importShare,
  useMyPersona, saveMyPersona,
} from '../../services/roleplay/store.js'
import type { Character } from '../../services/roleplay/types.js'
import { CharacterEditor, blankCharacter, Field } from './CharacterEditor.js'
import { RemoteCardsSheet } from './RemoteCardsSheet.js'
import styles from './CharacterPanel.module.css'

/** 角色卡管理：列表 / 编辑 / 分享 / 导入，以及群组 */
export const CharacterPanel = () => {
  const chars = useCharacters((s) => s.list)
  const groups = useGroups((s) => s.list)
  const [editing, setEditing] = useState<Character | null>(null)
  const [tab, setTab] = useState<'chars' | 'groups'>('chars')
  const [remoteOpen, setRemoteOpen] = useState(false)

  const me = useMyPersona((st) => st.me)
  const meFileRef = useRef<HTMLInputElement>(null)

  return (
    <div className={styles.panel}>
      {/* 我的形象：角色对话里显示的头像与名字 */}
      <div className={styles.meRow}>
        {me.avatar ? (
          <img className={styles.meAvatar} src={me.avatar} alt="" />
        ) : (
          <span className={styles.meAvatarFallback}>{(me.name || '我').slice(0, 1)}</span>
        )}
        <div className={styles.meText}>
          <input
            className={styles.meNameInput}
            value={me.name}
            maxLength={16}
            placeholder="我的名字"
            onChange={(e) => saveMyPersona({ name: e.target.value })}
          />
          <span className={styles.meHint}>角色对话中显示为你的头像与名字</span>
        </div>
        <button type="button" className={styles.ghostBtn} onClick={() => meFileRef.current?.click()}>
          换头像
        </button>
        <input
          ref={meFileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f || f.size > 500 * 1024) return
            const r = new FileReader()
            r.onload = () => saveMyPersona({ avatar: String(r.result ?? '') })
            r.readAsDataURL(f)
          }}
        />
      </div>

      <div className={styles.tabs}>
        <button
          type="button"
          className={tab === 'chars' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
          onClick={() => setTab('chars')}
        >
          角色（{chars.length}）
        </button>
        <button
          type="button"
          className={tab === 'groups' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
          onClick={() => setTab('groups')}
        >
          群组（{groups.length}）
        </button>
      </div>

      {tab === 'chars' ? (
        <>
          <div className={styles.toolbar}>
            <Button variant="primary" size="m" onClick={() => setEditing(blankCharacter())}>
              新建角色
            </Button>
            <Button variant="outlined" size="m" onClick={() => setRemoteOpen(true)}>
              角色卡市场
            </Button>
            <ImportButton />
          </div>
          {chars.length === 0 ? (
            <div className={styles.empty}>还没有角色。新建一个，或粘贴别人分享的角色卡。</div>
          ) : (
            chars.map((c) => (
              <div key={c.id} className={styles.row}>
                {c.avatar ? (
                  <img className={styles.avatar} src={c.avatar} alt="" />
                ) : (
                  <span className={styles.avatarFallback}>{c.name.slice(0, 1)}</span>
                )}
                <div className={styles.rowText}>
                  <div className={styles.rowName}>{c.name}</div>
                  <div className={styles.rowDesc}>
                    {c.tagline || c.persona.slice(0, 40) || '未填写设定'}
                  </div>
                </div>
                <Button variant="outlined" size="s" onClick={() => setEditing(c)}>
                  编辑
                </Button>
              </div>
            ))
          )}
        </>
      ) : (
        <GroupPanel />
      )}

      {editing ? (
        <CharacterEditor
          value={editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      ) : null}
      {remoteOpen ? <RemoteCardsSheet onClose={() => setRemoteOpen(false)} /> : null}
    </div>
  )
}

/** 导入：粘贴 ChatDS:// 分享串 */
const ImportButton = () => {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open) {
    return (
      <Button variant="outlined" size="m" onClick={() => setOpen(true)}>
        导入角色卡
      </Button>
    )
  }
  return (
    <div className={styles.importBox}>
      <textarea
        className={styles.textarea}
        placeholder="把 ChatDS:// 开头的那行粘贴到这里"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
      />
      <div className={styles.importActions}>
        <Button variant="outlined" size="s" onClick={() => { setOpen(false); setText('') }}>
          取消
        </Button>
        <Button
          variant="primary"
          size="s"
          onClick={() => {
            const pack = decodeShare(text)
            if (!pack) { showToast(t('toastShareUnrecognized')); return }
            const added = importShare(pack)
            showToast(t('toastImportedRoles', { count: added.length }))
            setOpen(false)
            setText('')
          }}
        >
          导入
        </Button>
      </div>
    </div>
  )
}

/** 群组管理 */
const GroupPanel = () => {
  const t = useTranslate()
  const chars = useCharacters((s) => s.list)
  const groups = useGroups((s) => s.list)
  const [name, setName] = useState('')
  const [scene, setScene] = useState('')
  const [picked, setPicked] = useState<string[]>([])

  return (
    <div className={styles.groupPanel}>
      <div className={styles.groupForm}>
        <Field label="群组名">
          <input className={styles.input} value={name}
            onChange={(e) => setName(e.target.value)} placeholder="例如：深夜便利店" />
        </Field>
        <Field label="共同场景">
          <textarea className={styles.textarea} rows={2} value={scene}
            onChange={(e) => setScene(e.target.value)}
            placeholder="所有人共享的背景设定" />
        </Field>
        <Field label={`选择成员（${picked.length}）`}>
          <div className={styles.memberList}>
            {chars.length === 0 ? (
              <div className={styles.empty}>先创建至少一个角色</div>
            ) : (
              chars.map((c) => {
                const on = picked.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={on ? `${styles.chip} ${styles.chipOn}` : styles.chip}
                    onClick={() =>
                      setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))
                    }
                  >
                    {c.name}
                  </button>
                )
              })
            )}
          </div>
        </Field>
        <Button
          variant="primary"
          size="m"
          onClick={() => {
            if (!name.trim()) { showToast(t('toastGroupNameEmpty')); return }
            if (picked.length < 2) { showToast(t('toastGroupMinMembers')); return }
            saveGroup({ name, scene, memberIds: picked })
            setName(''); setScene(''); setPicked([])
            showToast(t('toastGroupCreated'))
          }}
        >
          创建群组
        </Button>
      </div>

      {groups.map((g) => (
        <div key={g.id} className={styles.row}>
          <span className={styles.avatarFallback}>👥</span>
          <div className={styles.rowText}>
            <div className={styles.rowName}>{g.name}</div>
            <div className={styles.rowDesc}>
              {g.memberIds.length} 位成员{g.scene ? ` · ${g.scene}` : ''}
            </div>
          </div>
          <Button variant="outlined" size="s"
            onClick={() => { deleteGroup(g.id); showToast(t('toastDeleted')) }}>
            删除
          </Button>
        </div>
      ))}
    </div>
  )
}
