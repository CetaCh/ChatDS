import { create } from 'zustand'
import type { Character, Group, SharePack } from './types.js'

const CHARS_KEY = 'chat-demo:characters'
const GROUPS_KEY = 'chat-demo:groups'

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const v = JSON.parse(raw)
    return v ?? fallback
  } catch {
    return fallback
  }
}

const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 配额满时忽略 */
  }
}

const uid = () =>
  'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export const useCharacters = create<{ list: Character[] }>(() => ({
  list: readJson<Character[]>(CHARS_KEY, []).map((c) => ({
    id: c.id ?? '',
    name: c.name ?? '未命名角色',
    tagline: c.tagline ?? '',
    avatar: c.avatar ?? '',
    persona: c.persona ?? '',
    greeting: c.greeting ?? '',
    style: c.style ?? '',
    memory: c.memory ?? '',
    createdAt: c.createdAt ?? Date.now(),
    updatedAt: c.updatedAt ?? Date.now(),
  })),
}))

export const useGroups = create<{ list: Group[] }>(() => ({
  // 旧数据可能缺少字段，读入时归一化，避免渲染时 undefined 报错
  list: readJson<Group[]>(GROUPS_KEY, []).map((g) => ({
    id: g.id ?? '',
    name: g.name ?? '未命名群组',
    memberIds: Array.isArray(g.memberIds) ? g.memberIds : [],
    scene: g.scene ?? '',
    createdAt: g.createdAt ?? Date.now(),
  })),
}))

const persistChars = () => writeJson(CHARS_KEY, useCharacters.getState().list)
const persistGroups = () => writeJson(GROUPS_KEY, useGroups.getState().list)

/** 新建或更新角色（传 id 则更新） */
export const saveCharacter = (input: Partial<Character> & { name: string }): Character => {
  const now = Date.now()
  const list = useCharacters.getState().list
  const existing = input.id ? list.find((c) => c.id === input.id) : undefined
  if (existing) {
    const next = { ...existing, ...input, updatedAt: now } as Character
    useCharacters.setState({ list: list.map((c) => (c.id === next.id ? next : c)) })
    persistChars()
    return next
  }
  const created: Character = {
    id: uid(),
    name: input.name,
    tagline: input.tagline ?? '',
    avatar: input.avatar ?? '',
    persona: input.persona ?? '',
    greeting: input.greeting ?? '',
    style: input.style ?? '',
    memory: input.memory ?? '',
    createdAt: now,
    updatedAt: now,
  }
  useCharacters.setState({ list: [...list, created] })
  persistChars()
  return created
}

export const deleteCharacter = (id: string) => {
  useCharacters.setState({ list: useCharacters.getState().list.filter((c) => c.id !== id) })
  persistChars()
  // 同步从群组里移除
  const groups = useGroups.getState().list.map((g) => ({
    ...g,
    memberIds: g.memberIds.filter((m) => m !== id),
  }))
  useGroups.setState({ list: groups })
  persistGroups()
}

/** 更新永久记忆 */
export const setMemory = (id: string, memory: string) => {
  const list = useCharacters.getState().list.map((c) =>
    c.id === id ? { ...c, memory, updatedAt: Date.now() } : c
  )
  useCharacters.setState({ list })
  persistChars()
}

export const saveGroup = (input: Partial<Group> & { name: string }): Group => {
  const now = Date.now()
  const list = useGroups.getState().list
  const existing = input.id ? list.find((g) => g.id === input.id) : undefined
  if (existing) {
    const next = { ...existing, ...input } as Group
    useGroups.setState({ list: list.map((g) => (g.id === next.id ? next : g)) })
    persistGroups()
    return next
  }
  const created: Group = {
    id: uid(),
    name: input.name,
    memberIds: input.memberIds ?? [],
    scene: input.scene ?? '',
    createdAt: now,
  }
  useGroups.setState({ list: [...list, created] })
  persistGroups()
  return created
}

export const deleteGroup = (id: string) => {
  useGroups.setState({ list: useGroups.getState().list.filter((g) => g.id !== id) })
  persistGroups()
}

// ---------------- 分享 ----------------

const toB64 = (s: string) => {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  const CH = 0x8000
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CH)))
  }
  return btoa(bin)
}

const fromB64 = (s: string) => {
  const bin = atob(s)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

/** 生成可分享的 base64 字符串（`ChatDS://` 前缀便于识别） */
export const encodeShare = (pack: SharePack): string =>
  'ChatDS://' + toB64(JSON.stringify(pack))

/** 解析分享字符串；也接受裸 base64 */
export const decodeShare = (text: string): SharePack | null => {
  try {
    const raw = text.trim().startsWith('ChatDS://') ? text.trim().slice(9) : text.trim()
    const obj = JSON.parse(fromB64(raw)) as SharePack
    if (!obj || obj.v !== 1 || !Array.isArray(obj.chars)) return null
    return obj
  } catch {
    return null
  }
}

/** 生成给用户复制/粘贴的分享文案 */
export const buildShareText = (pack: SharePack): string => {
  const lines: string[] = []
  if (pack.type === 'char' && pack.chars[0]) {
    const c = pack.chars[0]
    lines.push(`【ChatDS 角色卡】${c.name}`)
    if (c.tagline) lines.push(c.tagline)
    if (c.style) lines.push(`风格：${c.style}`)
  } else {
    lines.push(`【ChatDS 群组】${pack.group?.name ?? '未命名'}`)
    if (pack.group?.scene) lines.push(pack.group.scene)
    lines.push(`成员：${pack.chars.map((c) => c.name).join('、')}`)
  }
  lines.push('')
  lines.push('复制下面这行，在 ChatDS 里“导入角色卡”即可使用：')
  lines.push(encodeShare(pack))
  return lines.join('\n')
}

/** 导入：把角色写进本地库，返回导入的角色 */
export const importShare = (pack: SharePack): Character[] => {
  const now = Date.now()
  const created = pack.chars.map((c) => ({
    ...c,
    id: uid(),
    createdAt: now,
    updatedAt: now,
  }))
  useCharacters.setState({ list: [...useCharacters.getState().list, ...created] })
  persistChars()
  return created
}

// ---------------- 我的形象（角色对话里显示） ----------------

const ME_KEY = 'chat-demo:roleplay-me'

export type MyPersona = {
  name: string
  avatar: string
}

export const useMyPersona = create<{ me: MyPersona }>(() => ({
  me: { name: '我', avatar: '', ...readJson<Partial<MyPersona>>(ME_KEY, {}) },
}))

export const saveMyPersona = (patch: Partial<MyPersona>) => {
  useMyPersona.setState((s) => {
    const me = { ...s.me, ...patch }
    writeJson(ME_KEY, me)
    return { me }
  })
}
