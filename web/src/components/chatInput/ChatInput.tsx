import clsx from 'clsx'
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  IconGlobeLanguageOutline14,
  IconPaperclipOutline16,
  IconSendOutline16,
  IconStopFill16,
  IconThinkOutline14,
  IconMicOutline16,
  IconKeyboardOutline16,
  IconPlusOutline16,
  IconCameraOutline20,
  IconGalleryOutline20,
  IconFileOutline20,
} from '../base/icons.js'
import { setSearch, setThinking, useSettings } from '../../services/settings.js'
import { useIsMobile } from '../../app/viewport.js'
import { sendMessage, sendVoiceMessage, stopReply, useChatStore } from '../../services/chat/store.js'
import {
  addDraftFiles,
  EMPTY_DRAFT,
  getDraft,
  prepareDraftMessage,
  removeDraftAttachment,
  retryDraftAttachment,
  setDraftText,
  useDrafts,
} from '../../services/chat/drafts.js'
import { stopReadAloud } from '../../services/speech/readAloud.js'
import { IconButton } from '../base/IconButton.js'
import { Tooltip } from '../base/Tooltip.js'
import { ensureApiKey } from '../settings/settingsDialogState.js'
import { DragMask, useFileDrop } from './DragMask.js'
import { showToast } from '../base/toastState.js'
import { ACCEPT, useUploads } from '../../services/attachments.js'
import { DraftAttachments } from './DraftAttachments.js'
import { useVoiceInput } from './useVoiceInput.js'
import { VoiceButton } from './VoiceButton.js'
import { useProviders } from '../../services/providers/index.js'
import { Spectrum } from './Spectrum.js'
import { HoldToTalk } from './HoldToTalk.js'
import { useTranslate } from '../../i18n/index.js'
import { showAppOnlyToast } from '../../services/webAppOnly.js'
import { isWebOnlyRuntime } from '../../services/webPlatform.js'
import styles from './ChatInput.module.css'

/** 输入框：自适应高度的文本框 + 文件 + 深度思考与智能搜索开关 + 语音输入 + 发送 / 停止 */
export const ChatInput = memo(function ChatInput({ sessionId }: { sessionId: string | null }) {
  // 切换目标时释放录音、转写和 DOM 状态；文字与附件由草稿服务保留。
  return <Input key={sessionId === null ? 'new' : `session:${sessionId}`} sessionId={sessionId} />
})

