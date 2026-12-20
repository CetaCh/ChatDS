import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { setContextLimit, useSettings } from '../../services/settings.js'
import { Button } from '../base/Button.js'
import styles from './ContextLimitPage.module.css'

/** 预设的上下文窗口大小（token） */
const PRESETS = [32000, 64000, 128000, 256000, 512000, 1000000]

/** 上下文上限：编辑模型的上下文窗口大小（默认 1M） */
export const ContextLimitPage = () => {
  const t = useTranslate()
  const limit = useSettings((s) => s.contextLimit)
  const [text, setText] = useState(String(limit))

  const apply = (value: number) => {
    if (!Number.isFinite(value) || value < 8000) return
    setContextLimit(value)
    setText(String(value))
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.title}>{t('setContextTitle')}</div>
        <div className={styles.hint}>{t('setContextHint')}</div>
        <div className={styles.row}>
          <input
            className={styles.input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            inputMode="numeric"
            aria-label={t('setContextTitle')}
          />
          <Button variant="primary" size="m" onClick={() => apply(Number(text))}>
            {t('setContextSave')}
          </Button>
        </div>
        <div className={styles.presets}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={p === limit ? `${styles.preset} ${styles.presetOn}` : styles.preset}
              onClick={() => apply(p)}
            >
              {p >= 1000000 ? `${p / 1000000}M` : `${p / 1000}K`}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
