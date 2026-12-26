import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import { pushBack } from '../../app/backStack.js'
import { saveCharacter, deleteCharacter, buildShareText } from '../../services/roleplay/store.js'
import type { Character } from '../../services/roleplay/types.js'
import styles from './CharacterEditor.module.css'

/** 角色编辑弹层 */
export const CharacterEditor = ({
  value, onClose, onSaved,
}: {
  value: Character
  onClose: () => void
  onSaved: (created?: Character) => void
}) => {
  const t = useTranslate()
  const [draft, setDraft] = useState<Character>(value)
  const fileRef = useRef<HTMLInputElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => pushBack(() => onCloseRef.current()), [])
  const set = <K extends keyof Character>(k: K, v: Character[K]) =>
    setDraft((d) => ({ ...d, [k]: v }))

  const pickAvatar = (file: File) => {
    if (file.size > 400 * 1024) { showToast(t('toastAvatarTooLarge')); return }
    const reader = new FileReader()
    reader.onload = () => set('avatar', String(reader.result ?? ''))
    reader.readAsDataURL(file)
  }

  return createPortal(
    <div className={styles.page}>
      <div className={styles.header}>
        <button type="button" className={styles.back} onClick={onClose} aria-label={t('cancel')}>‹</button>
        <div className={styles.editorTitle}>{value.id ? '编辑角色' : '新建角色'}</div>
        <button
          type="button"
          className={styles.save}
          onClick={() => {
            if (!draft.name.trim()) {
              showToast(t('toastCharNameEmpty'))
              return
            }
            const saved = saveCharacter(draft)
            onSaved(saved)
          }}
        >
          保存
        </button>
      </div>
      <div className={styles.body}>
        <div className={styles.form}>
          <div className={styles.avatarRow}>
            {draft.avatar ? (
              <img className={styles.avatarBig} src={draft.avatar} alt="" />
            ) : (
              <span className={styles.avatarBigFallback}>
                {(draft.name || '?').slice(0, 1)}
              </span>
            )}
            <div className={styles.avatarActions}>
              <Button variant="outlined" size="s" onClick={() => fileRef.current?.click()}>
                选择头像
              </Button>
              {draft.avatar ? (
                <Button variant="outlined" size="s" onClick={() => set('avatar', '')}>
                  清除
                </Button>
              ) : null}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) pickAvatar(f)
              }}
            />
          </div>

          <Field label="角色名">
            <input className={styles.input} value={draft.name}
              onChange={(e) => set('name', e.target.value)} placeholder="必填" />
          </Field>
          <Field label="一句话简介">
            <input className={styles.input} value={draft.tagline}
              onChange={(e) => set('tagline', e.target.value)} placeholder="例如：毒舌但可靠的学姐" />
          </Field>
          <Field label="人设设定">
            <textarea className={styles.textarea} rows={5} value={draft.persona}
              onChange={(e) => set('persona', e.target.value)}
              placeholder="性格、背景、说话方式…" />
          </Field>
          <Field label="开场白">
            <textarea className={styles.textarea} rows={2} value={draft.greeting}
              onChange={(e) => set('greeting', e.target.value)}
              placeholder="角色说的第一句话" />
          </Field>
          <Field label="说话风格">
            <input className={styles.input} value={draft.style}
              onChange={(e) => set('style', e.target.value)} placeholder="例如：简短、古风、带点口癖" />
          </Field>
          <Field label="永久记忆">
            <textarea className={styles.textarea} rows={4} value={draft.memory}
              onChange={(e) => set('memory', e.target.value)}
              placeholder="写在这里的设定，每一轮对话都会带上" />
          </Field>
        </div>
        <div className={styles.editorActions}>
          {value.id ? (
            <Button variant="dangerOutlined" size="m"
              onClick={() => { deleteCharacter(value.id); onSaved() }}>
              删除
            </Button>
          ) : null}
        </div>

        {value.id ? (
          <Button
            variant="outlined"
            size="m"
            className={styles.shareBtn}
            onClick={async () => {
              const text = buildShareText({ v: 1, type: 'char', chars: [draft] })
              try {
                await navigator.clipboard.writeText(text)
                showToast(t('toastShareCopied'))
              } catch {
                showToast(t('toastCopyFailedManual'))
              }
            }}
          >
            生成分享文案
          </Button>
        ) : null}
      </div>
    </div>,
    document.body
  )
}

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className={styles.field}>
    <span className={styles.fieldLabel}>{label}</span>
    {children}
  </label>
)



/** 空白角色（新建用） */
export const blankCharacter = (): Character => ({
  id: '', name: '', tagline: '', avatar: '', persona: '',
  greeting: '', style: '', memory: '', createdAt: 0, updatedAt: 0,
})
