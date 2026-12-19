import clsx from 'clsx'
import { useRef, useState, type ReactNode } from 'react'
import {
  IconDarkOutline16,
  IconDataOutline16,
  IconPersonOutline16,
  IconUsersOutline16,
  IconStorageOutline16,
  IconDownloadOutline16,
  IconFollowsystemOutline16,
  IconLightOutline16,
  IconSettingsOutline16,
  IconUploadOutline14,
} from '../base/icons.js'
import {
  BackupError,
  clearHistory,
  exportHistory,
  importHistory,
} from '../../services/chat/backup.js'
import { useIsMobile } from '../../app/viewport.js'
import { VoicePicker } from './VoicePicker.js'
import { ProviderPanel } from './ProviderPanel.js'
import { useAdvancedProviders } from '../../services/providers/index.js'
import { StoragePanel } from './StoragePanel.js'
import { AboutCard } from './AboutCard.js'
import { RawRequestSetting } from './RawRequestSetting.js'
import { ModerationSetting } from './ModerationSetting.js'
import { FontSizeSetting } from './FontSizeSetting.js'
import { PersonalizeSetting } from './PersonalizeSetting.js'
import { CharacterPanel } from '../roleplay/CharacterPanel.js'
import { useImportProgress, setImportProgress } from '../import/importState.js'
import { dlog, dlogError } from '../../services/debug/log.js'
import { DangerConfirm } from './DangerConfirm.js'
import { TTS_VOICES } from '../../services/api/speech.js'
import { useChatStore } from '../../services/chat/store.js'
import { regionCodes, getRegionName, provinces } from '../../services/location.js'
import {
  isChineseBrowser,
  setLocale,
  setLocation,
  setThemePreference,
  setTtsVoice,
  setDeviceType,
  useSettings,
  type ThemePreference,
} from '../../services/settings.js'
import { useTranslate, type TranslationKey, type TranslationMessage } from '../../i18n/index.js'
import { Button } from '../base/Button.js'
import { Modal } from '../base/Modal.js'
import { Select } from '../base/Select.js'
import { showToast } from '../base/toastState.js'
import { ApiKeyConfirm, ApiKeyField, useApiKeyEditor } from './ApiKeyField.js'
import { closeSettings, useSettingsDialog, type SettingsSection } from './settingsDialogState.js'
import styles from './Settings.module.css'

/**
 * 设置弹窗：分「通用设置」（主题、语言、朗读音色、位置）与「数据管理」（API Key、导入、导出、删除）。
 * 桌面端为居中弹窗、左侧导航；移动端为底部弹层、导航横排在内容上方
 */
export const SettingsDialogLegacy = () => {
  const open = useSettingsDialog((state) => state.open)
  return open ? <SettingsContent /> : null
}

const sections: { value: SettingsSection; label: TranslationKey; icon: ReactNode }[] = [
  {
    value: 'general',
    label: 'settingDialogAsideGeneralOptionLabel',
    icon: <IconSettingsOutline16 />,
  },
  {
    value: 'characters',
    label: 'settingDialogAsideCharactersOptionLabel',
    icon: <IconUsersOutline16 />,
  },
  {
    value: 'providers',
    label: 'settingDialogAsideProvidersOptionLabel',
    icon: <IconPersonOutline16 />,
  },
  {
    value: 'storage',
    label: 'settingDialogAsideStorageOptionLabel',
    icon: <IconStorageOutline16 />,
  },
]

