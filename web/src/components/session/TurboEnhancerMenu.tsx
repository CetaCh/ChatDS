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
  setImmersiveEnabled,
  setStoryEnabled,
  setWorldView,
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
  open: controlledOpen,
  onOpenChange,
  initialPane,
  hideTrigger,
}: {
  sessionId: string
  enhance?: string
  /** 受控打开状态（WeUI 模式下由顶栏三点按钮打开） */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  initialPane?: 'turbo' | 'enhance'
  /** 不渲染自带的「Turbo & Enhancer」触发按钮 */
  hideTrigger?: boolean
}) => {
  const t = useTranslate()
  const locale = useSettings((s) => s.locale)
  const globalTurbo = useSettings((s) => s.turbo)
  const sessionTurbo = useChatStore((state) => state.sessionCache[sessionId]?.turbo)
  const [innerOpen, setInnerOpen] = useState(false)
  const controlled = controlledOpen !== undefined
  const open = controlled ? controlledOpen : innerOpen
  const setOpen = (value: boolean) => {
    if (controlled) {
      onOpenChange?.(value)
    } else {
      setInnerOpen(value)
    }
  }
  const [pane, setPane] = useState<'turbo' | 'enhance'>(initialPane ?? 'enhance')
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
      {hideTrigger ? null : (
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
      )}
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
                    {__INTERNAL_BUILD__ ? (
                      <>
                        <div className={menuStyles.modeList}>
                          <button
                            type="button"
                            className={
                              useChatStore.getState().sessionCache[sessionId]?.immersiveEnabled
                                ? `${styles.item} ${styles.itemOn}`
                                : styles.item
                            }
                            onClick={() => {
                              const cur = useChatStore.getState().sessionCache[sessionId]?.immersiveEnabled
                              setImmersiveEnabled(sessionId, !cur)
                            }}
                          >
                            <span className={styles.itemName}>{t('immersiveTitle')}</span>
                            <span className={styles.itemDesc}>{t('immersiveModeDesc')}</span>
                          </button>
                          <button
                            type="button"
                            className={
                              useChatStore.getState().sessionCache[sessionId]?.storyEnabled
                                ? `${styles.item} ${styles.itemOn}`
                                : styles.item
                            }
                            onClick={() => {
                              const cur = useChatStore.getState().sessionCache[sessionId]?.storyEnabled
                              setStoryEnabled(sessionId, !cur)
                            }}
                          >
                            <span className={styles.itemName}>{t('storyTitle')}</span>
                            <span className={styles.itemDesc}>{t('storyModeDesc')}</span>
                          </button>
                        </div>
                        <WorldViewEditor sessionId={sessionId} />
                      </>
                    ) : null}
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


/** 世界观扩展编辑器：把设定追加到会话的系统提示 */
const WorldViewEditor = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslate()
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const stored = useChatStore((s) => s.sessionCache[sessionId]?.worldView ?? '')
  return (
    <div style={{ padding: '0 14px 12px' }}>
      <button
        type="button"
        className=""
        style={{ border: 'none', background: 'transparent', color: 'inherit', padding: 0 }}
        onClick={() => {
          setValue(stored)
          setOpen((v) => !v)
        }}
      >
        {open ? t('worldViewHide') : t('worldViewEdit')}
      </button>
      {open ? (
        <div style={{ marginTop: 8 }}>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('worldViewPlaceholder')}
            rows={4}
            style={{
              width: '100%',
              borderRadius: 10,
              padding: 8,
              resize: 'vertical',
              background: 'transparent',
              color: 'inherit',
              border: '1px solid rgba(128,128,128,.3)',
            }}
          />
          <button
            type="button"
            style={{ marginTop: 6, border: '1px solid rgba(128,128,128,.3)', borderRadius: 8, padding: '4px 10px', background: 'transparent', color: 'inherit' }}
            onClick={() => {
              setWorldView(sessionId, value)
              setOpen(false)
            }}
          >
            {t('worldViewSave')}
          </button>
        </div>
      ) : null}
    </div>
  )
}
