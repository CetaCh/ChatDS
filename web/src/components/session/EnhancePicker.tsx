import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import {
  ENHANCE_SCENES,
  getEnhanceSceneLabel,
  searchEnhanceScenes,
} from '../../services/enhance.js'
import { setEnhanceScene } from '../../services/chat/store.js'
import { EnhancerLockup } from '../base/EnhancerMark.js'
import { pushBack } from '../../app/backStack.js'
import styles from './EnhancePicker.module.css'

/** 会话级 Enhance 选择器：可搜索的描述列表（面向 100+ 场景扩展） */
export const EnhancePicker = ({ sessionId, current }: { sessionId: string; current?: string }) => {
  const t = useTranslate()
  const locale = useSettings((s) => s.locale)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchEnhanceScenes(query, locale), [query, locale])
  useEffect(() => {
    if (!open) return
    return pushBack(() => setOpen(false))
  }, [open])

  return (
    <>
      <button type="button" className={styles.trigger} onClick={() => setOpen(true)}>
        {current
          ? `ChatDS Enhancer · ${getEnhanceSceneLabel(current as never, locale)}`
          : 'ChatDS Enhancer · ' + t('enhanceOffLabel')}
      </button>
      {open
        ? createPortal(
            <div className={styles.overlay} onClick={() => setOpen(false)}>
              <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
                <div className={styles.head}>
                  <div className={styles.title}><EnhancerLockup /></div>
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
                    placeholder={t('enhanceSearchPlaceholder')}
                    value={query}
                    autoFocus
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className={styles.list}>
                  <button
                    type="button"
                    className={!current ? `${styles.item} ${styles.itemOn}` : styles.item}
                    onClick={() => {
                      setEnhanceScene(sessionId, undefined)
                      setOpen(false)
                    }}
                  >
                    <span className={styles.itemName}>{t('enhanceOffLabel')}</span>
                    <span className={styles.itemDesc}>{t('enhanceOffDesc')}</span>
                  </button>
                  {results.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      className={sc.id === current ? `${styles.item} ${styles.itemOn}` : styles.item}
                      onClick={() => {
                        setEnhanceScene(sessionId, sc.id)
                        setOpen(false)
                      }}
                    >
                      <span className={styles.itemName}>{getEnhanceSceneLabel(sc.id, locale)}</span>
                      <span className={styles.itemDesc}>
                        {locale === 'zh-CN' ? sc.descZh : sc.descEn}
                      </span>
                    </button>
                  ))}
                  {results.length === 0 ? (
                    <div className={styles.empty}>{t('enhanceNoResult')}</div>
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
