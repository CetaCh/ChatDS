import { create } from 'zustand'

/** 书签跳转：设置「待跳转的消息 id」，MessageList 滚到该消息后清空 */
type BookmarkJumpState = {
  messageId: string | null
}

export const useBookmarkJump = create<BookmarkJumpState>(() => ({
  messageId: null,
}))

export const jumpToBookmarkedMessage = (messageId: string) => {
  useBookmarkJump.setState({ messageId })
}

export const clearBookmarkJump = () => {
  useBookmarkJump.setState({ messageId: null })
}
