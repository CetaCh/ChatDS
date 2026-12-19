import { create } from 'zustand'

/** 新建对话的类型选择浮层 */
export const useNewChatPicker = create<{ open: boolean }>(() => ({ open: false }))
export const openNewChatPicker = () => useNewChatPicker.setState({ open: true })
export const closeNewChatPicker = () => useNewChatPicker.setState({ open: false })
