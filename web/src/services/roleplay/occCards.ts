/**
 * Open Character Cards 角色卡源（已镜像到本站仓库）。
 * 数据：site-repo 的 cards-occ.json；每张卡是 SillyTavern 格式 PNG（内嵌 V2 数据）。
 * 走 gh-proxy 读取本站仓库，避免直连 GitHub。
 */
const PROXY = 'https://gh-proxy.com/https://raw.githubusercontent.com/CetaCh/ChatDS/main/'
const MANIFEST_URL = PROXY + 'cards-occ.json'
const CARD_URL = PROXY + 'occ/'

export type OccCard = {
  id: string
  name: string
  /** PNG 文件名 */
  png: string
  summary: string
  tags: string[]
  category?: string
  world?: string
  /** 作者：OCC（Open Character Cards） */
  author?: string
  license?: string
}

export type OccManifest = {
  version: number
  updated: string
  cards: OccCard[]
}

/** 拉取 OCC 角色卡清单 */
export const fetchOccCards = async (): Promise<OccCard[]> => {
  const r = await fetch(MANIFEST_URL, { cache: 'no-store' })
  if (!r.ok) {
    throw new Error(`HTTP ${r.status}`)
  }
  const data = (await r.json()) as OccManifest
  return Array.isArray(data?.cards) ? data.cards : []
}

/** 卡面图片地址 */
export const occCardImageUrl = (c: OccCard): string => CARD_URL + encodeURIComponent(c.png)

/** 读取 PNG 的 tEXt 块（SillyTavern 角色卡把 V2 数据 base64 存在 chara/ccv3 里） */
export const readPngTextChunks = (buf: ArrayBuffer): Record<string, string> => {
  const bytes = new Uint8Array(buf)
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length < 8 || sig.some((v, i) => bytes[i] !== v)) {
    throw new Error('不是有效的 PNG')
  }
  const view = new DataView(buf)
  const dec = new TextDecoder()
  const chunks: Record<string, string> = {}
  let off = 8
  while (off + 8 <= bytes.length) {
    const len = view.getUint32(off)
    const type = dec.decode(bytes.subarray(off + 4, off + 8))
    const dataStart = off + 8
    if (dataStart + len + 4 > bytes.length) {
      break
    }
    if (type === 'tEXt') {
      const data = bytes.subarray(dataStart, dataStart + len)
      const nul = data.indexOf(0)
      if (nul > 0) {
        const keyword = dec.decode(data.subarray(0, nul))
        const text = dec.decode(data.subarray(nul + 1))
        if (!(keyword in chunks)) {
          chunks[keyword] = text
        }
      }
    }
    if (type === 'IEND') {
      break
    }
    off = dataStart + len + 4
  }
  return chunks
}

export type OccCardData = {
  name?: string
  description?: string
  personality?: string
  scenario?: string
  first_mes?: string
  mes_example?: string
  creator_notes?: string
  system_prompt?: string
  alternate_greetings?: string[]
  tags?: string[]
  creator?: string
}

/** 下载 PNG 并解析出 V2 角色卡数据 */
export const fetchOccCardData = async (card: OccCard): Promise<OccCardData | null> => {
  try {
    const r = await fetch(occCardImageUrl(card), { cache: 'no-store' })
    if (!r.ok) {
      return null
    }
    const buf = await r.arrayBuffer()
    const chunks = readPngTextChunks(buf)
    const raw = chunks.chara || chunks.ccv3
    if (!raw) {
      return null
    }
    const bin = atob(raw.trim())
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i)
    }
    const json = new TextDecoder().decode(bytes)
    const obj = JSON.parse(json) as { data?: OccCardData }
    return (obj.data ?? obj) as OccCardData
  } catch {
    return null
  }
}

/** 把 OCC 卡（V2 数据）转成 App 的角色卡 */
export const occCardToCharacter = (data: OccCardData, fallbackName: string) => {
  const parts: string[] = []
  if (data.description) {
    parts.push(data.description)
  }
  if (data.personality) {
    parts.push(`性格：${data.personality}`)
  }
  if (data.scenario) {
    parts.push(`场景：${data.scenario}`)
  }
  return {
    id: '',
    name: data.name || fallbackName,
    tagline: (data.creator_notes || data.personality || '').slice(0, 60) || fallbackName,
    avatar: '',
    persona: parts.join('\n\n'),
    greeting: data.first_mes || '',
    style: '',
    memory: data.mes_example || '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}
