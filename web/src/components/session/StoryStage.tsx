import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import {
  useChatStore,
  setStoryBackground,
  addStorySprite,
  removeStorySprite,
  undoStory,
  sendMessage,
  setStoryEnabled,
} from '../../services/chat/store.js'
import { haptic } from '../../services/haptics.js'
import { setDraftText } from '../../services/chat/drafts.js'
import { pushBack } from '../../app/backStack.js'
import { parseTurboResponse } from '../../services/turbo.js'
import { roleContext } from '../../services/roleplay/session.js'
import styles from './StoryStage.module.css'

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result || ''))
    fr.onerror = () => reject(fr.error)
    fr.readAsDataURL(file)
  })

/**
 * 剧情模式：整页铺满的 Galgame / 原神式对话舞台。
 * 背景铺满、立绘居中、底部对话框 + 可点选项，顶部小工具条管理背景/立绘/回溯/退出。
 */
export const StoryStage = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslate()
  const session = useChatStore((s) => s.sessionCache[sessionId])
  const story = session?.story
  const [custom, setCustom] = useState('')
  const [editing, setEditing] = useState(false)
  const streaming = useChatStore((s) => Object.hasOwn(s.streaming, sessionId))
  const immersive = session?.immersive
  const bgRef = useRef<HTMLInputElement>(null)
  const spriteRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => pushBack(() => setStoryEnabled(sessionId, false)), [sessionId])

  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [story?.scene, story?.choices])

  if (!session?.storyEnabled || !story) {
    return null
  }
  const canUndo = story.history.length > 0
  const charName = roleContext(sessionId).members[0]?.name ?? ''

  // 没有 story 场景时，退回显示最后一条 AI 回复（去掉指令块），避免舞台空白
  const fallbackDialogue = useMemo(() => {
    const msgs = session.messages ?? []
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i]
      if (m.role !== 'assistant') {
        continue
      }
      const raw = m.blocks
        .filter((b) => b.type === 'text')
        .map((b) => (b.type === 'text' ? b.text : ''))
        .join('')
      const cleaned = parseTurboResponse(raw).cleanText.trim()
      if (cleaned) {
        return cleaned
      }
    }
    return ''
  }, [session.messages])
  const dialogue = story.scene || fallbackDialogue

  const send = (text: string) => {
    const v = text.trim()
    // 正在生成时忽略点击，避免重复请求浪费 token
    if (!v || streaming) {
      return
    }
    haptic('click')
    setCustom('')
    setEditing(false)
    setDraftText(sessionId, v)
    sendMessage(sessionId)
  }

  return createPortal(
    <div className={styles.stage} data-story-stage>
      {story.background ? (
        <div className={styles.bg} style={{ backgroundImage: `url(${story.background})` }} aria-hidden="true" />
      ) : (
        <div className={styles.bgFallback} aria-hidden="true" />
      )}
      <div className={styles.scrim} aria-hidden="true" />

      <div className={styles.topBar}>
        <button type="button" className={styles.topBtn} onClick={() => setStoryEnabled(sessionId, false)}>
          {t('storyExit')}
        </button>
        <span className={styles.topSpacer} />
        <input
          ref={bgRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (f) {
              setStoryBackground(sessionId, await readAsDataUrl(f))
            }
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
            if (f) {
              addStorySprite(sessionId, f.name.replace(/\.[^.]+$/, ''), await readAsDataUrl(f))
            }
            e.target.value = ''
          }}
        />
        <button type="button" className={styles.topBtn} onClick={() => bgRef.current?.click()}>
          {t('storyBackground')}
        </button>
        <button type="button" className={styles.topBtn} onClick={() => spriteRef.current?.click()}>
          {t('storySprite')}
        </button>
        <button type="button" className={styles.topBtn} disabled={!canUndo} onClick={() => undoStory(sessionId)}>
          {t('storyUndo')}
        </button>
      </div>

      {immersive && immersive.fields.length > 0 ? (
        <div className={styles.immersive} data-story-immersive>
          {immersive.fields.map((f) => (
            <span key={f.label} className={styles.immersiveItem}>
              <span className={styles.immersiveLabel}>{f.label}</span>
              {f.label === '姓名' && f.value === '未设定' && charName ? charName : f.value}
            </span>
          ))}
        </div>
      ) : null}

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

      <div className={styles.bottom} ref={scrollRef}>
        {dialogue ? (
          <div className={styles.dialog}>
            <div className={styles.dialogText}>{dialogue}</div>
          </div>
        ) : null}
        {streaming ? (
          <div className={styles.thinking}>
            <span className={styles.thinkingDot} />
            <span className={styles.thinkingDot} />
            <span className={styles.thinkingDot} />
            <span className={styles.thinkingText}>正在生成…</span>
          </div>
        ) : null}
        {story.choices.length > 0 ? (
          <div className={streaming ? `${styles.choices} ${styles.choicesBusy}` : styles.choices}>
            {story.choices.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.source === 'ai' ? `${styles.choice} ${styles.choiceAi}` : styles.choice}
                disabled={streaming}
                onClick={() => send(c.text)}
              >
                {c.text}
              </button>
            ))}
          </div>
        ) : null}
        {editing ? (
          <div className={styles.custom}>
            <input
              className={styles.input}
              value={custom}
              autoFocus
              onChange={(e) => setCustom(e.target.value)}
              placeholder={t('storyAddChoice')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  send(custom)
                }
              }}
            />
            <button type="button" className={styles.customSend} onClick={() => send(custom)}>
              {t('storySendChoice')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.customToggle}
            disabled={streaming}
            onClick={() => setEditing(true)}
          >
            {t('storyAddChoice')}
          </button>
        )}
      </div>
    </div>,
    document.body
  )
}
