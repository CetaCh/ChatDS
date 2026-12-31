import { useTranslate } from '../../i18n/index.js'
import clsx from 'clsx'
import { memo, useState } from 'react'
import { IconRefreshOutline16, IconWarningOutline16, IconShareOutline16, IconBookmarkOutline16, IconBookmarkFill16, IconEditOutline16 } from '../base/icons.js'
import { describeReply } from '../../services/chat/describe.js'
import { canContinueReply } from '../../services/chat/reply.js'
import { continueReply, editAssistantMessage, regenerateReply, useChatStore } from '../../services/chat/store.js'
import { stopReadAloud } from '../../services/speech/readAloud.js'
import type { AssistantMessage as AssistantMessageType } from '../../services/chat/types.js'
import { openSettings } from '../settings/settingsDialogState.js'
import { IconButton } from '../base/IconButton.js'
import { Button } from '../base/Button.js'
import { Markdown } from '../markdown/Markdown.js'
import { SiteThumbnails } from '../search/SiteLogo.js'
import { toggleSearchPanel, useSearchPanel } from '../search/searchPanelState.js'
import { ReadAloudButton } from './ReadAloudButton.js'
import { useProviders } from '../../services/providers/index.js'
import { CopyButton } from './CopyButton.js'
import { toggleBookmark, useBookmarks } from '../../services/chat/bookmarks.js'
import { ShareChatModal } from './ShareChatModal.js'
import { ReplyArea } from './ReplyArea.js'
import { useReplyView } from './useReplyView.js'
import { parseTurboResponse, type TurboFeatureId } from '../../services/turbo.js'
import { useSettings } from '../../services/settings.js'
import {
  BranchSwitcher,
  type MessageVersions,
  type SelectMessageVersion,
} from './BranchSwitcher.js'
import styles from './AssistantMessage.module.css'
import { useCharacters } from '../../services/roleplay/store.js'
import { getSessionRole } from '../../services/roleplay/session.js'

/**
 * 找出这条回复的发言角色：群组里带 speakerId，单角色会话固定为那个角色。
 * 普通对话返回 null，不显示头像。
 */
const speakerOf = (
  sessionId: string,
  message: { speakerId?: string }
): { name: string; avatar: string } | null => {
  const meta = getSessionRole(sessionId)
  if (!meta) return null
  const chars = useCharacters.getState().list
  const id = message.speakerId ?? (meta.kind === 'char' ? meta.characterId : undefined)
  if (!id) return null
  const c = chars.find((x) => x.id === id)
  return c ? { name: c.name, avatar: c.avatar } : null
}

const TOP_UP_URL = 'https://platform.deepseek.com/top_up'

