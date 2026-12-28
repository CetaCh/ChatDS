import clsx from 'clsx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  IconShieldOutline16,
  IconZapOutline16,
  IconGlassOutline16,
  IconVibrateOutline16,
  IconSlidersOutline16,
  IconHomeOutline16,
  IconAboutOutline16,
  IconSpeakerOutline16,
  IconChevronRightOutline14,
  IconDarkOutline16,
  IconDataOutline16,
  IconFollowsystemOutline16,
  IconGlobeLanguageOutline14,
  IconLightOutline16,
  IconLinkOutline16,
  IconPersonOutline16,
  IconRefreshOutline16,
  IconSettingsOutline16,
  IconStorageOutline16,
  IconUsersOutline16,
  IconCloseOutline16,
  IconUploadOutline14,
  IconDownloadOutline16,
} from '../base/icons.js'
import { useTranslate } from '../../i18n/index.js'
import { pushBack } from '../../app/backStack.js'
import { Button } from '../base/Button.js'
import { closeSettings, useSettingsDialog } from './settingsDialogState.js'
import { AboutCard } from './AboutCard.js'
import { FontSizePage } from './FontSizePage.js'
import { PersonalizeSetting } from './PersonalizeSetting.js'
import { TurboSetting } from './TurboSetting.js'
import { HealthPage } from './HealthPage.js'
import { ContextLimitPage } from './ContextLimitPage.js'
import { TokenControlPage } from './TokenControlPage.js'
import { SettingsWeui } from './SettingsWeui.js'
import { AddToHomePage } from './AddToHomePage.js'
import { HelpPage } from './HelpPage.js'
import { DebugPage } from './DebugPage.js'
import { ProviderPanel } from './ProviderPanel.js'
import { RawRequestSetting } from './RawRequestSetting.js'
import { ModerationSetting } from './ModerationSetting.js'
import { CharacterPanel } from '../roleplay/CharacterPanel.js'
import { StoragePanel } from './StoragePanel.js'
import { ApiKeyField, useApiKeyEditor } from './ApiKeyField.js'
import { VoicePicker } from './VoicePicker.js'
import { DangerConfirm } from './DangerConfirm.js'
import { useAdvancedProviders } from '../../services/providers/index.js'
import {
  isChineseBrowser,
  setLocale,
  setThemePreference,
  FONT_SCALES,
  setTtsVoice,
  setGlassEnabled,
  setHaptics,
  setLiteMode,
  useSettings,
  type ThemePreference,
} from '../../services/settings.js'
import { TTS_VOICES } from '../../services/api/speech.js'
import { clearHistory, exportHistory, importHistory } from '../../services/chat/backup.js'
import { useChatStore } from '../../services/chat/store.js'
import { showToast } from '../base/toastState.js'
import { Select } from '../base/Select.js'
import { regionCodes, getRegionName, provinces } from '../../services/location.js'
import { setLocation, setDeviceType } from '../../services/settings.js'
import styles from './SettingsPage.module.css'
import { haptic } from '../../services/haptics.js'
import { showAppOnlyToast } from '../../services/webAppOnly.js'
import { setImportProgress } from '../import/importState.js'
import { isWebOnlyRuntime, getWebEntry } from '../../services/webPlatform.js'

/* 设置页：单层主列表（分组卡片）+ 少量二级页面；音色选择走弹窗，不跳页 */
type Sub = null | 'data' | 'providers' | 'raw' | 'moderation' | 'personalize' | 'about' | 'fontSize' | 'roles' | 'turbo' | 'health' | 'context' | 'token' | 'addhome' | 'help' | 'debug'

const SUB_TITLE_KEYS = {
  help: 'helpTitle',
  addhome: 'addToHomeTitle',
  roles: 'setRolesGroups',
  fontSize: 'setLabelFontSize',
  data: 'setSubData',
  providers: 'setSubProviders',
  raw: 'setSubRaw',
  moderation: 'setSubModeration',
  personalize: 'setSubPersonalize',
  about: 'setSubAbout',
  turbo: 'setTurboTitle',
  health: 'setHealthTitle',
  context: 'setContextTitle',
  token: 'setTokenTitle',
  debug: 'setDebugTitle',
} as const

