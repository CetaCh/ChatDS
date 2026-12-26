import { memo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import type { ToolStep } from '../../services/chat/types.js'
import { TurboFeatureIcon } from '../base/TurboIcons.js'
import { TURBO_FEATURES, getTurboFeature } from '../../services/turbo.js'
import styles from './TurboSteps.module.css'

/** 把工具名 → 能力 id（用于图标与中文名） */
const ALIASES: Record<string, string> = {
  time: 'timeNow',
  location: 'locationRead',
  heart: 'heartRate',
  list: 'fileList',
  read: 'fileRead',
  write: 'fileWrite',
  images: 'imageList',
  image: 'imageRead',
  imageview: 'imageShow',
  key: 'keyboard',
  note: 'inlineNote',
  alert: 'alertStyle',
}

const featureIdOf = (name: string) => {
  const base = name.replace(/_\d+$/, '').toLowerCase()
  if (ALIASES[base]) return ALIASES[base]
  const camel = base.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
  return TURBO_FEATURES.find((f) => f.id.toLowerCase() === base || f.id === camel)?.id
}

const STATUS_TEXT: Record<ToolStep['status'], string> = {
  running: 'turboToolRunning',
  done: 'turboToolDone',
  error: 'turboToolError',
  denied: 'turboToolDenied',
}

/**
 * ChatDS Turbo 工具卡片：像工具调用一样展示「执行了什么 + 结果」。
 * 顶部一行标题（图标 + 工具 · N），下面每条是圆角卡片：图标、名称、参数、结果。
 */
export const TurboSteps = memo(function TurboSteps({ steps }: { steps: ToolStep[] }) {
  const t = useTranslate()
  const [open, setOpen] = useState(true)
  if (steps.length === 0) return null

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.head} onClick={() => setOpen((v) => !v)}>
        <span className={styles.headIcon} aria-hidden="true">
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
            <path d="m4 7.5 8 4.5 8-4.5M12 12v9" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
          </svg>
        </span>
        <span className={styles.headText}>
          {t('turboToolStep')} · {steps.length}
        </span>
        <span className={styles.chev + (open ? ' ' + styles.chevOpen : '')} aria-hidden="true">
          <svg width={14} height={14} viewBox="0 0 16 16" fill="none">
            <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open ? (
        <ol className={styles.list}>
          {steps.map((step) => {
            const id = featureIdOf(step.name)
            const meta = id ? getTurboFeature(id) : undefined
            const label = meta?.en ?? step.name
            const result = step.result ?? ''
            return (
              <li key={step.id} className={styles.card}>
                <span className={styles.cardIcon} aria-hidden="true">
                  {id ? <TurboFeatureIcon id={id} /> : null}
                </span>
                <span className={styles.cardBody}>
                  <span className={styles.cardTitle}>
                    {label}
                    {step.args ? <span className={styles.cardArgs}>({step.args})</span> : null}
                  </span>
                  <span className={styles.cardResult}>
                    {result || t(STATUS_TEXT[step.status] as never)}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      ) : null}
    </div>
  )
})
