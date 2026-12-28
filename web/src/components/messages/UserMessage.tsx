import { useTranslate } from '../../i18n/index.js'
import clsx from 'clsx'
import { memo, useLayoutEffect, useRef, useState } from 'react'
import { useIsMobile } from '../../app/viewport.js'
import { IconEditOutline16, IconBookmarkOutline16, IconBookmarkFill16 } from '../base/icons.js'
import { editMessage, retryUpload } from '../../services/chat/store.js'
import { stopReadAloud } from '../../services/speech/readAloud.js'
import type { UserMessage as UserMessageType } from '../../services/chat/types.js'
import { Button } from '../base/Button.js'
import { IconButton } from '../base/IconButton.js'
import { ensureApiKey } from '../settings/settingsDialogState.js'
import {
  BranchSwitcher,
  type MessageVersions,
  type SelectMessageVersion,
} from './BranchSwitcher.js'
import { MessageFile } from './MessageFile.js'
import { VoiceMessage } from './VoiceMessage.js'
import { CopyButton } from './CopyButton.js'
import { toggleBookmark, useBookmarks } from '../../services/chat/bookmarks.js'
import { useSessionSearch } from '../../services/chat/sessionSearch.js'
import { highlightText } from '../markdown/searchHighlight.js'
import styles from './UserMessage.module.css'
import { useMyPersona } from '../../services/roleplay/store.js'
import { getSessionRole } from '../../services/roleplay/session.js'

export const UserMessage = memo(function UserMessage({
  sessionId,
  message,
  retryUploadId,
  isFirst,
  isLast,
  busy,
  versions,
  onSelectVersion,
}: {
  sessionId: string
  message: UserMessageType
  /** 回答因补传附件失败可重试时为该回答 id */
  retryUploadId: string | null
  isFirst: boolean
  isLast: boolean
  busy: boolean
  versions: MessageVersions
  onSelectVersion: SelectMessageVersion
}) {
  // 只有角色对话才显示头像与名字，普通对话保持原样
  const me = useMyPersona((st) => st.me)
  const roleMeta = getSessionRole(sessionId)
  const isRoleChat = Boolean(roleMeta)
  // 群组才显示名字，单角色对话不显示
  const isGroupChat = roleMeta?.kind === 'group'

  const t = useTranslate()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.content)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isMobile = useIsMobile()
  const bookmarked = useBookmarks((st) => (st.bySession[sessionId] ?? []).includes(message.id))
  const searchOpen = useSessionSearch((st) => st.open)
  const searchQuery = useSessionSearch((st) => st.query)
  const hl = searchOpen ? searchQuery : ''
  const canSend = !busy && (draft.trim() !== '' || message.files.length > 0)

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (editing && textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 202)}px`
    }
  }, [editing, draft])

  const sendEdit = () => {
    if (canSend && ensureApiKey() && editMessage(sessionId, message.id, draft.trim())) {
      stopReadAloud()
      setEditing(false)
    }
  }

  return (
    <div className={clsx(styles.container, isFirst && styles.isFirst)} data-msg="user">
      {isRoleChat ? (
        <div className={styles.mlAvatarCol} data-ml-avatar="user">
          {me.avatar ? (
            <img className={styles.mlAvatar} src={me.avatar} alt="" />
          ) : (
            <span className={styles.mlAvatarFallback}>{(me.name || '我').slice(0, 1)}</span>
          )}
        </div>
      ) : null}
      <div className={styles.mlBody}>
        {isRoleChat && isGroupChat ? (
          <div className={styles.mlName}>{me.name || '我'}</div>
        ) : null}
      {message.files.length > 0 ? (
        <div
          className={clsx(
            styles.files,
            message.files.some((file) => !file.isImage) && styles.filesWithDocuments
          )}
        >
          {message.files.map((file) => (
            <MessageFile
              key={file.id}
              file={file}
              onRetry={retryUploadId ? () => retryUpload(sessionId, retryUploadId) : null}
            />
          ))}
        </div>
      ) : null}
      {editing ? (
        <div className={styles.editor}>
          <textarea
            ref={textareaRef}
            className={styles.textarea}
            aria-label={t('editMessage')}
            autoFocus
            rows={1}
            value={draft}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) {
                return
              }
              if (event.key === 'Escape') {
                setEditing(false)
              } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !isMobile) {
                event.preventDefault()
                sendEdit()
              }
            }}
          />
          <div className={styles.editorActions}>
            <Button size="s" variant="outlined" onClick={() => setEditing(false)}>
              {t('cancel')}
            </Button>
            <Button size="s" disabled={!canSend} onClick={sendEdit}>
              {t('send')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {message.voice ? (
            <VoiceMessage fileId={message.voice.fileId} duration={message.voice.duration} transcript={message.content} />
          ) : message.content ? (
            <div className={styles.bubble}>{hl ? highlightText(message.content, hl) : message.content}</div>
          ) : null}
          <div className={styles.bottom}>
            <div className={clsx(styles.actions, isLast && styles.alwaysShow)}>
              {message.content ? <CopyButton text={message.content} /> : null}
              <IconButton
                icon={bookmarked ? <IconBookmarkFill16 /> : <IconBookmarkOutline16 />}
                tooltip={bookmarked ? t('bookmarkRemove') : t('bookmarkAdd')}
                tooltipPlacement="bottom"
                onClick={() => toggleBookmark(sessionId, message.id)}
              />
              <IconButton
                icon={<IconEditOutline16 />}
                tooltip={t('editMessage')}
                tooltipPlacement="bottom"
                disabled={busy}
                onClick={() => {
                  setDraft(message.content)
                  setEditing(true)
                }}
              />
            </div>
            <BranchSwitcher versions={versions} disabled={busy} onSelect={onSelectVersion} />
          </div>
        </>
      )}
      </div>
    </div>
  )
})