const RowButton = ({
  icon,
  title,
  value,
  onClick,
  appOnly,
}: {
  icon: ReactNode
  title: string
  value?: string
  onClick: () => void
  /** App 独占功能：网页版只保留入口，点开提示下载 App */
  appOnly?: boolean
}) => (
  <button
    type="button"
    className={styles.row}
    onClick={() => {
      haptic('click')
      if (appOnly && isWebOnlyRuntime()) {
        showAppOnlyToast()
        return
      }
      onClick()
    }}
  >
    <span className={styles.rowIcon}>{icon}</span>
    <span className={styles.rowTitle}>{title}</span>
    {value ? <span className={styles.rowValue}>{value}</span> : null}
    <span className={styles.rowChev}>
      <IconChevronRightOutline14 />
    </span>
  </button>
)

/** 分段选择控件（语言 / 外观） */
const Segmented = <T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string; icon?: ReactNode }[]
  onChange: (v: T) => void
}) => (
  <div className={styles.segmented} role="radiogroup">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={value === o.value}
        className={clsx(styles.segItem, value === o.value && styles.segOn)}
        onClick={() => {
          haptic('click')
          onChange(o.value)
        }}
      >
        {o.icon ? <span className={styles.segIcon}>{o.icon}</span> : null}
        <span>{o.label}</span>
      </button>
    ))}
  </div>
)

/** 入口 */
export const SettingsDialog = () => {
  const open = useSettingsDialog((state) => state.open)
  return open ? <SettingsPage /> : null
}

const SettingsPage = () => {
  const t = useTranslate()
  const [sub, setSub] = useState<Sub>(null)
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState(false)
  const theme = useSettings((s) => s.themePreference)
  const locale = useSettings((s) => s.locale)
  const ttsVoice = useSettings((s) => s.ttsVoice)
  const glassEnabled = useSettings((s) => s.glassEnabled)
  const themeLabel = theme === 'dark' ? t('setThemeDark') : theme === 'light' ? t('setThemeLight') : t('setThemeSystem')
  const localeLabel = locale === 'zh-CN' ? t('setLangZh') : t('setLangEn')
  const voiceLabel = TTS_VOICES.find((v) => v.id === ttsVoice)?.name ?? ttsVoice

  // 进入/退出动画：挂载后下一帧加 shown 类；关闭时先播退出动画再卸载
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  const close = () => {
    if (closing) return
    haptic('tick')
    if (sub) {
      setSub(null)
      return
    }
    setClosing(true)
    setTimeout(closeSettings, 240)
  }
  // 系统返回键：子页回主页，主页关闭设置
  useEffect(() => pushBack(() => close()), [sub])

  return createPortal(
    <div
      className={clsx(
        styles.page,
        sub === 'turbo' && styles.pageDark,
        sub && sub !== 'turbo' && styles.pageSubLight,
        shown && styles.pageIn,
        closing && styles.pageOut
      )}
      role="dialog"
      aria-modal="true"
    >
      <div className={clsx(styles.head, sub === 'turbo' && styles.headDark)}>
        <button
          type="button"
          className={clsx(styles.back, sub ? styles.backArrow : '')}
          aria-label={sub ? t('setBack') : t('setClose')}
          onClick={close}
        >
          {sub ? <IconChevronRightOutline14 /> : <IconCloseOutline16 />}
        </button>
        <div className={styles.title}>{sub ? t(SUB_TITLE_KEYS[sub]) : t('setTitle')}</div>
        <div className={styles.headSpacer} />
      </div>
      <div className={clsx(styles.body, sub === 'turbo' && 'settings-sub-dark', sub ? styles.bodyForward : styles.bodyBack)} key={sub ?? 'root'}>
        {sub === null ? (
          glassEnabled ? (
            <SettingsWeui
              theme={theme}
              locale={locale}
              voiceLabel={voiceLabel}
              ttsVoice={ttsVoice}
              onOpen={setSub}
              onClose={close}
              setTheme={setThemePreference}
              setLocale={setLocale}
              setVoice={setTtsVoice}
            />
          ) : (
            <MainList
              theme={theme}
              locale={locale}
              voiceLabel={voiceLabel}
              ttsVoice={ttsVoice}
              onOpen={setSub}
              onClose={close}
              setTheme={setThemePreference}
              setLocale={setLocale}
              setVoice={setTtsVoice}
            />
          )
        ) : sub === 'providers' ? (
          <ProvidersSub onBack={() => setSub(null)} />
        ) : sub === 'raw' ? (
          <div className={styles.sub}>
            <RawRequestSetting />
          </div>
        ) : sub === 'moderation' ? (
          <div className={styles.sub}>
            <ModerationSetting />
          </div>
        ) : sub === 'personalize' ? (
          <div className={styles.sub}>
            <PersonalizeSetting />
          </div>
        ) : (sub === 'turbo' && !isWebOnlyRuntime()) ? (
          <div className={styles.sub}>
            <TurboSetting onOpenHealth={() => setSub('health')} />
          </div>
        ) : sub === 'health' ? (
          <div className={styles.sub}>
            <HealthPage />
          </div>
        ) : sub === 'context' ? (
          <div className={styles.sub}>
            <ContextLimitPage />
          </div>
        ) : sub === 'token' ? (
          <div className={styles.sub}>
            <TokenControlPage />
          </div>
        ) : sub === 'debug' ? (
          <div className={styles.sub}>
            <DebugPage />
          </div>
        ) : sub === 'help' ? (
          <HelpPage onBack={() => setSub(null)} />
        ) : sub === 'about' ? (
          <div className={styles.sub}>
            <AboutCard />
          </div>
        ) : sub === 'roles' ? (
          <div className={styles.sub}>
            <CharacterPanel />
          </div>
        ) : sub === 'fontSize' ? (
          <FontSizePage />
        ) : (__WEB_ONLY__ && getWebEntry() === 'webkitapp' && sub === 'addhome') ? (
          <AddToHomePage />
        ) : sub === 'data' ? (
          <DataSub />
        ) : null}
      </div>
    </div>,
    document.body
  )
}

