import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { Button } from '../base/Button.js'
import styles from './DangerConfirm.module.css'

/**
 * 危险操作确认：分多步进行，最后一步倒计时 5 秒后才允许点击。
 * 用于「删除整个对话」和「全部清除」这类不可恢复的操作。
 */
export const DangerConfirm = ({
  title,
  steps,
  onDone,
  onCancel,
}: {
  title: string
  /** 每一步的警示文案，最后一步执行 */
  steps: string[]
  onDone: () => void | Promise<void>
  onCancel: () => void
}) => {
  const t = useTranslate()
  const [step, setStep] = useState(0)
  const [wait, setWait] = useState(5)
  const [busy, setBusy] = useState(false)
  const last = step >= steps.length - 1

  useEffect(() => {
    if (!last) return
    setWait(5)
    const timer = setInterval(() => {
      setWait((w) => (w > 0 ? w - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [last, step])

  const next = async () => {
    if (!last) {
      setStep((s) => s + 1)
      return
    }
    if (wait > 0 || busy) return
    setBusy(true)
    try {
      await onDone()
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className={styles.overlay}>
      <div className={styles.box}>
        <div className={styles.title}>{title}</div>
        <div className={styles.stepTag}>
          {step + 1} / {steps.length}
        </div>
        <div className={styles.danger}>{steps[step]}</div>
        {last ? (
          <div className={styles.countdown}>
            {wait > 0 ? `${wait}s` : t('dangerDone')}
          </div>
        ) : null}
        <div className={styles.actions}>
          <Button variant="outlined" size="m" onClick={onCancel} disabled={busy}>
            {t('cancel')}
          </Button>
          <Button
            variant="danger"
            size="m"
            onClick={() => void next()}
            disabled={last && (wait > 0 || busy)}
          >
            {last ? t('dangerConfirmDelete') : t('dangerNext')}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  )
}
