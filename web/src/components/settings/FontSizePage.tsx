import { useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  FONT_SCALES,
  setFontScale,
  setFontScaleMode,
  useSettings,
} from '../../services/settings.js'
import styles from './FontSizePage.module.css'

/**
 * 字体大小二级页面：
 * 预览气泡（随字号实时变化） + 说明文字 + 底部卡片（跟随系统开关 + 滑块）。
 * 滑块用范围输入（键盘/无障碍可用），拖动与点击都会吸附到档位。
 */
export const FontSizePage = () => {
  const t = useTranslate()
  const scale = useSettings((s) => s.fontScale)
  const mode = useSettings((s) => s.fontScaleMode)
  const followSystem = mode === 'system'
  const sliderRef = useRef<HTMLInputElement>(null)

  const idx = Math.max(0, FONT_SCALES.indexOf(scale as (typeof FONT_SCALES)[number]))
  const label =
    [t('setFontScale1'), t('setFontScale2'), t('setFontScale3'), t('setFontScale4'), t('setFontScale5'), t('setFontScale6')][idx] ??
    t('setFontScale3')

  return (
    <div className={styles.page}>
      <div className={styles.previewBubble}>{t('setFontPreview')}</div>
      <p className={styles.desc}>{t('fontSizeDragHint')}</p>
      <p className={styles.desc}>{t('fontSizeFeedbackHint')}</p>

      <div className={styles.bottom}>
        <div className={styles.card}>
          <div className={styles.followRow}>
            <span className={styles.followLabel}>
              {t('fontSizeFollowSystem')}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={followSystem}
              className={followSystem ? `${styles.switch} ${styles.switchOn}` : styles.switch}
              onClick={() => setFontScaleMode(followSystem ? 'manual' : 'system')}
            >
              <span className={styles.knob} />
            </button>
          </div>
          <div className={styles.sliderBox}>
            <div className={styles.sliderLabels}>
              <span className={styles.aSmall}>A</span>
              <span className={styles.curLabel}>{label}</span>
              <span className={styles.aBig}>A</span>
            </div>
            <div className={styles.trackWrap}>
              <div className={styles.ticks} aria-hidden="true">
                {FONT_SCALES.map((_, i) => (
                  <span key={i} className={i <= idx ? `${styles.tick} ${styles.tickOn}` : styles.tick} />
                ))}
              </div>
              <input
                ref={sliderRef}
                type="range"
                className={styles.slider}
                min={0}
                max={FONT_SCALES.length - 1}
                step={1}
                value={idx}
                disabled={followSystem}
                onChange={(e) => setFontScale(FONT_SCALES[Number(e.target.value)])}
                aria-label={t('settingsFontSize')}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
