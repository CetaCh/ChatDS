import { useEffect, useRef } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  closeSessionSearch,
  setSessionSearchQuery,
  stepSessionSearch,
  useSessionSearch,
} from '../../services/chat/sessionSearch.js'
import styles from './SessionSearchBar.module.css'

/** 会话内搜索栏（Ctrl+F 风格）：输入关键词高亮匹配消息，上/下跳转，Esc 关闭 */
export const SessionSearchBar = () => {
  const t = useTranslate()
  const open = useSessionSearch((s) => s.open)
  const query = useSessionSearch((s) => s.query)
  const matches = useSessionSearch((s) => s.matches)
  const current = useSessionSearch((s) => s.current)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  if (!open) return null

  const hasMatches = matches.length > 0
  const indexLabel = hasMatches ? `${(current % matches.length) + 1}/${matches.length}` : '0/0'

  return (
    <div className={styles.bar}>
      <input
        ref={inputRef}
        className={styles.input}
        type="search"
        value={query}
        placeholder={t('sessionSearchPlaceholder')}
        onChange={(e) => setSessionSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            closeSessionSearch()
          } else if (e.key === 'Enter') {
            e.preventDefault()
            stepSessionSearch(e.shiftKey ? -1 : 1)
          }
        }}
      />
      <span className={styles.count}>{indexLabel}</span>
      <button
        type="button"
        className={styles.btn}
        aria-label={t('sessionSearchPrev')}
        disabled={!hasMatches}
        onClick={() => stepSessionSearch(-1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={styles.btn}
        aria-label={t('sessionSearchNext')}
        disabled={!hasMatches}
        onClick={() => stepSessionSearch(1)}
      >
        ↓
      </button>
      <button
        type="button"
        className={styles.btn}
        aria-label={t('close')}
        onClick={closeSessionSearch}
      >
        ×
      </button>
    </div>
  )
}
