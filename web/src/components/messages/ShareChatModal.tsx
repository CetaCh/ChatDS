import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toPng } from 'html-to-image'
import { showToast } from '../base/toastState.js'
import { pushBack } from '../../app/backStack.js'
import { useChatStore } from '../../services/chat/store.js'
import { getVisibleMessages } from '../../services/chat/branches.js'
import { useCharacters, useMyPersona } from '../../services/roleplay/store.js'
import { getSessionRole } from '../../services/roleplay/session.js'
import { parseTurboResponse } from '../../services/turbo.js'
import { LOGO_DATA_URL } from '../../assets/logoBase64.js'
import styles from './ShareChatModal.module.css'

/**
 * 分享聊天记录：复用真实的消息组件（UserMessage / AssistantMessage）在离屏容器里渲染全部可见消息，
 * 再用 html-to-image 截成图片，保证样式和聊天界面一致。
 */
export const ShareChatModal = ({
  sessionId,
  onClose,
}: {
  sessionId: string
  onClose: () => void
}) => {
  const session = useChatStore((s) => s.sessionCache[sessionId])
  const me = useMyPersona((st) => st.me)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(true)
  const shotRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => pushBack(() => onCloseRef.current()), [])

  const shotItems = useMemo(() => {
    if (!session) {
      return []
    }
    const meta = getSessionRole(sessionId)
    const chars = useCharacters.getState().list
    const visible = getVisibleMessages(session)
    const out: { role: 'user' | 'assistant'; text: string; avatar?: string; name?: string }[] = []
    for (const m of visible) {
      if (m.role === 'assistant') {
        const raw = m.blocks
          .filter((b) => b.type === 'text')
          .map((b) => (b.type === 'text' ? b.text : ''))
          .join('')
        const text = parseTurboResponse(raw).cleanText.trim()
        if (!text) {
          continue
        }
        const id =
          (m as { speakerId?: string }).speakerId ??
          (meta?.kind === 'char' ? meta.characterId : undefined)
        const c = id ? chars.find((x) => x.id === id) : undefined
        out.push({ role: 'assistant', text, avatar: c?.avatar, name: c?.name })
      } else {
        out.push({ role: 'user', text: m.content, avatar: me.avatar || undefined, name: me.name || '我' })
      }
    }
    return out
  }, [session, sessionId, me])

  useEffect(() => {
    let alive = true
    setBusy(true)
    const node = shotRef.current
    if (!node) {
      return
    }
    // 等真实消息组件渲染并加载图片（头像）后再截图
    const timer = setTimeout(() => {
      toPng(node, {
        pixelRatio: 2,
        backgroundColor: '#f5f5f5',
        cacheBust: true,
        filter: (el) => {
          // 操作按钮、分支切换、等待动画等不进分享图
          const cls = String(el.className || '')
          if (cls.includes('actions') || cls.includes('bottom') || cls.includes('waiting')) {
            return false
          }
          return true
        },
      })
        .then((dataUrl) => {
          if (!alive) {
            return
          }
          setUrl(dataUrl)
          setBusy(false)
        })
        .catch((e) => {
          if (!alive) {
            return
          }
          setBusy(false)
          showToast('生成分享图失败：' + (e instanceof Error ? e.message : String(e)))
        })
    }, 120)
    return () => {
      alive = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shotItems.length, sessionId])

  const download = () => {
    if (!url) {
      return
    }
    const a = document.createElement('a')
    a.href = url
    a.download = `ChatDS-${Date.now()}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    showToast('已保存分享图')
  }

  const share = async () => {
    if (!url) {
      return
    }
    try {
      const res = await fetch(url)
      const blob = await res.blob()
      const file = new File([blob], `ChatDS-${Date.now()}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'ChatDS 聊天记录' })
        return
      }
    } catch {
      /* 降级为下载 */
    }
    download()
  }

  return createPortal(
    <>
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
          <div className={styles.head}>
            <span className={styles.title}>分享聊天记录</span>
            <button type="button" className={styles.close} onClick={onClose}>
              ×
            </button>
          </div>
          <div className={styles.preview}>
            {busy ? (
              <div className={styles.loading}>正在生成分享图…</div>
            ) : (
              <img className={styles.image} src={url} alt="" />
            )}
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.btnGhost} onClick={download} disabled={!url}>
              保存图片
            </button>
            <button type="button" className={styles.btnPrimary} onClick={share} disabled={!url}>
              分享
            </button>
          </div>
        </div>
      </div>

      {/* 离屏渲染区：仿 chat-demo 样式排版（头像在消息左侧同一行），被截图的就是它 */}
      <div className={styles.shotWrap} aria-hidden="true">
        <div ref={shotRef} className={styles.shot}>
          <div className={styles.shotHead}>
            <img className={styles.shotLogo} src={LOGO_DATA_URL} alt="" />
            <span className={styles.shotBrand}>ChatDS</span>
          </div>
          <div className={styles.shotBody} data-shot-messages={sessionId}>
            {shotItems.map((it, i) => (
              <div key={i} className={styles.shotRow}>
                <span className={styles.shotAvatar}>
                  {it.avatar ? (
                    <img src={it.avatar} alt="" />
                  ) : (
                    (it.name || '？').slice(0, 1)
                  )}
                </span>
                <div className={styles.shotBubble}>{it.text}</div>
              </div>
            ))}
          </div>
          <div className={styles.shotFoot}>
            <div>ChatDS生成分享图-cetach.github.io/ChatDS</div>
            <div>内容由AI生成，请仔细辨别</div>
          </div>
        </div>
      </div>
    </>,
    document.body
  )
}
