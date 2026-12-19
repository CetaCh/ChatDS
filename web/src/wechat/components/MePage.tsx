
import { useProfile } from '../store.js'
import { setWechatMode, openMoments, openProfile } from '../mode.js'
import { useMoments } from '../store.js'
import styles from './MePage.module.css'

export const MePage = () => {
  const profile = useProfile((s) => s.profile)
  const moments = useMoments((s) => s.list)

  return (
    <div className={styles.page}>
      <div className={styles.scroll}>
        <div className={styles.card}>
          <button type="button" className={styles.profileRow} onClick={openProfile}>
            {profile.avatar ? (
              <img className={styles.bigAvatar} src={profile.avatar} alt="" />
            ) : (
              <span className={styles.bigAvatarFallback}>{profile.name.slice(0, 1)}</span>
            )}
            <span className={styles.profileMain}>
              <span className={styles.name}>{profile.name}</span>
              <span className={styles.wxid}>ID：{profile.wxid}</span>
            </span>
            <Chevron />
          </button>
        </div>

        <div className={styles.card}>
          <Row
            label="朋友圈"
            onClick={openMoments}
            right={moments.length > 0 ? `${moments.length} 条` : undefined}
          />
        </div>

        <div className={styles.card}>
          <Row label="编辑资料" onClick={openProfile} />
          <Row
            label="退出仿聊模式"
            onClick={() => setWechatMode(false)}
            danger
          />
        </div>

        <div className={styles.footer}>该界面为本地模拟，不会连接任何社交服务</div>
      </div>

    </div>
  )
}

const Row = ({
  label, onClick, right, danger,
}: { label: string; onClick: () => void; right?: string; danger?: boolean }) => (
  <button type="button" className={styles.row} onClick={onClick}>
    <span className={danger ? `${styles.rowLabel} ${styles.danger}` : styles.rowLabel}>{label}</span>
    <span className={styles.rowRight}>
      {right ? <span className={styles.rowRightText}>{right}</span> : null}
      <Chevron />
    </span>
  </button>
)

const Chevron = () => (
  <svg width="17" height="17" viewBox="0 0 16 16" fill="none">
    <path d="M6 4l4 4-4 4" stroke="#6B6B6B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
