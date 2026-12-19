import { create } from 'zustand'
import type { Profile, Moment, Conversation, WechatMessage } from './types.js'

const K = {
  profile: 'chat-demo:wechat-profile',
  moments: 'chat-demo:wechat-moments',
  convs: 'chat-demo:wechat-convs',
  msgs: 'chat-demo:wechat-msgs',
} as const

const read = <T,>(k: string, fb: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : fb
  } catch {
    return fb
  }
}
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* ignore */
  }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

const DEFAULT_PROFILE: Profile = {
  name: '我',
  avatar: '',
  signature: '这个人很懒，什么都没写',
  wxid: 'chatds_' + Math.random().toString(36).slice(2, 10),
  region: '',
}

export const useProfile = create<{ profile: Profile }>(() => ({
  profile: { ...DEFAULT_PROFILE, ...read<Partial<Profile>>(K.profile, {}) },
}))

export const saveProfile = (patch: Partial<Profile>) => {
  useProfile.setState((s) => {
    const next = { ...s.profile, ...patch }
    write(K.profile, next)
    return { profile: next }
  })
}

export const useMoments = create<{ list: Moment[] }>(() => ({
  list: read<Moment[]>(K.moments, []),
}))

export const addMoment = (m: Omit<Moment, 'id' | 'createdAt' | 'likes' | 'comments'>) => {
  const moment: Moment = {
    ...m,
    id: uid(),
    createdAt: Date.now(),
    likes: [],
    comments: [],
  }
  useMoments.setState((s) => {
    const list = [moment, ...s.list]
    write(K.moments, list)
    return { list }
  })
  return moment
}

export const removeMoment = (id: string) => {
  useMoments.setState((s) => {
    const list = s.list.filter((m) => m.id !== id)
    write(K.moments, list)
    return { list }
  })
}

export const toggleLike = (id: string, who: string) => {
  useMoments.setState((s) => {
    const list = s.list.map((m) =>
      m.id === id
        ? { ...m, likes: m.likes.includes(who) ? m.likes.filter((x) => x !== who) : [...m.likes, who] }
        : m
    )
    write(K.moments, list)
    return { list }
  })
}

export const addComment = (id: string, author: string, text: string) => {
  useMoments.setState((s) => {
    const list = s.list.map((m) =>
      m.id === id ? { ...m, comments: [...m.comments, { id: uid(), author, text }] } : m
    )
    write(K.moments, list)
    return { list }
  })
}

export const useConversations = create<{ list: Conversation[] }>(() => ({
  list: read<Conversation[]>(K.convs, []),
}))

export const useMessages = create<{ map: Record<string, WechatMessage[]> }>(() => ({
  map: read<Record<string, WechatMessage[]>>(K.msgs, {}),
}))

export const pushMessage = (msg: WechatMessage) => {
  useMessages.setState((s) => {
    const arr = [...(s.map[msg.conversationId] ?? []), msg]
    const map = { ...s.map, [msg.conversationId]: arr }
    write(K.msgs, map)
    return { map }
  })
  // 同步会话预览
  useConversations.setState((s) => {
    const list = s.list.map((c) =>
      c.id === msg.conversationId
        ? { ...c, preview: msg.text, updatedAt: msg.createdAt }
        : c
    )
    write(K.convs, list)
    return { list }
  })
}

export const createConversation = (name: string, avatar: string, isGroup = false): Conversation => {
  const conv: Conversation = {
    id: uid(),
    name,
    avatar,
    preview: '',
    updatedAt: Date.now(),
    unread: 0,
    isGroup,
  }
  useConversations.setState((s) => {
    const list = [conv, ...s.list]
    write(K.convs, list)
    return { list }
  })
  return conv
}

export const clearUnread = (id: string) => {
  useConversations.setState((s) => {
    const list = s.list.map((c) => (c.id === id ? { ...c, unread: 0 } : c))
    write(K.convs, list)
    return { list }
  })
}

/** 删除会话：连同其消息一起移除 */
export const deleteConversation = (id: string) => {
  useConversations.setState((s) => {
    const list = s.list.filter((c) => c.id !== id)
    write(K.convs, list)
    return { list }
  })
  useMessages.setState((s) => {
    const map = { ...s.map }
    delete map[id]
    write(K.msgs, map)
    return { map }
  })
}

/** 更新某条消息的文本（流式回复用） */
export const updateMessageText = (conversationId: string, messageId: string, text: string) => {
  useMessages.setState((s) => {
    const arr = (s.map[conversationId] ?? []).map((m) =>
      m.id === messageId ? { ...m, text } : m
    )
    const map = { ...s.map, [conversationId]: arr }
    write(K.msgs, map)
    return { map }
  })
  // 同步会话预览
  useConversations.setState((s) => {
    const list = s.list.map((c) =>
      c.id === conversationId ? { ...c, preview: text.slice(0, 40), updatedAt: Date.now() } : c
    )
    write(K.convs, list)
    return { list }
  })
}
