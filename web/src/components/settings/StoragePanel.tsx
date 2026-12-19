import { useCallback, useEffect, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  measureStorage,
  deleteSessions,
  clearTtsCache,
  clearDownloadCache,
  clearConfig,
  clearAll,
  type StorageUsage,
} from '../../services/storage/stats.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import { DangerConfirm } from './DangerConfirm.js'
import styles from './StoragePanel.module.css'

const fmt = (b: number) => {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(2)} MB`
}

/** 环形图 */
const Ring = ({ usage, size = 132 }: { usage: StorageUsage; size?: number }) => {
  const cats = [
    { v: usage.messages, c: '#5b8cff' },
    { v: usage.files, c: '#ffb545' },
    { v: usage.ttsCache, c: '#4ecb8d' },
    { v: usage.downloadCache, c: '#FF6B6B' },
    { v: usage.config, c: '#b57bff' },
  ]
  const r = size / 2 - 12
  const circ = 2 * Math.PI * r
  // 非零项：占比重算，保证小项也能看见
  const present = cats.filter((c) => c.v > 0)
  const total = present.reduce((a, b) => a + b.v, 0) || 1
  // 最小可视角度：每类至少 2.5% 的弧长，避免被大项挤没
  const MIN_FRAC = 0.025
  const raw = present.map((c) => c.v / total)
  // 把小项抬到最小占比，大项按比例让位
  const bumped = raw.map((f) => Math.max(f, MIN_FRAC))
  const sumBumped = bumped.reduce((a, b) => a + b, 0)
  const fracs = bumped.map((f) => f / sumBumped)
  let off = 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={styles.ring}>
      <circle cx={size / 2} cy={size / 2} r={r} className={styles.ringTrack} />
      {present.map((c, i) => {
        const f = fracs[i]
        const gap = 1.6 // 段间留白（像素弧长）
        const len = Math.max(0, f * circ - gap)
        const el = (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            className={styles.ringSeg}
            stroke={c.c}
            strokeDasharray={`${len} ${circ - len}`}
            strokeDashoffset={-off}
          />
        )
        off += f * circ
        return el
      })}
    </svg>
  )
}

type Danger =
  | { kind: 'session'; id: string; title: string }
  | { kind: 'all' }
  | null

export const StoragePanel = () => {
  const t = useTranslate()
  const [usage, setUsage] = useState<StorageUsage | null>(null)
  const [danger, setDanger] = useState<Danger>(null)
  const [confirmSmall, setConfirmSmall] = useState<'tts' | 'config' | 'download' | null>(null)

  const refresh = useCallback(async () => {
    setUsage(await measureStorage())
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!usage) return <div className={styles.loading}>{t('storageCounting')}</div>

  const doDanger = async () => {
    if (danger?.kind === 'session') {
      await deleteSessions([danger.id])
      showToast(t('storageDeleted'))
    } else if (danger?.kind === 'all') {
      clearDownloadCache()
      await clearAll()
      showToast(t('storageClearedAll'))
    }
    setDanger(null)
    await refresh()
  }

  const dangerSteps =
    danger?.kind === 'session'
      ? [
          t('delSessionTitlePrefix', { title: danger.title }),
          t('storageDeleteChatDesc'),
          t('delIrreversible'),
        ]
      : [t('storageClearAllTitle'), t('storageClearAllDesc'), t('delIrreversible')]

  return (
    <div className={styles.panel}>
      <div className={styles.ringWrap}>
        <Ring usage={usage} />
        <div className={styles.ringCenter}>
          <div className={styles.total}>{fmt(usage.total)}</div>
          <div className={styles.totalLabel}>已占用</div>
        </div>
      </div>

      {/* 全局分类 */}
      <div className={styles.legend}>
        <div className={styles.legendRow}>
          <span className={styles.dot} style={{ background: '#4ecb8d' }} />
          <span className={styles.legendName}>语音缓存</span>
          <span className={styles.legendSize}>{fmt(usage.ttsCache)}</span>
          {usage.ttsCache > 0 ? (
            <Button
              variant={confirmSmall === 'tts' ? 'dangerOutlined' : 'outlined'}
              size="s"
              onClick={() => {
                if (confirmSmall === 'tts') {
                  clearTtsCache()
                  setConfirmSmall(null)
                  showToast(t('storageClearedVoice'))
                  void refresh()
                } else {
                  setConfirmSmall('tts')
                }
              }}
            >
              {confirmSmall === 'tts' ? t('storageConfirmAgain') : t('storageClear')}
            </Button>
          ) : null}
        </div>
        <div className={styles.legendRow}>
          <span className={styles.dot} style={{ background: '#FF6B6B' }} />
          <span className={styles.legendName}>下载缓存</span>
          <span className={styles.legendSize}>{fmt(usage.downloadCache)}</span>
          {usage.downloadCache > 0 ? (
            <Button
              variant={confirmSmall === 'download' ? 'dangerOutlined' : 'outlined'}
              size="s"
              onClick={() => {
                if (confirmSmall === 'download') {
                  clearDownloadCache()
                  setConfirmSmall(null)
                  showToast(t('storageClearedDownload'))
                  void refresh()
                } else {
                  setConfirmSmall('download')
                }
              }}
            >
              {confirmSmall === 'download' ? t('storageConfirmAgain') : t('storageClear')}
            </Button>
          ) : null}
        </div>
        <div className={styles.legendRow}>
          <span className={styles.dot} style={{ background: '#b57bff' }} />
          <span className={styles.legendName}>配置信息</span>
          <span className={styles.legendSize}>{fmt(usage.config)}</span>
          {usage.config > 0 ? (
            <Button
              variant={confirmSmall === 'config' ? 'dangerOutlined' : 'outlined'}
              size="s"
              onClick={() => {
                if (confirmSmall === 'config') {
                  clearConfig()
                  setConfirmSmall(null)
                  showToast(t('storageClearedConfig'))
                  void refresh()
                } else {
                  setConfirmSmall('config')
                }
              }}
            >
              {confirmSmall === 'config' ? t('storageConfirmAgain') : t('storageClear')}
            </Button>
          ) : null}
        </div>
      </div>

      {/* 按对话逐条清理 */}
      <div className={styles.sessionList}>
        <div className={styles.listTitle}>对话（{usage.sessions.length}）</div>
        {usage.sessions.map((s) => (
          <div key={s.id} className={styles.sessionRow}>
            <div className={styles.sessionInfo}>
              <div className={styles.sessionTitle}>{s.title}</div>
              <div className={styles.sessionMeta}>
                {s.messageCount} 条消息 · {fmt(s.messageBytes)}
                {s.fileCount > 0 ? ` · ${t('storageFileCount', { count: s.fileCount })} ${fmt(s.fileBytes)}` : ''}
              </div>
            </div>
            <Button
              variant="dangerOutlined"
              size="s"
              onClick={() => setDanger({ kind: 'session', id: s.id, title: s.title })}
            >
              删除
            </Button>
          </div>
        ))}
      </div>

      <Button
        variant="danger"
        size="m"
        className={styles.clearAll}
        onClick={() => setDanger({ kind: 'all' })}
      >
        {t('storageClearAllBtn')}
      </Button>

      {danger ? (
        <DangerConfirm
          title={danger.kind === 'all' ? t('storageClearAllBtn') : t('storageDeleteChatBtn')}
          steps={dangerSteps}
          onDone={doDanger}
          onCancel={() => setDanger(null)}
        />
      ) : null}
    </div>
  )
}
