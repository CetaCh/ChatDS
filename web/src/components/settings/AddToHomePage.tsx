import { useTranslate } from '../../i18n/index.js'
import { showToast } from '../base/toastState.js'
import styles from './SettingsPage.module.css'

/** 添加到主屏幕说明页（仅 WebKit 完整版） */
export const AddToHomePage = () => {
  const t = useTranslate()

  const steps = [t('addToHomeStep1'), t('addToHomeStep2'), t('addToHomeStep3')]
  const benefits = [t('addToHomeBenefit1'), t('addToHomeBenefit2'), t('addToHomeBenefit3')]

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      showToast(t('addToHomeLinkCopied'))
    } catch {
      showToast(t('toastCopyFailedManual'))
    }
  }

  return (
    <div className={styles.sub}>
      <div style={{ padding: '4px 16px 0' }}>
        <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 6 }}>{t('addToHomeTitle')}</div>
        <p style={{ fontSize: 13.5, color: 'var(--dsw-alias-label-second)', lineHeight: 1.7, margin: '0 0 16px' }}>
          {t('addToHomeDesc')}
        </p>

        <div style={{ fontSize: 13, fontWeight: 600, margin: '0 0 8px' }}>{t('addToHomeBenefitTitle')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
          {benefits.map((b) => (
            <div key={b} style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.6 }}>
              <span style={{ color: 'var(--dsw-alias-button-primary-bg)' }}>•</span>
              <span>{b}</span>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 13, fontWeight: 600, margin: '0 0 8px' }}>{t('addToHomeHowTitle')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
          {steps.map((s, i) => (
            <div key={s} style={{ display: 'flex', gap: 10, fontSize: 13.5, lineHeight: 1.6 }}>
              <span
                style={{
                  flex: 'none', width: 20, height: 20, borderRadius: '50%',
                  background: 'var(--dsw-alias-button-primary-bg)', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600,
                }}
              >
                {i + 1}
              </span>
              <span>{s}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={copyLink}
          style={{
            width: '100%', height: 44, borderRadius: 12, border: '1px solid var(--dsw-alias-border-l2)',
            background: 'transparent', color: 'var(--dsw-alias-label-primary)', fontSize: 14, cursor: 'pointer',
          }}
        >
          {t('addToHomeCopyLink')}
        </button>
      </div>
    </div>
  )
}
