import { useEffect, useRef, useState } from 'react'
import { setWechatMode } from '../mode.js'
import styles from './WechatAppFrame.module.css'

/**
 * 仿聊模式：加载独立的聊天应用（已打包为静态资源）。
 * 用 iframe 隔离，避免与主应用的样式、路由、状态互相干扰。
 */
export const WechatAppFrame = () => {
  const ref = useRef<HTMLIFrameElement>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 4000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className={styles.wrap}>
      {loading && !failed ? <div className={styles.loading}>正在加载…</div> : null}

      <iframe
        ref={ref}
        className={styles.frame}
        src="wechat-app/index.html"
        title="仿聊模式"
        allow="clipboard-read; clipboard-write"
        onLoad={() => setLoading(false)}
        onError={() => { setFailed(true); setLoading(false) }}
      />

      {/* 悬浮退出按钮：不干扰应用本身的操作 */}
      <button
        type="button"
        className={styles.exitBtn}
        onClick={() => setWechatMode(false)}
        aria-label="退出仿聊模式"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.2"
            strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  )
}
