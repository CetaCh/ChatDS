import clsx from 'clsx'
import { useIsMobile } from '../../app/viewport.js'
import { useSessionAppearance } from '../../services/appearance/appearance.js'
import { useTranslate } from '../../i18n/index.js'
import type { Session } from '../../services/chat/types.js'
import { ChatInput } from '../chatInput/ChatInput.js'
import { MessageList } from '../messages/MessageList.js'
import { SessionSearchBar } from './SessionSearchBar.js'
import { MobileHeader } from './MobileHeader.js'
import { TurboEnhancerMenu } from './TurboEnhancerMenu.js'
import { ImmersiveCard } from './ImmersiveCard.js'
import { StoryStage } from './StoryStage.js'
import styles from './SessionView.module.css'

/** 会话页：标题栏（移动端为顶栏）+ 消息列表，输入框吸底 */
export const SessionView = ({
  session,
  streaming,
  siderCollapsed,
}: {
  session: Session
  streaming: boolean
  siderCollapsed: boolean
}) => {
  const t = useTranslate()
  const isMobile = useIsMobile()
  const title = session.title || t('untitledChat')
  // 按会话应用自定义美化（全局值 + 该会话覆盖），离开会话后还原
  useSessionAppearance(session.id)
    return (
    <div className={styles.view}>
      {isMobile ? (
        <MobileHeader title={title} enhance={session.enhance} sessionId={session.id} />
      ) : (
        <div className={styles.header}>
          <div className={siderCollapsed ? styles.withCollapsedSider : undefined}>
            <div className={styles.title}>{title}</div>
            <div className={styles.enhanceHint}>
              {!isMobile ? (
                <div className={styles.pickers}>
                  <TurboEnhancerMenu sessionId={session.id} enhance={session.enhance} />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
      <ImmersiveCard sessionId={session.id} />
      <SessionSearchBar />
      {__INTERNAL_BUILD__ && session.storyEnabled ? (
        <StoryStage sessionId={session.id} />
      ) : (
        <MessageList
          session={session}
          streaming={streaming}
          footer={
            <div className={styles.inputContainer}>
              <ChatInput sessionId={session.id} />
              <div className={styles.caveat}>{t('contentCaveat')}</div>
            </div>
          }
        />
      )}
    </div>
  )
}