const Input = ({ sessionId }: { sessionId: string | null }) => {
  const t = useTranslate()
  const draft = useDrafts((state) => state.drafts.get(sessionId) ?? EMPTY_DRAFT)
  const { text, attachments } = draft
  const setText = (value: string) => setDraftText(sessionId, value)
  const draftReady = useUploads((state) => prepareDraftMessage(draft, state.tasks) !== null)
  const streaming = useChatStore(
    (state) => sessionId !== null && Object.hasOwn(state.streaming, sessionId)
  )
  const thinking = useSettings((state) => state.thinking)
  const importingHistory = useChatStore((state) => state.importingHistory)
  const isMobile = useIsMobile()
  const asrDisabled = useProviders((st) => st.asr.kind === 'disabled')
  const search = useSettings((state) => state.search)
  const weuiMode = useSettings((state) => state.glassEnabled)
  const enterToNewline = useSettings((state) => state.enterToNewline)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const togglesRef = useRef<HTMLDivElement>(null)
  const [holdMode, setHoldMode] = useState(false)
  const [holding, setHolding] = useState(false)
  const [attachMenu, setAttachMenu] = useState(false)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const holdModeRef = useRef(false)
  holdModeRef.current = holdMode
  // 默认使用文字输入；按住说话由用户手动切换

  // 附件菜单：点击外部或按 Esc 关闭
  useEffect(() => {
    if (!attachMenu) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAttachMenu(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      // 菜单自身、＋ 按钮、三个隐藏 input 都在 .wrapper 里；点在别处就收起
      if (!wrapperRef.current?.contains(target) && !attachMenuRef.current?.contains(target)) setAttachMenu(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [attachMenu])
  // 发送后收起菜单
  useEffect(() => {
    if (streaming) setAttachMenu(false)
  }, [streaming])
  const wrapperRef = useRef<HTMLDivElement>(null)
  const attachMenuRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const toggles = togglesRef.current
    if (!toggles) {
      return
    }

    const updateLabels = () => {
      toggles.classList.remove(styles.collapsedToggles)
      // 手机上始终显示文字；真正放不下才折叠。宽屏下容器够宽，同样保留文字。
      if (isMobile) return
      toggles.classList.toggle(styles.collapsedToggles, toggles.scrollWidth > toggles.clientWidth)
    }

    updateLabels()
    const observer = new ResizeObserver(updateLabels)
    observer.observe(toggles)
    return () => observer.disconnect()
  }, [t, isMobile])

  const acceptFiles = (files: File[]) => {
    if (files.length === 0 || useChatStore.getState().importingHistory || !ensureApiKey()) {
      return
    }
    const error = addDraftFiles(sessionId, files, useSettings.getState().apiKey ?? '')
    if (error) {
      showToast(error)
    }
  }
  const retryFile = useCallback(
    (id: string) => {
      if (!useChatStore.getState().importingHistory && ensureApiKey()) {
        retryDraftAttachment(sessionId, id, useSettings.getState().apiKey ?? '')
      }
    },
    [sessionId]
  )
  const removeFile = useCallback(
    (id: string) => {
      if (!useChatStore.getState().importingHistory) {
        removeDraftAttachment(sessionId, id)
      }
    },
    [sessionId]
  )
  const dragging = useFileDrop(acceptFiles)

  /** 转写结果插入到光标处，并把光标移到插入内容之后 */
  const voice = useVoiceInput((transcript) => {
    // 按住说话模式：直接发送语音消息（音频 + 转写文字），助手以文字回复
    if (holdModeRef.current) {
      return
    }
    const textarea = textareaRef.current
    const current = getDraft(sessionId).text
    const start = textarea?.selectionStart ?? current.length
    const end = textarea?.selectionEnd ?? current.length
    setText(current.slice(0, start) + transcript + current.slice(end))
    requestAnimationFrame(() => {
      textarea?.focus({ preventScroll: true })
      textarea?.setSelectionRange(start + transcript.length, start + transcript.length)
    })
  })

  // 欢迎页导入后会话 ID 不变，不能依赖卸载取消语音；订阅开始事件也覆盖快速完成的导入。
  const cancelVoice = voice.cancel
  useEffect(
    () =>
      useChatStore.subscribe((state, previous) => {
        if (state.importingHistory && !previous.importingHistory) {
          cancelVoice()
        }
      }),
    [cancelVoice]
  )

  // 移动端录音时用频谱替代输入框内容
  const recording = voice.status === 'recording'

  // 排队、上传中或上传失败的附件都留在输入框，全部上传成功后才能发送
  const canSend = !importingHistory && !streaming && voice.status === 'idle' && draftReady

  const send = () => {
    if (
      useChatStore.getState().importingHistory ||
      voice.status !== 'idle' ||
      !prepareDraftMessage(getDraft(sessionId), useUploads.getState().tasks)
    ) {
      return
    }
    // 文本与上传完成态由提交动作读取最新快照，不使用上一次渲染的草稿。
    if (!ensureApiKey() || !sendMessage(sessionId)) {
      return
    }
    stopReadAloud()
    if (isMobile) {
      // 发送后收起键盘：设置可关闭（默认开）
      if (useSettings.getState().blurOnSend) textareaRef.current?.blur()
    } else {
      textareaRef.current?.focus()
    }
  }

  return (
    <>
    <div
      ref={wrapperRef}
      className={clsx(styles.wrapper, sessionId === null ? styles.home : styles.session, holding && styles.holding)}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          textareaRef.current?.focus({ preventScroll: true })
        }
      }}
    >
      <DraftAttachments items={attachments} onRetry={retryFile} onRemove={removeFile} />
      {isMobile && holdMode ? (
        <div className={styles.textareaWrapper}>
          {isWebOnlyRuntime() ? (
            <div className={styles.holdShell} onClick={() => showAppOnlyToast()}>
              {t('voiceHoldToTalk')}
            </div>
          ) : (
          <HoldToTalk
            disabled={asrDisabled || !voice.available || importingHistory}
            recording={recording}
            status={voice.status}
            getAnalyser={voice.getAnalyser}
            onStart={() => {
              if (ensureApiKey()) void voice.startHold()
            }}
            onActiveChange={setHolding}
            onEnd={() => {
              void (async () => {
                const result = await voice.endHold()
                if (result) {
                  void sendVoiceMessage(sessionId, result.audio, result.text, 0)
                }
              })()
            }}
            onCancel={() => voice.cancelHold()}
          />
          )}
        </div>
      ) : null}
      {weuiMode ? (
        <IconButton
          size="m"
          tone="primary"
          icon={<IconMicOutline16 />}
          tooltip={t('voiceHoldToTalk')}
          onClick={() => {
            if (isWebOnlyRuntime()) {
              showAppOnlyToast()
              return
            }
            setHoldMode(true)
          }}
        />
      ) : null}
      <div className={styles.textareaWrapper} style={isMobile && holdMode ? { display: 'none' } : undefined}>
        <textarea
          ref={textareaRef}
          className={clsx(styles.textarea, recording && isMobile && styles.textareaHidden)}
          placeholder={t('chatInputPlaceholderChat')}
          rows={2}
          enterKeyHint={enterToNewline ? 'enter' : 'send'}
          // 移动端不自动聚焦，避免一打开就弹出键盘
          autoFocus={!isMobile}
          disabled={importingHistory}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onMouseDown={(event) => {
            // 首次点击时手动聚焦，避免 Safari 把整个页面滚到输入框位置。
            // WebKit 完整版不能用 preventDefault（iOS 会因此不弹出键盘），交给浏览器原生聚焦。
            if (__WEB_ONLY__ && document.documentElement.getAttribute('data-web-entry') === 'webkitapp') {
              return
            }
            if (isMobile && event.button === 0 && document.activeElement !== event.currentTarget) {
              event.preventDefault()
              event.currentTarget.focus({ preventScroll: true })
            }
          }}
          onKeyDown={(event) => {
            // Enter / 输入法「发送」键发送；Shift+Enter 换行（移动端可长按回车唤出换行）
            // 组合输入中（拼音选词）不发送，避免输入法回车被误判
            const composing = event.nativeEvent.isComposing || (event as unknown as { keyCode?: number }).keyCode === 229
            if (event.key === 'Enter' && !composing) {
              const enterNewline = useSettings.getState().enterToNewline
              if (enterNewline) {
                // 回车换行模式：Shift+Enter 才发送
                if (event.shiftKey) {
                  event.preventDefault()
                  send()
                }
                return
              }
              if (!event.shiftKey) {
                event.preventDefault()
                send()
              }
            }
          }}
          onPaste={(event) => {
            if (isWebOnlyRuntime()) return
            const files = Array.from(event.clipboardData.files)
            if (files.length > 0) {
              event.preventDefault()
              acceptFiles(files)
            }
          }}
        />
        {recording && isMobile ? <Spectrum getAnalyser={voice.getAnalyser} /> : null}
        <div className={styles.mirror} aria-hidden>
          {`${text}\n`}
        </div>
      </div>
      <div className={styles.functionRow}>
        {/* 深度思考 / 智能搜索开关（仿V模式收进 ＋ 菜单） */}
        {!weuiMode ? (
        <div ref={togglesRef} className={styles.toggles}>
          <Tooltip content={t('deactivatedThinkTooltip')}>
            <button
              type="button"
              className={clsx(styles.toggle, thinking && styles.selected)}
              aria-label={t('thinkingSwitch')}
              aria-pressed={thinking}
              onClick={() => setThinking(!thinking)}
            >
              <IconThinkOutline14 />
              <span className={styles.toggleLabel}>{t('thinkingSwitch')}</span>
            </button>
          </Tooltip>
          <Tooltip content={t('deactivatedSearchTooltip')}>
            <button
              type="button"
              className={clsx(styles.toggle, search && styles.selected)}
              aria-label={t('search')}
              aria-pressed={search}
              onClick={() => setSearch(!search)}
            >
              <IconGlobeLanguageOutline14 />
              <span className={styles.toggleLabel}>{t('search')}</span>
            </button>
          </Tooltip>
        </div>
        ) : null}
        <div className={styles.right}>
          {isMobile && !holdMode && !asrDisabled && !weuiMode ? (
            <IconButton
              size="m"
              tone="primary"
              icon={<IconMicOutline16 />}
              tooltip={t('voiceHoldToTalk')}
              onClick={() => {
                if (isWebOnlyRuntime()) {
                  showAppOnlyToast()
                  return
                }
                setHoldMode(true)
              }}
            />
          ) : null}
          {isMobile || asrDisabled ? null : (
            <VoiceButton
              status={voice.status}
              disabled={isWebOnlyRuntime() ? false : !voice.available}
              seconds={voice.seconds}
              onClick={() => {
                if (isWebOnlyRuntime()) {
                  showAppOnlyToast()
                  return
                }
                if (
                  voice.status !== 'idle' ||
                  (!useChatStore.getState().importingHistory && ensureApiKey())
                ) {
                  void voice.toggle()
                }
              }}
            />
          )}
          <IconButton
            size="m"
            tone="primary"
            className={clsx(attachMenu && styles.plusOpen)}
            icon={<IconPlusOutline16 />}
            tooltip={t('uploadFile')}
            aria-expanded={attachMenu}
            disabled={importingHistory}
            onClick={() => {
              if (isWebOnlyRuntime()) {
                showAppOnlyToast()
                return
              }
              if (ensureApiKey()) setAttachMenu((v) => !v)
            }}
          />
          {isMobile && holdMode ? (
            <IconButton
              size="m"
              tone="primary"
              icon={<IconKeyboardOutline16 />}
              tooltip={t('voiceSwitchKeyboard')}
              onClick={() => setHoldMode(false)}
            />
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            accept={ACCEPT}
            onChange={(event) => {
              acceptFiles(Array.from(event.target.files ?? []))
              event.target.value = ''
              setAttachMenu(false)
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            hidden
            accept="image/*"
            capture="environment"
            onChange={(event) => {
              acceptFiles(Array.from(event.target.files ?? []))
              event.target.value = ''
              setAttachMenu(false)
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            hidden
            multiple
            accept="image/*"
            onChange={(event) => {
              acceptFiles(Array.from(event.target.files ?? []))
              event.target.value = ''
              setAttachMenu(false)
            }}
          />

          {!holdMode && (streaming && sessionId ? (
            <button
              type="button"
              className={styles.sendButton}
              aria-label={t('chatInputStopButtonTooltip')}
              onClick={() => {
                stopReadAloud()
                stopReply(sessionId)
              }}
            >
              <IconStopFill16 />
            </button>
          ) : (
            <button
              type="button"
              className={clsx(styles.sendButton, !canSend && styles.disabled)}
              aria-label={t('send')}
              aria-disabled={!canSend}
              onClick={send}
            >
              <IconSendOutline16 />
            </button>
          ))}
        </div>
      </div>
      {dragging ? <DragMask /> : null}
    </div>
    {attachMenu ? (
      <div ref={attachMenuRef} className={clsx(styles.attachMenu, weuiMode && styles.attachMenuWeui)}>
        {weuiMode ? (
          <>
            <button
              type="button"
              className={clsx(styles.attachItem, thinking && styles.attachItemOn)}
              onClick={() => setThinking(!thinking)}
            >
              <IconThinkOutline14 />
              <span>{t('thinkingSwitch')}</span>
            </button>
            <button
              type="button"
              className={clsx(styles.attachItem, search && styles.attachItemOn)}
              onClick={() => setSearch(!search)}
            >
              <IconGlobeLanguageOutline14 />
              <span>{t('search')}</span>
            </button>
          </>
        ) : null}
        <button type="button" className={styles.attachItem} onClick={() => cameraInputRef.current?.click()}>
          <IconCameraOutline20 />
          <span>{t('attachCamera')}</span>
        </button>
        <button type="button" className={styles.attachItem} onClick={() => galleryInputRef.current?.click()}>
          <IconGalleryOutline20 />
          <span>{t('attachGallery')}</span>
        </button>
        <button type="button" className={styles.attachItem} onClick={() => fileInputRef.current?.click()}>
          <IconFileOutline20 />
          <span>{t('attachFile')}</span>
        </button>
      </div>
    ) : null}
  </>
  )
}
