import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso'
import {
  buildMessageVersions,
  getVisibleMessages,
  type MessageVersions,
} from '../../services/chat/branches.js'
import { selectMessageVersion } from '../../services/chat/store.js'
import type { Session } from '../../services/chat/types.js'
import { closeSearchPanel } from '../search/searchPanelState.js'
import { useSessionSearch } from '../../services/chat/sessionSearch.js'
import { clearBookmarkJump, useBookmarkJump } from '../../services/chat/bookmarkJump.js'
import { AssistantMessage } from './AssistantMessage.js'
import { ScrollToBottomContext } from './scrollContext.js'
import { UserMessage } from './UserMessage.js'
import type { Message } from '../../services/chat/types.js'
import styles from './MessageList.module.css'

/**
 * 会话共用可重试的附件上传失败入口，覆盖当前提问与历史消息中的附件。
 * 点击后按失败的回答重新补传附件并请求。
 */
const getUploadRetryId = (messages: Message[], streaming: boolean) => {
  const last = messages.at(-1)
  return !streaming &&
    last?.role === 'assistant' &&
    last.status === 'error' &&
    last.error?.kind === 'upload' &&
    last.error.retryable
    ? last.id
    : null
}

const EMPTY_VERSIONS: MessageVersions = { ids: [], index: -1 }
/** 视口上下各多挂载这么多像素的消息，滚回来时即时可用。 */
const VIRTUAL_BUFFER = 600