/* ---------- 主列表 ---------- */
const MainList = ({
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
  onOpen: (k: Exclude<Sub, null>) => void
  onClose: () => void
  setTheme: (v: ThemePreference) => void
  setLocale: (v: 'zh-CN' | 'en-US') => void
  setVoice: (v: 'stella' | 'tide') => void
}) => {
  const t = useTranslate()
  const [pickingVoice, setPickingVoice] = useState(false)
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const match = (text: string) => !q || text.toLowerCase().includes(q)
  const fontScale = useSettings((st) => st.fontScale)
  const glassEnabled = useSettings((st) => st.glassEnabled)
  const haptics = useSettings((st) => st.haptics)
  const liteMode = useSettings((st) => st.liteMode)
  const fontIdx = Math.max(0, FONT_SCALES.indexOf(fontScale as (typeof FONT_SCALES)[number]))
  const fontSizeLabel =
    ['setFontScale1', 'setFontScale2', 'setFontScale3', 'setFontScale4', 'setFontScale5', 'setFontScale6'][fontIdx] ?? 'setFontScale3'
  return (
    <>
      <div className={styles.searchBar}>
        <input
          className={styles.searchInput}
          type="search"
          placeholder={t('settingsSearchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!q || match(t('setProvidersTitle')) || match(t('setRawTitle')) || match(t('setModerationTitle')) ? (
        <>
          <div className={styles.groupTitle}>{t('setGroupModel')}</div>
          <div className={styles.card} data-glass="card">
            {match(t('setProvidersTitle')) ? (
              <RowButton
                icon={<IconLinkOutline16 />}
                title={t('setProvidersTitle')}
                value={''}
                onClick={() => onOpen('providers')}
              />
            ) : null}
            {match(t('setRawTitle')) ? (
              <RowButton icon={<IconRefreshOutline16 />} title={t('setRawTitle')} onClick={() => onOpen('raw')} />
            ) : null}
            {match(t('setModerationTitle')) ? (
              <RowButton icon={<IconShieldOutline16 />} title={t('setModerationTitle')} onClick={() => onOpen('moderation')} />
            ) : null}
          </div>
        </>
      ) : null}

      {(!q || match(t('setGroupUi')) || match(t('setLabelFontSize')) || match(t('setPersonalizeTitle')) || match(t('setTurboTitle'))) && (
      <>
      <div className={styles.groupTitle}>{t('setGroupUi')}</div>
      <div className={styles.card} data-glass="card">
        <div className={styles.cellCol}>
          <span className={styles.cellIcon} aria-hidden="true"><IconGlobeLanguageOutline14 /></span>
          <span className={styles.cellLabel}>{t('setLabelLanguage')}</span>
          <Segmented
            value={locale === 'en-US' ? 'en-US' : 'zh-CN'}
            options={[
              { value: 'zh-CN', label: t('setLangZh') },
              { value: 'en-US', label: t('setLangEn') },
            ]}
            onChange={(v) => setLocale(v)}
          />
        </div>
        <div className={styles.cellCol}>
          <span className={styles.cellIcon} aria-hidden="true"><IconDarkOutline16 /></span>
          <span className={styles.cellLabel}>{t('setLabelTheme')}</span>
          <Segmented
            value={theme}
            options={[
              { value: 'system', label: t('setThemeSystem'), icon: <IconFollowsystemOutline16 /> },
              { value: 'light', label: t('setThemeLight'), icon: <IconLightOutline16 /> },
              { value: 'dark', label: t('setThemeDark'), icon: <IconDarkOutline16 /> },
            ]}
            onChange={(v) => setTheme(v)}
          />
        </div>
        <RowButton
          icon={<span className={styles.cellIconText} aria-hidden="true">Aa</span>}
          title={t('setLabelFontSize')}
          value={t(fontSizeLabel)}
          onClick={() => onOpen('fontSize')}
        />
        {match(t('setPersonalizeTitle')) ? (
          <RowButton
            icon={<IconPersonOutline16 />}
            title={t('setPersonalizeTitle')}
            onClick={() => onOpen('personalize')}
          />
        ) : null}
        {match(t('setTurboTitle')) ? (
          <RowButton
            icon={<IconZapOutline16 />}
            title={t('setTurboTitle')}
            appOnly
            onClick={() => onOpen('turbo')}
          />
        ) : null}
        {match(t('setContextTitle')) ? (
          <RowButton
            icon={<IconSlidersOutline16 />}
            title={t('setContextTitle')}
            onClick={() => onOpen('context')}
          />
        ) : null}
        {match(t('setTokenTitle')) ? (
          <RowButton
            icon={<IconSlidersOutline16 />}
            title={t('setTokenTitle')}
            onClick={() => onOpen('token')}
          />
        ) : null}
        {match(t('setLabelGlass')) && __INTERNAL_BUILD__ && !isWebOnlyRuntime() ? (
          <button
            type="button"
            className={styles.row}
            onClick={() => {
              haptic('click')
              setGlassEnabled(!useSettings.getState().glassEnabled)
            }}
          >
            <span className={styles.rowIcon}>
              <IconGlassOutline16 />
            </span>
            <span className={styles.rowTitle}>{t('setLabelGlass')}</span>
            <span className={styles.rowValue}>
              {glassEnabled ? t('setGlassOn') : t('setGlassOff')}
            </span>
            <span className={styles.rowChev}>
              <IconChevronRightOutline14 />
            </span>
          </button>
        ) : null}
        {match(t('setHapticsTitle')) || !q ? (
          <button
            type="button"
            className={styles.row}
            onClick={() => {
              setHaptics(!useSettings.getState().haptics)
            }}
          >
            <span className={styles.rowIcon}>
              <IconVibrateOutline16 />
            </span>
            <span className={styles.rowTitle}>{t('setHapticsTitle')}</span>
            <span className={styles.rowValue}>
              {haptics ? t('setGlassOn') : t('setGlassOff')}
            </span>
            <span className={styles.rowChev}>
              <IconChevronRightOutline14 />
            </span>
          </button>
        ) : null}
        {match(t('setLiteModeTitle')) || !q ? (
          <button
            type="button"
            className={styles.row}
            onClick={() => {
              haptic('click')
              setLiteMode(!useSettings.getState().liteMode)
            }}
          >
            <span className={styles.rowIcon}>
              <IconZapOutline16 />
            </span>
            <span className={styles.rowTitle}>{t('setLiteModeTitle')}</span>
            <span className={styles.rowValue}>
              {liteMode ? t('setGlassOn') : t('setGlassOff')}
            </span>
            <span className={styles.rowChev}>
              <IconChevronRightOutline14 />
            </span>
          </button>
        ) : null}
      </div>
      </>
      )}

      {(!q || match(t('setGroupVoice')) || match(t('setLabelVoice'))) && (
      <>
      <div className={styles.groupTitle}>{t('setGroupVoice')}</div>
      <div className={styles.card} data-glass="card">
        <button
          type="button"
          className={styles.row}
          onClick={() => {
            haptic('click')
            if (isWebOnlyRuntime()) {
              showAppOnlyToast()
              return
            }
            setPickingVoice(true)
          }}
        >
          <span className={styles.rowIcon}>
            <IconSpeakerOutline16 />
          </span>
          <span className={styles.rowTitle}>{t('setLabelVoice')}</span>
          <span className={styles.rowValue}>{voiceLabel}</span>
          <span className={styles.rowChev}>
            <IconChevronRightOutline14 />
          </span>
        </button>
      </div>
      </>
      )}

      {(!q || match(t('setGroupData')) || match(t('setDataTitle')) || match(t('setRolesGroups')) || match(t('setAboutTitle')) || match(t('setDebugTitle'))) && (
      <>
      <div className={styles.groupTitle}>{t('setGroupData')}</div>
      <div className={styles.card} data-glass="card">
        {match(t('setDataTitle')) ? (
          <RowButton
            icon={<IconStorageOutline16 />}
            title={t('setDataTitle')}
            onClick={() => onOpen('data')}
          />
        ) : null}
        {match(t('setRolesGroups')) ? (
          <RowButton icon={<IconUsersOutline16 />} title={t('setRolesGroups')} appOnly onClick={() => onOpen('roles')} />
        ) : null}
        {match(t('addToHomeTitle')) && __WEB_ONLY__ && getWebEntry() === 'webkitapp' ? (
          <RowButton icon={<IconHomeOutline16 />} title={t('addToHomeTitle')} onClick={() => onOpen('addhome')} />
        ) : null}
        {match(t('setDebugTitle')) ? (
          <RowButton
            icon={<IconSettingsOutline16 />}
            title={t('setDebugTitle')}
            value={t('setDebugLog')}
            onClick={() => onOpen('debug')}
          />
        ) : null}
        {match(t('helpTitle')) ? (
          <RowButton icon={<IconSettingsOutline16 />} title={t('helpTitle')} onClick={() => onOpen('help')} />
        ) : null}
        {match(t('setAboutTitle')) ? (
          <RowButton icon={<IconAboutOutline16 />} title={t('setAboutTitle')} onClick={() => onOpen('about')} />
        ) : null}
      </div>
      </>
      )}

      <button type="button" className={styles.exitBtn} onClick={onClose}>
        {t('setExitSettings')}
      </button>
      <div className={styles.footNote}>{t('setFooter')}</div>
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
    </>
  )
}