export const AssistantMessage = memo(function AssistantMessage({
  sessionId,
  message,
  isLast,
  streaming,
  busy,
  versions,
  onSelectVersion,
}: {
  sessionId: string
  message: AssistantMessageType
  isLast: boolean
  streaming: boolean
  busy: boolean
  versions: MessageVersions
  onSelectVersion: SelectMessageVersion
}) {
  const t = useTranslate()
  const view = useReplyView(message, streaming)
  const bookmarked = useBookmarks((st) => (st.bySession[sessionId] ?? []).includes(message.id))
  const panelEntry = useSearchPanel((state) => state.entry)
  const notice = streaming ? null : describeReply(message)
  // 安全拒绝：已下发的思考与正文按协议丢弃，只显示模板答复。
  const refused = message.stopReason === 'refusal'
  const answer = refused ? null : view.answer
  const responseText = [answer?.text, notice?.presentation === 'response' ? notice.text : null]
    .filter(Boolean)
    .join('\n\n')
  const copyText = responseText || notice?.text
  const waiting = streaming && view.steps.length === 0 && !view.answer && !message.thinking
  // ChatDS Turbo：只把正文里的 ///chatds_ai_turbo:.../// 指令块隐藏并展开文本；
  // 界面效果（弹窗、toast、CSS 等）统一由步数循环执行并记录，渲染层不再执行，
  // 避免每次进入会话/组件重挂载时重复弹窗和 toast。
  const session = useChatStore((state) => state.sessionCache[sessionId])
  const globalTurbo = useSettings((state) => state.turbo)
  const turboOn = session?.turbo ?? globalTurbo
  const turboDisabled = useSettings((state) => state.turboDisabled) as TurboFeatureId[]
  const turboParsed = answer && turboOn ? parseTurboResponse(answer.markdown, turboDisabled) : null
  const turboText = turboParsed?.cleanText ?? answer?.markdown ?? ''
  const summaryEntry = `${message.id}-summary`
  // 订阅角色列表：角色卡改名/换头像后，已存在的对话立即跟着更新
  const charList = useCharacters((st) => st.list)
  const speakMeta = getSessionRole(sessionId)
  const speakChar = speakMeta
    ? charList.find((c) => c.id === (message.speakerId ?? (speakMeta.kind === 'char' ? speakMeta.characterId : '')))
    : undefined
  const speaker = speakChar ? { name: speakChar.name, avatar: speakChar.avatar } : speakerOf(sessionId, message)
  const [shareOpen, setShareOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const canEdit = !streaming && !busy && !refused && !!answer?.text
  // 只有群组对话才显示名字，单角色对话只显示头像
  const isGroupChat = getSessionRole(sessionId)?.kind === 'group'
  return (
    <div className={styles.message} data-msg="assistant">
      {speaker ? (
        <div className={styles.speaker}>
          {speaker.avatar ? (
            <img className={styles.speakerAvatar} src={speaker.avatar} alt="" />
          ) : (
            <span className={styles.speakerFallback}>{speaker.name.slice(0, 1)}</span>
          )}
          {isGroupChat ? <span className={styles.speakerName}>{speaker.name}</span> : null}
        </div>
      ) : null}
      {(() => {
        const weui = useSettings.getState().glassEnabled
        if (weui) {
          // 仿V模式：思考（小灰字）+ 正文都在同一个气泡里
          return (
            <div className={clsx('ds-assistant-message-main-content', streaming && 'ds-streaming-text')}>
              {refused ? null : (
                <ReplyArea
                  message={message}
                  view={view}
                  streaming={streaming}
                  hasResponse={!!responseText}
                  weuiInline
                />
              )}
              {answer ? (
                <Markdown
                  content={turboOn ? turboText : answer.markdown}
                  loading={streaming}
                  cacheKey={message.id}
                  disableLink={false}
                  sources={view.sources}
                />
              ) : null}
            </div>
          )
        }
        return (
          <>
            {refused ? null : (
              <ReplyArea
                message={message}
                view={view}
                streaming={streaming}
                hasResponse={!!responseText}
              />
            )}
            {answer ? (
              <div
                className={clsx(
                  'ds-assistant-message-main-content',
                  streaming && 'ds-streaming-text'
                )}
              >
                {editing ? (
                  <div className={styles.msgEditor}>
                    <textarea
                      className={styles.msgEditorTextarea}
                      value={draft}
                      rows={Math.min(12, Math.max(3, draft.split('\n').length))}
                      autoFocus
                      onChange={(e) => setDraft(e.target.value)}
                      aria-label={t('editMessage')}
                    />
                    <div className={styles.msgEditorActions}>
                      <Button variant="outlined" size="s" onClick={() => setEditing(false)}>
                        {t('cancel')}
                      </Button>
                      <Button
                        variant="primary"
                        size="s"
                        onClick={() => {
                          if (editAssistantMessage(sessionId, message.id, draft)) setEditing(false)
                        }}
                      >
                        {t('save')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Markdown
                    content={turboOn ? turboText : answer.markdown}
                    loading={streaming}
                    cacheKey={message.id}
                    disableLink={false}
                    sources={view.sources}
                  />
                )}
              </div>
            ) : null}
          </>
        )
      })()}
      {waiting ? (
        <div className={styles.waiting}>
          {[0, 1, 2].map((index) => (
            <span key={index} className={styles.waitingDot} />
          ))}
        </div>
      ) : null}
      {notice?.presentation === 'response' ? (
        <Markdown
          className="ds-assistant-message-main-content"
          content={notice.text}
          loading={false}
          cacheKey={`${message.id}-template`}
          disableLink={false}
        />
      ) : notice ? (
        <div className={styles.notice}>
          <IconWarningOutline16 />
          <span>
            {notice.text}
            {notice.action === 'apiKey' ? (
              <>
                {' '}
                <button
                  type="button"
                  className={styles.noticeAction}
                  onClick={() => openSettings('general')}
                >
                  {t('changeApiKey')}
                </button>
              </>
            ) : null}
            {notice.action === 'topUp' ? (
              <>
                {' '}
                <a
                  className={styles.noticeAction}
                  href={TOP_UP_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('topUp')}
                </a>
              </>
            ) : null}
          </span>
        </div>
      ) : null}
      {!streaming && !refused && view.searchResults.length > 0 ? (
        <div
          className={clsx(styles.summary, panelEntry === summaryEntry && styles.summaryActive)}
          onClick={() => toggleSearchPanel(summaryEntry, view.searchResults)}
        >
          <SiteThumbnails sources={view.searchResults} />
          <span>
            {t(
              view.searchResults.length === 1 ? 'messageSearchSummary' : 'messageSearchSummaries',
              { count: view.searchResults.length }
            )}
          </span>
        </div>
      ) : null}
      {streaming ? null : (
        <div className={styles.bottom}>
          <BranchSwitcher versions={versions} disabled={busy} onSelect={onSelectVersion} />
          <div className={clsx(styles.actions, isLast && styles.alwaysShow)}>
            {copyText ? <CopyButton text={copyText} /> : null}
            <IconButton
              icon={bookmarked ? <IconBookmarkFill16 /> : <IconBookmarkOutline16 />}
              tooltip={bookmarked ? t('bookmarkRemove') : t('bookmarkAdd')}
              tooltipPlacement="bottom"
              onClick={() => toggleBookmark(sessionId, message.id)}
            />
            <IconButton
              icon={<IconShareOutline16 />}
              tooltip={t('shareChat')}
              tooltipPlacement="bottom"
              onClick={() => setShareOpen(true)}
            />
            {responseText && !refused ? (
              <TtsGate messageId={message.id} text={responseText} />
            ) : null}
            {canEdit ? (
              <IconButton
                icon={<IconEditOutline16 />}
                tooltip={t('editMessage')}
                tooltipPlacement="bottom"
                onClick={() => {
                  setDraft(answer?.text ?? '')
                  setEditing(true)
                }}
              />
            ) : null}
            <IconButton
              icon={<IconRefreshOutline16 />}
              tooltip={t('regenerate')}
              tooltipPlacement="bottom"
              disabled={busy || refused}
              onClick={() => {
                stopReadAloud()
                regenerateReply(sessionId, message.id)
              }}
            />
          </div>
          {isLast && canContinueReply(message) ? (
            <Button
              variant="outlined"
              size="s"
              className={styles.continueButton}
              disabled={busy}
              onClick={() => {
                stopReadAloud()
                continueReply(sessionId, message.id)
              }}
            >
              {t('continueGenerating')}
            </Button>
          ) : null}
        </div>
      )}
      {shareOpen ? (
        <ShareChatModal sessionId={sessionId} onClose={() => setShareOpen(false)} />
      ) : null}
    </div>
  )
})

/** 语音合成被禁用时不渲染朗读按钮 */
const TtsGate = ({ messageId, text }: { messageId: string; text: string }) => {
  const disabled = useProviders((s) => s.tts.kind === 'disabled')
  if (disabled) return null
  return <ReadAloudButton messageId={messageId} text={text} />
}
