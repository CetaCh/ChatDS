import { useTranslate } from '../../i18n/index.js'
import styles from './HealthPage.module.css'

/**
 * 运动健康：功能尚在规划中，展示「敬请期待」。
 * 心率读取等能力已从 Turbo 中移除，后续会通过运动健康 App API 提供。
 */
export const HealthPage = () => {
  const t = useTranslate()
  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <span className={styles.heroIcon} aria-hidden="true">
          <svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <path
              d="M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 11c0 5.4-7 10-7 10z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M7 12h2.2l1.2-2 1.4 4 1-2h3.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div className={styles.heroText}>
          <div className={styles.heroTitle}>{t('healthTitle')}</div>
          <div className={styles.heroDesc}>{t('healthDesc')}</div>
        </div>
      </div>

      <div className={styles.placeholderCard}>
        <div className={styles.placeholderTitle}>{t('healthComingSoon')}</div>
        <div className={styles.placeholderDesc}>{t('healthComingSoonHint')}</div>
      </div>
    </div>
  )
}
