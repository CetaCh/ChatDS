import type { ReactNode } from 'react'
import styles from './UpdateDialog.module.css'

/** 极简 Markdown：标题、列表、引用、加粗、行内代码、换行，够用于更新日志 */
export const renderLog = (text: string, isMd: boolean): ReactNode[] => {
  const bold = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, j) => {
      if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={j}>{p.slice(2, -2)}</strong>
      if (/^`[^`]+`$/.test(p)) return <code key={j}>{p.slice(1, -1)}</code>
      return p
    })
  if (!isMd) {
    return text.split('\n').map((line, i) => <div key={i}>{line}</div>)
  }
  return text.split('\n').map((line, i) => {
    const t = line.trim()
    if (!t) return <div key={i} className={styles.logGap} />
    if (/^#{1,6}\s+/.test(t)) {
      return <div key={i} className={styles.logH}>{bold(t.replace(/^#{1,6}\s+/, ''))}</div>
    }
    if (/^[-*+]\s+/.test(t)) {
      return <div key={i} className={styles.logLi}>· {bold(t.replace(/^[-*+]\s+/, ''))}</div>
    }
    if (/^>\s?/.test(t)) {
      return <div key={i} className={styles.logQuote}>{bold(t.replace(/^>\s?/, ''))}</div>
    }
    return <div key={i}>{bold(t)}</div>
  })
}


export default renderLog
