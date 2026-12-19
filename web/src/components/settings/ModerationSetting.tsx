import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  setModerationCustomWords,
  setModerationEnabled,
  setModerationLevel,
  useSettings,
} from '../../services/settings.js'
import { moderateText, MODERATION_LEVELS } from '../../services/api/moderation.js'
import styles from './RawRequestSetting.module.css'

const LEVELS: { value: 'off' | 'standard' | 'strict' | 'custom'; labelKey: 'modOff' | 'modStandard' | 'modStrict' | 'modCustom'; hintKey: 'modHintOff' | 'modHintStandard' | 'modHintStrict' | 'modHintCustom' }[] = [
  { value: 'off', labelKey: 'modOff', hintKey: 'modHintOff' },
  { value: 'standard', labelKey: 'modStandard', hintKey: 'modHintStandard' },
  { value: 'strict', labelKey: 'modStrict', hintKey: 'modHintStrict' },
  { value: 'custom', labelKey: 'modCustom', hintKey: 'modHintCustom' },
]

/** 内容审查调试：用官方接口做内容屏蔽词强度探测 */
export const ModerationSetting = () => {
  const t = useTranslate()
  const enabled = useSettings((s) => s.moderationEnabled)
  const level = useSettings((s) => s.moderationLevel)
  const customWords = useSettings((s) => s.moderationCustomWords)
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  return (
    <div className={styles.panel}>
      <label className={styles.row}>
        <span className={styles.label}>开启内容审查</span>
        <button
          type="button"
          className={styles.switch + (enabled ? ' ' + styles.switchOn : '')}
          aria-pressed={enabled}
          onClick={() => setModerationEnabled(!enabled)}
        >
          <span className={styles.knob} />
        </button>
        <span className={styles.hint}>{enabled ? t('modOnHint') : t('modOffHint')}</span>
      </label>

      <div className={styles.card}>
        <div className={styles.cardTitle}>{t('modStrength')}</div>
        <div className={styles.radios}>
          {LEVELS.map((l) => (
            <button
              key={l.value}
              type="button"
              className={styles.radio + (level === l.value ? ' ' + styles.radioOn : '')}
              onClick={() => setModerationLevel(l.value)}
            >
              <span className={styles.dot} />
              <span>
                <b>{t(l.labelKey)}</b>
                <small>{t(l.hintKey)}</small>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardTitle}>{t('modCustomWords')}</div>
        <textarea
          className={styles.textarea}
          placeholder={t('modPlaceholder')}
          value={customWords}
          onChange={(e) => setModerationCustomWords(e.target.value)}
          spellCheck={false}
        />
        <div className={styles.note}>{t('modCustomHint')}</div>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.btn}
          disabled={testing}
          onClick={async () => {
            setTesting(true)
            try {
              const r = await moderateText(t('modTestText'))
              setResult(JSON.stringify(r, null, 2))
            } catch (e) {
              setResult(t('modTestFail') + (e instanceof Error ? e.message : String(e)))
            }
            setTesting(false)
          }}
        >
          {testing ? t('modTesting') : t('modTest')}
        </button>
        <span className={styles.hint}>{t('modLevel')}{t(LEVELS.find((l) => l.value === level)?.labelKey ?? 'modStandard')}</span>
      </div>
      {result ? <pre className={styles.preview}>{result}</pre> : null}
    </div>
  )
}
