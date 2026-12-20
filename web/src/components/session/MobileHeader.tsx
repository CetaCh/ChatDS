import { IconMenuOutline20, IconNewChatOutline20, IconMicOutline16, IconSpeakerOutline16 } from '../base/icons.js'
import { useTranslate } from '../../i18n/index.js'
import { newChat } from '../../services/chat/store.js'
import { ContextRing } from '../base/ContextRing.js'
import { IconButton } from '../base/IconButton.js'
import { openMobileSider } from '../sider/mobileSiderState.js'
import styles from './MobileHeader.module.css'
import { TurboEnhancerMenu } from './TurboEnhancerMenu.js'
import { showAppOnlyToast } from '../../services/webAppOnly.js'
import { isWebOnlyRuntime } from '../../services/webPlatform.js'

/**
 * 移动端顶栏（官方 App 同款）：
 * - 欢迎页：左侧菜单，右侧语音 / 静音 / 新对话三个图标
 * - 会话页：左侧菜单，中间标题，右侧新对话
 */
export const MobileHeader = ({ title, enhance, sessionId }: { title?: string; enhance?: string; sessionId?: string }) => {
  const t = useTranslate()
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
            {sessionId ? (
              <div className={styles.pickers}>
                <TurboEnhancerMenu sessionId={sessionId} enhance={enhance} />
              </div>
            ) : enhance !== undefined ? (
              <div className={styles.enhanceHint}>{enhance || 'Enhance off'}</div>
            ) : null}
          </div>
          <div className={styles.headerRight}>
            <ContextRing sessionId={sessionId} />
            <IconButton
              size="xl"
              tone="primary"
              icon={<IconNewChatOutline20 />}
              aria-label={t('newChat')}
              onClick={newChat}
            />
          </div>
        </>
      )}
    </div>
  )
}
