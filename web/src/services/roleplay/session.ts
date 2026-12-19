import { create } from 'zustand'
import { useCharacters, useGroups } from './store.js'
import { buildCharacterSystem, buildGroupSystem } from './prompt.js'
import { newChat } from '../chat/store.js'

/**
 * 角色/群组会话的元数据：单独存一份本地 map（sessionId -> 角色上下文），
 * 切换会话时据此决定 system prompt 和是否强制 JSON。
 */
export type SessionRoleMeta =
  | { kind: 'char'; characterId: string }
  | { kind: 'group'; groupId: string }

const META_KEY = 'chat-demo:session-roles'

const readMeta = (): Record<string, SessionRoleMeta> => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

const writeMeta = (m: Record<string, SessionRoleMeta>) => {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m))
  } catch {
    /* ignore */
  }
}

export const getSessionRole = (sessionId: string): SessionRoleMeta | undefined =>
  readMeta()[sessionId]

export const setSessionRole = (sessionId: string, meta: SessionRoleMeta) => {
  const all = readMeta()
  all[sessionId] = meta
  writeMeta(all)
}

export const removeSessionRole = (sessionId: string) => {
  const all = readMeta()
  delete all[sessionId]
  writeMeta(all)
}

/** 根据会话推导 system prompt 与是否群组模式 */
export const roleContext = (
  sessionId: string | null
): { system: string; isGroup: boolean; members: ReturnType<typeof useCharacters.getState>['list'] } => {
  if (!sessionId) return { system: '', isGroup: false, members: [] }
  const meta = getSessionRole(sessionId)
  const chars = useCharacters.getState().list
  if (!meta) return { system: '', isGroup: false, members: [] }
  if (meta.kind === 'char') {
    const c = chars.find((x) => x.id === meta.characterId)
    if (!c) return { system: '', isGroup: false, members: [] }
    return { system: buildCharacterSystem(c), isGroup: false, members: [c] }
  }
  const g = useGroups.getState().list.find((x) => x.id === meta.groupId)
  if (!g) return { system: '', isGroup: false, members: [] }
  const members = g.memberIds
    .map((id) => chars.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
  return { system: buildGroupSystem(g, members), isGroup: true, members }
}

/** 待绑定的角色上下文：新建对话时尚未有 sessionId，发出首条消息后再落库 */
export const usePendingRole = create<{ role: SessionRoleMeta | null }>(() => ({ role: null }))

export const takePendingRole = (): SessionRoleMeta | null => {
  const p = usePendingRole.getState().role
  usePendingRole.setState({ role: null })
  return p
}

/** 只读；用 hook 才能响应变化 */
export const usePeekPendingRole = () => usePendingRole((s) => s.role)

/** 启动一个角色或群组会话：回到欢迎页，并记住这次要用的角色 */
export const startRoleplay = (
  pick: { kind: 'char'; characterId: string } | { kind: 'group'; groupId: string }
) => {
  usePendingRole.setState({
    role:
      pick.kind === 'char'
        ? { kind: 'char', characterId: pick.characterId }
        : { kind: 'group', groupId: pick.groupId },
  })
  newChat()
}
