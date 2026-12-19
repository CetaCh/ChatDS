import { useEffect } from 'react'
import {
  useWechatMode, useWechatUi, gotoTab, openMoments, handleBack, type Tab,
} from '../mode.js'
import { ChatsPage } from './ChatsPage.js'
import { ContactsPage } from './ContactsPage.js'
import { DiscoverPage } from './DiscoverPage.js'
import { MePage } from './MePage.js'
import { ChatDetailPage } from './ChatDetailPage.js'
import { MomentsPage } from './MomentsPage.js'
import { ProfilePage } from './ProfilePage.js'
import { ContactSubPage } from './ContactSubPage.js'
import { SearchPage } from './SearchPage.js'
import { Composer } from './Composer.js'
import { ImportPage } from './ImportPage.js'
import { useNavAnim, useKeepSub, resetNav } from '../anim.js'
import { useWechatTheme } from '../useTheme.js'
import '../theme.css'
import styles from './WechatShell.module.css'

const TABS: { key: Tab; label: string; icon: (on: boolean) => React.ReactNode }[] = [
  {
    key: 'chats',
    label: '消息',
    icon: (on) => (
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
        <path d="M12 3c4.97 0 9 3.36 9 7.5 0 4.14-4.03 7.5-9 7.5-1.02 0-2-.14-2.9-.4L5 19.5l.9-3.5C4.1 14.6 3 12.68 3 10.5 3 6.36 7.03 3 12 3z"
          stroke="currentColor" strokeWidth={on ? 2 : 1.6} strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    key: 'contacts',
    label: '通讯录',
    icon: (on) => (
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="3.6" stroke="currentColor" strokeWidth={on ? 2 : 1.6} />
        <path d="M4.5 20c0-3.6 3.3-5.8 7.5-5.8s7.5 2.2 7.5 5.8"
          stroke="currentColor" strokeWidth={on ? 2 : 1.6} strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: 'discover',
    label: '发现',
    icon: (on) => (
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.6" stroke="currentColor" strokeWidth={on ? 2 : 1.6} />
        <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'me',
    label: '我',
    icon: (on) => (
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="7.6" r="3.4" stroke="currentColor" strokeWidth={on ? 2 : 1.6} />
        <path d="M5 19.4c0-3.3 3.1-5.4 7-5.4s7 2.1 7 5.4"
          stroke="currentColor" strokeWidth={on ? 2 : 1.6} strokeLinecap="round" />
      </svg>
    ),
  },
]

export const WechatShell = () => {
  const enabled = useWechatMode((s) => s.on)
  const tab = useWechatUi((s) => s.tab)
  const openChatId = useWechatUi((s) => s.openChatId)
  const momentOpen = useWechatUi((s) => s.momentOpen)
  const profileOpen = useWechatUi((s) => s.profileOpen)
  const composerOpen = useWechatUi((s) => s.composerOpen)
  const contactSub = useWechatUi((s) => s.contactSub)
  const searchOpen = useWechatUi((s) => s.searchOpen)
  const importOpen = useWechatUi((s) => s.importOpen)

  // 返回键只注册一次，内部实时读取最新状态。
  // 之前依赖项太多，每次状态变化都会注销再注册，
  // 中间的空档期按返回会被原生当成"退出应用"。
  useEffect(() => {
    if (!enabled) return
    const global = window as unknown as Record<string, unknown>
    const prev = global.__dsfcBack as (() => string) | undefined

    global.__dsfcBack = () => {
      handleBack()
      return 'wechat'
    }

    return () => {
      if (prev) global.__dsfcBack = prev
      else delete global.__dsfcBack
    }
  }, [enabled])

  // 切后台再回来时复位动画，避免动画中途被打断而卡住
  useEffect(() => {
    if (!enabled) return
    const onVis = () => {
      if (document.visibilityState === 'visible') resetNav()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [enabled])

  if (!enabled) return null

  const anim = useNavAnim((s) => s.anim)
  const theme = useWechatTheme()
  // 退出动画期间仍保有子页内容，动画结束才真正卸载
  const keepSub = useKeepSub()

  const animCls =
    anim === 'pop' ? ` ${styles.pageBack}`
    : anim === 'push' ? ` ${styles.pageEnter}`
    : ''

  // 全屏子页面（动画收尾时用暂存内容，避免中途空白）
  const subNode = (() => {
    if (importOpen) return <ImportPage />
    if (composerOpen) return <Composer />
    if (profileOpen) return <ProfilePage />
    if (searchOpen) return <SearchPage />
    if (momentOpen) return <MomentsPage />
    if (openChatId) return <ChatDetailPage conversationId={openChatId} />
    if (contactSub) return <ContactSubPage kind={contactSub} />
    return null
  })()

  // 底层左移只由「当前是否真的有子页」决定；
  // 不能用 keepSub（动画暂存）判断，否则动画收尾与状态清理错序时会卡在左移
  // 严格用 subNode 判断：没有子页时绝不加左移类
  const subVisible = subNode !== null

  return (
    <div className={`${styles.shell} wechatRoot`} data-theme={theme}>
      {/* 底层：四个主页面。子页打开时左移，形成层次 */}
      <div className={subVisible ? `${styles.base} ${styles.baseUnder}` : styles.base}>
        <div className={styles.body}>
          {tab === 'chats' ? <ChatsPage /> : null}
          {tab === 'contacts' ? <ContactsPage /> : null}
          {tab === 'discover' ? <DiscoverPage /> : null}
          {tab === 'me' ? <MePage /> : null}
        </div>
        <nav className={styles.tabbar}>
          {TABS.map((t) => {
            const on = tab === t.key
            return (
              <button
                key={t.key}
                type="button"
                className={on ? `${styles.tab} ${styles.tabOn}` : styles.tab}
                onClick={() => gotoTab(t.key)}
              >
                <span className={styles.tabIcon}>{t.icon(on)}</span>
                <span className={styles.tabLabel}>{t.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* 上层：全屏子页，滑动覆盖 */}
      {subVisible ? (
        <div className={`${styles.fullPage}${animCls}`}>
          {subNode ?? keepSub}
        </div>
      ) : null}
    </div>
  )
}

