import {
  useProviders,
  setProvider,
  useAdvancedProviders,
  setAdvancedProviders,
  PROVIDER_LABELS,
  fetchModels,
  type Capability,
  type ProviderKind,
} from '../../services/providers/index.js'
import { useSettings, setApiKey } from '../../services/settings.js'
import { useState } from 'react'
import { Button } from '../base/Button.js'
import { DeepSeekLogin } from './DeepSeekLogin.js'
import { openDeepSeekPlatform } from '../../services/deepseekLogin.js'
import styles from './ProviderPanel.module.css'

const CAPS: { key: Capability; label: string; hint: string }[] = [
  { key: 'chat', label: '聊天', hint: '对话模型（OpenAI 兼容协议）' },
  { key: 'tts', label: '语音合成', hint: '文字转语音' },
  { key: 'asr', label: '语音识别', hint: '录音转文字' },
]

const KINDS: ProviderKind[] = ['deepseek', 'openai', 'anthropic', 'siliconflow', 'custom', 'disabled']

export const ProviderPanel = () => {
  const [loginOpen, setLoginOpen] = useState(false)
  const [models, setModels] = useState<string[]>([])
  const [loadingModels, setLoadingModels] = useState(false)
  const [modelError, setModelError] = useState('')
  const loadModels = async () => {
    setLoadingModels(true)
    setModelError('')
    try {
      const list = await fetchModels('chat')
      setModels(list)
      if (list.length === 0) setModelError('服务商没有返回模型列表')
    } catch (e) {
      setModelError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoadingModels(false)
    }
  }
  const providers = useProviders()
  const advanced = useAdvancedProviders((s) => s.enabled)
  const globalKey = useSettings((s) => s.apiKey)

  if (!advanced) {
    // 简单模式：只填 DeepSeek Key
    return (
      <div className={styles.panel}>
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <div>
              <div className={styles.cardTitle}>DeepSeek API Key</div>
              <div className={styles.cardHint}>聊天、语音合成、语音识别共用这一个 Key</div>
            </div>
          </div>
          <input
            className={styles.input}
            type="password"
            placeholder="sk-..."
            value={globalKey ?? ''}
            onChange={(e) => setApiKey(e.target.value || null)}
          />
          <div style={{ marginTop: 10 }}>
            <Button variant="outlined" size="m" onClick={() => setLoginOpen(true)}>
              用 DeepSeek 账号登录
            </Button>
            <DeepSeekLogin open={loginOpen} onClose={() => setLoginOpen(false)} />
          </div>
        </div>
        <label className={styles.row}>
          <span className={styles.label}>高级</span>
          <button
            type="button"
            className={styles.switch}
            aria-pressed={false}
            onClick={() => setAdvancedProviders(true)}
          >
            <span className={styles.knob} />
          </button>
          <span className={styles.switchHint}>接入第三方供应商</span>
        </label>
      </div>
    )
  }

  return (
    <div className={styles.panel}>
      <label className={styles.row}>
        <span className={styles.label}>高级</span>
        <button
          type="button"
          className={styles.switch + ' ' + styles.switchOn}
          aria-pressed
          onClick={() => setAdvancedProviders(false)}
        >
          <span className={styles.knob} />
        </button>
        <span className={styles.switchHint}>已开启，可分别配置供应商</span>
      </label>
      {CAPS.map((cap) => {
        const cfg = providers[cap.key]
        const off = cfg.kind === 'disabled'
        return (
          <div key={cap.key} className={styles.card}>
            <div className={styles.cardHead}>
              <div>
                <div className={styles.cardTitle}>{cap.label}</div>
                <div className={styles.cardHint}>{cap.hint}</div>
              </div>
              {off ? <span className={styles.offBadge}>已禁用</span> : null}
            </div>

            <label className={styles.row}>
              <span className={styles.label}>供应商</span>
              <select
                className={styles.select}
                value={cfg.kind}
                onChange={(e) => {
                  const kind = e.target.value as ProviderKind
                  // 切回 DeepSeek/禁用时清掉第三方的地址、Key、模型等字段，避免残留配置继续生效
                  if (kind === 'deepseek' || kind === 'disabled') {
                    setProvider(cap.key, {
                      kind,
                      baseUrl: '',
                      apiKey: '',
                      model: '',
                      voice: '',
                    })
                  } else {
                    setProvider(cap.key, { kind })
                  }
                }}
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {PROVIDER_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>

            {off ? (
              <div className={styles.disabledNote}>
                该功能已关闭，界面上对应的按钮会被隐藏。
              </div>
            ) : (
              <>
                {cfg.kind === 'custom' || cfg.kind === 'anthropic' ? (
                  <label className={styles.row}>
                    <span className={styles.label}>接口地址</span>
                    <input
                      className={styles.input}
                      placeholder={
                        cfg.kind === 'anthropic'
                          ? 'https://api.anthropic.com'
                          : 'https://your-host/v1'
                      }
                      value={cfg.baseUrl}
                      onChange={(e) => setProvider(cap.key, { baseUrl: e.target.value })}
                    />
                  </label>
                ) : null}

                <label className={styles.row}>
                  <span className={styles.label}>API Key</span>
                  <input
                    className={styles.input}
                    type="password"
                    placeholder="留空则使用全局 DeepSeek Key"
                    value={cfg.apiKey}
                    onChange={(e) => setProvider(cap.key, { apiKey: e.target.value })}
                  />
                </label>

                {cap.key === 'chat' ? (
                  <>
                    <label className={styles.row}>
                      <span className={styles.label}>模型</span>
                      <input
                        className={styles.input}
                        placeholder="deepseek-chat"
                        value={cfg.model}
                        onChange={(e) => setProvider(cap.key, { model: e.target.value })}
                      />
                      <Button
                        variant="outlined"
                        size="s"
                        onClick={() => void loadModels()}
                        disabled={loadingModels}
                      >
                        {loadingModels ? '获取中…' : '获取模型'}
                      </Button>
                    </label>
                    {models.length > 0 ? (
                      <label className={styles.row}>
                        <span className={styles.label}>选择</span>
                        <select
                          className={styles.input}
                          value={cfg.model}
                          onChange={(e) => setProvider(cap.key, { model: e.target.value })}
                        >
                          <option value="">（手动输入）</option>
                          {models.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    {modelError ? <div className={styles.hint}>{modelError}</div> : null}
                    <label className={styles.row}>
                      <span className={styles.label}>流式输出</span>
                      <button
                        type="button"
                        className={styles.switch + (cfg.stream !== false ? ' ' + styles.switchOn : '')}
                        aria-pressed={cfg.stream !== false}
                        onClick={() => setProvider(cap.key, { stream: cfg.stream === false })}
                      >
                        <span className={styles.knob} />
                      </button>
                      <span className={styles.switchHint}>
                        {cfg.stream !== false ? '逐字返回' : '整段返回'}
                      </span>
                    </label>
                  </>
                ) : null}

                {cap.key === 'tts' ? (
                  <label className={styles.row}>
                    <span className={styles.label}>音色</span>
                    <input
                      className={styles.input}
                      placeholder="stella"
                      value={cfg.voice}
                      onChange={(e) => setProvider(cap.key, { voice: e.target.value })}
                    />
                  </label>
                ) : null}
              </>
            )}
          </div>
        )
      })}
      <Button
        variant="outlined"
        size="m"
        onClick={() => {
          // 恢复默认
          ;(['chat', 'tts', 'asr'] as Capability[]).forEach((c) =>
            setProvider(c, { kind: 'deepseek', baseUrl: '', apiKey: '', model: '', voice: '' })
          )
        }}
      >
        全部恢复默认
      </Button>
    </div>
  )
}
