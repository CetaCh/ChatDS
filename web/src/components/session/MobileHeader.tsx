import { useState } from 'react'
import { openSessionSearch } from '../../services/chat/sessionSearch.js'
import { IconSearchOutline16 } from '../base/icons.js'
import { IconMenuOutline20, IconNewChatOutline20, IconMicOutline16, IconSpeakerOutline16 } from '../base/icons.js'
import { useTranslate } from '../../i18n/index.js'
import { newChat } from '../../services/chat/store.js'
import { ContextRing } from '../base/ContextRing.js'
import { IconButton } from '../base/IconButton.js'
import { openMobileSider } from '../sider/mobileSiderState.js'
import styles from './MobileHeader.module.css'
import { useSettings } from '../../services/settings.js'
import { IconEllipsisOutline16 } from '../base/icons.js'
import weuiStyles from './MobileHeaderWeui.module.css'
import { SessionSettingsSheet } from './SessionSettingsSheet.js'
import { showAppOnlyToast } from '../../services/webAppOnly.js'
import { isWebOnlyRuntime } from '../../services/webPlatform.js'

/**
 * 移动端顶栏（官方 App 同款）：
 * - 欢迎页：左侧菜单，右侧语音 / 静音 / 新对话三个图标
 * - 会话页：左侧菜单，中间标题，右侧新对话
 */
export const MobileHeader = ({ title, enhance, sessionId }: { title?: string; enhance?: string; sessionId?: string }) => {
  const t = useTranslate()
  const weui = useSettings((s) => s.glassEnabled)
  const [menuOpen, setMenuOpen] = useState(false)
  if (weui) {
    // WeUI 模式：三点按钮打开单会话高级设置（Turbo / 剧情 / 沉浸 / 生活模拟）
    return (
      <div className={weuiStyles.header}>
        <button type="button" className={weuiStyles.back} aria-label={t('expandSiderbarButton')} onClick={openMobileSider}>
          <span className={weuiStyles.chev}>‹</span>
        </button>
        <div className={weuiStyles.title}>{title ?? ''}</div>
        {sessionId ? (
          <>
            <button
              type="button"
              className={weuiStyles.more}
              aria-label={t('settings')}
              onClick={() => setMenuOpen(true)}
            >
              <IconEllipsisOutline16 />
            </button>
            {menuOpen ? (
              <SessionSettingsSheet
                sessionId={sessionId}
                enhance={enhance}
                onClose={() => setMenuOpen(false)}
              />
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className={weuiStyles.more}
            aria-label={t('newChat')}
            onClick={newChat}
          >
            <IconEllipsisOutline16 />
          </button>
        )}
      </div>
    )
  }
  return (
    <div className={styles.header}>
      <IconButton
        size="xl"
        tone="primary"
        icon={<IconMenuOutline20 />}
        aria-label={t('expandSiderbarButton')}
        onClick={openMobileSider}
      />
      {title === undefined ? (
        <div className={styles.rightIcons}>
          <IconButton size="xl" tone="primary" icon={<IconMicOutline16 />} aria-label={t('voiceInput')} onClick={() => { if (isWebOnlyRuntime()) showAppOnlyToast() }} />
          <IconButton size="xl" tone="primary" icon={<IconSpeakerOutline16 />} aria-label={t('ttsPlay')} onClick={() => { if (isWebOnlyRuntime()) showAppOnlyToast() }} />
          <IconButton size="xl" tone="primary" icon={<IconNewChatOutline20 />} aria-label={t('newChat')} onClick={newChat} />
        </div>
      ) : (
        <>
          <div className={styles.titleWrap}>
            <div className={styles.title}>{title}</div>
          </div>
          <div className={styles.headerRight}>
            {sessionId ? (
              <IconButton
                size="xl"
                tone="primary"
                icon={<IconSearchOutline16 />}
                aria-label={t('sessionSearchTitle')}
                onClick={() => openSessionSearch()}
              />
            ) : null}
            <ContextRing sessionId={sessionId} />
            {sessionId ? (
              <>
                <IconButton
                  size="xl"
                  tone="primary"
                  icon={<IconEllipsisOutline16 />}
                  aria-label={t('settings')}
                  onClick={() => setMenuOpen(true)}
                />
                {menuOpen ? (
                  <SessionSettingsSheet
                    sessionId={sessionId}
                    enhance={enhance}
                    onClose={() => setMenuOpen(false)}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
