import { useMemo, useState } from 'react'
import { Modal } from './Modal.js'
import { Button } from './Button.js'
import { useChatStore as useChat } from '../../services/chat/store.js'
import { compressTextLocally, setContextLimit } from '../../services/settings.js'
import { useChatStore } from '../../services/chat/store.js'
import { useSettings } from '../../services/settings.js'
import type { Session } from '../../services/chat/types.js'
import styles from './ContextRing.module.css'

/** 从会话消息估算已用 token：按 DeepSeek API 文档的换算比例（1 中文字符 ≈ 0.6 token，1 英文字符 ≈ 0.3 token） */
export const estimateTokens = (text: string): number => {
  if (!text) return 0
  let cjk = 0
  let other = 0
  for (const ch of text) {
    if (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch)) cjk += 1
    else other += 1
  }
  return Math.ceil(cjk * 0.6 + other * 0.3)
}

const formatTokens = (n: number): string => {
  if (!Number.isFinite(n)) return '0'
  if (n >= 1000000) return (n / 1000000).toFixed(2).replace(/\.?0+$/, '') + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K'
  return String(Math.round(n))
}

/** 一个会话的上下文用量（token） */
export const useSessionUsage = (session?: Session | null) => {
  const limit = useSettings((s) => s.contextLimit)
  return useMemo(() => {
    if (!session) {
      return { used: 0, limit, percent: 0, inputHit: 0, inputMiss: 0, output: 0, totalMs: 0, avgTps: 0, cacheHitPercent: 0, rounds: 0, systemTokens: 0, toolTokens: 0, messageTokens: 0 }
    }
    let used = 0
    for (const m of session.messages ?? []) {
      const withText = m as { blocks?: { type: string; text?: string }[] }
      if (Array.isArray(withText.blocks)) {
        for (const b of withText.blocks) {
          if (b.type === 'text' && b.text) used += estimateTokens(b.text)
        }
      } else if ((m as { content?: string }).content) {
        used += estimateTokens(String((m as { content?: string }).content))
      }
      const u = (m as { usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number } }).usage
      if (u) {
        used = Math.max(
          used,
          (u.input_tokens ?? 0) +
            (u.cache_creation_input_tokens ?? 0) +
            (u.cache_read_input_tokens ?? 0) +
            (u.output_tokens ?? 0)
        )
      }
    }
    const percent = Math.min(100, Math.round((used / Math.max(1, limit)) * 100))
    // 汇总 token 细节：输入（命中/未命中）、输出、平均速度
    let inputHit = 0
    let inputMiss = 0
    let output = 0
    let totalMs = 0
    for (const m of session.messages ?? []) {
      const u = (m as { usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number } }).usage
      if (!u) continue
      inputHit += u.cache_read_input_tokens ?? 0
      inputMiss += (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
      output += u.output_tokens ?? 0
      const created = (m as { createdAt?: number }).createdAt
      const done = (m as { finishedAt?: number }).finishedAt
      if (created && done && done > created) totalMs += done - created
    }
    const avgTps = totalMs > 0 ? (output / (totalMs / 1000)) : 0
    const cacheHitPercent = inputHit + inputMiss > 0 ? Math.round((inputHit / (inputHit + inputMiss)) * 100) : 0
    const rounds = Math.floor((session.messages ?? []).filter((m) => (m as { role?: string }).role === 'assistant').length)
    // 分类估算：系统提示 / 工具 / 消息正文
    let toolTokens = 0
    let messageTokens = 0
    for (const m of session.messages ?? []) {
      const blocks = (m as { blocks?: { type: string; text?: string }[] }).blocks
      if (Array.isArray(blocks)) {
        for (const b of blocks) {
          if (b.type === 'text' && b.text) messageTokens += estimateTokens(b.text)
        }
      }
      const steps = (m as { toolSteps?: unknown[] }).toolSteps
      if (Array.isArray(steps)) toolTokens += estimateTokens(JSON.stringify(steps))
    }
    const systemTokens = 1700
    return { used, limit, percent, inputHit, inputMiss, output, totalMs, avgTps, cacheHitPercent, rounds, systemTokens, toolTokens, messageTokens }
  }, [session, limit])
}

