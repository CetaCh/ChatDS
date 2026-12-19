import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { TTS_VOICES, type TtsVoice } from '../../services/api/speech.js'
import { Button } from '../base/Button.js'
import { IconCloseOutline16 } from '../base/icons.js'
import { pushBack } from '../../app/backStack.js'
import { IconButton } from '../base/IconButton.js'
import { useTranslate } from '../../i18n/index.js'
import styles from './VoicePicker.module.css'

/**
 * 朗读音色选择器：每个音色用一块流动的光斑表示音色质感，
 * 左右滑动切换，下方圆点指示当前位置，底部确认保存。
 */
export const VoicePicker = ({
  value,
  onConfirm,
  onClose,
}: {
  value: TtsVoice
  onConfirm: (voice: TtsVoice) => void
  onClose: () => void
}) => {
  const t = useTranslate()
  const startIndex = Math.max(0, TTS_VOICES.findIndex((v) => v.id === value))
  const [index, setIndex] = useState(startIndex)
  const [closing, setClosing] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef<{ x: number; y: number } | null>(null)
  const [trackWidth, setTrackWidth] = useState(0)

  // 用实际像素位移，避免百分比在不同宽度下错位
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    // 测第一个 slide 的宽度（每个 slide 等宽 = 视口宽）
    const measure = () => {
      const slide = el.querySelector<HTMLElement>('[data-slide]')
      setTrackWidth(slide ? slide.offsetWidth : el.clientWidth / TTS_VOICES.length)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(onClose, 240)
  }

  // 系统返回键关闭
  useEffect(() => pushBack(() => close()), [])

  // ESC 关闭
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(TTS_VOICES.length - 1, i + 1))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const onPointerDown = (e: React.PointerEvent) => {
    dragStart.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const start = dragStart.current
    dragStart.current = null
    if (!start) return
    const dx = e.clientX - start.x
    if (Math.abs(dx) < 40) return
    setIndex((i) =>
      dx < 0 ? Math.min(TTS_VOICES.length - 1, i + 1) : Math.max(0, i - 1)
    )
  }

  return createPortal(
    <div
      className={clsx(styles.overlay, closing && styles.overlayOut)}
      role="dialog"
      aria-modal="true"
      aria-label={t('voicePickerTitle')}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className={clsx(styles.sheet, closing && styles.sheetOut)}>
        <div className={styles.header}>
          <div className={styles.title}>{t('voicePickerTitle')}</div>
          <IconButton
            className={styles.close}
            icon={<IconCloseOutline16 />}
            aria-label={t('voicePickerClose')}
            onClick={close}
          />
        </div>

        <div
          className={styles.stage}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          <div
            ref={trackRef}
            className={styles.track}
            style={{
              transform: `translate3d(${-index * (trackWidth || 0)}px, 0, 0)`,
            }}
          >
            {TTS_VOICES.map((v, i) => (
              <div key={v.id} className={styles.slide} data-slide>
                <div
                  className={clsx(styles.orb, i === index && styles.orbActive)}
                  style={
                    {
                      '--c1': v.colors[0],
                      '--c2': v.colors[1],
                      '--c3': v.colors[2],
                    } as React.CSSProperties
                  }
                >
                  <span className={styles.blobA} />
                  <span className={styles.blobB} />
                  <span className={styles.blobC} />
                </div>
                <div className={styles.name}>{v.name}</div>
                <div className={styles.desc}>{v.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.dots}>
          {TTS_VOICES.map((v, i) => (
            <button
              key={v.id}
              type="button"
              className={clsx(styles.dot, i === index && styles.dotOn)}
              aria-label={v.name}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>

        <div className={styles.footer}>
          <Button
            variant="primary"
            size="l"
            className={styles.confirm}
            onClick={() => {
              onConfirm(TTS_VOICES[index].id)
              close()
            }}
          >
            确认
          </Button>
        </div>
      </div>
    </div>,
    document.body
  )
}
