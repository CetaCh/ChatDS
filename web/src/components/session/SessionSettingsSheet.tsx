import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import {
  setEnhanceScene,
  setSessionTurbo,
  setImmersiveEnabled,
  setStoryEnabled,
  setWorldView,
  useChatStore,
} from '../../services/chat/store.js'
import { getEnhanceSceneLabel, searchEnhanceScenes } from '../../services/enhance.js'
import { pushBack } from '../../app/backStack.js'
import styles from './SessionSettingsSheet.module.css'

/** 单会话高级设置：Turbo / Enhancer / 剧情模式 / 沉浸状态 / 生活模拟 / 世界观 */
export const SessionSettingsSheet = ({
  sessionId,
  enhance,
  onClose,
}: {
  sessionId: string
  enhance?: string
  onClose: () => void
}) => {
  const t = useTranslate()
  const locale = useSettings((s) => s.locale)
  const globalTurbo = useSettings((s) => s.turbo)
  const session = useChatStore((s) => s.sessionCache[sessionId])
  const sessionTurbo = session?.turbo
  const [worldView, setWorldViewValue] = useState(session?.worldView ?? '')
  const [worldViewOpen, setWorldViewOpen] = useState(false)
  const scenes = useMemo(() => searchEnhanceScenes('', locale), [locale])

  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => pushBack(() => onCloseRef.current()), [])

  const turboOn = sessionTurbo ?? globalTurbo

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <span className={styles.title}>{t('sessionSettings')}</span>
          <button type="button" className={styles.close} aria-label={t('setClose')} onClick={onClose}>
            ×
          </button>
        </div>
        <div className={styles.body}>
          <div className="weui-cells__group">
            <div className="weui-cells__title">Turbo &amp; Enhancer</div>
            <div className="weui-cells">
              <label className="weui-cell weui-cell_active weui-cell_switch">
                <div className="weui-cell__bd">Turbo</div>
                <div className="weui-cell__ft">
                  <input
                    type="checkbox"
                    className="weui-switch"
                    checked={turboOn}
                    aria-label="Turbo"
                    onChange={(e) => setSessionTurbo(sessionId, e.target.checked)}
                  />
                </div>
              </label>
              <div className="weui-cell">
                <div className="weui-cell__bd">Enhancer</div>
                <div className="weui-cell__ft" style={{ fontSize: 13 }}>
                  {enhance ? getEnhanceSceneLabel(enhance as Parameters<typeof getEnhanceSceneLabel>[0], locale) : t('enhanceOffLabel')}
                </div>
              </div>
            </div>
          </div>
          <div className="weui-cells__group">
            <div className="weui-cells__title">{t('enhanceSceneTitle')}</div>
            <div className="weui-cells">
              <div
                className="weui-cell weui-cell_access"
                role="button"
                tabIndex={0}
                onClick={() => setEnhanceScene(sessionId, undefined)}
              >
                <div className="weui-cell__bd">{t('enhanceOffLabel')}</div>
                <div className="weui-cell__ft">{!enhance ? '✓' : ''}</div>
              </div>
              {scenes.map((sc) => (
                <div
                  key={sc.id}
                  className="weui-cell weui-cell_access"
                  role="button"
                  tabIndex={0}
                  onClick={() => setEnhanceScene(sessionId, sc.id)}
                >
                  <div className="weui-cell__bd">{getEnhanceSceneLabel(sc.id, locale)}</div>
                  <div className="weui-cell__ft">{sc.id === enhance ? '✓' : ''}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="weui-cells__group">
            <div className="weui-cells__title">{t('sessionModes')}</div>
            <div className="weui-cells">
              <label className="weui-cell weui-cell_active weui-cell_switch">
                <div className="weui-cell__bd">{t('storyTitle')}</div>
                <div className="weui-cell__ft">
                  <input
                    type="checkbox"
                    className="weui-switch"
                    checked={!!session?.storyEnabled}
                    aria-label={t('storyTitle')}
                    onChange={(e) => setStoryEnabled(sessionId, e.target.checked)}
                  />
                </div>
              </label>
              <label className="weui-cell weui-cell_active weui-cell_switch">
                <div className="weui-cell__bd">{t('immersiveTitle')}</div>
                <div className="weui-cell__ft">
                  <input
                    type="checkbox"
                    className="weui-switch"
                    checked={!!session?.immersiveEnabled}
                    aria-label={t('immersiveTitle')}
                    onChange={(e) => setImmersiveEnabled(sessionId, e.target.checked)}
                  />
                </div>
              </label>
              
            </div>
          </div>
          <div className="weui-cells__group">
            <div className="weui-cells">
              <div
                className="weui-cell weui-cell_access"
                role="button"
                tabIndex={0}
                onClick={() => setWorldViewOpen((v) => !v)}
              >
                <div className="weui-cell__bd">
                  {worldViewOpen ? t('worldViewHide') : t('worldViewEdit')}
                </div>
              </div>
            </div>
            {worldViewOpen ? (
              <div className="weui-cells">
                <div className="weui-cell">
                  <textarea
                    className="weui-textarea"
                    value={worldView}
                    onChange={(e) => setWorldViewValue(e.target.value)}
                    placeholder={t('worldViewPlaceholder')}
                    rows={4}
                    style={{ width: '100%', border: 0, outline: 'none', resize: 'vertical' }}
                  />
                </div>
                <div className="weui-cell">
                  <button
                    type="button"
                    className="weui-btn weui-btn_primary"
                    onClick={() => {
                      setWorldView(sessionId, worldView)
                      setWorldViewOpen(false)
                    }}
                  >
                    {t('worldViewSave')}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
