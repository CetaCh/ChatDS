import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import {
  ENHANCE_SCENES,
  getEnhanceSceneLabel,
  searchEnhanceScenes,
} from '../../services/enhance.js'
import {
  searchTurboFeatures,
} from '../../services/turbo.js'
import {
  setEnhanceScene,
  setSessionTurbo,
  useChatStore,
} from '../../services/chat/store.js'
import { EnhancerLockup } from '../base/EnhancerMark.js'
import { TurboLockup } from '../base/TurboMark.js'
import { pushBack } from '../../app/backStack.js'
import { showAppOnlyToast } from '../../services/webAppOnly.js'
import { isWebOnlyRuntime } from '../../services/webPlatform.js'
import styles from './EnhancePicker.module.css'
import menuStyles from './TurboEnhancerMenu.module.css'

/**
 * 会话标题下的统一副标题：显示「Turbo & Enhancer」，点击打开二级菜单，
 * 里面分 Turbo / Enhancer 两个分区，各自可选开启状态与场景。
 */
export const TurboEnhancerMenu = ({
  sessionId,
  enhance,
}: {
  sessionId: string
  enhance?: string
}) => {
  const t = useTranslate()
  const locale = useSettings((s) => s.locale)
  const globalTurbo = useSettings((s) => s.turbo)
  const sessionTurbo = useChatStore((state) => state.sessionCache[sessionId]?.turbo)
  const [open, setOpen] = useState(false)
  const [pane, setPane] = useState<'turbo' | 'enhance'>('enhance')
  const [query, setQuery] = useState('')

  const enhanceResults = useMemo(() => searchEnhanceScenes(query, locale), [query, locale])
  const turboResults = useMemo(() => searchTurboFeatures(query, locale), [query, locale])
  const turboOn = sessionTurbo ?? globalTurbo

  useEffect(() => {
    if (!open) return
    return pushBack(() => setOpen(false))
  }, [open])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  return (
    <>
      <button
        type="button"
        className={menuStyles.trigger}
        onClick={() => {
          if (isWebOnlyRuntime()) {
            showAppOnlyToast()
            return
          }
          setPane(enhance ? 'enhance' : 'turbo')
          setOpen(true)
        }}
      >
        Turbo &amp; Enhancer
      </button>
      {open
        ? createPortal(
            <div className={styles.overlay} onClick={() => setOpen(false)}>
              <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
                <div className={styles.head}>
                  <div className={menuStyles.tabs}>
                    <button
                      type="button"
                      className={
                        pane === 'enhance' ? `${menuStyles.tab} ${menuStyles.tabOn}` : menuStyles.tab
                      }
                      onClick={() => setPane('enhance')}
                    >
                      Enhancer
                    </button>
                    <button
                      type="button"
                      className={
                        pane === 'turbo' ? `${menuStyles.tab} ${menuStyles.tabOn}` : menuStyles.tab
                      }
                      onClick={() => setPane('turbo')}
                    >
                      Turbo
                    </button>
                  </div>
                  <button
                    type="button"
                    className={styles.close}
                    aria-label={t('setClose')}
                    onClick={() => setOpen(false)}
                  >
                    ×
                  </button>
                </div>

                {pane === 'enhance' ? (
                  <>
                    <div className={menuStyles.brand}><EnhancerLockup /></div>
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
                        className={!enhance ? `${styles.item} ${styles.itemOn}` : styles.item}
                        onClick={() => {
                          setEnhanceScene(sessionId, undefined)
                          setOpen(false)
                        }}
                      >
                        <span className={styles.itemName}>{t('enhanceOffLabel')}</span>
                        <span className={styles.itemDesc}>{t('enhanceOffDesc')}</span>
                      </button>
                      {enhanceResults.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          className={sc.id === enhance ? `${styles.item} ${styles.itemOn}` : styles.item}
                          onClick={() => {
                            setEnhanceScene(sessionId, sc.id)
                            setOpen(false)
                          }}
                        >
                          <span className={styles.itemName}>
                            {getEnhanceSceneLabel(sc.id, locale)}
                          </span>
                          <span className={styles.itemDesc}>
                            {locale === 'zh-CN' ? sc.descZh : sc.descEn}
                          </span>
                        </button>
                      ))}
                      {enhanceResults.length === 0 ? (
                        <div className={styles.empty}>{t('enhanceNoResult')}</div>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <>
                    <div className={menuStyles.brand}><TurboLockup /></div>
                    <div className={menuStyles.modeList}>
                      <button
                        type="button"
                        className={
                          sessionTurbo === undefined ? `${styles.item} ${styles.itemOn}` : styles.item
                        }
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
                        className={
                          sessionTurbo === true ? `${styles.item} ${styles.itemOn}` : styles.item
                        }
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
                        className={
                          sessionTurbo === false ? `${styles.item} ${styles.itemOn}` : styles.item
                        }
                        onClick={() => {
                          setSessionTurbo(sessionId, false)
                          setOpen(false)
                        }}
                      >
                        <span className={styles.itemName}>{t('enhanceOffLabel')}</span>
                        <span className={styles.itemDesc}>{t('turboOffDesc')}</span>
                      </button>
                    </div>
                    <div className={menuStyles.capList}>
                      {turboResults.map((f) => (
                        <div key={f.id} className={styles.item}>
                          <span className={styles.itemName}>
                            {locale === 'zh-CN' ? f.zh : f.en}
                          </span>
                          <span className={styles.itemDesc}>
                            {locale === 'zh-CN' ? f.descZh : f.descEn}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  )
}
