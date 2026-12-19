import { useMemo } from 'react'
import { useIsMobile } from '../../app/viewport.js'
import { useTranslate } from '../../i18n/index.js'
import { ChatInput } from '../chatInput/ChatInput.js'
import { MobileHeader } from './MobileHeader.js'
import styles from './Welcome.module.css'
import logoUrl from '../../assets/logo.png'
import { useCharacters, useGroups } from '../../services/roleplay/store.js'
import { usePeekPendingRole } from '../../services/roleplay/session.js'
import { pickGreeting } from '../../services/welcomeGreetings.js'
import { useSettings } from '../../services/settings.js'

/** 新对话：问候语 + 输入框。桌面端居中；移动端输入框吸底 */
export const Welcome = () => {
  const t = useTranslate()
  const locale = useSettings((st) => st.locale)
  // 挂载时选定一次欢迎语，避免重渲染跳动；记住上一条避免连续重复
  const greeting = useMemo(() => {
    if (locale !== 'zh-CN') return null
    const last = sessionStorage.getItem('chatds:last-greeting')
    const next = pickGreeting(last)
    sessionStorage.setItem('chatds:last-greeting', next)
    return next
  }, [locale])
  const isMobile = useIsMobile()
  const chars = useCharacters((st) => st.list)
  const groups = useGroups((st) => st.list)
  // 从角色/群组选择进来时，顶部展示当前场景，避免看起来像普通对话
  const pending = usePeekPendingRole()
  const roleChar = pending?.kind === 'char' ? chars.find((c) => c.id === pending.characterId) : undefined
  const roleGroup = pending?.kind === 'group' ? groups.find((g) => g.id === pending.groupId) : undefined

  return (
    <div className={styles.container}>
      {isMobile ? <MobileHeader /> : null}
      <div className={styles.welcome}>
        {roleChar ? (
          <div className={styles.roleHead}>
            {roleChar.avatar ? (
              <img className={styles.roleAvatar} src={roleChar.avatar} alt="" />
            ) : (
              <span className={styles.roleAvatarFallback}>{roleChar.name.slice(0, 1)}</span>
            )}
            <div className={styles.roleName}>{roleChar.name}</div>
            {roleChar.tagline ? <div className={styles.roleDesc}>{roleChar.tagline}</div> : null}
          </div>
        ) : roleGroup ? (
          <div className={styles.roleHead}>
            <div className={styles.roleName}>{roleGroup.name}</div>
            <div className={styles.roleDesc}>
              {roleGroup.memberIds?.length ?? 0} 位角色
              {roleGroup.scene ? ` · ${roleGroup.scene}` : ''}
            </div>
          </div>
        ) : (
          <>
            <img className={styles.heroLogo} src={logoUrl} alt="" width={72} height={72} />
            <div className={styles.greeting}>
              {greeting ?? t('welcomeMessageChat250808')}
            </div>
          </>
        )}
        <ChatInput sessionId={null} />
        {isMobile ? <div className={styles.caveat}>{t('contentCaveat')}</div> : null}
      </div>
    </div>
  )
}
