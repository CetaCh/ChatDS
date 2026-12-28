import { useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  useChannels,
  useChannelDefault,
  setChannelDefault,
  addChannel,
  updateChannel,
  type Channel,
  type ChannelProtocol,
} from '../../services/providers/channels.js'
import { DeepSeekLogin } from './DeepSeekLogin.js'
import styles from './ProviderPanel.module.css'

const PROTOCOLS: { value: ChannelProtocol; label: string }[] = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'responses', label: 'Responses' },
]

const protoLabel = (p: ChannelProtocol) => PROTOCOLS.find((x) => x.value === p)?.label ?? p

/** 新对话默认：沿用上次 / 固定默认 */
const DefaultSection = () => {
  const t = useTranslate()
  const list = useChannels((s) => s.list)
  const def = useChannelDefault()
  const active = list.find((c) => c.id === def.channelId) ?? list.find((c) => c.enabled)
  return (
    <div className={styles.group}>
      <div className={styles.groupLabel}>{t('channelNewDefault')}</div>
      <div className={styles.card}>
        <div className={styles.segmented}>
          <button
            type="button"
            className={def.mode === 'last' ? `${styles.seg} ${styles.segOn}` : styles.seg}
            onClick={() => setChannelDefault({ mode: 'last' })}
          >
            {t('channelFollowLast')}
          </button>
          <button
            type="button"
            className={def.mode === 'fixed' ? `${styles.seg} ${styles.segOn}` : styles.seg}
            onClick={() => setChannelDefault({ mode: 'fixed' })}
          >
            {t('channelFixedDefault')}
          </button>
        </div>
        <div className={styles.defaultRow}>
          <span className={styles.chipIcon}>{(active?.name ?? '?').slice(0, 1)}</span>
          <span className={styles.defaultName}>
            {active ? `${active.name} · ${protoLabel(active.protocol)}` : t('channelNoChannel')}
          </span>
        </div>
      </div>
      <div className={styles.note}>{t('channelDefaultNote')}</div>
    </div>
  )
}

/** 单个渠道卡片 */
const ChannelCard = ({
  c,
  onOpen,
}: {
  c: Channel
  onOpen: (c: Channel) => void
}) => (
  <button type="button" className={styles.channelRow} onClick={() => onOpen(c)}>
    <span className={styles.chipIcon}>{(c.name || '?').slice(0, 1)}</span>
    <span className={styles.channelMain}>
      <span className={styles.channelName}>{c.name}</span>
      <span className={styles.channelSub}>
        {c.official === 'deepseek'
          ? c.apiKey
            ? `API Key · ${c.apiKey.slice(0, 6)}…${c.apiKey.slice(-4)}`
            : 'API Key'
          : c.official
            ? `${c.official === 'openai' ? 'ChatGPT' : 'Claude'} ${'订阅'}`
            : `${protoLabel(c.protocol)} · ${c.models.length} 个模型`}
      </span>
    </span>
    {c.enabled ? <span className={styles.dot} /> : null}
    <span className={styles.chev}>›</span>
  </button>
)

