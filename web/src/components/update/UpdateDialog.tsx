import { useEffect, useState } from 'react'
import { pushBack } from '../../app/backStack.js'
import { renderLog } from './renderLog.js'
import { createPortal } from 'react-dom'
import { Button } from '../base/Button.js'
import type { VersionInfo } from '../../services/update/index.js'
import { useTranslate } from '../../i18n/index.js'
import styles from './UpdateDialog.module.css'

export const UpdateDialog = ({
  info,
  onCancel,
  onDownload,
}: {
  info: VersionInfo
  onCancel: () => void
  onDownload: () => void
}) => {
  const t = useTranslate()
  const [closing, setClosing] = useState(false)
  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(onCancel, 220)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })
  useEffect(() => pushBack(() => close()), [])
  return createPortal(
    <div
      className={closing ? `${styles.overlay} ${styles.out}` : styles.overlay}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className={closing ? `${styles.box} ${styles.boxOut}` : styles.box}>
        <div className={styles.title}>{t('updateFound')}</div>
        <div className={styles.version}>{info.versionName}</div>
        <div className={styles.log}>
          {info.log ? renderLog(info.log, info.logIsMarkdown) : t('updateNoLog')}
        </div>
        <div className={styles.actions}>
          <Button variant="outlined" size="m" onClick={close}>{t('updateCancel')}</Button>
          <Button
            variant="primary"
            size="m"
            disabled={!info.downloadUrl}
            onClick={() => { onDownload(); close() }}
          >
            {t('updateDownload')}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  )
}