/* ---------- 服务商与 API ---------- */
const ProvidersSub = ({ onBack }: { onBack: () => void }) => {
  const t = useTranslate()
  const advanced = useAdvancedProviders((s) => s.enabled)
  const apiKeyEditor = useApiKeyEditor()
  return (
    <div className={styles.sub}>
      {advanced ? null : (
        <>
          <div className={styles.groupTitle}>{t('setLabelAccount')}</div>
          <div className={styles.card} data-glass="card">
            <ApiKeyField editor={apiKeyEditor} />
          </div>
        </>
      )}
      <div className={styles.groupTitle}>{t('setLabelProviders')}</div>
      <ProviderPanel />
      <div className={styles.groupTitle}>{t('setLabelLocationDevice')}</div>
      <div className={styles.card} data-glass="card">
        <LocationSetting />
        <DeviceTypeSetting />
      </div>
      <Button variant="outlined" size="m" onClick={onBack}>
        {t('setBack')}
      </Button>
    </div>
  )
}

const LocationSetting = () => {
  const t = useTranslate()
  const locale = useSettings((state) => state.locale)
  const location = useSettings((state) => state.location)
  const province =
    location?.region === 'CN'
      ? provinces.find((item) => item.code === location.province)
      : undefined
  return (
    <div className={styles.cell}>
      <span className={styles.cellLabel}>{t('settingsLocation')}</span>
      <div className={styles.cellActions}>
        {isChineseBrowser() ? (
          <>
            <Select
              ariaLabel={t('settingsLocationProvince')}
              className={styles.sel}
              value={province?.code ?? ''}
              placeholder={t('settingsLocationProvince')}
              options={provinces.map((item) => ({ value: item.code, label: item.name }))}
              onChange={(value) => value !== province?.code && setLocation({ region: 'CN', province: value })}
            />
            <Select
              ariaLabel={t('settingsLocationCity')}
              className={styles.sel}
              value={province ? (location?.city ?? '') : ''}
              disabled={!province?.cities.length}
              placeholder={t('settingsLocationCity')}
              options={province?.cities.map((item) => ({ value: item.code, label: item.name })) ?? []}
              onChange={(value) => province && setLocation({ region: 'CN', province: province.code, city: value })}
            />
          </>
        ) : (
          <Select
            ariaLabel={t('settingsLocationRegion')}
            className={styles.sel}
            value={location?.region ?? ''}
            placeholder={t('settingsLocationRegion')}
            options={regionCodes
              .map((code) => ({ value: code, label: getRegionName(code, locale) }))
              .sort((a, b) => a.label.localeCompare(b.label, locale))}
            onChange={(value) => setLocation({ region: value })}
          />
        )}
      </div>
    </div>
  )
}

