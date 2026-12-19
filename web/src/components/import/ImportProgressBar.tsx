import { useImportProgress } from './importState.js'
import styles from './ImportProgressBar.module.css'

/** 全局导入进度条：固定在顶部，设置面板关掉也还在 */
export const ImportProgressBar = () => {
  const progress = useImportProgress((s) => s.progress)
  if (!progress) return null
  const label = progress.phase === 'downloading' ? '下载中' : '解析中'
  return (
    <div className={styles.wrap} role="progressbar" aria-valuenow={progress.percent}>
      <div className={styles.row}>
        <span className={styles.label}>正在导入对话 · {label}</span>
        <span className={styles.pct}>{progress.percent}%</span>
      </div>
      <div className={styles.track}>
        <div className={styles.fill} style={{ width: `${progress.percent}%` }} />
      </div>
    </div>
  )
}
