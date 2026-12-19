import { IconMenuOutline20, IconNewChatOutline20 } from '../base/icons.js'
import { useTranslate } from '../../i18n/index.js'
import { newChat } from '../../services/chat/store.js'
import { IconButton } from '../base/IconButton.js'
import { openMobileSider } from '../sider/mobileSiderState.js'
import styles from './MobileHeader.module.css'
import { EnhancePicker } from './EnhancePicker.js'

/** 移动端顶栏：左侧菜单打开侧边栏；会话页再显示标题与开启新对话 */
export const MobileHeader = ({ title, enhance, sessionId }: { title?: string; enhance?: string; sessionId?: string }) => {
  // enhance: 会话的 Enhance 场景 id（未启用为 undefined）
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
      {title === undefined ? null : (
        <>
          <div className={styles.titleWrap}>
            <div className={styles.title}>{title}</div>
            {sessionId ? (
              <EnhancePicker sessionId={sessionId} current={enhance} />
            ) : enhance !== undefined ? (
              <div className={styles.enhanceHint}>{enhance || 'Enhance off'}</div>
            ) : null}
          </div>
          <IconButton
            size="xl"
            tone="primary"
            icon={<IconNewChatOutline20 />}
            aria-label={t('newChat')}
            onClick={newChat}
          />
        </>
      )}
    </div>
  )
}