const DeviceTypeSetting = () => {
  const t = useTranslate()
  const deviceType = useSettings((state) => state.deviceType)
  return (
    <div className={styles.cell}>
      <span className={styles.cellLabel}>{t('setDeviceType')}</span>
      <div className={styles.cellActions}>
        <Select
          ariaLabel={t('setDeviceType')}
          className={styles.sel}
          value={deviceType}
          options={[
            { value: 'auto', label: t('setDeviceAuto') },
            { value: 'phone', label: t('setDevicePhone') },
            { value: 'tablet', label: t('setDeviceTablet') },
          ]}
          onChange={(v) => setDeviceType(v as 'auto' | 'phone' | 'tablet')}
        />
      </div>
    </div>
  )
}

/* ---------- 数据管理 ---------- */
const DataSub = () => {
  const t = useTranslate()
  const [importing, setImporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const importingHistory = useChatStore((s) => s.importingHistory)
  const busy = importing || deleting || importingHistory

  const onFile = async (file: File) => {
    setImporting(true)
    try {
      const count = await importHistory(file, (done, total) => {
        const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
        setImportProgress({ phase: 'parsing', percent })
      })
      showToast({
        key: count === 1 ? 'historyImportedOne' : 'historyImported',
        params: { count },
      })
    } catch {
      showToast({ key: 'historyImportFailed', type: 'error' })
    } finally {
      setImporting(false)
      setImportProgress(null)
    }
  }
  const onExport = async () => {
    try {
      const { name, blob } = await exportHistory()
      // APK 里是 WebView：blob URL 的 a[download] 走不通，交给原生保存到 下载/ChatDS
      const native = (window as unknown as {
        DSFC_NATIVE?: { saveFile?: (fileName: string, dataUrl: string) => void }
      }).DSFC_NATIVE
      if (native?.saveFile) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result ?? ''))
          reader.onerror = () => reject(reader.error ?? new Error('读取导出文件失败'))
          reader.readAsDataURL(blob)
        })
        native.saveFile(name, dataUrl)
        showToast(t('exportSaving'))
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (e) {
      showToast({
        key: 'historyExportFailed',
        type: 'error',
        params: { message: e instanceof Error ? e.message : String(e) },
      })
    }
  }
  const onDelete = async () => {
    setDeleting(true)
    try {
      await clearHistory()
      showToast({ key: 'historyDeleted' })
    } catch {
      showToast({ key: 'historyDeleteFailed', type: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className={styles.sub}>
      <div className={styles.groupTitle}>{t('setLabelUsage')}</div>
      <StoragePanel />
      <div className={styles.groupTitle}>{t('setLabelData')}</div>
      <div className={styles.card} data-glass="card">
        <RowButton
          icon={<IconUploadOutline14 />}
          title={t('historyImport')}
          onClick={() => !busy && fileRef.current?.click()}
        />
        <RowButton icon={<IconDownloadOutline16 />} title={t('exportAllLabel')} onClick={() => void onExport()} />
        <RowButton icon={<IconCloseOutline16 />} title={t('deleteAllSessions')} onClick={() => setDeleting(true)} />
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void onFile(f)
        }}
      />
      {deleting ? (
        <DangerConfirm
          title={t('deleteAllSessionsModalTitle')}
          steps={[
            t('deleteAllSessionsModalDescription'),
            t('setClearTitle'),
            t('setClearDesc'),
          ]}
          onCancel={() => setDeleting(false)}
          onDone={async () => {
            await onDelete()
            setDeleting(false)
          }}
        />
      ) : null}
    </div>
  )
}