/** 渠道详情页 */
const ChannelDetail = ({
  channel,
  onBack,
  onEdit,
}: {
  channel: Channel
  onBack: () => void
  onEdit: () => void
}) => {
  const t = useTranslate()
  return (
    <div className={styles.page}>
      <div className={styles.detailHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>‹</button>
        <span className={styles.detailTitle}>{channel.name}</span>
        <button type="button" className={styles.editBtn} onClick={onEdit}>✎</button>
      </div>
      <div className={styles.detailStatus}>
        <span className={channel.enabled ? styles.dot : `${styles.dot} ${styles.dotOff}`} />
        {channel.enabled ? t('channelAvailable') : t('channelUnavailable')} · {channel.baseUrl || t('channelNoBaseUrl')}
      </div>
      <div className={styles.stats}>
        <div className={styles.stat}>
          <div className={styles.statV}>{channel.models.length}</div>
          <div className={styles.statL}>{t('channelModels')}</div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statV}>{protoLabel(channel.protocol)}</div>
          <div className={styles.statL}>{t('channelProtocol')}</div>
        </div>
      </div>
      <div className={styles.groupLabel}>{t('channelConnection')}</div>
      <div className={styles.card}>
        <div className={styles.infoRow}>
          <span className={styles.infoK}>Base URL</span>
          <span className={styles.infoV}>{channel.baseUrl || '—'}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoK}>API Key</span>
          <span className={styles.infoV}>{channel.apiKey ? t('channelSaved') : '—'}</span>
        </div>
      </div>
      <div className={styles.groupLabel}>{`${t('channelModels')} · ${channel.models.length}`}</div>
      <div className={styles.card}>
        {channel.models.length === 0 ? (
          <div className={styles.note}>{t('channelNoModels')}</div>
        ) : (
          channel.models.map((m) => (
            <div key={m} className={styles.modelRow}>
              <span className={styles.modelName}>{m}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

/** 编辑渠道页 */
const ChannelEditor = ({
  channel,
  isNew,
  onBack,
}: {
  channel: Channel
  isNew: boolean
  onBack: () => void
}) => {
  const t = useTranslate()
  const [name, setName] = useState(channel.name)
  const [protocol, setProtocol] = useState<ChannelProtocol>(channel.protocol)
  const [baseUrl, setBaseUrl] = useState(channel.baseUrl)
  const [apiKey, setApiKeyValue] = useState(channel.apiKey)
  const [showKey, setShowKey] = useState(false)
  const [headers, setHeaders] = useState(channel.headers)
  const [models, setModels] = useState(channel.models)
  const [newModel, setNewModel] = useState('')

  const save = () => {
    const payload = {
      name: name.trim() || '未命名渠道',
      protocol,
      baseUrl: baseUrl.trim(),
      apiKey: apiKey.trim(),
      headers: headers.filter((h) => h.name.trim()),
      models,
      enabled: !!apiKey.trim() && models.length > 0,
    }
    if (isNew) addChannel(payload)
    else updateChannel(channel.id, payload)
    onBack()
  }

  return (
    <div className={styles.page}>
      <div className={styles.detailHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>‹</button>
        <span className={styles.detailTitle}>{isNew ? t('channelAdd') : t('channelEdit')}</span>
      </div>

      <div className={styles.groupLabel}>{t('channelBasic')}</div>
      <div className={styles.card}>
        <div className={styles.field}>
          <div className={styles.fieldLabel}>{t('channelName')}</div>
          <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className={styles.field}>
          <div className={styles.fieldLabel}>{t('channelProtocol')}</div>
          <div className={styles.segmented}>
            {PROTOCOLS.map((p) => (
              <button
                key={p.value}
                type="button"
                className={protocol === p.value ? `${styles.seg} ${styles.segOn}` : styles.seg}
                onClick={() => setProtocol(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.groupLabel}>{t('channelConnection')}</div>
      <div className={styles.card}>
        <div className={styles.field}>
          <div className={styles.fieldLabel}>Base URL</div>
          <input className={styles.input} value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" />
        </div>
        <div className={styles.field}>
          <div className={styles.fieldLabelRow}>
            <span className={styles.fieldLabel}>API Key</span>
            <button type="button" className={styles.linkBtn} onClick={() => setShowKey((v) => !v)}>
              {showKey ? '隐藏' : '显示'}
            </button>
          </div>
          <input
            className={styles.input}
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKeyValue(e.target.value)}
            placeholder="sk-..."
          />
        </div>
      </div>

      <div className={styles.groupLabel}>{t('channelHeaders')}</div>
      <div className={styles.card}>
        {headers.map((h, i) => (
          <div key={i} className={styles.headerRow}>
            <input
              className={styles.input}
              value={h.name}
              placeholder={t('channelHeaderName')}
              onChange={(e) =>
                setHeaders(headers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
              }
            />
            <input
              className={styles.input}
              value={h.value}
              placeholder={t('channelHeaderValue')}
              onChange={(e) =>
                setHeaders(headers.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))
              }
            />
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => setHeaders(headers.filter((_, j) => j !== i))}
            >
              {t('channelDelete')}
            </button>
          </div>
        ))}
        <button
          type="button"
          className={styles.addInline}
          onClick={() => setHeaders([...headers, { name: '', value: '' }])}
        >
          + {t('channelAddHeader')}
        </button>
      </div>

      <div className={styles.groupLabel}>{`${t('channelModels')} · ${models.length}`}</div>
      <div className={styles.card}>
        {models.map((m) => (
          <div key={m} className={styles.modelRow}>
            <span className={styles.modelName}>{m}</span>
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => setModels(models.filter((x) => x !== m))}
            >
              ×
            </button>
          </div>
        ))}
        <div className={styles.headerRow}>
          <input
            className={styles.input}
            value={newModel}
            placeholder={t('channelAddModel')}
            onChange={(e) => setNewModel(e.target.value)}
          />
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => {
              const v = newModel.trim()
              if (!v) return
              setModels(models.includes(v) ? models : [...models, v])
              setNewModel('')
            }}
          >
            {t('channelAdd')}
          </button>
        </div>
      </div>

      <div className={styles.saveBar}>
        <button type="button" className={styles.saveBtn} onClick={save}>{t('save')}</button>
      </div>
    </div>
  )
}

/** 模型/渠道管理页（设置 → 服务商与 API） */
export const ProviderPanel = ({ onBack }: { onBack?: () => void }) => {
  const t = useTranslate()
  const [view, setView] = useState<{ kind: 'list' } | { kind: 'detail'; id: string } | { kind: 'edit'; id?: string }>({ kind: 'list' })
  const all = useChannels((s) => s.list)
  const official = all.filter((c) => c.official === 'deepseek' || c.official === 'openai')
  const subs = all.filter((c) => c.official === 'claude')
  const custom = all.filter((c) => !c.official)
  const [loginOpen, setLoginOpen] = useState(false)

  const visible = useMemo(() => all, [all])

  if (view.kind === 'detail') {
    const c = visible.find((x) => x.id === view.id)
    if (c) {
      return (
        <ChannelDetail
          channel={c}
          onBack={() => setView({ kind: 'list' })}
          onEdit={() => setView({ kind: 'edit', id: c.id })}
        />
      )
    }
  }
  if (view.kind === 'edit') {
    const c = view.id ? visible.find((x) => x.id === view.id) : undefined
    const base: Channel = c ?? {
      id: '',
      name: '新渠道',
      protocol: 'openai',
      baseUrl: '',
      apiKey: '',
      headers: [],
      models: [],
      enabled: false,
    }
    return (
      <ChannelEditor
        channel={base}
        isNew={!c}
        onBack={() => setView(c ? { kind: 'detail', id: base.id } : { kind: 'list' })}
      />
    )
  }

  return (
    <div className={styles.page}>
      <DefaultSection />
      <div className={styles.groupLabel}>{t('channelOfficial')}</div>
      <div className={styles.card}>
        {official.map((c) => (
          <ChannelCard key={c.id} c={c} onOpen={(x) => setView({ kind: 'detail', id: x.id })} />
        ))}
      </div>
      {subs.length > 0 ? (
        <>
          <div className={styles.groupLabel}>{t('channelSubs')}</div>
          <div className={styles.card}>
            {subs.map((c) => (
              <ChannelCard key={c.id} c={c} onOpen={(x) => setView({ kind: 'detail', id: x.id })} />
            ))}
          </div>
        </>
      ) : null}
      <div className={styles.groupLabel}>{t('channelCustom')}</div>
      <div className={styles.card}>
        {custom.map((c) => (
          <ChannelCard key={c.id} c={c} onOpen={(x) => setView({ kind: 'detail', id: x.id })} />
        ))}
        <button
          type="button"
          className={styles.addChannel}
          onClick={() => setView({ kind: 'edit' })}
        >
          + {t('channelAdd')}
        </button>
      </div>
      {onBack ? (
        <div className={styles.footerBack}>
          <button type="button" className={styles.linkBtn} onClick={onBack}>‹ {t('setBack')}</button>
        </div>
      ) : null}
      <DeepSeekLogin open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  )
}