const SettingsContent = () => {
  const t = useTranslate()
  const isMobile = useIsMobile()
  const advancedProviders = useAdvancedProviders((st) => st.enabled)
  // 打开时按调用方指定的分组选中，之后在弹窗内切换
  const [section, setSection] = useState(() => useSettingsDialog.getState().section)
  // 切换分组不丢失正在输入的 API Key 与导入状态
  const apiKeyEditor = useApiKeyEditor()
  const historyImport = useHistoryImport()
  const historyDelete = useHistoryDelete()
  const replacingHistory = useChatStore((state) => state.importingHistory)
  const historyBusy = historyImport.busy || historyDelete.busy || replacingHistory
  return (
    <>
      <Modal
        title={t('settings')}
        closable
        className={styles.dialog}
        mainClassName={styles.dialogMain}
        onClose={() => {
          if (!historyDelete.busy) {
            closeSettings()
          }
        }}
      >
        <div className={styles.navWrap}>
          {/* 左右箭头提示：模块多于屏幕宽度时可以横向滑动查看 */}
          <span className={styles.navHint} aria-hidden="true">‹</span>
          <div role="tablist" className={styles.navigation}>
            {sections.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={section === item.value}
                className={clsx(styles.navItem, section === item.value && styles.navItemActive)}
                onClick={() => setSection(item.value)}
              >
                {item.icon}
                {t(item.label)}
              </button>
            ))}
          </div>
          <span className={styles.navHint} aria-hidden="true">›</span>
        </div>
        <div role="tabpanel" className={styles.content}>
          {section === 'general' ? (
            <>
              {/* 高级模式下各能力分别配 Key，这里不再重复 */}
              {advancedProviders ? null : (
                <>
                  <div className={styles.groupTitle}>账户</div>
                  <ApiKeyField editor={apiKeyEditor} />
                </>
              )}
              <div className={styles.groupTitle}>应用</div>
              <LocaleSetting />
              <ThemeSetting />
              <FontSizeSetting />
              <PersonalizeSetting />
              <DeviceTypeSetting />
              <LocationSetting />
              <div className={styles.groupTitle}>语音</div>
              <TtsVoiceSetting />
              <div className={styles.groupTitle}>关于</div>
              <AboutCard />
            </>
          ) : section === 'characters' ? (
            <>
              <div className={styles.groupTitle}>角色</div>
              <CharacterPanel />
              <AboutCard />
            </>
          ) : section === 'providers' ? (
            <>
              <div className={styles.groupTitle}>服务商</div>
              <ProviderPanel />
              <div className={styles.groupTitle}>请求原数据</div>
              <RawRequestSetting />
              <div className={styles.groupTitle}>内容审查调试</div>
              <ModerationSetting />
              <AboutCard />
            </>
          ) : section === 'storage' ? (
            <>
              <div className={styles.groupTitle}>占用</div>
              <StoragePanel />
              <div className={styles.groupTitle}>数据</div>
              <ImportHistory historyImport={historyImport} disabled={historyBusy} />
              <ExportHistory disabled={historyBusy} />
              <SettingCell
                label={t('deleteAllSessions')}
                status={null}
                action={
                  <Button
                    variant="dangerOutlined"
                    size="m"
                    className={styles.cellButton}
                    disabled={historyBusy}
                    onClick={historyDelete.open}
                  >
                    {t('delete')}
                  </Button>
                }
              />
              {isMobile ? <ApiKeyConfirm editor={apiKeyEditor} /> : null}
              <AboutCard />
            </>
          ) : null}
        </div>
      </Modal>
      {historyImport.file ? <ImportConfirm historyImport={historyImport} /> : null}
      {historyDelete.opened ? <DeleteAllConfirm historyDelete={historyDelete} /> : null}
    </>
  )
}

/** 删除确认保留在设置之上；失败可重试，成功只关闭确认弹窗。 */
const DeleteAllConfirm = ({
  historyDelete,
}: {
  historyDelete: ReturnType<typeof useHistoryDelete>
}) => {
  const t = useTranslate()
  return (
    <DangerConfirm
      title={t('deleteAllSessionsModalTitle')}
      steps={[
        t('deleteAllSessionsModalDescription'),
        '所有对话记录与它们上传的文件都会从本机永久删除',
        t('delIrreversible'),
      ]}
      onCancel={historyDelete.cancel}
      onDone={() => historyDelete.confirm()}
    />
  )
}

