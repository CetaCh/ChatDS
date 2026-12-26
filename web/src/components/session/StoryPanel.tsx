import { useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  useChatStore,
  setStoryBackground,
  addStorySprite,
  removeStorySprite,
  setStoryChoices,
  undoStory,
  sendMessage,
} from '../../services/chat/store.js'
import { haptic } from '../../services/haptics.js'
import { setDraftText } from '../../services/chat/drafts.js'
import styles from './StoryPanel.module.css'

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result || ''))
    fr.onerror = () => reject(fr.error)
    fr.readAsDataURL(file)
  })

/** 剧情模式（Galgame 式交互）：背景/立绘上传持久化、AI 灵感选项、自定义回复、回溯 */
export const StoryPanel = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslate()
  const session = useChatStore((s) => s.sessionCache[sessionId])
  const story = session?.story
  const [custom, setCustom] = useState('')
  const bgRef = useRef<HTMLInputElement>(null)
  const spriteRef = useRef<HTMLInputElement>(null)
  if (!session?.storyEnabled || !story) {
    return null
  }
  const canUndo = story.history.length > 0
  const send = (text: string) => {
    const v = text.trim()
    if (!v) return
    haptic('click')
    setCustom('')
    setDraftText(sessionId, v)
    sendMessage(sessionId)
  }
  return (
    <div className={styles.panel} data-story-panel>
      {story.background ? (
        <div
          className={styles.bg}
          style={{ backgroundImage: `url(${story.background})` }}
          aria-hidden="true"
        />
      ) : null}
      <div className={styles.inner}>
        <div className={styles.head}>
          <span className={styles.title}>{t('storyTitle')}</span>
          <span className={styles.actions}>
            <input
              ref={bgRef}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) setStoryBackground(sessionId, await readAsDataUrl(f))
                e.target.value = ''
              }}
            />
            <input
              ref={spriteRef}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) addStorySprite(sessionId, f.name.replace(/\.[^.]+$/, ''), await readAsDataUrl(f))
                e.target.value = ''
              }}
            />
            <button type="button" className={styles.btn} onClick={() => bgRef.current?.click()}>
              {t('storyBackground')}
            </button>
            <button type="button" className={styles.btn} onClick={() => spriteRef.current?.click()}>
              {t('storySprite')}
            </button>
            <button type="button" className={styles.btn} disabled={!canUndo} onClick={() => undoStory(sessionId)}>
              {t('storyUndo')}
            </button>
          </span>
        </div>
        {story.sprites.length > 0 ? (
          <div className={styles.sprites}>
            {story.sprites.map((sp) => (
              <div key={sp.id} className={styles.sprite}>
                <img src={sp.dataUrl} alt={sp.name} />
                <button
                  type="button"
                  className={styles.spriteRemove}
                  onClick={() => removeStorySprite(sessionId, sp.id)}
                  aria-label={t('storyRemove')}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}
        {story.scene ? <div className={styles.scene}>{story.scene}</div> : null}
        {story.choices.length > 0 ? (
          <div className={styles.choices}>
            {story.choices.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.source === 'ai' ? `${styles.choice} ${styles.ai}` : styles.choice}
                onClick={() => send(c.text)}
              >
                {c.text}
              </button>
            ))}
          </div>
        ) : null}
        <div className={styles.custom}>
          <input
            className={styles.input}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder={t('storyAddChoice')}
            onKeyDown={(e) => {
              if (e.key === 'Enter') send(custom)
            }}
          />
          <button type="button" className={styles.btn} onClick={() => send(custom)}>
            {t('storySendChoice')}
          </button>
        </div>
      </div>
    </div>
  )
}
