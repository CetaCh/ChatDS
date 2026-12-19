import { useSettings } from '../settings.js'

/** 深合并：值为 null 表示删除该键 */
export const deepMergeJson = (base: unknown, override: unknown): unknown => {
  if (override === null || override === undefined) return base
  if (
    typeof override !== 'object' ||
    Array.isArray(override) ||
    typeof base !== 'object' ||
    base === null ||
    Array.isArray(base)
  ) {
    return override
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [k, v] of Object.entries(override as Record<string, unknown>)) {
    if (v === null) delete out[k]
    else if (typeof v === 'object' && !Array.isArray(v)) out[k] = deepMergeJson(out[k], v)
    else out[k] = v
  }
  return out
}

const parseObject = (text: string, what: string): Record<string, unknown> => {
  if (!text || !text.trim()) return {}
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch (e) {
    throw new Error(what + ' 不是有效的 JSON：' + (e instanceof Error ? e.message : String(e)))
  }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) {
    throw new Error(what + ' 必须是 JSON 对象（以 { 开头，以 } 结尾）。')
  }
  return v as Record<string, unknown>
}

/** 按设置把请求体覆盖应用到 payload 上（原地修改并返回） */
export const applyRawRequest = (payload: Record<string, unknown>): Record<string, unknown> => {
  const s = useSettings.getState()
  if (!s.rawEnabled) return payload
  let override: Record<string, unknown>
  try {
    override = parseObject(s.rawRequest, '请求体覆盖 JSON')
  } catch (e) {
    console.warn('[DSFC] 请求体覆盖无效：', e)
    return payload
  }
  const merged = deepMergeJson(payload, override) as Record<string, unknown>
  for (const k of Object.keys(payload)) delete payload[k]
  Object.assign(payload, s.rawMergeMode === 'replace' ? override : merged)
  return payload
}

/** 按设置把请求头覆盖应用到 headers 上（原地修改） */
export const applyRawHeaders = (headers: Record<string, string>): void => {
  const s = useSettings.getState()
  if (!s.rawEnabled) return
  let extra: Record<string, unknown>
  try {
    extra = parseObject(s.rawHeaders, '请求头 JSON')
  } catch (e) {
    console.warn('[DSFC] 请求头覆盖无效：', e)
    return
  }
  for (const [k, v] of Object.entries(extra)) {
    if (v === null) delete headers[k]
    else headers[k] = String(v)
  }
}
