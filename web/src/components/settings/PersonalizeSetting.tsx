import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { readAutoCollapseThinking, setAutoCollapseThinking, useSettings, setGlobalPreference, setEnhance, setEnhanceScene } from '../../services/settings.js'
import { ENHANCE_SCENES, getEnhancePrompt, getEnhanceSceneLabel, type EnhanceScene } from '../../services/enhance.js'
import { EnhancerLockup } from '../base/EnhancerMark.js'
import styles from './PersonalizeSetting.module.css'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'

/** 个性化：思考内容自动折叠 + 个人偏好（全局附加提示词） */
export const PersonalizeSetting = () => {
  const t = useTranslate()
  const [on, setOn] = useState(readAutoCollapseThinking)
  const globalPreference = useSettings((s) => s.globalPreference)
  const enhance = useSettings((s) => s.enhance)
  const enhanceScene = useSettings((s) => s.enhanceScene)
  const [showPrompt, setShowPrompt] = useState(false)
  const locale = useSettings((s) => s.locale)
  const [scene, setScene] = useState<EnhanceScene>(enhanceScene as EnhanceScene)
  const currentPrompt = getEnhancePrompt(scene)

  return (
    <div className={styles.block}>
      <div className={styles.cell}>
        <span className={styles.label + ' ' + styles.labelBrand}>
          <EnhancerLockup compact />
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={enhance}
          className={enhance ? `${styles.switch} ${styles.on}` : styles.switch}
          onClick={() => setEnhance(!enhance)}
        >
          <span className={styles.knob} />
        </button>
      </div>
      <p className={styles.hint}>
        {enhance
          ? t('enhanceOn')
          : t('enhanceOff')}
      </p>
      <div className={styles.sceneWrap}>
        {ENHANCE_SCENES.map((sc) => (
          <button
            key={sc.id}
            type="button"
            className={sc.id === scene ? `${styles.sceneChip} ${styles.sceneChipOn}` : styles.sceneChip}
            onClick={() => {
              setScene(sc.id)
              setEnhanceScene(sc.id)
            }}
          >
            {getEnhanceSceneLabel(sc.id, locale)}
          </button>
        ))}
      </div>
      <button type="button" className={styles.toggleLink} onClick={() => setShowPrompt((v) => !v)}>
        {showPrompt ? t('enhanceHidePrompt') : t('enhanceViewPrompt')}
      </button>
      {showPrompt ? (
        <>
          <pre className={styles.promptView}>{currentPrompt}</pre>
          <Button
            variant="outlined"
            size="s"
            onClick={() => {
              void navigator.clipboard?.writeText(currentPrompt).then(
                () => showToast(t('enhanceCopied')),
                () => showToast(t('enhanceCopyFailed'))
              )
            }}
          >
            Copy prompt
          </Button>
        </>
      ) : null}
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
