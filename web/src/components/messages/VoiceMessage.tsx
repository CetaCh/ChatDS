import { useEffect, useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { loadFile } from '../../services/chat/db.js'
import styles from './VoiceMessage.module.css'

/** 用户语音消息：点击播放本地音频，下方显示语音转写文字 */
export const VoiceMessage = ({
  fileId,
  duration,
  transcript,
}: {
  fileId: string
  duration: number
  transcript: string
}) => {
  const t = useTranslate()
  const [url, setUrl] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null
    loadFile(fileId).then((blob) => {
      if (!cancelled && blob) {
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      }
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [fileId])

  const toggle = () => {
    if (!url) return
    if (!audioRef.current) {
      const audio = new Audio(url)
      audio.onended = () => setPlaying(false)
      audioRef.current = audio
    }
    if (playing) {
      audioRef.current.pause()
      setPlaying(false)
    } else {
      void audioRef.current.play()
      setPlaying(true)
    }
  }

  return (
    <div className={styles.voice}>
      <button
        type="button"
        className={styles.play}
        onClick={toggle}
        aria-label={playing ? t('ttsStop') : t('ttsPlay')}
        disabled={!url}
      >
        {playing ? (
          <span className={styles.stop} />
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M5 3.5v9l7-4.5-7-4.5Z" fill="currentColor" />
          </svg>
        )}
      </button>
      <div className={styles.wave} aria-hidden>
        {Array.from({ length: 24 }).map((_, i) => (
          <span key={i} className={styles.dot} style={{ height: `${6 + ((i * 7) % 12)}px` }} />
        ))}
      </div>
      <span className={styles.duration}>{duration > 0 ? `${duration}"` : ''}</span>
      <div className={styles.transcript}>{transcript}</div>
    </div>
  )
}
