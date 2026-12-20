import { useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { setTurbo, setTurboFeatures, setTurboDisabled, useSettings } from '../../services/settings.js'
import {
  TURBO_FEATURES,
  getTurboPrompt,
  searchTurboFeatures,
  type TurboFeatureId,
  type TurboFeatureMeta,
} from '../../services/turbo.js'
import { TurboLockup } from '../base/TurboMark.js'
import { TurboFeatureIcon } from '../base/TurboIcons.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import styles from './TurboSetting.module.css'

/** 按类别分组的能力（卡片式展示） */
const CATEGORY_ORDER: { key: TurboFeatureMeta['category']; label: string }[] = [
  { key: 'compress', label: '压缩' },
  { key: 'visual', label: '视觉' },
  { key: 'interact', label: '交互' },
  { key: 'layout', label: '布局' },
  { key: 'system', label: '系统能力' },
]

/** ChatDS Turbo 设置：卡片式开关与能力配置 */
export const TurboSetting = ({ onOpenHealth }: { onOpenHealth?: () => void } = {}) => {
  const t = useTranslate()
  const turbo = useSettings((s) => s.turbo)
  const features = useSettings((s) => s.turboFeatures) as TurboFeatureId[]
  const disabled = useSettings((s) => s.turboDisabled) as TurboFeatureId[]
  const locale = useSettings((s) => s.locale)
  const [query, setQuery] = useState('')
  const [showPrompt, setShowPrompt] = useState(false)
  const results = useMemo(() => searchTurboFeatures(query, locale), [query, locale])
  const prompt = getTurboPrompt(features, disabled)

  const isEnabled = (id: TurboFeatureId) => {
    if (disabled.includes(id)) return false
    if (features.length > 0) return features.includes(id)
    return true
  }

  const toggleFeature = (id: TurboFeatureId) => {
    // 卡片式开关：直接切换启用 / 禁用
    if (disabled.includes(id)) {
      setTurboDisabled(disabled.filter((x) => x !== id))
      return
    }
    const set = new Set(features)
    if (set.has(id)) set.delete(id)
    else set.add(id)
    setTurboFeatures([...set])
  }

  return (
    <div className={styles.block}>
      <div className={styles.heroCard}>
        <TurboLockup />
        <p className={styles.heroHint}>{t('turboOn')}</p>
      </div>

      <button
        type="button"
        className={turbo ? `${styles.toggleCard} ${styles.toggleCardOn}` : styles.toggleCard}
        onClick={() => setTurbo(!turbo)}
        aria-pressed={turbo}
      >
        <span className={styles.toggleText}>
          <span className={styles.toggleTitle}>{t('turboToggleTitle')}</span>
          <span className={styles.toggleDesc}>{t('turboToggleDesc')}</span>
        </span>
        <span className={turbo ? `${styles.radio} ${styles.radioOn}` : styles.radio} aria-hidden="true" />
      </button>

      {onOpenHealth ? (
        <button type="button" className={styles.healthEntry} onClick={onOpenHealth}>
          <span className={styles.healthEntryText}>
            <span className={styles.healthEntryTitle}>{t('setHealthTitle')}</span>
            <span className={styles.healthEntryDesc}>{t('healthDesc')}</span>
          </span>
          <span className={styles.healthEntryChev}>›</span>
        </button>
      ) : null}

      <div className={styles.toolbar}>
        <input
          className={styles.search}
          type="search"
          placeholder={t('turboSearchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span className={styles.count}>
          {results.filter((f) => isEnabled(f.id)).length} / {TURBO_FEATURES.length}
        </span>
      </div>

      {CATEGORY_ORDER.map((cat) => {
        const items = results.filter((f) => f.category === cat.key)
        if (items.length === 0) return null
        return (
          <div key={cat.key} className={styles.category}>
            <div className={styles.categoryTitle}>{cat.label}</div>
            <div className={styles.grid}>
              {items.map((f) => {
                const on = isEnabled(f.id)
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={on ? `${styles.featureCard} ${styles.featureCardOn}` : styles.featureCard}
                    onClick={() => toggleFeature(f.id)}
                    aria-pressed={on}
                  >
                    <span className={on ? `${styles.featureIcon} ${styles.featureIconOn}` : styles.featureIcon} aria-hidden="true">
                      <TurboFeatureIcon id={f.id} />
                    </span>
                    <span className={styles.featureText}>
                      <span className={styles.featureName}>{locale === 'zh-CN' ? f.zh : f.en}</span>
                      <span className={styles.featureDesc}>
                        {locale === 'zh-CN' ? f.descZh : f.descEn}
                      </span>
                    </span>
                    <span className={on ? `${styles.radioSmall} ${styles.radioOn}` : styles.radioSmall} aria-hidden="true" />
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}

      {results.length === 0 ? <div className={styles.empty}>{t('turboNoResult')}</div> : null}

      <button type="button" className={styles.toggleLink} onClick={() => setShowPrompt((v) => !v)}>
        {showPrompt ? t('turboHidePrompt') : t('turboViewPrompt')}
      </button>
      {showPrompt ? (
        <>
          <pre className={styles.promptView}>{prompt}</pre>
          <Button
            variant="outlined"
            size="s"
            onClick={() => {
              void navigator.clipboard?.writeText(prompt).then(
                () => showToast(t('enhanceCopied')),
                () => showToast(t('enhanceCopyFailed'))
              )
            }}
          >
            {t('enhanceCopy')}
          </Button>
        </>
      ) : null}
    </div>
  )
}
