import { useCallback, useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import {
  startPlatformLogin,
  exchangePlatformCode,
  cancelPlatformLogin,
  openDeepSeekPlatform,
  DEEPSEEK_PLATFORM_ORIGIN,
  type LoginAttempt,
} from '../../services/deepseekLogin.js'
import { setApiKey, useSettings } from '../../services/settings.js'
import { Button } from '../base/Button.js'
import styles from './DeepSeekLogin.module.css'

/**
 * DeepSeek 账号登录弹层：
 * 点「用 DeepSeek 账号登录」→ 生成 PKCE 并打开浏览器授权 → 等待回调（或手动粘贴授权码）
 */
export const DeepSeekLogin = ({
  open,
  onClose,
  onDone,
}: {
  open: boolean
  onClose: () => void
  onDone?: () => void
}) => {
  const [attempt, setAttempt] = useState<LoginAttempt | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [shown, setShown] = useState(false)
  const attemptRef = useRef<LoginAttempt | null>(null)
  attemptRef.current = attempt

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(raf)
  }, [open])

  useEffect(() => {
    if (!open || !attempt) return
    // 轮询：如果平台提供非回调的轮询接口，这里换用；否则用户手动粘贴授权码
    const timer = setInterval(() => {
      if (Date.now() > attempt.expiresAt) {
        setError('登录已过期，请重新发起。')
        clearInterval(timer)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [open, attempt])

  const start = async () => {
    setBusy(true)
    setError(null)
    try {
      const redirectUri =
        (window.location.origin !== 'null' ? window.location.origin : '') + '/oauth/callback'
      const a = await startPlatformLogin(redirectUri || 'https://platform.deepseek.com/api_keys')
      setAttempt(a)
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e))
    } finally {
      setBusy(false)
    }
  }

  const finishWithCode = useCallback(
    async (input: string) => {
      const a = attemptRef.current
      if (!a) return
      setBusy(true)
      setError(null)
      try {
        const res = await exchangePlatformCode(a, input)
        if (res?.token) {
          setApiKey(res.token)
          onDone?.()
          setAttempt(null)
          setCode('')
          onClose()
        } else {
          setError('没有拿到账号 token')
        }
      } catch (e) {
        setError(String(e instanceof Error ? e.message : e))
      } finally {
        setBusy(false)
      }
    },
    [onDone, onClose]
  )

  const close = () => {
    if (attempt) void cancelPlatformLogin(attempt)
    setAttempt(null)
    setCode('')
    onClose()
  }

  if (!open) return null

  return (
    <div
      className={clsx(styles.overlay, shown && styles.overlayIn)}
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className={styles.sheet}>
        <div className={styles.title}>用 DeepSeek 账号登录</div>
        {!attempt ? (
          <>
            <div className={styles.sub}>
              在浏览器里登录 DeepSeek 开放平台并授权，完成后会把账号凭证带回本机。
            </div>
            <div className={styles.actions}>
              <Button variant="primary" size="l" block disabled={busy} onClick={() => void start()}>
                {busy ? '正在发起…' : '打开浏览器登录'}
              </Button>
              <Button variant="outlined" size="l" block onClick={openDeepSeekPlatform}>
                直接打开开放平台
              </Button>
              <Button variant="outlined" size="l" block onClick={close}>
                取消
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className={styles.sub}>
              已在浏览器打开授权页。完成授权后，把浏览器地址栏里的{' '}
              <code>code=...</code> 参数（或整条地址）粘贴到下面：
            </div>
            <input
              className={styles.input}
              placeholder="粘贴授权码或回调地址"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <div className={styles.linkRow}>
              <a
                href={attempt.authorizeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.link}
              >
                重新打开授权页
              </a>
              <span className={styles.origin}>{DEEPSEEK_PLATFORM_ORIGIN}</span>
            </div>
            {error ? <div className={styles.error}>{error}</div> : null}
            <div className={styles.actions}>
              <Button
                variant="primary"
                size="l"
                block
                disabled={busy || !code.trim()}
                onClick={() => {
                  const m = /[?&]code=([^&]+)/.exec(code)
                  void finishWithCode(m ? decodeURIComponent(m[1]) : code.trim())
                }}
              >
                {busy ? '正在验证…' : '完成登录'}
              </Button>
              <Button variant="outlined" size="l" block onClick={close}>
                取消
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
