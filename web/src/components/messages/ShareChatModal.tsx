import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toPng } from 'html-to-image'
import { showToast } from '../base/toastState.js'
import { pushBack } from '../../app/backStack.js'
import { useChatStore } from '../../services/chat/store.js'
import { buildMessageVersions, getVisibleMessages, type MessageVersions } from '../../services/chat/branches.js'
import { UserMessage } from './UserMessage.js'
import { AssistantMessage } from './AssistantMessage.js'
import { LOGO_DATA_URL } from '../../assets/logoBase64.js'
import styles from './ShareChatModal.module.css'

const EMPTY_VERSIONS: MessageVersions = { ids: [], index: -1 }

/**
 * 分享聊天记录：
 * - 消息直接用真实消息组件（UserMessage / AssistantMessage）渲染，样式与聊天页一致
 * - 渲染在一个离屏容器（复制页面主题容器）里，深色 / 浅色跟随当前页面
 * - 支持勾选要分享的消息，含「选到这里」按范围选择
 */
export const ShareChatModal = ({
  sessionId,
  onClose,
}: {
  sessionId: string
  onClose: () => void
}) => {
  const session = useChatStore((s) => s.sessionCache[sessionId])
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(true)
  const [picking, setPicking] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [anchorId, setAnchorId] = useState<string | null>(null)
  const [built, setBuilt] = useState(false)
  const shotRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => pushBack(() => onCloseRef.current()), [])

  const visible = useMemo(() => (session ? getVisibleMessages(session) : []), [session])
  const versions = useMemo(
    () => (session ? buildMessageVersions(session, new Map()) : new Map<string, MessageVersions>()),
    [session]
  )
  const shown = useMemo(() => visible.filter((m) => selected.has(m.id)), [visible, selected])

  // 首次打开默认全选
  useEffect(() => {
    if (!built && visible.length > 0) {
      setSelected(new Set(visible.map((m) => m.id)))
      setBuilt(true)
    }
  }, [visible, built])

  useEffect(() => {
    if (!built) {
      return
    }
    let alive = true
    setBusy(true)
    const node = shotRef.current
    if (!node) {
      return
    }
    const timer = setTimeout(() => {
      toPng(node, {
        pixelRatio: 2,
        cacheBust: false,
        filter: (el) => {
          const cls = String((el as HTMLElement).className || '')
          return !(cls.includes('actions') || cls.includes('bottom') || cls.includes('waiting'))
        },
      })
        .then((dataUrl) => {
          if (!alive) return
          setUrl(dataUrl)
          setBusy(false)
        })
        .catch((e) => {
          if (!alive) return
          setBusy(false)
          showToast('生成分享图失败：' + (e instanceof Error ? e.message : String(e)))
        })
    }, 80)
    return () => {
      alive = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [built, shown.map((m) => m.id).join(','), sessionId])

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const msgText = (m: (typeof visible)[number]): string =>
    m.role === 'assistant'
      ? m.blocks.filter((b) => b.type === 'text').map((b) => (b.type === 'text' ? b.text : '')).join('').slice(0, 40)
      : m.content.slice(0, 40)

  const fileName = () => `ChatDS-${Date.now()}.png`

  const download = () => {
    if (!url) return
    const name = fileName()
    const native = (window as unknown as { DSFC_NATIVE?: { saveFile?: (n: string, d: string) => void } })
      .DSFC_NATIVE
    // Android WebView 里 a[download] 不可用：交给原生保存到 下载/ChatDS
    if (native?.saveFile) {
      try {
        native.saveFile(name, url)
        showToast('已保存分享图')
        return
      } catch {
        /* 回退到浏览器下载 */
      }
    }
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    showToast('已保存分享图')
  }

  const share = async () => {
    if (!url) return
    const name = fileName()
    const native = (window as unknown as { DSFC_NATIVE?: { shareImage?: (n: string, d: string) => void } })
      .DSFC_NATIVE
    // Android WebView 没有 navigator.share(files)：走原生系统分享面板发 PNG
    if (native?.shareImage) {
      try {
        native.shareImage(name, url)
        return
      } catch {
        /* 回退 */
      }
    }
    try {
      const res = await fetch(url)
      const blob = await res.blob()
      const file = new File([blob], name, { type: 'image/png' })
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
            <button type="button" className={styles.close} onClick={onClose}>×</button>
          </div>

          {picking ? (
            <div className={styles.pickList}>
              <div className={styles.pickRows}>
                {visible.map((m, idx) => (
                  <div key={m.id} className={styles.pickRow}>
                    <label className={styles.pickCheck}>
                      <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggle(m.id)} />
                      <span className={styles.pickIdx}>{idx + 1}</span>
                      <span className={styles.pickText}>{msgText(m) || '（空）'}</span>
                    </label>
                    <button
                      type="button"
                      className={styles.pickHere}
                      onClick={() => {
                        if (!anchorId) {
                          setAnchorId(m.id)
                          return
                        }
                        const a = visible.findIndex((x) => x.id === anchorId)
                        const b = visible.findIndex((x) => x.id === m.id)
                        const lo = Math.min(a, b)
                        const hi = Math.max(a, b)
                        const next = new Set(selected)
                        for (let i = lo; i <= hi; i++) next.add(visible[i].id)
                        setSelected(next)
                        setAnchorId(null)
                      }}
                    >
                      {anchorId ? '选到这里' : '起点'}
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" className={styles.pickDone} onClick={() => setPicking(false)}>完成</button>
            </div>
          ) : (
            <>
              <div className={styles.rangeBar}>
                <span className={styles.rangeLabel}>已选 {selected.size}/{visible.length} 条</span>
                <button type="button" className={styles.rangeBtn} onClick={() => setPicking(true)}>选择</button>
              </div>
              <div className={styles.preview}>
                {busy ? (
                  <div className={styles.loading}>正在生成分享图…</div>
                ) : url ? (
                  <img className={styles.image} src={url} alt="" />
                ) : (
                  <div className={styles.loading}>请选择要分享的消息</div>
                )}
              </div>
            </>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.btnGhost} onClick={download} disabled={!url}>保存图片</button>
            <button type="button" className={styles.btnPrimary} onClick={share} disabled={!url}>分享</button>
          </div>
        </div>
      </div>

      {/* 离屏渲染容器：内容直接用真实消息组件，主题跟随当前页面（不在页面内显示） */}
      <div className={styles.shotWrap} aria-hidden="true">
        <div ref={shotRef} className={styles.shot} data-shot-theme={document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light'}>
          <div className={styles.shotHead}>
            <img className={styles.shotLogo} src={LOGO_DATA_URL} alt="" />
            <span className={styles.shotBrand}>ChatDS</span>
          </div>
          <div className={styles.shotBody}>
            {shown.map((m) => (
              <div key={m.id} className={styles.shotMsg}>
                {m.role === 'user' ? (
                  <UserMessage
                    sessionId={sessionId}
                    message={m}
                    retryUploadId={null}
                    isFirst={false}
                    isLast={false}
                    busy={false}
                    versions={versions.get(m.id) ?? EMPTY_VERSIONS}
                    onSelectVersion={() => {}}
                  />
                ) : (
                  <AssistantMessage
                    sessionId={sessionId}
                    message={m}
                    isLast={false}
                    streaming={false}
                    busy={false}
                    versions={versions.get(m.id) ?? EMPTY_VERSIONS}
                    onSelectVersion={() => {}}
                  />
                )}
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
