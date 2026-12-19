import { useState } from 'react'
import { useMoments, useProfile, addMoment, toggleLike, addComment, removeMoment } from '../store.js'
import { closeMoments, openComposer } from '../mode.js'
import styles from './MomentsPage.module.css'

const ago = (ts: number): string => {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 60) return '刚刚'
  if (s < 3600) return `${Math.floor(s / 60)}分钟前`
  if (s < 86400) return `${Math.floor(s / 3600)}小时前`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}天前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export const MomentsPage = () => {
  const list = useMoments((s) => s.list)
  const profile = useProfile((s) => s.profile)
  // 页内评论输入，避免使用浏览器原生 prompt
  const [commentFor, setCommentFor] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={closeMoments} aria-label="返回">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className={styles.title}>朋友圈</h1>
        <button type="button" className={styles.camera} onClick={openComposer} aria-label="发布">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="7" width="18" height="13" rx="3" stroke="currentColor" strokeWidth="1.7" />
            <circle cx="12" cy="13.5" r="3.4" stroke="currentColor" strokeWidth="1.7" />
            <path d="M8 7l1.5-2h5L16 7" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          </svg>
        </button>
      </header>

      <div className={styles.scroll}>
        <div className={styles.cover}>
          {profile.avatar ? (
            <img className={styles.coverAvatar} src={profile.avatar} alt="" />
          ) : (
            <span className={styles.coverAvatarFallback}>{profile.name.slice(0, 1)}</span>
          )}
          <span className={styles.coverName}>{profile.name}</span>
        </div>

        {list.length === 0 ? (
          <div className={styles.empty}>
            还没有动态
            <button type="button" className={styles.emptyBtn} onClick={openComposer}>
              发一条
            </button>
          </div>
        ) : (
          list.map((m) => (
            <div key={m.id} className={styles.post}>
              {m.authorAvatar ? (
                <img className={styles.postAvatar} src={m.authorAvatar} alt="" />
              ) : (
                <span className={styles.postAvatarFallback}>{m.author.slice(0, 1)}</span>
              )}
              <div className={styles.postMain}>
                <div className={styles.postAuthor}>{m.author}</div>
                {m.text ? <div className={styles.postText}>{m.text}</div> : null}
                {m.images.length > 0 ? (
                  <div className={m.images.length === 1 ? styles.imgs1 : styles.imgs}>
                    {m.images.map((src, i) => (
                      <img key={i} className={styles.img} src={src} alt="" />
                    ))}
                  </div>
                ) : null}
                <div className={styles.postFoot}>
                  <span className={styles.postTime}>{ago(m.createdAt)}</span>
                  <span className={styles.actions}>
                    <button type="button" className={styles.actBtn} onClick={() => toggleLike(m.id, profile.name)}>
                      {m.likes.includes(profile.name) ? '♥ 取消' : '♡ 赞'}
                    </button>
                    <button
                      type="button"
                      className={styles.actBtn}
                      onClick={() => {
                        setCommentFor(commentFor === m.id ? null : m.id)
                        setCommentText('')
                      }}
                    >
                      评论
                    </button>
                    {m.author === profile.name ? (
                      <button type="button" className={styles.actBtn} onClick={() => removeMoment(m.id)}>
                        删除
                      </button>
                    ) : null}
                  </span>
                </div>
                {commentFor === m.id ? (
                  <div className={styles.commentInputRow}>
                    <input
                      className={styles.commentInput}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="评论"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const t = commentText.trim()
                          if (t) addComment(m.id, profile.name, t)
                          setCommentFor(null)
                          setCommentText('')
                        }
                        if (e.key === 'Escape') setCommentFor(null)
                      }}
                    />
                    <button
                      type="button"
                      className={styles.commentSend}
                      onClick={() => {
                        const t = commentText.trim()
                        if (t) addComment(m.id, profile.name, t)
                        setCommentFor(null)
                        setCommentText('')
                      }}
                    >
                      发送
                    </button>
                  </div>
                ) : null}
                {m.likes.length > 0 || m.comments.length > 0 ? (
                  <div className={styles.reactions}>
                    {m.likes.length > 0 ? (
                      <div className={styles.likes}>♥ {m.likes.join('，')}</div>
                    ) : null}
                    {m.comments.map((c) => (
                      <div key={c.id} className={styles.comment}>
                        <b className={styles.commentAuthor}>{c.author}</b>：{c.text}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  )
}
