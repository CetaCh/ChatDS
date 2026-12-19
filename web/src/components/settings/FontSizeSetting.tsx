import { useEffect, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { FONT_SCALES, readFontScale, setFontScale } from '../../services/settings.js'
import styles from './FontSizeSetting.module.css'

/** 字体大小：内联展开的滑块（在设置页里直接显示，不需要点击展开） */
export const FontSizeSetting = ({ inline = false }: { inline?: boolean }) => {
  const t = useTranslate()
  const [scale, setScale] = useState(readFontScale)
  const [open, setOpen] = useState(false)
  // 拖动时实时应用到全局
  useEffect(() => {
    setFontScale(scale)
  }, [scale])

  const idx = Math.max(0, FONT_SCALES.indexOf(scale as (typeof FONT_SCALES)[number]))
  const label = [t('setFontScale1'), t('setFontScale2'), t('setFontScale3'), t('setFontScale4'), t('setFontScale5'), t('setFontScale6')][idx] ?? t('setFontScale3')
  const expanded = inline || open

  return (
    <div className={styles.wrap + (inline ? ' ' + styles.inline : '')}>
      {inline ? null : (
        <button
          type="button"
          className={styles.cell}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <span className={styles.icon} aria-hidden="true">Aa</span>
          <span className={styles.label}>{t('settingsFontSize')}</span>
          <span className={styles.value}>{label}</span>
          <svg className={open ? styles.chevOn : styles.chev} width={16} height={16} viewBox="0 0 16 16" fill="none">
            <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}

      {expanded ? (
        <div className={styles.panel}>
          <div className={styles.preview}>{t('setFontPreview')}</div>
          <div className={styles.hint}>{t('setFontHint')}</div>
          <div className={styles.sliderRow}>
            <span className={styles.aSmall}>A</span>
            <input
              type="range"
              className={styles.slider}
              min={0}
              max={FONT_SCALES.length - 1}
              step={1}
              value={idx}
              onChange={(e) => setScale(FONT_SCALES[Number(e.target.value)])}
              aria-label={t('settingsFontSize')}
            />
            <span className={styles.aBig}>A</span>
          </div>
          <div className={styles.ticks}>
            {FONT_SCALES.map((_, i) => (
              <span key={i} className={i === idx ? `${styles.tick} ${styles.tickOn}` : styles.tick} />
            ))}
          </div>
          <div className={styles.value + ' ' + styles.inlineValue}>{label}</div>
        </div>
      ) : null}
    </div>
  )
}