/** 圆环 + 百分比：上下文用量指示（可点击查看 token 明细） */
export const ContextRing = ({ sessionId }: { sessionId?: string }) => {
  const session = useChatStore((s) =>
    sessionId ? s.sessionCache[sessionId] ?? s.sessions.find((x) => x.id === sessionId) : undefined
  ) as Session | undefined
  const { percent, used, limit, inputHit, inputMiss, output, totalMs, avgTps, cacheHitPercent, rounds, systemTokens, toolTokens, messageTokens } =
    useSessionUsage(session ?? null)
  const [open, setOpen] = useState(false)
  const [balance, setBalance] = useState<number | null>(null)

  // 打开弹层时尝试查询 DeepSeek 余额（需 API key）
  const loadBalance = () => {
    void (async () => {
      try {
        const { useSettings } = await import('../../services/settings.js')
        const key = useSettings.getState().apiKey
        if (!key) return
        const res = await fetch('https://api.deepseek.com/user/balance', {
          headers: { Authorization: 'Bearer ' + key },
        })
        if (!res.ok) return
        const data = (await res.json()) as { balance_infos?: { total_balance?: string | number }[] }
        const v = Number(data.balance_infos?.[0]?.total_balance)
        if (Number.isFinite(v)) setBalance(v)
      } catch {
        /* 查询失败就不显示余额 */
      }
    })()
  }
  const activeId = useChat((s) => s.activeId)
  const r = 7
  const c = 2 * Math.PI * r
  const dash = (percent / 100) * c
  const color = percent >= 90 ? 'var(--dsw-alias-state-error-primary)' : percent >= 70 ? '#e6a23c' : 'var(--dsw-alias-brand-text)'

  const compress = () => {
    const sid = session?.id ?? activeId
    if (!sid) return
    const store = useChat.getState()
    const target = store.sessionCache[sid] ?? store.sessions.find((x) => x.id === sid)
    if (!target) return
    useChat.setState((s) => {
      const upd = (sess: Session) => ({
        ...sess,
        messages: sess.messages.map((m) => {
          if (m.role !== 'assistant') return m
          const blocks = (m as { blocks?: { type: string; text?: string }[] }).blocks
          if (!Array.isArray(blocks)) return m
          return {
            ...m,
            blocks: blocks.map((b) =>
              b.type === 'text' && typeof b.text === 'string' && b.text
                ? { ...b, text: compressTextLocally(b.text).text }
                : b
            ),
          }
        }),
      })
      return { sessionCache: { ...s.sessionCache, [sid]: upd(target) } } as never
    })
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className={styles.ring}
        title={`上下文 ${percent}%`}
        aria-label={`上下文 ${percent}%`}
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
          loadBalance()
        }}
      >
        <svg width={18} height={18} viewBox="0 0 18 18">
          <circle cx={9} cy={9} r={r} fill="none" stroke="var(--dsw-alias-border-l2)" strokeWidth={2} />
          <circle
            cx={9}
            cy={9}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c - dash}`}
            transform="rotate(-90 9 9)"
          />
        </svg>
        <span className={styles.pct}>{percent}%</span>
      </button>
{open ? (
        <Modal title="用量" closable onClose={() => setOpen(false)}>
          <div className={styles.sheet}>
            <div className={styles.sectionTitle}>上下文</div>
            <div className={styles.card}>
              <div className={styles.cardLabel}>预计下次请求</div>
              <div className={styles.bigRow}>
                <div className={styles.bigValue}>{percent}<span className={styles.unit}>%</span></div>
                <div className={styles.range}>{formatTokens(used)} / {formatTokens(limit)}</div>
              </div>
              <div className={styles.bar}>
                <div className={styles.barFill} style={{ width: `${Math.min(100, percent)}%` }} />
              </div>
              <div className={styles.subLine}>
                系统 {formatTokens(systemTokens)} · 工具 {formatTokens(toolTokens)} · 消息 {formatTokens(messageTokens)}
              </div>
              <div className={styles.hint}>分项单独估算，合计可能略有出入</div>
              <div className={styles.actions}>
                <Button variant="outlined" size="s" onClick={compress}>压缩上下文</Button>
              </div>

            </div>

            <div className={styles.sectionTitle}>本对话</div>
            <div className={styles.card}>
              <div className={styles.statRow}>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{formatTokens(inputHit + inputMiss)}</div>
                  <div className={styles.statLabel}>累计输入</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{formatTokens(output)}</div>
                  <div className={styles.statLabel}>输出</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{cacheHitPercent}%</div>
                  <div className={styles.statLabel}>缓存命中</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{avgTps > 0 ? Math.round(avgTps) : '—'}</div>
                  <div className={styles.statLabel}>tokens/秒</div>
                </div>
              </div>
              <div className={styles.hint}>共 {rounds} 轮 · 输入含缓存命中</div>
            </div>

            <div className={styles.sectionTitle}>DeepSeek 余额</div>
            <div className={styles.card}>
              <div className={styles.balanceRow}>
                <div>
                  <div className={styles.balanceValue}>{balance === null ? '—' : '¥' + balance.toFixed(2)}</div>
                  <div className={styles.hint}>余额</div>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  )
}
