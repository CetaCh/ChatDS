import { useState } from 'react'
import { openMoments } from '../mode.js'
import { useProfile } from '../store.js'
import styles from './DiscoverPage.module.css'

export const DiscoverPage = () => {
  const profile = useProfile((s) => s.profile)
  const [tip, setTip] = useState('')

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerSide} />
        <h1 className={styles.title}>发现</h1>
        <span className={styles.headerSide} />
      </header>

      {tip ? <div className={styles.tip}>{tip}</div> : null}
      <div className={styles.scroll}>
        <button
          type="button"
          className={styles.entry}
          onClick={openMoments}
        >
          <span className={styles.icon}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="url(#g1)" strokeWidth="1.7" />
              <circle cx="12" cy="7.5" r="2" fill="#F5C542" />
              <circle cx="16.5" cy="12" r="2" fill="#4A85D6" />
              <circle cx="12" cy="16.5" r="2" fill="#3E9E5C" />
              <circle cx="7.5" cy="12" r="2" fill="#E85A5A" />
              <defs>
                <linearGradient id="g1" x1="3" y1="3" x2="21" y2="21">
                  <stop stopColor="#F5C542" /><stop offset="1" stopColor="#E85A5A" />
                </linearGradient>
              </defs>
            </svg>
          </span>
          <span className={styles.label}>朋友圈</span>
          <span className={styles.right}>
            {profile.avatar ? <img className={styles.meAvatar} src={profile.avatar} alt="" /> : null}
            <Chevron />
          </span>
        </button>

        <button
          type="button"
          className={styles.entry}
          onClick={() => {
            setTip('扫一扫暂未开放')
            setTimeout(() => setTip(''), 1800)
          }}
        >
          <span className={styles.icon}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M4 9V6a2 2 0 012-2h3M20 9V6a2 2 0 00-2-2h-3M4 15v3a2 2 0 002 2h3M20 15v3a2 2 0 01-2 2h-3" stroke="#4A85D6" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M8 12h8" stroke="#4A85D6" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </span>
          <span className={styles.label}>扫一扫</span>
          <span className={styles.right}><Chevron /></span>
        </button>
      </div>
    </div>
  )
}

const Chevron = () => (
  <svg width="17" height="17" viewBox="0 0 16 16" fill="none">
    <path d="M6 4l4 4-4 4" stroke="#6B6B6B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
