import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  FONT_SCALES,
  setGlassEnabled,
  setHaptics,
  setLocale,
  setThemePreference,
  setTtsVoice,
  useSettings,
  type ThemePreference,
} from '../../services/settings.js'
import { isWebOnlyRuntime } from '../../services/webPlatform.js'
import { showAppOnlyToast } from '../../services/webAppOnly.js'
import { haptic } from '../../services/haptics.js'
import { VoicePicker } from './VoicePicker.js'
import styles from './SettingsWeui.module.css'

/**
 * WeUI 模式下的设置页主列表：使用 weui 官方组件 DOM 结构
 * （weui-cells / weui-cell / weui-search-bar / weui-btn 等），不是自绘样式。
 */
export const SettingsWeui = ({
  theme,
  locale,
  voiceLabel,
  ttsVoice,
  onOpen,
  onClose,
  setTheme,
  setLocale,
  setVoice,
}: {
  theme: ThemePreference
  locale: string
  voiceLabel: string
  ttsVoice: string
  onOpen: (k: string) => void
  onClose: () => void
  setTheme: (v: ThemePreference) => void
  setLocale: (v: 'zh-CN' | 'en-US') => void
  setVoice: (v: 'stella' | 'tide') => void
}) => {
  const t = useTranslate()
  const [query, setQuery] = useState('')
  const [pickingVoice, setPickingVoice] = useState(false)
  const q = query.trim().toLowerCase()
  const match = (text: string) => !q || text.toLowerCase().includes(q)
  const fontScale = useSettings((st) => st.fontScale)
  const glassEnabled = useSettings((st) => st.glassEnabled)
  const haptics = useSettings((st) => st.haptics)
  const fontIdx = Math.max(0, FONT_SCALES.indexOf(fontScale as (typeof FONT_SCALES)[number]))
  const fontSizeLabel =
    ['setFontScale1', 'setFontScale2', 'setFontScale3', 'setFontScale4', 'setFontScale5', 'setFontScale6'][fontIdx] ?? 'setFontScale3'

  const open = (k: string, appOnly?: boolean) => {
    haptic('click')
    if (appOnly && isWebOnlyRuntime()) {
      showAppOnlyToast()
      return
    }
    onOpen(k)
  }

  return (
    <div className={styles.weui}>
      {/* WeUI 搜索栏 */}
      <div className="weui-search-bar">
        <form className="weui-search-bar__form" role="search">
          <div className="weui-search-bar__box">
            <i className="weui-icon-search" aria-hidden="true" />
            <input
              type="search"
              className="weui-search-bar__input"
              placeholder={t('settingsSearchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('settingsSearchPlaceholder')}
            />
            {query ? (
              <button
                type="button"
                className="weui-icon-clear"
                aria-label="清除"
                onClick={() => setQuery('')}
              />
            ) : null}
          </div>
        </form>
      </div>

      {(!q || match(t('setGroupModel')) || match(t('setProvidersTitle')) || match(t('setRawTitle')) || match(t('setModerationTitle'))) && (
        <div className="weui-cells__group">
          <div className="weui-cells__title">{t('setGroupModel')}</div>
          <div className="weui-cells">
            {match(t('setProvidersTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('providers')}>
                <div className="weui-cell__bd">{t('setProvidersTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
            {match(t('setRawTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('raw')}>
                <div className="weui-cell__bd">{t('setRawTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
            {match(t('setModerationTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('moderation')}>
                <div className="weui-cell__bd">{t('setModerationTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
          </div>
        </div>
      )}

      {(!q || match(t('setGroupUi')) || match(t('setLabelLanguage')) || match(t('setLabelTheme')) || match(t('setLabelFontSize')) || match(t('setPersonalizeTitle')) || match(t('setTurboTitle')) || match(t('setContextTitle')) || match(t('setTokenTitle')) || match(t('setLabelGlass'))) && (
        <div className="weui-cells__group">
          <div className="weui-cells__title">{t('setGroupUi')}</div>
          <div className="weui-cells">
            {match(t('setLabelLanguage')) ? (
              <div className="weui-cell">
                <div className="weui-cell__bd">{t('setLabelLanguage')}</div>
                <div className="weui-cell__ft">
                  <button
                    type="button"
                    className={locale === 'zh-CN' ? 'weui-btn weui-btn_mini weui-btn_primary' : 'weui-btn weui-btn_mini weui-btn_default'}
                    onClick={() => setLocale('zh-CN')}
                  >
                    {t('setLangZh')}
                  </button>
                  <button
                    type="button"
                    className={locale === 'en-US' ? 'weui-btn weui-btn_mini weui-btn_primary' : 'weui-btn weui-btn_mini weui-btn_default'}
                    onClick={() => setLocale('en-US')}
                  >
                    {t('setLangEn')}
                  </button>
                </div>
              </div>
            ) : null}
            {match(t('setLabelTheme')) ? (
              <div className="weui-cell">
                <div className="weui-cell__bd">{t('setLabelTheme')}</div>
                <div className="weui-cell__ft">
                  <button type="button" className={theme === 'system' ? 'weui-btn weui-btn_mini weui-btn_primary' : 'weui-btn weui-btn_mini weui-btn_default'} onClick={() => setTheme('system')}>{t('setThemeSystem')}</button>
                  <button type="button" className={theme === 'light' ? 'weui-btn weui-btn_mini weui-btn_primary' : 'weui-btn weui-btn_mini weui-btn_default'} onClick={() => setTheme('light')}>{t('setThemeLight')}</button>
                  <button type="button" className={theme === 'dark' ? 'weui-btn weui-btn_mini weui-btn_primary' : 'weui-btn weui-btn_mini weui-btn_default'} onClick={() => setTheme('dark')}>{t('setThemeDark')}</button>
                </div>
              </div>
            ) : null}
            {match(t('setLabelFontSize')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('fontSize')}>
                <div className="weui-cell__bd">{t('setLabelFontSize')}</div>
                <div className="weui-cell__ft">{t(fontSizeLabel as never)}</div>
              </div>
            ) : null}
            {match(t('setPersonalizeTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('personalize')}>
                <div className="weui-cell__bd">{t('setPersonalizeTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
            {match(t('setTurboTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('turbo', true)}>
                <div className="weui-cell__bd">{t('setTurboTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
            {match(t('setContextTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('context')}>
                <div className="weui-cell__bd">{t('setContextTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
            {match(t('setTokenTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('token')}>
                <div className="weui-cell__bd">{t('setTokenTitle')}</div>
                <div className="weui-cell__ft" />
              </div>
            ) : null}
            {match(t('setLabelGlass')) ? (
              <label className="weui-cell weui-cell_active weui-cell_switch">
                <div className="weui-cell__bd">{t('setLabelGlass')}</div>
                <div className="weui-cell__ft">
                  <input
                    type="checkbox"
                    className="weui-switch"
                    checked={glassEnabled}
                    aria-label={t('setLabelGlass')}
                    onChange={(e) => {
                      haptic('click')
                      setGlassEnabled(e.target.checked)
                    }}
                  />
                </div>
              </label>
            ) : null}
            <label className="weui-cell weui-cell_active weui-cell_switch">
              <div className="weui-cell__bd">{t('setHapticsTitle')}</div>
              <div className="weui-cell__ft">
                <input
                  type="checkbox"
                  className="weui-switch"
                  checked={haptics}
                  aria-label={t('setHapticsTitle')}
                  onChange={(e) => setHaptics(e.target.checked)}
                />
              </div>
            </label>
          </div>
        </div>
      )}

      {(!q || match(t('setGroupVoice')) || match(t('setLabelVoice'))) && (
        <div className="weui-cells__group">
          <div className="weui-cells__title">{t('setGroupVoice')}</div>
          <div className="weui-cells">
            {match(t('setLabelVoice')) ? (
              <div
                className="weui-cell weui-cell_access"
                role="button"
                tabIndex={0}
                onClick={() => {
                  haptic('click')
                  if (isWebOnlyRuntime()) {
                    showAppOnlyToast()
                    return
                  }
                  setPickingVoice(true)
                }}
              >
                <div className="weui-cell__bd">{t('setLabelVoice')}</div>
                <div className="weui-cell__ft">{voiceLabel}</div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {(!q || match(t('setGroupData')) || match(t('setDataTitle')) || match(t('setRolesGroups')) || match(t('helpTitle')) || match(t('setAboutTitle')) || match(t('setDebugTitle'))) && (
        <div className="weui-cells__group">
          <div className="weui-cells__title">{t('setGroupData')}</div>
          <div className="weui-cells">
            {match(t('setDataTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('data')}>
                <div className="weui-cell__bd">{t('setDataTitle')}</div>
              </div>
            ) : null}
            {match(t('setRolesGroups')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('roles', true)}>
                <div className="weui-cell__bd">{t('setRolesGroups')}</div>
              </div>
            ) : null}
            {match(t('helpTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('help')}>
                <div className="weui-cell__bd">{t('helpTitle')}</div>
              </div>
            ) : null}
            {match(t('setAboutTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('about')}>
                <div className="weui-cell__bd">{t('setAboutTitle')}</div>
              </div>
            ) : null}
            {match(t('setDebugTitle')) ? (
              <div className="weui-cell weui-cell_access" role="button" tabIndex={0} onClick={() => open('debug')}>
                <div className="weui-cell__bd">{t('setDebugTitle')}</div>
                <div className="weui-cell__ft">{t('setDebugLog')}</div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      <div className="weui-btn-area" style={{ paddingBottom: 24 }}>
        <button type="button" className="weui-btn weui-btn_default" onClick={onClose}>
          {t('setExitSettings')}
        </button>
      </div>
      <p className="weui-footer__text" style={{ textAlign: 'center', paddingBottom: 16 }}>
        {t('setFooter')}
      </p>

      {pickingVoice ? (
        <VoicePicker
          value={ttsVoice as 'stella' | 'tide'}
          onConfirm={(v) => {
            setVoice(v)
            setPickingVoice(false)
          }}
          onClose={() => setPickingVoice(false)}
        />
      ) : null}
    </div>
  )
}
