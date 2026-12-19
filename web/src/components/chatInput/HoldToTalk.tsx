import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { useTranslate } from '../../i18n/index.js'
import styles from './HoldToTalk.module.css'

/**
 * 手机端按住说话（官方 App 同款）：
 * - 按住开始录音，松手发送
 * - 按住上滑超过阈值进入取消态（红色光晕 + 「松手取消」）
 * - 底部彩色光晕 + 点阵声波条
 */
export const HoldToTalk = ({
  disabled,
  recording,
  status,
  onStart,
  onEnd,
  onCancel,
  onSwitchKeyboard,
  getAnalyser,
  onActiveChange,
}: {
  disabled?: boolean
  recording: boolean
  status: 'idle' | 'recording' | 'transcribing'
  onStart: () => void
  onEnd: () => void
  onCancel: () => void
  onSwitchKeyboard?: () => void
  /** 当前录音的频谱分析节点（音量驱动光晕与声波） */
  getAnalyser?: () => AnalyserNode | null
  /** 按压状态变化（用于隐藏/恢复输入卡片） */
  onActiveChange?: (active: boolean) => void
}) => {
  const t = useTranslate()
  const [pressing, setPressing] = useState(false)
  const [cancel, setCancel] = useState(false)
  const startY = useRef(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const dotsRef = useRef<HTMLDivElement>(null)
  const active = pressing || recording
  useEffect(() => {
    onActiveChange?.(active)
  }, [active, onActiveChange])

  // 用 analyser 的音量驱动：光晕强度（--energy）+ 点阵波高
  useEffect(() => {
    if (!active) return
    let raf = 0
    const data = new Uint8Array(32)
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const a = getAnalyser?.() ?? null
      let energy = 0
      if (a) {
        a.getByteFrequencyData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) sum += data[i]
        energy = sum / (data.length * 255)
      }
      const root = rootRef.current
      if (root) root.style.setProperty('--energy', energy.toFixed(3))
      const dots = dotsRef.current?.children
      if (dots) {
        const n = dots.length
        for (let i = 0; i < n; i++) {
          // 中心高、两侧低 + 实时能量起伏
          const center = 1 - Math.abs(i / (n - 1) - 0.5) * 2
          const level = 0.25 + center * 0.5 + energy * 0.8 * (0.5 + 0.5 * Math.sin(Date.now() / 90 + i))
          ;(dots[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.3, Math.min(3, 1 + level))})`
        }
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, getAnalyser])

  const begin = (y: number) => {
    if (disabled) return
    startY.current = y
    setPressing(true)
    setCancel(false)
    onStart()
  }
  const move = (y: number) => {
    if (!pressing) return
    // 上滑超过 80px 进入取消态
    setCancel(startY.current - y > 80)
  }
  const finish = () => {
    if (!pressing) return
    setPressing(false)
    if (cancel) onCancel()
    else onEnd()
    setCancel(false)
  }
  const abort = () => {
    if (!pressing) return
    setPressing(false)
    setCancel(false)
    onCancel()
  }

  return (
    <div
      ref={rootRef}
      className={clsx(styles.root, active && styles.active, cancel && styles.cancel)}
      onContextMenu={(e) => e.preventDefault()}
      onSelectStart={(e) => e.preventDefault()}
    >
      {active
        ? createPortal(
            <div className={clsx(styles.overlay, cancel && styles.cancel)}>
          <div className={styles.glow} />
          <div className={styles.glowRed} />
          <div className={styles.hint}>
            {cancel ? t('voiceReleaseCancel') : t('voiceReleaseSend')}
          </div>
          <div ref={dotsRef} className={styles.wave} aria-hidden>
            {Array.from({ length: 26 }).map((_, i) => (
              <span key={i} className={styles.dot} />
            ))}
          </div>
            </div>,
            document.body
          )
        : null}
      <button
        type="button"
        className={styles.holdBtn}
        aria-label={t('voiceHoldToTalk')}
        disabled={disabled}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          begin(e.clientY)
        }}
        onPointerMove={(e) => move(e.clientY)}
        onPointerUp={finish}
        onPointerCancel={abort}
        onTouchStart={(e) => {
          // 阻止滚动
          if (e.cancelable) e.preventDefault()
          begin(e.touches[0].clientY)
        }}
        onTouchMove={(e) => {
          if (e.cancelable) e.preventDefault()
          move(e.touches[0].clientY)
        }}
        onTouchEnd={(e) => {
          if (e.cancelable) e.preventDefault()
          finish()
        }}
        onTouchCancel={abort}
      >
        {status === 'transcribing' ? t('voiceTranscribing') : t('voiceHoldToTalk')}
      </button>
      <div className={styles.divider} aria-hidden="true" />
    </div>
  )
}
