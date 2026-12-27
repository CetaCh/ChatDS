import { useTranslate } from '../../i18n/index.js'
import { useChatStore, DEFAULT_IMMERSIVE, undoImmersive, resetImmersive } from '../../services/chat/store.js'
import { roleContext } from '../../services/roleplay/session.js'
import styles from './ImmersiveCard.module.css'

/** 沉浸模式：角色状态卡片（姓名/在线/情绪/时间/位置…），AI 可修改，支持回溯 */
export const ImmersiveCard = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslate()
  const session = useChatStore((s) => s.sessionCache[sessionId])
  const immersive = session?.immersive
  if (!__INTERNAL_BUILD__ || !session?.immersiveEnabled || !immersive || immersive.fields.length === 0) return null
  const canUndo = immersive.history.length > 0
  // 姓名未设定时用当前角色名兜底，避免一直显示「未设定」
  const charName = roleContext(sessionId).members[0]?.name ?? ''
  const displayValue = (label: string, value: string) =>
    label === '姓名' && value === '未设定' && charName ? charName : value
  return (
    <div className={styles.card} data-immersive-card>
      <div className={styles.head}>
        <span className={styles.title}>{t('immersiveTitle')}</span>
        <span className={styles.actions}>
          <button
            type="button"
            className={styles.actionBtn}
            disabled={!canUndo}
            onClick={() => undoImmersive(sessionId)}
            title={t('immersiveUndo')}
          >
            {t('immersiveUndo')}
          </button>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => resetImmersive(sessionId)}
            title={t('immersiveReset')}
          >
            {t('immersiveReset')}
          </button>
        </span>
      </div>
      <div className={styles.grid}>
        {immersive.fields.map((f) => (
          <div key={f.label} className={styles.item}>
            {f.label}：{displayValue(f.label, f.value)}
          </div>
        ))}
      </div>
    </div>
  )
}
