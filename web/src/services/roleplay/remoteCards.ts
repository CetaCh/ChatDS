import type { Character } from './types.js'

/**
 * 网站角色卡（site-repo/cards.json）：
 * 数据格式与网站 cards.html 完全一致，字段：name/tagline/tags/orient/title/persona/greeting/style/memory/code。
 * fetch 走 gh-proxy（与文档一致，国内直连 GitHub 常超时），先比对 cardsver.txt 再决定是否下载。
 */
const BASE = 'https://gh-proxy.org/https://raw.githubusercontent.com/CetaCh/ChatDS/main/'
const CARDS_JSON = BASE + 'cards.json'
const CARDS_VER = BASE + 'cardsver.txt'
const CACHE_KEY = 'chat-demo:cards:json'
const VER_KEY = 'chat-demo:cards:ver'

export type RemoteCard = {
  name: string
  tagline: string
  tags: string[]
  orient: 'f' | 'm'
  title: string
  persona: string
  greeting: string
  style: string
  memory: string
  /** ChatDS:// 导入码（与 App 的导入格式一致） */
  code: string
  /** 作者署名（投稿者填写；官方生成默认 MIT） */
  author?: string
  /** 作者头像（dataURL 或图片 URL，可选） */
  authorAvatar?: string
  /** 来源链接（投稿者填写，方便回溯原作者与许可） */
  source?: string
  /** 许可协议（默认 MIT） */
  license?: string
  /** 内部索引 */
  _i: number
}

export type RemoteCardsData = {
  version: number
  updated: string
  female?: Omit<RemoteCard, 'orient' | '_i'>[]
  male?: Omit<RemoteCard, 'orient' | '_i'>[]
}

const fetchText = (url: string) =>
  fetch(url, { cache: 'no-store' }).then((r) => {
    if (!r.ok) {
      throw new Error(`HTTP ${r.status}`)
    }
    return r.text()
  })

export const readCardsCache = (): { ver: string | null; data: RemoteCardsData | null } => {
  try {
    return {
      ver: localStorage.getItem(VER_KEY),
      data: JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as RemoteCardsData | null,
    }
  } catch {
    return { ver: null, data: null }
  }
}

export type RemoteCardsFetchResult = {
  data: RemoteCardsData
  /** 本次是否拿到了新版本（版本号变化） */
  updated: boolean
  /** 相比上次缓存，角色卡总数变化（正数=新增） */
  countDelta: number
}

const countCards = (d: RemoteCardsData | null): number =>
  (d?.female?.length ?? 0) + (d?.male?.length ?? 0)

