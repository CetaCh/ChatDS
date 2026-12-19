import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { readAutoCollapseThinking, setAutoCollapseThinking, useSettings, setGlobalPreference } from '../../services/settings.js'
import styles from './PersonalizeSetting.module.css'

/** 个性化：思考内容自动折叠 + 个人偏好（全局附加提示词） */
export const PersonalizeSetting = () => {
  const t = useTranslate()
  const [on, setOn] = useState(readAutoCollapseThinking)
  const globalPreference = useSettings((s) => s.globalPreference)

  return (
    <div className={styles.block}>
      <div className={styles.cell}>
        <span className={styles.label}>{t('setThoughtCollapse')}</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          className={on ? `${styles.switch} ${styles.on}` : styles.switch}
          onClick={() => {
            const next = !on
            setOn(next)
            setAutoCollapseThinking(next)
          }}
        >
          <span className={styles.knob} />
        </button>
      </div>
      <p className={styles.hint}>{t('setThoughtCollapseHint')}</p>

      <div className={styles.cell}>
        <span className={styles.label}>{t('setPersonalPref')}</span>
      </div>
      <textarea
        className={styles.textarea}
        value={globalPreference}
        onChange={(e) => setGlobalPreference(e.target.value)}
        placeholder={t('setPersonalPrefPlaceholder')}
        rows={4}
        spellCheck={false}
      />
      <p className={styles.hint}>{t('setPersonalPrefHint')}</p>
    </div>
  )
}
