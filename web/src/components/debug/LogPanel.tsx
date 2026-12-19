import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  dlog, getLog, logText, clearLog, subscribeLog, DEBUG_LOG_ENABLED,
} from '../../services/debug/log.js'
import styles from './LogPanel.module.css'

const COPY = '复制'

/** 悬浮日志面板：调试版专用，实时显示、可复制、可清空 */
export const LogPanel = () => {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  useSyncExternalStore(subscribeLog, getLog, getLog)

  // 打开时滚到底部
  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  })

  if (!DEBUG_LOG_ENABLED) return null
  const items = getLog()

  const copy = async () => {
    const text = logText()
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // 降级：用 textarea + execCommand
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ }
      document.body.removeChild(ta)
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.fab}
        onClick={() => {
          setOpen((v) => !v)
          dlog('ui', open ? '日志面板关闭' : '日志面板打开')
        }}
      >
        {open ? '✕' : 'LOG'}
      </button>
      {open ? (
        <div className={styles.panel}>
          <div className={styles.bar}>
            <span className={styles.count}>{items.length} 条</span>
            <button type="button" className={styles.btn} onClick={() => void copy()}>
              {copied ? '已复制' : COPY}
            </button>
            <button type="button" className={styles.btn} onClick={() => clearLog()}>
              清空
            </button>
          </div>
          <div ref={listRef} className={styles.list}>
            {items.length === 0 ? (
              <div className={styles.empty}>暂无日志</div>
            ) : (
              items.map((e, i) => {
                const d = new Date(e.t)
                const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`
                const isErr = e.msg.startsWith('✗')
                return (
                  <div key={i} className={isErr ? styles.err : styles.row}>
                    <span className={styles.time}>{time}</span>
                    <span className={styles.tag}>{e.tag}</span>
                    <span className={styles.msg}>{e.msg}</span>
                  </div>
                )
              })
            )}
          </div>
        </div>
      ) : null}
    </>
  )
}
