import { useEffect, useState } from 'react'
import { useTranslate } from '../i18n/index.js'
import { popBack } from './backStack.js'
import { useSettings } from '../services/settings.js'
import { applyAppearance, useAppearance, useAppearanceSync } from '../services/appearance/appearance.js'
import { useIsMobile, useMobileViewport, usePreventPageScroll } from './viewport.js'
import { useSwipeSider } from './swipeSider.js'
import { useSiderDrag } from '../components/sider/mobileSiderState.js'
import {
  bindChatPersistence,
  initChat,
  retrySaveSessions,
  selectSession,
  useChatStore,
} from '../services/chat/store.js'
import { SearchPanel } from '../components/search/SearchPanel.js'
import { closeSearchPanel } from '../components/search/searchPanelState.js'
import { SessionView } from '../components/session/SessionView.js'
import { MobileHeader } from '../components/session/MobileHeader.js'
import { Welcome } from '../components/session/Welcome.js'
import { ensureApiKey } from '../components/settings/settingsDialogState.js'
import { SettingsDialog } from '../components/settings/SettingsPage.js'
import { UpdateDialog } from '../components/update/UpdateDialog.js'
import { ImportProgressBar } from '../components/import/ImportProgressBar.js'
import { NewChatPicker } from '../components/roleplay/NewChatPicker.js'
import { logUi } from '../services/debug/log.js'
import { Onboarding } from '../components/onboarding/Onboarding.js'
import { isLegacyWebView } from './webviewCompat.js'


import { fetchLatestVersion, type VersionInfo } from '../services/update/index.js'
import { currentVersionCode as currentVersionCodeFromLib, isIOSNative, isSnapshotBuild } from '../services/version.js'
import { Toast } from '../components/base/Toast.js'
import { TurboOverlay } from '../components/turbo/TurboOverlay.js'
import { restoreTurboCss } from '../services/turboRuntime.js'
import { applyGlass } from '../services/glass.js'
import { showToast } from '../components/base/toastState.js'
import { decideEntry, entryHref, getWebEntry, isWebKitDevice, isWebOnlyRuntime } from '../services/webPlatform.js'
import { onUploadNotice } from '../services/attachments.js'
import { Button } from '../components/base/Button.js'
import { stopReadAloud } from '../services/speech/readAloud.js'
import { CollapsedSider } from '../components/sider/CollapsedSider.js'
import { closeMobileSider } from '../components/sider/mobileSiderState.js'
import { RemoteCardsSheet } from '../components/roleplay/RemoteCardsSheet.js'
import { useMarket, closeMarket } from '../components/roleplay/marketState.js'
import { MobileSider, Sider } from '../components/sider/Sider.js'
import styles from './App.module.css'
import siderStyles from '../components/sider/Sider.module.css'

/** 桌面/平板侧边栏：展开时滑入，收起时先播滑出动画再卸载 */
const DesktopSider = ({ collapsed }: { collapsed: boolean }) => {
  const [alive, setAlive] = useState(!collapsed)
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    if (!collapsed) {
      setAlive(true)
      setClosing(false)
      return
    }
    if (!alive) return
    setClosing(true)
    const timer = setTimeout(() => {
      setAlive(false)
      setClosing(false)
    }, 220)
    return () => clearTimeout(timer)
  }, [collapsed, alive])
  if (!alive) return null
  return (
    <div className={closing ? siderStyles.siderExit : siderStyles.siderEnter}>
      <Sider />
    </div>
  )
}

/** 当前版本码：构建时写死，发版替换即可 */
declare const __APP_VERSION_CODE__: number
/**
 * 当前版本码：优先读原生注入的真实包信息（最可靠），
 * 取不到再用构建期常量，最后退回 0。
 */
const currentVersionCode = (): number => currentVersionCodeFromLib()

