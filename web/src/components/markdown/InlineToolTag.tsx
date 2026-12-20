import { useState } from 'react'
import { TURBO_FEATURES } from '../../services/turbo.js'
import { useChatStore } from '../../services/chat/store.js'
import { TurboFeatureIcon } from '../base/TurboIcons.js'
import styles from './InlineToolTag.module.css'

/**
 * 正文里的行内工具小标签：点击可展开工具详情（命令、参数、输出）。
 * 详情数据来自该会话回复的 toolSteps 记录（按序号匹配）。
 */
export const InlineToolTag = ({
  id,
  index,
  args,
}: {
  id: string
  index: number
  args: string
}) => {
  const [open, setOpen] = useState(false)
  const meta = TURBO_FEATURES.find((f) => f.id === id)
  const toolSteps = useChatStore((s) => {
    const sid = s.activeId
    if (!sid) return []
    const session = s.sessionCache[sid]
    const last = session?.messages?.at(-1)
    const steps = (last as { toolSteps?: { name: string; args: string; status: string; result?: string }[] } | undefined)
      ?.toolSteps
    return steps ?? []
  })
  const step = toolSteps[index]
  const label = meta ? meta.zh : (step?.name ?? id)
  const displayArgs = step?.args || args
  const statusText =
    step?.status === 'done'
      ? '已完成'
      : step?.status === 'error'
        ? '失败'
        : step?.status === 'denied'
          ? '已拒绝'
          : '执行中'
  const output = step?.result ?? ''

  return (
    <span className={styles.wrap}>
      <button
        type="button"
        className={styles.tag}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
        aria-expanded={open}
      >
        {meta ? <TurboFeatureIcon id={meta.id as never} /> : null}
        <span>{label}</span>
      </button>
      {open ? (
        <span className={styles.panel} onClick={(e) => e.stopPropagation()}>
          <span className={styles.row}>
            <span className={styles.k}>命令</span>
            <span className={styles.v}>{step?.name ?? id}</span>
          </span>
          <span className={styles.row}>
            <span className={styles.k}>参数</span>
            <span className={styles.v}>{displayArgs || '（无）'}</span>
          </span>
          <span className={styles.row}>
            <span className={styles.k}>状态</span>
            <span className={styles.v}>{statusText}</span>
          </span>
          <span className={styles.row}>
            <span className={styles.k}>输出</span>
            <span className={styles.v}>{output || '（无）'}</span>
          </span>
        </span>
      ) : null}
    </span>
  )
}