/** 拉取网站角色卡：有缓存先返回，版本号变了再下载；并告知是否更新 */
export const fetchRemoteCards = async (): Promise<RemoteCardsFetchResult> => {
  const ver = (await fetchText(CARDS_VER)).trim()
  const cached = readCardsCache()
  if (cached.data && cached.ver === ver) {
    return { data: cached.data, updated: false, countDelta: 0 }
  }
  const r = await fetch(CARDS_JSON, { cache: 'no-store' })
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`)
  }
  const data = (await r.json()) as RemoteCardsData
  const prevCount = countCards(cached.data)
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
    localStorage.setItem(VER_KEY, ver)
  } catch {
    /* 存储满时忽略 */
  }
  return {
    data,
    updated: cached.ver !== null && cached.ver !== ver,
    countDelta: countCards(data) - prevCount,
  }
}

/** 合并 female/male，补 orient 与索引（与网站 applyData 一致） */
export const flattenCards = (data: RemoteCardsData): RemoteCard[] => {
  const female = (data.female ?? []).map((c) => ({ ...c, orient: 'f' as const }))
  const male = (data.male ?? []).map((c) => ({ ...c, orient: 'm' as const }))
  return (female as RemoteCard[]).concat(male as RemoteCard[]).map((c, i) => ({ ...c, _i: i }))
}

/** 标签计数：出现 ≥3 次的标签，按频次取前 20（与网站 tagCounts 一致） */
export const remoteTagCounts = (list: RemoteCard[]): string[] => {
  const m = new Map<string, number>()
  list.forEach((c) => {
    ;(c.tags || []).forEach((t) => m.set(t, (m.get(t) ?? 0) + 1))
  })
  return [...m.entries()]
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([t]) => t)
}

/** 与网站 filtered() 相同的筛选逻辑 */
export const filterRemoteCards = (
  cards: RemoteCard[],
  state: {
    orient: 'all' | 'f' | 'm'
    tag: string
    q: string
    sort?: 'hot' | 'new'
    /** 按作者（UP 主）筛选 */
    author?: string
  }
): RemoteCard[] => {
  const q = state.q.trim().toLowerCase()
  let list = cards.filter((c) => {
    if (state.orient !== 'all' && c.orient !== state.orient) {
      return false
    }
    if (state.tag && (c.tags || []).indexOf(state.tag) < 0) {
      return false
    }
    if (state.author && (c.author || '佚名') !== state.author) {
      return false
    }
    if (q) {
      const hay = [
        c.name,
        c.author || '',
        c.source || '',
        c.tagline,
        c.title,
        c.persona,
        c.greeting,
        c.style,
        c.memory,
        (c.tags || []).join(' '),
        c.orient === 'f' ? '女性向' : '男性向',
      ]
        .join(' ')
        .toLowerCase()
      if (hay.indexOf(q) < 0) {
        return false
      }
    }
    return true
  })
  if (state.sort === 'new') {
    list = list.slice().reverse()
  }
  return list
}

/** 网站里角色卡的颜色算法（按名字哈希取色） */
const COLORS = ['#4F7CFF', '#5B6CFF', '#7A5CFF', '#3C8CF0', '#2FA4C4', '#4E9E7A', '#C2735B', '#B85C7E', '#9B6AD8', '#5C8CCF']
export const remoteColorOf = (name: string): string => {
  let h = 0
  for (let i = 0; i < name.length; i += 1) {
    h = (h * 31 + name.charCodeAt(i)) % 9973
  }
  return COLORS[h % COLORS.length]
}

/** 把远程卡转成 App 的 Character（用于导入） */
export const remoteCardToCharacter = (c: RemoteCard, decode?: (code: string) => { chars: Character[] } | null): Character | null => {
  if (decode) {
    const pack = decode(c.code)
    if (pack && pack.chars[0]) {
      return pack.chars[0]
    }
  }
  return {
    id: '',
    name: c.name,
    tagline: c.tagline,
    avatar: '',
    persona: c.persona,
    greeting: c.greeting,
    style: c.style,
    memory: c.memory,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

/** 作者（UP 主）列表：按作品数排序，只保留有作品数的作者 */
export const remoteAuthorCounts = (
  list: RemoteCard[]
): { name: string; count: number; avatar?: string }[] => {
  const m = new Map<string, { count: number; avatar?: string }>()
  list.forEach((c) => {
    const a = c.author || '佚名'
    const cur = m.get(a) ?? { count: 0 }
    cur.count += 1
    if (!cur.avatar && c.authorAvatar) {
      cur.avatar = c.authorAvatar
    }
    m.set(a, cur)
  })
  return [...m.entries()]
    .map(([name, v]) => ({ name, count: v.count, avatar: v.avatar }))
    .sort((a, b) => b.count - a.count)
}

/** 角色卡总数 */
export const remoteCardCount = (d: RemoteCardsData | null): number => countCards(d)

/** 只检查远程版本号（不下载 cards.json） */
export const fetchRemoteCardsVersion = async (): Promise<string> => (await fetchText(CARDS_VER)).trim()

/** 本地缓存的版本号 */
export const cachedCardsVersion = (): string | null => {
  try {
    return localStorage.getItem(VER_KEY)
  } catch {
    return null
  }
}

/** 下载 cards.json 并写入缓存；返回数据与新增张数 */
export const downloadRemoteCards = async (ver: string): Promise<RemoteCardsFetchResult> => {
  const r = await fetch(CARDS_JSON, { cache: 'no-store' })
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`)
  }
  const data = (await r.json()) as RemoteCardsData
  const cached = readCardsCache()
  const prevCount = countCards(cached.data)
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
    localStorage.setItem(VER_KEY, ver)
  } catch {
    /* 存储满时忽略 */
  }
  return { data, updated: true, countDelta: countCards(data) - prevCount }
}
