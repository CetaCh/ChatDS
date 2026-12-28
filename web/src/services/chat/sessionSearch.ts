import { create } from 'zustand'

/** 会话内搜索：搜索栏是否打开、关键词、匹配消息 id 列表与当前索引 */
type SessionSearchState = {
  open: boolean
  query: string
  matches: string[]
  current: number
}

export const useSessionSearch = create<SessionSearchState>(() => ({
  open: false,
  query: '',
  matches: [],
  current: 0,
}))

export const openSessionSearch = () =>
  useSessionSearch.setState((s) => ({ open: true }))

export const closeSessionSearch = () =>
  useSessionSearch.setState({ open: false, query: '', matches: [], current: 0 })

export const setSessionSearchQuery = (query: string) =>
  useSessionSearch.setState({ query })

export const setSessionSearchMatches = (matches: string[], current = 0) =>
  useSessionSearch.setState({ matches, current })

export const stepSessionSearch = (delta: number) =>
  useSessionSearch.setState((s) => {
    if (s.matches.length === 0) return s
    return { current: (s.current + delta + s.matches.length) % s.matches.length }
  })
