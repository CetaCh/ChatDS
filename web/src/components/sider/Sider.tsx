import clsx from 'clsx'
import logoUrl from '../../assets/logo.png'
import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { IconPanelLeftOutline16, IconSearchOutline16, IconSettingsOutline16, IconUsersOutline16, NewChatIcon } from '../base/icons.js'
import { setSiderCollapsed } from '../../services/settings.js'
import { groupSessions } from '../../services/chat/sessionGroups.js'
import { newChat, removeSession, useChatStore } from '../../services/chat/store.js'
import { isWebOnlyRuntime } from '../../services/webPlatform.js'
import { openNewChatPicker } from '../roleplay/newChatState.js'
import { usePendingRole } from '../../services/roleplay/session.js'
import type { SessionSummary } from '../../services/chat/types.js'
import { Button } from '../base/Button.js'
import { IconButton } from '../base/IconButton.js'
import { Modal } from '../base/Modal.js'
import { DangerConfirm } from '../settings/DangerConfirm.js'
import { showToast } from '../base/toastState.js'
import { openSettings } from '../settings/settingsDialogState.js'
import { openMarket } from '../roleplay/marketState.js'
import { closeMobileSider, useMobileSider, useSiderDrag } from './mobileSiderState.js'
import { SessionItem } from './SessionItem.js'
import styles from './Sider.module.css'

/** 展开的侧边栏：名称与收起按钮、开启新对话、按时间分组的会话列表、底部设置；移动端放在抽屉里，收起按钮关闭抽屉 */
export const Sider = ({ mobile = false }: { mobile?: boolean }) => {
  const t = useTranslate()
  const sessions = useChatStore((state) => state.sessions)
  const activeId = useChatStore((state) => state.activeId)
  const [now, setNow] = useState(Date.now)
  const groups = useMemo(() => groupSessions(sessions, now, t), [sessions, now, t])
  const [deleting, setDeleting] = useState<SessionSummary | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [query, setQuery] = useState('')

  // 侧边栏搜索：按标题过滤会话（无结果时在列表里给出空提示）
  const q = query.trim().toLowerCase()
  const filteredGroups = useMemo(() => {
    if (!q) return groups
    return groups
      .map((g) => ({
        ...g,
        sessions: g.sessions.filter((x) => (x.title || '').toLowerCase().includes(q)),
      }))
      .filter((g) => g.sessions.length > 0)
  }, [groups, q])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      const time = Date.now()
      setNow(time)
      const midnight = new Date(time).setHours(24, 0, 0, 0)
      timer = setTimeout(refresh, midnight - time)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }
    refresh()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return (
    <div className={clsx(styles.sider, mobile && styles.mobile)}>
      <div className={styles.top}>
        <div className={styles.brandRow}>
          <img className={styles.brandLogo} src={logoUrl} alt="" width={22} height={22} />
          <div className={styles.appName}>{t('appName')}</div>
        </div>
        <IconButton
          size="m"
          icon={<IconPanelLeftOutline16 />}
          tooltip={t('collapseSiderbarButton')}
          tooltipPlacement="bottom"
          onClick={() => (mobile ? closeMobileSider() : setSiderCollapsed(true))}
        />
      </div>
      <button
        type="button"
        className={styles.newChat}
        onClick={() => {
          if (isWebOnlyRuntime()) {
            usePendingRole.setState({ role: null })
            newChat()
            closeMobileSider()
            return
          }
          openNewChatPicker()
          closeMobileSider()
        }}
      >
        <span className={styles.newChatIcon}>
          <NewChatIcon />
        </span>
        {t('newChat')}
      </button>
      <div className={styles.searchBox}>
        <span className={styles.searchIcon} aria-hidden="true">
          <IconSearchOutline16 />
        </span>
        <input
          className={styles.searchInput}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('siderSearchPlaceholder')}
          aria-label={t('siderSearchAria')}
          type="search"
          autoComplete="off"
        />
      </div>
      <div className={styles.listWrap}>
        <div className={styles.list}>
          {filteredGroups.map((group) => (
            <div key={group.key} className={styles.section}>
              <div className={styles.sectionHeader}>{group.label}</div>
              {group.sessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  active={session.id === activeId}
                  onDelete={() => setDeleting(session)}
                />
              ))}
            </div>
          ))}
          {q && filteredGroups.length === 0 ? (
            <div className={styles.empty}>没有匹配的对话</div>
          ) : null}
        </div>
      </div>
      <div className={styles.bottom}>
        <button
          type="button"
          className={styles.settingsIconBtn}
          aria-label="角色卡市场"
          title="角色卡市场"
          onClick={() => {
            if (mobile) closeMobileSider()
            openMarket()
          }}
        >
          <IconUsersOutline16 />
        </button>
        <button
          type="button"
          className={styles.settingsIconBtn}
          aria-label={t('settings')}
          title={t('settings')}
          onClick={() => openSettings('general')}
        >
          <IconSettingsOutline16 />
        </button>
      </div>
      {deleting ? (
        <DangerConfirm
          title={t('deleteSessionModalContentTitle')}
          steps={[
            t('delSessionTitlePrefix', { title: deleting.title || t('untitledChat') }),
            t('deleteSessionWithFilesDescription'),
            t('delIrreversible'),
          ]}
          onCancel={() => {
            if (!deletePending) setDeleting(null)
          }}
          onDone={async () => {
            setDeletePending(true)
            try {
              if (await removeSession(deleting.id)) {
                setDeleting(null)
              } else {
                showToast({ key: 'sessionDeleteFailed', type: 'error' })
              }
            } finally {
              setDeletePending(false)
            }
          }}
        />
      ) : null}
    </div>
  )
}

/** 移动端抽屉：浮在页面上方，点空白区域关闭。关闭时先播滑出动画再卸载。
 * 手势拖动时由 progress 实时驱动位移，做到跟手。 */
/** 移动端抽屉：progress 0=收起 1=展开，拖动手势与按钮都只改这一个值。 */
export const MobileSider = () => {
  const open = useMobileSider((state) => state.open)
  const dragging = useSiderDrag((state) => state.dragging)
  const progress = useSiderDrag((state) => state.progress)
  // 关闭后等归位动画播完再卸载
  const [alive, setAlive] = useState(open)
  useEffect(() => {
    if (open) {
      setAlive(true)
      return
    }
    if (!alive) return
    const timer = setTimeout(() => setAlive(false), 300)
    return () => clearTimeout(timer)
  }, [open, alive])
  if (!alive && !open && progress === 0 && !dragging) {
    return null
  }
  const transition = dragging ? 'none' : 'transform 0.28s cubic-bezier(0.22, 0.92, 0.24, 1)'
  return (
    <>
      <div
        className={styles.drawerMask}
        onClick={closeMobileSider}
        style={{ opacity: progress, transition: dragging ? 'none' : 'opacity 0.28s ease' }}
      />
      <div
        className={styles.drawer}
        style={{
          transform: `translateX(${(progress - 1) * 100}%)`,
          transition,
          animation: 'none',
        }}
      >
        <Sider mobile />
      </div>
    </>
  )
}