const useHistoryDelete = () => {
  const [opened, setOpened] = useState(false)
  const [busy, setBusy] = useState(false)
  const deleting = useRef(false)

  const confirm = async () => {
    if (deleting.current) {
      return
    }
    deleting.current = true
    setBusy(true)
    try {
      await clearHistory()
      setOpened(false)
      showToast({ key: 'historyDeleted' })
    } catch {
      showToast({ key: 'historyDeleteFailed', type: 'error' })
    } finally {
      deleting.current = false
      setBusy(false)
    }
  }

  return {
    opened,
    busy,
    open: () => setOpened(true),
    cancel: () => {
      if (!deleting.current) {
        setOpened(false)
      }
    },
    confirm,
  }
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
    <SettingCell
      label={t('settingsLocation')}
      status={null}
      className={styles.locationCell}
      action={
        <div className={styles.locationSelectors}>
          {isChineseBrowser() ? (
            <>
              <Select
                ariaLabel={t('settingsLocationProvince')}
                className={styles.provinceSelect}
                value={province?.code ?? ''}
                placeholder={t('settingsLocationProvince')}
                options={provinces.map((item) => ({ value: item.code, label: item.name }))}
                onChange={(value) => {
                  if (value !== province?.code) {
                    setLocation({ region: 'CN', province: value })
                  }
                }}
              />
              <Select
                ariaLabel={t('settingsLocationCity')}
                className={styles.citySelect}
                value={province ? (location?.city ?? '') : ''}
                disabled={!province?.cities.length}
                placeholder={t('settingsLocationCity')}
                options={
                  province?.cities.map((item) => ({ value: item.code, label: item.name })) ?? []
                }
                onChange={(value) => {
                  if (province) {
                    setLocation({ region: 'CN', province: province.code, city: value })
                  }
                }}
              />
            </>
          ) : (
            <Select
              ariaLabel={t('settingsLocationRegion')}
              className={styles.regionSelect}
              value={location?.region ?? ''}
              placeholder={t('settingsLocationRegion')}
              options={regionCodes
                .map((code) => ({ value: code, label: getRegionName(code, locale) }))
                .sort((a, b) => a.label.localeCompare(b.label, locale))}
              onChange={(value) => setLocation({ region: value })}
            />
          )}
        </div>
      }
    />
  )
}

const LocaleSetting = () => {
  const t = useTranslate()
  const locale = useSettings((state) => state.locale)
  return (
    <SettingCell
      label={t('settingsLocalePreference')}
      status={null}
      action={
        <Select
          ariaLabel={t('settingsLocalePreference')}
          value={locale}
          options={[
            { value: 'zh-CN', label: t('settingsLocaleZhCN'), lang: 'zh-CN' },
            { value: 'en-US', label: t('settingsLocaleEnUS'), lang: 'en' },
          ]}
          onChange={setLocale}
        />
      }
    />
  )
}

/** 设备类型：自动按屏幕宽度判断；也可手动指定手机 / 平板布局 */
const DeviceTypeSetting = () => {
  const deviceType = useSettings((state) => state.deviceType)
  return (
    <SettingCell
      label="设备类型"
      status={null}
      action={
        <Select
          ariaLabel="设备类型"
          value={deviceType}
          options={[
            { value: 'auto', label: '自动' },
            { value: 'phone', label: '手机' },
            { value: 'tablet', label: '平板' },
          ]}
          onChange={(v) => setDeviceType(v as 'auto' | 'phone' | 'tablet')}
        />
      }
    />
  )
}

