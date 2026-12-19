import { create } from 'zustand'
import type { TranslationMessage } from '../../i18n/index.js'
import { ApiError } from '../api/client.js'
import { classifyApiError } from '../api/errors.js'
import { synthesize } from '../api/speech.js'
import { useSettings } from '../settings.js'

/**
 * 朗读：同一时间只读一条回复。
 * 请求 TTS 的 WAV 音频，收完后用 <audio> 播放。
 * 状态：loading（已请求、未出声）→ playing → 结束回到 idle。
 */
export type ReadAloudStatus = 'idle' | 'loading' | 'playing'

type ReadAloudState = {
  /** 正在朗读的回复 id */
  messageId: string | null
  status: ReadAloudStatus
}

export const useReadAloud = create<ReadAloudState>(() => ({ messageId: null, status: 'idle' }))

let current: { controller: AbortController; audio: HTMLAudioElement | null; url: string | null } | null =
  null

/**
 * 朗读缓存：同样的文本 + 音色只请求一次。
 * TTS 按字符计费，重复朗读同一段内容不该再花钱。
 * 存在 localStorage 里，重开应用依然有效；最多保留 20 条，超出按最旧淘汰。
 */
const CACHE_KEY = 'chat-demo:tts-cache'
const CACHE_LIMIT = 20

type CacheEntry = { key: string; at: number; data: string }

const hashText = (s: string) => {
  // 简单的 32 位哈希，够用来做缓存 key
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

const readCache = (): CacheEntry[] => {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return []
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

const writeCache = (list: CacheEntry[]) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list))
  } catch {
    // 配额满：清掉最旧的一半再试一次
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(list.slice(-Math.floor(CACHE_LIMIT / 2))))
    } catch {
      /* 放弃缓存 */
    }
  }
}

const cacheGet = (key: string): Uint8Array | null => {
  const hit = readCache().find((e) => e.key === key)
  if (!hit) return null
  try {
    const bin = atob(hit.data)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

const cachePut = (key: string, bytes: Uint8Array) => {
  let bin = ''
  const CH = 0x8000
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CH)))
  }
  const list = readCache().filter((e) => e.key !== key)
  list.push({ key, at: Date.now(), data: btoa(bin) })
  writeCache(list.slice(-CACHE_LIMIT))
}

const finish = (controller: AbortController) => {
  if (current?.controller !== controller) {
    return
  }
  const { audio, url } = current
  if (audio) {
    audio.onended = null
    audio.onerror = null
    audio.pause()
  }
  if (url) {
    URL.revokeObjectURL(url)
  }
  current = null
  useReadAloud.setState({ messageId: null, status: 'idle' })
}

export const describeReadAloudError = (error: unknown): TranslationMessage | string => {
  if (error instanceof ApiError && error.kind === 'protocol') {
    return error.message
  }
  // 400 表示这段正文服务端无法合成，与其余失败区分开
  if (error instanceof ApiError && error.status === 400) {
    return { key: 'ttsUnavailable' }
  }
  switch (classifyApiError(error)) {
    case 'unauthorized':
      return { key: 'apiKeyInvalidRetry' }
    case 'insufficientBalance':
      return { key: 'insufficientBalance' }
    case 'rateLimited':
      return { key: 'rateLimited' }
    default:
      return { key: 'ttsFailed' }
  }
}

/** 停止当前朗读（发送、停止生成、切换会话等场景调用） */
export const stopReadAloud = () => {
  if (!current) {
    return
  }
  const { controller } = current
  controller.abort()
  finish(controller)
}

/**
 * 朗读：同一时间只读一条回复。
 * TTS 返回完整 WAV（audio/wav），收完后交给 <audio> 播放——
 * 不能当裸 PCM 处理，否则 44 字节的 WAV 头会被当作采样，听起来是杂音。
 */
export const toggleReadAloud = async (
  messageId: string,
  text: string,
  onError: (error: unknown) => void
) => {
  const reading = useReadAloud.getState().messageId
  stopReadAloud()
  if (reading === messageId) {
    return
  }
  const controller = new AbortController()
  current = { controller, audio: null, url: null }
  useReadAloud.setState({ messageId, status: 'loading' })
  // 音色在开始朗读时读取，设置中切换后下一次朗读生效
  const { apiKey, ttsVoice } = useSettings.getState()

  void (async () => {
    try {
      const cacheKey = hashText(ttsVoice + '\u0000' + text) + ':' + text.length
      const cached = cacheGet(cacheKey)
      if (cached) {
        // 命中缓存：直接播放，不再请求服务端（省一次计费）
        if (controller.signal.aborted) return
        const url = URL.createObjectURL(new Blob([cached], { type: 'audio/wav' }))
        const audio = new Audio(url)
        current = { controller, audio, url }
        audio.onended = () => finish(controller)
        audio.onerror = () => {
          finish(controller)
          onError(new Error('音频播放失败'))
        }
        await audio.play()
        useReadAloud.setState({ status: 'playing' })
        return
      }
      const stream = await synthesize(apiKey ?? '', text, ttsVoice, controller.signal)
      // 收齐全部音频字节，拼成一个 WAV Blob
      const reader = stream.getReader()
      controller.signal.addEventListener('abort', () => void reader.cancel().catch(() => {}))
      const parts: Uint8Array[] = []
      let total = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        parts.push(value)
        total += value.length
      }
      if (controller.signal.aborted || !current || current.controller !== controller) return
      const merged = new Uint8Array(total)
      let offset = 0
      for (const part of parts) {
        merged.set(part, offset)
        offset += part.length
      }
      // 写入缓存，下次同一段文本不再请求
      cachePut(cacheKey, merged)
      const url = URL.createObjectURL(new Blob([merged], { type: 'audio/wav' }))
      const audio = new Audio(url)
      current = { controller, audio, url }
      audio.onended = () => finish(controller)
      audio.onerror = () => {
        finish(controller)
        onError(new Error('音频播放失败'))
      }
      await audio.play()
      if (useReadAloud.getState().status === 'loading') {
        useReadAloud.setState({ status: 'playing' })
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        finish(controller)
        onError(error)
      }
    }
  })()
}
