import { ApiError, API_ORIGIN, request } from './client.js'
import {
  useProviders,
  resolveBaseUrl,
  resolveApiKey,
} from '../providers/index.js'

/**
 * 语音接口：
 * - ASR：POST /v1/tools/asr，multipart 上传 WAV / Ogg Opus，一次返回全文
 * - TTS：POST /v1/tools/tts，返回音频字节流（产出首帧后即返回 200）
 * 鉴权都用 Authorization: Bearer。
 */
const TOOLS_BASE_URL = `${API_ORIGIN}/v1/tools`

export type TtsVoice = 'stella' | 'tide'

/** 音色元数据：名称、描述、渐变主色（用于选择器的流动光斑） */
export const TTS_VOICES: {
  id: TtsVoice
  name: string
  desc: string
  colors: [string, string, string]
}[] = [
  { id: 'stella', name: '海星', desc: '俏皮甜美', colors: ['#ffd98a', '#fff2cf', '#f7c46c'] },
  { id: 'tide', name: '暗潮', desc: '低沉浑厚', colors: ['#8fb3b8', '#d6e6e8', '#6f959c'] },
]

/** TTS 输出的裸 PCM 参数：24kHz、单声道、16-bit 小端 */
export const TTS_SAMPLE_RATE = 24000

/** 语音识别：audio 为 WAV（单声道 16-bit PCM）或 Ogg Opus，时长不超过 120 秒、大小不超过 8 MiB */
export const transcribe = async (
  apiKey: string,
  audio: Blob,
  signal?: AbortSignal
): Promise<string> => {
  const cfg = useProviders.getState().asr
  const base = resolveBaseUrl('asr')
  const key = resolveApiKey('asr', apiKey)
  const form = new FormData()
  const isOfficial = cfg.kind === 'deepseek'
  // DeepSeek 用 file 字段；OpenAI 兼容接口同样使用 file + model
  form.append('file', audio, 'recording.wav')
  if (!isOfficial) {
    form.append('model', cfg.model || 'whisper-1')
  }
  const url = isOfficial ? `${base}/v1/tools/asr` : `${base}/audio/transcriptions`
  const response = await request(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal,
  })
  const raw = await response.text()
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    throw new ApiError('protocol', raw)
  }
  if (
    typeof body !== 'object' ||
    body === null ||
    !('text' in body) ||
    typeof body.text !== 'string'
  ) {
    throw new ApiError('protocol', raw)
  }
  return body.text
}

/** 语音合成：返回完整 WAV 音频；服务端默认过滤代码块、表格、引用标记与长公式 */
export const synthesize = async (
  apiKey: string,
  text: string,
  voice: TtsVoice,
  signal: AbortSignal
): Promise<ReadableStream<Uint8Array>> => {
  const cfg = useProviders.getState().tts
  const base = resolveBaseUrl('tts')
  const key = resolveApiKey('tts', apiKey)
  // DeepSeek 官方走 /v1/tools/tts；其他兼容服务走 OpenAI 的 /audio/speech
  const isOfficial = cfg.kind === 'deepseek'
  const url = isOfficial ? `${base}/v1/tools/tts` : `${base}/audio/speech`
  const payload = isOfficial
    ? JSON.stringify({
        text,
        voice_id: cfg.voice || voice,
        format: 'wav',
        filter_markdown: true,
      })
    : JSON.stringify({
        model: cfg.model || 'tts-1',
        input: text,
        voice: cfg.voice || voice,
        response_format: 'wav',
      })
  const response = await request(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: payload,
    signal,
  })
  if (!response.body) {
    throw new ApiError('protocol', await response.text())
  }
  return response.body
}
