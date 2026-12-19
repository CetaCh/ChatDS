/**
 * DeepSeek 开放平台账号登录（PKCE 浏览器授权）：
 *   1) POST /auth-api/v0/dsh/auth_init  → { authorize_url, authorize_id, expires_in }
 *   2) 打开 authorize_url，用户在平台完成登录授权
 *   3) 平台重定向到 redirect_uri?code=...（本机 loopback 或自定义 scheme）
 *   4) POST /auth-api/v0/dsh/auth_exchange → { token, authorized_url }
 * 平台接口要求 5 个客户端身份头，按 harness 的实现补上。
 */
export const DEEPSEEK_PLATFORM_ORIGIN = 'https://platform.deepseek.com'
export const DEEPSEEK_PLATFORM_URL = 'https://platform.deepseek.com/api_keys'

type NativeBridge = {
  openUrl?: (url: string) => void
  http?: (id: string, method: string, url: string, headersJson: string, body: string, binary: boolean) => void
}

const bridge = (): NativeBridge | undefined =>
  (window as unknown as { DSFC_NATIVE?: NativeBridge }).DSFC_NATIVE

const b64url = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const randomBytes = (n: number) => {
  const out = new Uint8Array(n)
  crypto.getRandomValues(out)
  return out
}

async function sha256Base64Url(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return b64url(new Uint8Array(buf))
}

/** 五个客户端身份头（平台按此推导来源） */
const clientHeaders = (): Record<string, string> => ({
  'x-client-bundle-id': '',
  'x-client-platform': 'web',
  'x-client-version': '1.0.0',
  'x-client-locale': navigator.language.toLowerCase().startsWith('zh') ? 'zh_CN' : 'en_US',
  'x-client-timezone-offset': String(-new Date().getTimezoneOffset() * 60),
})

const postAuth = async (path: string, body: unknown): Promise<any> => {
  const url = `${DEEPSEEK_PLATFORM_ORIGIN}/auth-api/v0/dsh/${path}`
  const headers = { ...clientHeaders(), 'content-type': 'application/json' }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    credentials: 'include',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export type LoginAttempt = {
  authorizeId: string
  authorizeUrl: string
  codeVerifier: string
  state: string
  redirectUri: string
  expiresAt: number
}

/** 发起登录：生成 PKCE，拿 authorize_url，并打开浏览器 */
export const startPlatformLogin = async (redirectUri: string): Promise<LoginAttempt> => {
  const codeVerifier = b64url(randomBytes(32))
  const codeChallenge = await sha256Base64Url(codeVerifier)
  const state = b64url(randomBytes(16))
  let init: any
  try {
    init = await postAuth('auth_init', {
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
      redirect_uri: redirectUri,
      locale: navigator.language.toLowerCase().startsWith('zh') ? 'zh_CN' : 'en_US',
      login_source: 'web',
    })
  } catch (e) {
    // 拿不到 authorize_url（被风控/接口不可用）：直接打开平台控制台，让用户创建 Key
    openDeepSeekPlatform()
    throw new Error('发起登录失败（' + (e instanceof Error ? e.message : String(e)) + '），已打开开放平台，可用 API Key 方式配置')
  }
  const attempt: LoginAttempt = {
    authorizeId: init.authorize_id,
    authorizeUrl: init.authorize_url,
    codeVerifier,
    state,
    redirectUri,
    expiresAt: Date.now() + Number(init.expires_in || 600) * 1000,
  }
  // 打开系统浏览器（原生桥优先；网页端用 window.open）
  const b = bridge()
  if (b?.openUrl) b.openUrl(init.authorize_url)
  else window.open(init.authorize_url, '_blank', 'noopener,noreferrer')
  return attempt
}

/** 用授权码换账号 token */
export const exchangePlatformCode = async (attempt: LoginAttempt, code: string) => {
  const res = await postAuth('auth_exchange', {
    code,
    code_verifier: attempt.codeVerifier,
    redirect_uri: attempt.redirectUri,
    device_id: localStorage.getItem('chat-demo:device-id') || 'chatds-web',
    device_model: 'web',
    os_version: navigator.platform || 'web',
  })
  return res as { token: string; authorized_url?: string; user?: unknown }
}

/** 取消登录 */
export const cancelPlatformLogin = async (attempt: LoginAttempt) => {
  try {
    await postAuth('auth_cancel', { authorize_id: attempt.authorizeId, code_verifier: attempt.codeVerifier })
  } catch {
    /* 取消失败不影响本地 */
  }
}

/** 打开开放平台控制台（API Key 页面） */
export const openDeepSeekPlatform = () => {
  try {
    const b = bridge()
    if (b?.openUrl) {
      b.openUrl(DEEPSEEK_PLATFORM_URL)
      return
    }
    window.open(DEEPSEEK_PLATFORM_URL, '_blank', 'noopener,noreferrer')
  } catch {
    window.location.href = DEEPSEEK_PLATFORM_URL
  }
}
