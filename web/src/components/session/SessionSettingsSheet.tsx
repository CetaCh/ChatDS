import { useMemo, useState } from 'react'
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
import { Modal } from '../base/Modal.js'
import styles from './SessionSettingsSheet.module.css'

/** 单会话高级设置：Turbo / Enhancer / 剧情模式 / 沉浸状态 / 世界观 */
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

  const turboOn = sessionTurbo ?? globalTurbo

  return (
    <Modal
      title={t('sessionSettings')}
      closable
      className={styles.sheetModal}
      mainClassName={styles.sheetMain}
      onClose={onClose}
    >
      <div className={styles.group}>
        <div className={styles.groupTitle}>Turbo &amp; Enhancer</div>
        <div className={styles.cells}>
          <label className={styles.cell}>
            <span className={styles.cellBd}>Turbo</span>
            <span className={styles.cellFt}>
              <input
                type="checkbox"
                className={styles.switch}
                checked={turboOn}
                aria-label="Turbo"
                onChange={(e) => setSessionTurbo(sessionId, e.target.checked)}
              />
            </span>
          </label>
          <div className={styles.cell}>
            <span className={styles.cellBd}>Enhancer</span>
            <span className={styles.cellFt}>
              {enhance
                ? getEnhanceSceneLabel(enhance as Parameters<typeof getEnhanceSceneLabel>[0], locale)
                : t('enhanceOffLabel')}
            </span>
          </div>
        </div>
      </div>

      <div className={styles.group}>
        <div className={styles.groupTitle}>{t('enhanceSceneTitle')}</div>
        <div className={styles.cells}>
          <button
            type="button"
            className={styles.cell}
            onClick={() => setEnhanceScene(sessionId, undefined)}
          >
            <span className={styles.cellBd}>{t('enhanceOffLabel')}</span>
            <span className={styles.cellFt}>{!enhance ? '✓' : ''}</span>
          </button>
          {scenes.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={styles.cell}
              onClick={() => setEnhanceScene(sessionId, sc.id)}
            >
              <span className={styles.cellBd}>{getEnhanceSceneLabel(sc.id, locale)}</span>
              <span className={styles.cellFt}>{sc.id === enhance ? '✓' : ''}</span>
            </button>
          ))}
        </div>
      </div>

      {__INTERNAL_BUILD__ ? (
        <div className={styles.group}>
          <div className={styles.groupTitle}>{t('sessionModes')}</div>
          <div className={styles.cells}>
            <label className={styles.cell}>
              <span className={styles.cellBd}>{t('storyTitle')}</span>
              <span className={styles.cellFt}>
                <input
                  type="checkbox"
                  className={styles.switch}
                  checked={!!session?.storyEnabled}
                  aria-label={t('storyTitle')}
                  onChange={(e) => setStoryEnabled(sessionId, e.target.checked)}
                />
              </span>
            </label>
            <label className={styles.cell}>
              <span className={styles.cellBd}>{t('immersiveTitle')}</span>
              <span className={styles.cellFt}>
                <input
                  type="checkbox"
                  className={styles.switch}
                  checked={!!session?.immersiveEnabled}
                  aria-label={t('immersiveTitle')}
                  onChange={(e) => setImmersiveEnabled(sessionId, e.target.checked)}
                />
              </span>
            </label>
          </div>
        </div>
      ) : null}

      {__INTERNAL_BUILD__ ? (
        <div className={styles.group}>
          <div className={styles.cells}>
            <button
              type="button"
              className={styles.cell}
              onClick={() => setWorldViewOpen((v) => !v)}
            >
              <span className={styles.cellBd}>
                {worldViewOpen ? t('worldViewHide') : t('worldViewEdit')}
              </span>
            </button>
          </div>
          {worldViewOpen ? (
            <div className={styles.cells}>
              <div className={styles.cell}>
                <textarea
                  className={styles.textarea}
                  value={worldView}
                  onChange={(e) => setWorldViewValue(e.target.value)}
                  placeholder={t('worldViewPlaceholder')}
                  rows={4}
                />
              </div>
              <div className={styles.cell}>
                <button
                  type="button"
                  className={styles.saveBtn}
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
      ) : null}
    </Modal>
  )
}
