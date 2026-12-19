import { useRef, useState } from 'react'
import { useProfile, saveProfile } from '../store.js'
import { closeProfile } from '../mode.js'
import styles from './FormPage.module.css'

/** 个人资料编辑（全屏页） */
export const ProfilePage = () => {
  const profile = useProfile((s) => s.profile)
  const [draft, setDraft] = useState(profile)
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
    setDraft((d) => ({ ...d, [k]: v }))

  const save = () => {
    if (!draft.name.trim()) { setErr('昵称不能为空'); return }
    saveProfile({ ...draft, name: draft.name.trim() })
    closeProfile()
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={closeProfile} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className={styles.title}>编辑资料</h1>
        <button type="button" className={styles.done} onClick={save}>保存</button>
      </header>

      <div className={styles.scroll}>
        <div className={styles.avatarRow}>
          {draft.avatar ? (
            <img className={styles.bigAvatar} src={draft.avatar} alt="" />
          ) : (
            <span className={styles.bigAvatarFallback}>{(draft.name || '?').slice(0, 1)}</span>
          )}
          <div className={styles.avatarBtns}>
            <button type="button" className={styles.ghostBtn} onClick={() => fileRef.current?.click()}>
              更换头像
            </button>
            {draft.avatar ? (
              <button type="button" className={styles.ghostBtn} onClick={() => set('avatar', '')}>
                清除
              </button>
            ) : null}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (f.size > 500 * 1024) { setErr('头像请小于 500KB'); return }
              const r = new FileReader()
              r.onload = () => { set('avatar', String(r.result ?? '')); setErr('') }
              r.readAsDataURL(f)
            }} />
        </div>

        {err ? <div className={styles.error}>{err}</div> : null}

        <Field label="昵称">
          <input className={styles.input} value={draft.name} maxLength={24}
            onChange={(e) => set('name', e.target.value)} placeholder="必填" />
        </Field>
        <Field label="个性签名">
          <input className={styles.input} value={draft.signature} maxLength={60}
            onChange={(e) => set('signature', e.target.value)} placeholder="一句话介绍自己" />
        </Field>
        <Field label="账号 ID">
          <input className={styles.input} value={draft.wxid} maxLength={24}
            onChange={(e) => set('wxid', e.target.value.replace(/\s/g, ''))} placeholder="字母、数字、下划线" />
        </Field>
        <Field label="地区">
          <input className={styles.input} value={draft.region} maxLength={30}
            onChange={(e) => set('region', e.target.value)} placeholder="例如：浙江 杭州" />
        </Field>
      </div>
    </div>
  )
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className={styles.field}>
    <span className={styles.fieldLabel}>{label}</span>
    {children}
  </label>
)