/** 朗读音色：点开动画选择器，四个音色各有一块流动光斑 */
const TtsVoiceSetting = () => {
  const t = useTranslate()
  const ttsVoice = useSettings((state) => state.ttsVoice)
  const [picking, setPicking] = useState(false)
  const current = TTS_VOICES.find((v) => v.id === ttsVoice) ?? TTS_VOICES[0]
  return (
    <>
      <SettingCell
        label={t('settingsTtsVoice')}
        status={null}
        action={
          <Button variant="outlined" size="m" onClick={() => setPicking(true)}>
            {current.name}
          </Button>
        }
      />
      {picking ? (
        <VoicePicker
          value={ttsVoice}
          onConfirm={(v) => setTtsVoice(v)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  )
}

/** 覆盖导入的二次确认，叠在设置弹窗上 */
const ImportConfirm = ({
  historyImport,
}: {
  historyImport: ReturnType<typeof useHistoryImport>
}) => {
  const t = useTranslate()
  return (
    <Modal
      title={t('historyImportConfirmTitle')}
      className={styles.importConfirm}
      onClose={historyImport.cancel}
      footer={
        <>
          <Button variant="outlined" size="m" autoFocus onClick={historyImport.cancel}>
            {t('cancel')}
          </Button>
          <Button variant="dangerOutlined" size="m" onClick={() => void historyImport.confirm()}>
            {t('historyImportConfirm')}
          </Button>
        </>
      }
    >
      <div className={styles.importConfirmText}>{t('historyImportConfirmDescription')}</div>
    </Modal>
  )
}

const themeOptions: { value: ThemePreference; label: TranslationKey; icon: ReactNode }[] = [
  {
    value: 'light',
    label: 'avatarMenuSettingsDialogThemeSelectLightOption',
    icon: <IconLightOutline16 />,
  },
  {
    value: 'dark',
    label: 'avatarMenuSettingsDialogThemeSelectDarkOption',
    icon: <IconDarkOutline16 />,
  },
  {
    value: 'system',
    label: 'avatarMenuSettingsDialogThemeSelectSystemOption',
    icon: <IconFollowsystemOutline16 />,
  },
]

/**
 * 主题项：标题下方浅色 / 深色 / 跟随系统三个选块。
 * 与下方语言选项连续排列。
 */
const ThemeSetting = () => {
  const t = useTranslate()
  const themePreference = useSettings((state) => state.themePreference)
  const label = t('avatarMenuSettingsDialogThemeItemLabel')
  return (
    <div className={styles.theme}>
      {label}
      <div role="radiogroup" aria-label={label} className={styles.themeOptions}>
        {themeOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={themePreference === option.value}
            className={clsx(
              styles.themeOption,
              themePreference === option.value && styles.themeOptionSelected
            )}
            onClick={() => setThemePreference(option.value)}
          >
            {option.icon}
            {t(option.label)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** `reason` 为失败原因的文案 key，展示时按当前语言翻译后填入 `message` 参数。 */
type Status = (TranslationMessage & { error?: boolean; reason?: TranslationKey }) | null

/** 导出失败附带原因：预期的错误用对应文案作原因，其他错误用错误信息。 */
const errorStatus = (key: TranslationKey, error: unknown): Status => ({
  key,
  ...(error instanceof BackupError
    ? { reason: error.key }
    : { params: { message: error instanceof Error ? error.message : String(error) } }),
  error: true,
})

const SettingCell = ({
  label,
  description,
  status,
  action,
  className,
}: {
  label: string
  description?: string
  status: Status
  action: ReactNode
  className?: string
}) => {
  const t = useTranslate()
  return (
    <div className={clsx(styles.cell, styles.row, className)}>
      <div className={styles.text}>
        <div className={styles.label}>{label}</div>
        {status || description ? (
          <div className={clsx(styles.description, status?.error && styles.error)}>
            {status
              ? t(status.key, status.reason ? { message: t(status.reason) } : status.params)
              : description}
          </div>
        ) : null}
      </div>
      {action}
    </div>
  )
}

/** 选文件后先提示覆盖；确认后才检查文件并执行导入，任何错误都提示导入失败。 */
const useHistoryImport = () => {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const progress = useImportProgress((st) => st.progress)
  const setProgress = setImportProgress
  const importing = useRef(false)

  const confirm = async () => {
    if (!file || importing.current) {
      return
    }
    importing.current = true
    setFile(null)
    setBusy(true)
    setStatus(null)
    try {
      // 解析阶段：由解析器回报已处理字节数
      setProgress({ phase: 'parsing', percent: 0 })
      dlog('导入', `开始解析 ${file.name} (${(file.size / 1048576).toFixed(1)} MB)`)
      const count = await importHistory(file, (done, total) => {
        if (total > 0) {
          const pct = Math.min(99, Math.round((done / total) * 100))
          // 只增不减：进度条回退会让人以为出错了
          const prev = useImportProgress.getState().progress
          if (!(prev && prev.phase === 'parsing' && prev.percent > pct)) {
            setProgress({ phase: 'parsing', percent: pct })
          }
          dlog('导入', `解析 ${(done / 1048576).toFixed(1)}/${(total / 1048576).toFixed(1)} MB ${pct}%`)
        }
      })
      dlog('导入', `完成，共 ${count} 个会话`)
      setStatus({ key: count === 1 ? 'historyImportedOne' : 'historyImported', params: { count } })
    } catch (e) {
      dlogError('导入', e)
      setStatus({ key: 'historyImportFailed', error: true })
    } finally {
      importing.current = false
      setBusy(false)
      setProgress(null)
      // 导入结束（成功或失败）都清掉下载缓存，避免长期占用空间
      try {
        ;(window as unknown as { DSFC_NATIVE?: { clearDownloadCache?: () => number } })
          .DSFC_NATIVE?.clearDownloadCache?.()
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * 从下载链接拉取 ZIP（DeepSeek 导出走华为云 OBS 签名链接）。
   * 用原生 XMLHttpRequest 拿 download 进度：fetch 的 ReadableStream 在
   * 这个 WebView 里拿不到 content-length，进度条会一直是"不确定"状态。
   */
  const selectFromUrl = async (url: string) => {
    const clean = url.trim()
    if (!clean) return
    setBusy(true)
    setStatus(null)
    setProgress({ phase: 'downloading', percent: 0 })
    dlog('下载', '开始 ' + clean.slice(0, 80) + '…')
    // 不做后台保活：提示用户别离开页面、别息屏
    showToast(t('toastDoNotLeave'))
    try {
      // 用原生下载直接落盘：导出包可能有几百 MB，走 JS 字符串通道会爆内存
      let name = 'deepseek_data.zip'
      try {
        const u = new URL(clean)
        const disp = u.searchParams.get('response-content-disposition') || ''
        const m = /filename%3D([^&]+)|filename="?([^";]+)"?/i.exec(disp)
        if (m) name = decodeURIComponent(m[1] || m[2] || name)
      } catch {
        /* ignore */
      }
      const id = 'dl' + Date.now()
      const path = await new Promise<string>((resolve, reject) => {
        const w = window as unknown as Record<string, unknown>
        w.__dsfcDownloadProgress = (_id: string, loaded: number, total: number) => {
          const p = total > 0 ? Math.round((loaded / total) * 100) : 0
          setProgress({ phase: 'downloading', percent: p })
        }
        w.__dsfcDownloadDone = (_id: string, filePath: string) => {
          dlog('下载', '完成 ' + filePath)
          delete w.__dsfcDownloadProgress
          delete w.__dsfcDownloadDone
          delete w.__dsfcDownloadFail
          resolve(filePath)
        }
        w.__dsfcDownloadFail = (_id: string, msg: string) => {
          dlogError('下载', msg)
          delete w.__dsfcDownloadProgress
          delete w.__dsfcDownloadDone
          delete w.__dsfcDownloadFail
          reject(new Error(msg))
        }
        try {
          ;(window as unknown as { DSFC_NATIVE?: { downloadToFile?: (a: string, b: string, c: string) => void } })
            .DSFC_NATIVE?.downloadToFile?.(id, clean, name)
        } catch (e) {
          reject(e)
        }
      })
      // 下载完成，准备文件对象（此时还不能进入"解析中"，等用户确认后再显示）
      setProgress({ phase: 'parsing', percent: 0 })
      // 构造惰性 File：解析器只通过 slice(start,end).arrayBuffer() 按需读取，
      // 这样 213MB 的包不会一次性进内存，解析进度也能实时反映
      const size = (() => {
        try {
          return (window as unknown as { DSFC_NATIVE?: { fileSize?: (p: string) => number } })
            .DSFC_NATIVE?.fileSize?.(path) ?? 0
        } catch {
          return 0
        }
      })()
      dlog('下载', `文件大小 ${(size / 1048576).toFixed(1)} MB`)
      let readBytes = 0
      let lastLog = 0
      // 按 ID 索引的读取回调：支持并发
      const pending = new Map<string, (b64: string) => void>()
      const pendingErr = new Map<string, (e: unknown) => void>()
      ;(window as unknown as Record<string, unknown>).__dsfcRange = (id: string, b64: string) => {
        const ok = pending.get(id)
        if (ok) { pending.delete(id); pendingErr.delete(id); ok(b64) }
      }
      ;(window as unknown as Record<string, unknown>).__dsfcDownloadFail = (id: string, msg: string) => {
        const bad = pendingErr.get(id)
        if (bad) { pending.delete(id); pendingErr.delete(id); dlogError('读取', msg); bad(new Error(msg)) }
      }

      // ===== 惰性 File：解析器只通过 slice().arrayBuffer() 读数据 =====
      // 原生单次最多回 48KB（再大会被 evaluateJavascript 吞掉）
      const MAX_RANGE = 48 * 1024
      // JS 侧按 2MB 对齐整块缓存：解析器扫中央目录时每次只读 46~55 字节，
      // 每字节都走一次原生往返的话要跑几十分钟，整块取回后全部命中内存
      const CHUNK = 8 * 1024 * 1024
      const chunkCache = new Map<number, Uint8Array>()

      const readRangeOnce = (from: number, to: number) =>
        new Promise<Uint8Array>((resolve, reject) => {
          const cbId = 'rg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
          pending.set(cbId, (b64: string) => {
            const bin = atob(b64)
            const arr = new Uint8Array(bin.length)
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
            readBytes += arr.length
            if (readBytes - lastLog >= 8 * 1048576) {
              lastLog = readBytes
              dlog('读取', `${(readBytes / 1048576).toFixed(1)} MB / ${(size / 1048576).toFixed(1)} MB`)
            }
            resolve(arr)
          })
          pendingErr.set(cbId, reject)
          try {
            ;(window as unknown as { DSFC_NATIVE?: { readRange?: (a: string, b: string, c: number, d: number) => void } })
              .DSFC_NATIVE?.readRange?.(cbId, path, from, to)
          } catch (e) {
            pending.delete(cbId)
            pendingErr.delete(cbId)
            reject(e)
          }
        })

      const loadChunk = async (chunkIndex: number): Promise<Uint8Array> => {
        const from = chunkIndex * CHUNK
        const to = Math.min(from + CHUNK, size)
        if (to <= from) return new Uint8Array(0)
        const out = new Uint8Array(to - from)
        let off = 0
        while (off < out.length) {
          const n = Math.min(MAX_RANGE, out.length - off)
          const part = await readRangeOnce(from + off, from + off + n)
          out.set(part.subarray(0, n), off)
          off += n
        }
        chunkCache.set(chunkIndex, out)
        dlog('分块', `第 ${chunkIndex + 1} 块 (${(out.length / 1048576).toFixed(1)} MB) 已载入`)
        return out
      }

      const readBuf = async (from: number, to: number): Promise<ArrayBuffer> => {
        const total = Math.max(0, to - from)
        if (total === 0) return new ArrayBuffer(0)
        const firstIdx = Math.floor(from / CHUNK)
        const lastIdx = Math.floor((to - 1) / CHUNK)
        if (firstIdx === lastIdx) {
          const c = chunkCache.get(firstIdx) ?? (await loadChunk(firstIdx))
          const off = from - firstIdx * CHUNK
          const part = c.subarray(off, Math.min(off + total, c.length))
          return part.buffer.slice(part.byteOffset, part.byteOffset + part.byteLength) as ArrayBuffer
        }
        const out = new Uint8Array(total)
        let written = 0
        for (let ci = firstIdx; ci <= lastIdx; ci++) {
          const c = chunkCache.get(ci) ?? (await loadChunk(ci))
          const startIn = ci === firstIdx ? from - ci * CHUNK : 0
          const endIn = ci === lastIdx ? to - ci * CHUNK : c.length
          const part = c.subarray(startIn, Math.min(endIn, c.length))
          out.set(part, written)
          written += part.length
        }
        return out.buffer
      }

      const lazyFile = {
        name,
        size,
        type: 'application/zip',
        lastModified: Date.now(),
        slice(start?: number, end?: number) {
          const s0 = Math.max(0, typeof start === 'number' ? start : 0)
          const e0 = Math.min(typeof end === 'number' ? end : size, size)
          return {
            size: Math.max(0, e0 - s0),
            type: 'application/zip',
            arrayBuffer: () => readBuf(s0, e0),
            text: () => readBuf(s0, e0).then((b: ArrayBuffer) => new TextDecoder().decode(b)),
          }
        },
      } as unknown as File
      dlog('下载', '文件对象已就绪，等待确认导入')
      setFile(lazyFile)
    } catch (e) {
      dlogError('下载', e)
      setStatus({ key: 'historyImportFailed', error: true })
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return {
    file, busy, status, progress,
    select: setFile, selectFromUrl,
    cancel: () => setFile(null), confirm,
  }
}

/** 导入 = 覆盖：用选中文件替换本地全部会话与附件。 */
const ImportHistory = ({
  historyImport,
  disabled,
}: {
  historyImport: ReturnType<typeof useHistoryImport>
  disabled: boolean
}) => {
  const t = useTranslate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [urlMode, setUrlMode] = useState(false)
  const [url, setUrl] = useState('')

  return (
    <>
    {urlMode ? (
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
        <input
          className={styles.cellButton}
          style={{ flex: 1, minWidth: 0, padding: '9px 12px', borderRadius: 10,
                   border: '1px solid rgba(255,255,255,.12)',
                   background: 'rgba(255,255,255,.06)', color: 'inherit', fontSize: 13 }}
          placeholder="粘贴 DeepSeek 导出的下载链接"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <Button
          variant="primary"
          size="m"
          disabled={disabled || !url.trim()}
          onClick={() => void historyImport.selectFromUrl(url)}
        >
          下载
        </Button>
        <Button variant="outlined" size="m" onClick={() => setUrlMode(false)}>
          取消
        </Button>
      </div>
    ) : null}
    <SettingCell
      label={t('historyImport')}
      description={t('historyImportDescription')}
      status={historyImport.status}
      action={
        <>
          <Button
            variant="outlined"
            size="m"
            className={clsx(styles.cellButton, styles.uploadButton)}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <IconUploadOutline14 />
            {t('upload')}
          </Button>
          <Button
            variant="outlined"
            size="m"
            className={clsx(styles.cellButton, styles.uploadButton)}
            disabled={disabled}
            onClick={() => setUrlMode((v) => !v)}
          >
            链接
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) {
                historyImport.select(file)
              }
            }}
          />
        </>
      }
    />
    </>
  )
}

/** 将全部会话及图片导出为 ZIP 文件并下载 */
const ExportHistory = ({ disabled }: { disabled: boolean }) => {
  const t = useTranslate()
  const empty = useChatStore((state) => state.sessions.length === 0)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>(null)

  const onExport = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const { name, blob } = await exportHistory()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (error) {
      setStatus(errorStatus('historyExportFailed', error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingCell
      label={t('exportAllLabel')}
      description={t('historyExportDescription')}
      status={status}
      action={
        <Button
          variant="outlined"
          size="m"
          className={styles.cellButton}
          disabled={disabled || busy || empty}
          onClick={() => void onExport()}
        >
          <IconDownloadOutline16 />
          {t('exportAllDownload')}
        </Button>
      }
    />
  )
}