export const App = () => {
  const t = useTranslate()
  const isMobile = useIsMobile()
  const [update, setUpdate] = useState<VersionInfo | null>(null)
  const locale = useSettings((state) => state.locale)
  const glassEnabled = useSettings((state) => state.glassEnabled)
  const liteMode = useSettings((state) => state.liteMode)
  const marketOpen = useMarket((state) => state.open)
  // 移动端侧边栏以独立抽屉管理开合状态
  const siderCollapsed = useSettings((state) => state.siderCollapsed) && !isMobile
  const ready = useChatStore((state) => state.ready)
  const initError = useChatStore((state) => state.initError)
  const saveError = useChatStore((state) => Object.values(state.sessionSaveErrors).some(Boolean))
  const importingHistory = useChatStore((state) => state.importingHistory)
  const session = useChatStore((state) =>
    state.activeId !== null && Object.hasOwn(state.sessionCache, state.activeId)
      ? state.sessionCache[state.activeId]
      : undefined
  )
  const sessionLoadError = useChatStore((state) =>
    state.activeId === null ? false : state.sessionLoadErrors[state.activeId] === true
  )
  const frameRef = useMobileViewport(isMobile)
  const streaming = useChatStore((state) =>
    state.activeId === null ? false : Object.hasOwn(state.streaming, state.activeId)
  )
  const activeId = useChatStore((state) => state.activeId)

  usePreventPageScroll(isMobile)
  useSwipeSider(isMobile)
  const siderDrag = useSiderDrag((state) => state)
  const siderProgress = siderDrag.progress
  // 主页面避让：抽屉拉出时主内容跟着右移并轻微缩小（只影响移动端抽屉）
  // 拖动时零延迟跟手，松手归位时用与抽屉一致的过渡曲线
  const mainStyle = isMobile
    ? {
        transform: `translateX(${siderProgress * 88}px) scale(${1 - siderProgress * 0.04})`,
        transition: siderDrag.dragging ? 'none' : 'transform 0.28s cubic-bezier(0.22, 0.92, 0.24, 1)',
      }
    : undefined

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  // 返回键：页面未处理时显示「再按一次退出」提示（跟随当前语言）
  useEffect(() => {
    const g = window as unknown as Record<string, unknown>
    const prev = g.__dsfcBack as (() => string) | undefined
    let lastAt = 0
    g.__dsfcBack = () => {
      // 先关最上层弹层（设置 / 选择器 / 弹窗）
      if (popBack()) return 'layer'
      if (prev) {
        const r = prev()
        if (r && r !== 'exit') return r
      }
      const now = Date.now()
      if (now - lastAt > 1800) {
        lastAt = now
        showToast(t('exitDoubleBack'))
      }
      return 'exit'
    }
    return () => {
      if (prev) g.__dsfcBack = prev
      else delete g.__dsfcBack
    }
  }, [t])

  // 低版本 WebView / 系统：每次启动提示部分功能受限，建议升级（仅提示，不阻断）
  useEffect(() => {
    if (isLegacyWebView()) {
      const timer = setTimeout(() => showToast(t('oldWebViewToast')), 600)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [t])

  // 文件数、存储空间达到上限时，附件上只显示「上传失败」，原因用 toast 说明
  useEffect(() => onUploadNotice(showToast), [])
  useEffect(bindChatPersistence, [])

  // 搜索结果面板只属于当前会话
  useEffect(closeSearchPanel, [activeId])
  // 切换会话时停止朗读
  useEffect(stopReadAloud, [activeId])
  // 移动端选中会话、切换布局后收起抽屉
  useEffect(closeMobileSider, [activeId, isMobile])

  // 启动后异步检查更新：不阻塞首屏，失败只弹一条 toast
  useEffect(() => {
    // Snapshot 内部测试版：不检查线上更新、不弹更新弹窗
    if (isSnapshotBuild()) return
    let cancelled = false
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const info = await fetchLatestVersion()
          if (cancelled) return
          const cur = currentVersionCode()
          if (info.versionCode > cur) {
            // iOS 版提示前往官网获取更新，不弹 APK 下载框
            if (isIOSNative()) showToast(t('iosUpdateGoWebsite'))
            else setUpdate(info)
          }
        } catch {
          // 网络不可用 / 解析失败：轻提示，不打断使用
          if (!cancelled) showToast(t('toastCheckUpdateFailed'))
        }
      })()
    }, 1500)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [])

  // Liquid Glass 开关同步到原生壳（仅 Android）
  useEffect(() => {
    applyGlass(glassEnabled)
  }, [glassEnabled])

  // 流畅模式：在根节点打标记，CSS 里关闭动画/毛玻璃
  useEffect(() => {
    const root = document.documentElement
    if (liteMode) root.setAttribute('data-lite', '1')
    else root.removeAttribute('data-lite')
    // 流畅模式把高斯模糊转成半透明：重新套用美化变量
    applyAppearance(useAppearance.getState().values)
  }, [liteMode])

  // 自定义美化：订阅设置并实时应用到 :root
  useAppearanceSync()

  useEffect(() => {
    void initChat()
    // 首次打开先在设置里输入 API Key
    ensureApiKey()
    // 恢复之前持久化的 Turbo CSS
    try { restoreTurboCss() } catch { /* ignore */ }
  }, [])

  // 网页版入口分流：WebKit 设备提示前往完整版，非 WebKit 进了 WebKit 页则跳回并提示
  useEffect(() => {
    if (!__WEB_ONLY__) return
    const decision = decideEntry(getWebEntry(), isWebKitDevice())
    if (decision.action !== 'redirect') return
    showToast(t(decision.toast === 'webkitOnly' ? 'webKitOnlyHint' : 'webKitSuggestHint'))
    const timer = setTimeout(() => {
      location.replace(entryHref(decision.to))
    }, 900)
    return () => clearTimeout(timer)
  }, [t])

  // 全局点击日志：所有可点击元素的点击都记一条（设置里「调试 → 日志」可查看）
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (!target) return
      const el = target.closest(
        'button, [role="button"], a[href], input, select, textarea, label, [data-log-click]'
      ) as HTMLElement | null
      if (!el) return
      const tag = el.tagName.toLowerCase()
      const label =
        el.getAttribute('aria-label') ||
        el.getAttribute('title') ||
        (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60) ||
        el.id ||
        tag
      logUi(`点击 ${tag}：${label}`, el.id ? `#${el.id}` : undefined)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  return (
    <>
      {marketOpen ? <RemoteCardsSheet onClose={closeMarket} /> : null}
      <div ref={frameRef} className={styles.frame}>
        {isMobile ? <MobileSider /> : <DesktopSider collapsed={siderCollapsed} />}
        <main className={styles.main} style={mainStyle}>
          {saveError ? (
            <div className={styles.saveError} role="alert">
              <span>{t('sessionSaveFailed')}</span>
              <Button
                variant="outlined"
                size="s"
                disabled={importingHistory}
                onClick={retrySaveSessions}
              >
                {t('retry')}
              </Button>
            </div>
          ) : null}
          <div className={styles.content}>
            {siderCollapsed ? <CollapsedSider /> : null}
            {!ready || (activeId !== null && !session) ? (
              <div className={styles.loadingView}>
                {isMobile ? <MobileHeader /> : null}
                <div className={styles.loadingState} role="status" aria-live="polite">
                  <span>
                    {(!ready ? initError : sessionLoadError)
                      ? t(!ready ? 'sessionListLoadFailed' : 'sessionLoadFailed')
                      : t('sessionLoading')}
                  </span>
                  {(!ready ? initError : sessionLoadError) ? (
                    <Button
                      variant="outlined"
                      size="m"
                      onClick={() => {
                        if (!ready) {
                          void initChat()
                        } else if (activeId !== null) {
                          selectSession(activeId)
                        }
                      }}
                    >
                      {t('retry')}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : session ? (
              <SessionView
                session={session}
                streaming={streaming}
                siderCollapsed={siderCollapsed}
              />
            ) : (
              <Welcome />
            )}
          </div>
        </main>
        <SearchPanel />
      </div>
      <SettingsDialog />
      {!isWebOnlyRuntime() ? <Onboarding /> : null}
      <ImportProgressBar />
      {!isWebOnlyRuntime() ? <NewChatPicker /> : null}
      {update ? (
        <UpdateDialog
          info={update}
          onCancel={() => setUpdate(null)}
          onDownload={() => {
            // 链接自带代理，直接用系统浏览器打开下载
            try {
              window.open(update.downloadUrl, '_blank')
            } catch {
              showToast(t('toastOpenLinkFailed'))
            }
          }}
        />
      ) : null}
      <Toast />
      {!isWebOnlyRuntime() ? <TurboOverlay /> : null}
    </>
  )
}