export const MessageList = ({
  session,
  streaming,
  footer,
}: {
  session: Session
  streaming: boolean
  footer: React.ReactNode
}) => {
  const virtuosoRef = useRef<VirtuosoHandle>(null)
  const stickyRef = useRef(true)
  // 键盘打开时（视口变矮）禁止自动跟随到底，避免用户往上翻又被弹回底部
  const [keyboardOpen, setKeyboardOpen] = useState(
    () => document.documentElement.hasAttribute('data-keyboard-open')
  )
  useEffect(() => {
    const root = document.documentElement
    const obs = new MutationObserver(() => setKeyboardOpen(root.hasAttribute('data-keyboard-open')))
    obs.observe(root, { attributes: true, attributeFilter: ['data-keyboard-open'] })
    return () => obs.disconnect()
  }, [])
  const restoreScrollRef = useRef<{ messageId: string; top: number } | null>(null)
  const messages = getVisibleMessages(session)
  const [previousVersions, setPreviousVersions] = useState(() =>
    buildMessageVersions(session, new Map())
  )
  const versions = useMemo(
    () => buildMessageVersions(session, previousVersions),
    [session, previousVersions]
  )
  if (versions !== previousVersions) {
    setPreviousVersions(versions)
  }
  const lastMessageId = messages.at(-1)?.id
  const lastIndex = messages.length - 1

  const scrollToBottom = useCallback(() => {
    // 键盘打开时视口变矮，自动回底部会打断用户翻看历史，故不跟随
    if (stickyRef.current && !document.documentElement.hasAttribute('data-keyboard-open')) {
      virtuosoRef.current?.scrollToIndex({ index: 'LAST', align: 'end' })
    }
  }, [])

  // 切换会话时回到底部；版本切换后把选择器留在原位置。
  useLayoutEffect(() => {
    stickyRef.current = true
    virtuosoRef.current?.scrollToIndex({ index: 'LAST', align: 'end' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id])

  // 版本切换后把选择器留在原位置，避免回答长短变化导致操作区跳出视口。
  useLayoutEffect(() => {
    const anchor = restoreScrollRef.current
    if (anchor) {
      restoreScrollRef.current = null
      const index = messages.findIndex((m) => m.id === anchor.messageId)
      if (index >= 0) {
        virtuosoRef.current?.scrollToIndex(index)
      }
      return
    }
    scrollToBottom()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessageId])

  useEffect(closeSearchPanel, [session.id, lastMessageId])

  // 会话内搜索（Ctrl+F 风格）：按关键词算出匹配消息，并滚动到当前匹配
  const searchOpen = useSessionSearch((st) => st.open)
  const searchQuery = useSessionSearch((st) => st.query)
  const searchCurrent = useSessionSearch((st) => st.current)
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!searchOpen || !q) return []
    const hit: string[] = []
    for (const m of messages) {
      const text =
        m.role === 'user'
          ? m.content
          : m.blocks
              .filter((b) => b.type === 'text')
              .map((b) => (b.type === 'text' ? b.text : ''))
              .join('')
      if (text.toLowerCase().includes(q)) hit.push(m.id)
    }
    return hit
  }, [messages, searchOpen, searchQuery])
  const searchKey = searchMatches.join(',')
  // 书签跳转：滚到指定消息后清空；会话还在加载时等 messages 就绪再跳
  const jumpMessageId = useBookmarkJump((st) => st.messageId)
  useEffect(() => {
    if (!jumpMessageId) return
    if (messages.length === 0) return
    const index = messages.findIndex((m) => m.id === jumpMessageId)
    if (index >= 0) {
      stickyRef.current = false
      requestAnimationFrame(() => {
        virtuosoRef.current?.scrollToIndex({ index, align: 'center' })
        clearBookmarkJump()
      })
    }
  }, [jumpMessageId, messages])
  useEffect(() => {
    if (!searchOpen) return
    useSessionSearch.setState({ matches: searchMatches, current: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpen, searchQuery, searchKey])
  useEffect(() => {
    if (!searchOpen || searchMatches.length === 0) return
    const id = searchMatches[searchCurrent % searchMatches.length]
    const index = messages.findIndex((m) => m.id === id)
    if (index >= 0) {
      stickyRef.current = false
      virtuosoRef.current?.scrollToIndex({ index, align: 'center' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpen, searchMatches, searchCurrent])

  const selectVersion = useCallback(
    (messageId: string, anchorTop: number) => {
      if (streaming) {
        return
      }
      restoreScrollRef.current = { messageId, top: anchorTop }
      stickyRef.current = false
      closeSearchPanel()
      selectMessageVersion(session.id, messageId)
    },
    [session.id, streaming]
  )

  const uploadRetryId = getUploadRetryId(messages, streaming)

  return (
    <ScrollToBottomContext.Provider value={scrollToBottom}>
      <div className={styles.container}>
        <Virtuoso
          ref={virtuosoRef}
          className={styles.list}
          data={messages}
          computeItemKey={(_index, message) => message.id}
          increaseViewportBy={{ top: VIRTUAL_BUFFER, bottom: VIRTUAL_BUFFER }}
          followOutput={(isAtBottom) => (isAtBottom && !keyboardOpen ? 'auto' : false)}
          atBottomStateChange={(atBottom) => {
            // 用户向上翻看历史时停止跟随；回到底部时恢复。
            if (atBottom) {
              stickyRef.current = true
            } else {
              stickyRef.current = false
            }
          }}
          atBottomThreshold={40}
          itemContent={(index, message) => (
            <div
              className={styles.column}
              data-turbo-session={session.id}
              data-message-id={message.id}
            >
              {message.role === 'user' ? (
                <UserMessage
                  sessionId={session.id}
                  message={message}
                  retryUploadId={uploadRetryId}
                  isFirst={index === 0}
                  isLast={index === lastIndex || index === lastIndex - 1}
                  busy={streaming}
                  versions={versions.get(message.id) ?? EMPTY_VERSIONS}
                  onSelectVersion={selectVersion}
                />
              ) : (
                <AssistantMessage
                  sessionId={session.id}
                  message={message}
                  isLast={index === lastIndex}
                  streaming={streaming && index === lastIndex}
                  busy={streaming}
                  versions={versions.get(message.id) ?? EMPTY_VERSIONS}
                  onSelectVersion={selectVersion}
                />
              )}
            </div>
          )}
          components={{
            // 底部留白：滚动内容末尾的空占位（24px，与原来的 column padding-bottom 一致）
            Footer: () => <div className={styles.column} style={{ height: 24 }} />,
          }}
        />
        {footer}
      </div>
    </ScrollToBottomContext.Provider>
  )
}
