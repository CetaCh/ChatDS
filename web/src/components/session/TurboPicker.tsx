import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import {
  TURBO_FEATURES,
  searchTurboFeatures,
  type TurboFeatureId,
} from '../../services/turbo.js'
import { setSessionTurbo, useChatStore } from '../../services/chat/store.js'
import { TurboLockup } from '../base/TurboMark.js'
import { pushBack } from '../../app/backStack.js'
import styles from './EnhancePicker.module.css'

/** 会话级 Turbo 开关选择器：跟随全局 / 开启 / 关闭，并可查看能力 */
export const TurboPicker = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslate()
  const locale = useSettings((s) => s.locale)
  const globalTurbo = useSettings((s) => s.turbo)
  const sessionTurbo = useChatStore((state) => state.sessionCache[sessionId]?.turbo)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchTurboFeatures(query, locale), [query, locale])
  const effective = sessionTurbo ?? globalTurbo

  useEffect(() => {
    if (!open) return
    return pushBack(() => setOpen(false))
  }, [open])

  return (
    <>
      <button type="button" className={styles.trigger} onClick={() => setOpen(true)}>
        {effective ? 'ChatDS Turbo · ' + t('turboOnShort') : 'ChatDS Turbo · ' + t('enhanceOffLabel')}
      </button>
      {open
        ? createPortal(
            <div className={styles.overlay} onClick={() => setOpen(false)}>
              <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
                <div className={styles.head}>
                  <div className={styles.title}><TurboLockup /></div>
                  <button
                    type="button"
                    className={styles.close}
                    aria-label={t('setClose')}
                    onClick={() => setOpen(false)}
                  >
                    ×
                  </button>
                </div>
                <div className={styles.searchBox}>
                  <input
                    className={styles.searchInput}
                    type="search"
                    placeholder={t('turboSearchPlaceholder')}
                    value={query}
                    autoFocus
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className={styles.list}>
                  <button
                    type="button"
                    className={sessionTurbo === undefined ? `${styles.item} ${styles.itemOn}` : styles.item}
                    onClick={() => {
                      setSessionTurbo(sessionId, undefined)
                      setOpen(false)
                    }}
                  >
                    <span className={styles.itemName}>{t('turboFollowGlobal')}</span>
                    <span className={styles.itemDesc}>
                      {globalTurbo ? t('turboGlobalOn') : t('turboGlobalOff')}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={sessionTurbo === true ? `${styles.item} ${styles.itemOn}` : styles.item}
                    onClick={() => {
                      setSessionTurbo(sessionId, true)
                      setOpen(false)
                    }}
                  >
                    <span className={styles.itemName}>{t('turboOnShort')}</span>
                    <span className={styles.itemDesc}>{t('turboOnDesc')}</span>
                  </button>
                  <button
                    type="button"
                    className={sessionTurbo === false ? `${styles.item} ${styles.itemOn}` : styles.item}
                    onClick={() => {
                      setSessionTurbo(sessionId, false)
                      setOpen(false)
                    }}
                  >
                    <span className={styles.itemName}>{t('enhanceOffLabel')}</span>
                    <span className={styles.itemDesc}>{t('turboOffDesc')}</span>
                  </button>
                  {results.map((f) => (
                    <div key={f.id} className={styles.item}>
                      <span className={styles.itemName}>
                        {locale === 'zh-CN' ? f.zh : f.en}
                      </span>
                      <span className={styles.itemDesc}>
                        {locale === 'zh-CN' ? f.descZh : f.descEn}
                      </span>
                    </div>
                  ))}
                  {results.length === 0 ? (
                    <div className={styles.empty}>{t('turboNoResult')}</div>
                  ) : null}
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  )
}
