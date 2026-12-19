import { useRef, useState } from 'react'
import { useProfile, addMoment } from '../store.js'
import { closeComposer, openMoments } from '../mode.js'
import styles from './Composer.module.css'

/** 发布朋友圈：文字 + 最多 9 图 */
export const Composer = () => {
  const profile = useProfile((s) => s.profile)
  const [text, setText] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const pick = (files: FileList) => {
    const rest = 9 - images.length
    if (rest <= 0) return
    for (const f of Array.from(files).slice(0, rest)) {
      if (f.size > 1.5 * 1024 * 1024) { setErr('图片请小于 1.5MB'); continue }
      const r = new FileReader()
      r.onload = () => setImages((prev) => (prev.length < 9 ? [...prev, String(r.result ?? '')] : prev))
      r.readAsDataURL(f)
    }
  }

  const canPublish = text.trim().length > 0 || images.length > 0

  const publish = () => {
    if (!canPublish) return
    addMoment({
      author: profile.name,
      authorAvatar: profile.avatar,
      text: text.trim(),
      images,
    })
    closeComposer()
    openMoments()
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.cancel} onClick={closeComposer}>取消</button>
        <span className={styles.title}>发表</span>
        <button type="button" className={styles.publish} onClick={publish} disabled={!canPublish}>
          发表
        </button>
      </header>

      <div className={styles.body}>
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="这一刻的想法…"
          autoFocus
        />
        {err ? <div className={styles.error}>{err}</div> : null}
        <div className={styles.grid}>
          {images.map((src, i) => (
            <div key={i} className={styles.cell}>
              <img className={styles.cellImg} src={src} alt="" />
              <button type="button" className={styles.del}
                onClick={() => setImages((p) => p.filter((_, j) => j !== i))} aria-label="移除">×</button>
            </div>
          ))}
          {images.length < 9 ? (
            <button type="button" className={styles.add} onClick={() => fileRef.current?.click()}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                <path d="M12 6v12M6 12h12" stroke="#6B6B6B" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden
          onChange={(e) => { if (e.target.files) pick(e.target.files); e.target.value = '' }} />
      </div>
    </div>
  )
}
