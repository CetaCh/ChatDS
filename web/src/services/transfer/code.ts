/**
 * 通用导入码：把「换机 / 角色卡 / 美化」三类数据编码成一个可复制粘贴的字符串。
 * 格式：`ChatDSX://<base64(JSON)>`，也接受裸 base64。
 * 图片字段（背景图等）既可以是 URL，也可以是 data:image/...;base64,... 形式。
 */

export type TransferKind = 'full' | 'cards' | 'appearance'

export type TransferPack = {
  v: 1
  /** 类型：full 换机（全部数据）/ cards 角色卡 / appearance 仅美化 */
  kind: TransferKind
  /** 打包时间 */
  createdAt: number
  /** 数据：键 -> 值。full 为全部 localStorage 非敏感键；cards 为角色/群组/我的；appearance 为 appearance 相关 */
  data: Record<string, string>
  /** 换机码可选携带的 API Key（默认不携带，用户勾选才带） */
  apiKey?: string
  /** 换机码可选携带的会话（IndexedDB） */
  sessions?: unknown[]
  /** 备注 */
  note?: string
}

const PREFIX = 'ChatDSX://'

const toB64 = (s: string): string => {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  const CH = 0x8000
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CH)))
  }
  return btoa(bin)
}

const fromB64 = (s: string): string => {
  const bin = atob(s)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

/** 生成导入码字符串 */
export const encodeTransfer = (pack: TransferPack): string =>
  PREFIX + toB64(JSON.stringify(pack))

/** 解析导入码；失败返回 null */
export const decodeTransfer = (text: string): TransferPack | null => {
  try {
    const raw = text.trim().startsWith(PREFIX) ? text.trim().slice(PREFIX.length) : text.trim()
    const obj = JSON.parse(fromB64(raw)) as TransferPack
    if (!obj || obj.v !== 1) return null
    if (obj.kind !== 'full' && obj.kind !== 'cards' && obj.kind !== 'appearance') return null
    if (!obj.data || typeof obj.data !== 'object') return null
    return obj
  } catch {
    return null
  }
}

export const decodeShare = (text: string): TransferPack | null => decodeTransfer(text)
