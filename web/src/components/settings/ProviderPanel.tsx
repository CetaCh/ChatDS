import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
import { Button } from '../base/Button.js'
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
        {c.official
          ? c.apiKey
            ? `API Key · ${c.apiKey.slice(0, 6)}…${c.apiKey.slice(-4)}`
            : `${protoLabel(c.protocol)} · API Key`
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
    <div key={`detail-${channel.id}`} className={`${styles.page} ${styles.viewIn}`}>
      <div className={styles.detailHead}>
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
      <div className={styles.footerBack}>
        <button type="button" className={styles.linkBtn} onClick={onBack}>‹ {t('setBack')}</button>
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
  const [fetching, setFetching] = useState(false)
  const [fetchMsg, setFetchMsg] = useState('')

  const autoFetch = async () => {
    const base = baseUrl.trim().replace(/\/$/, '')
    const key = apiKey.trim()
    if (!base) {
      setFetchMsg(t('channelFetchNeedBase'))
      return
    }
    setFetching(true)
    setFetchMsg('')
    try {
      const headersObj: Record<string, string> = { Accept: 'application/json' }
      if (protocol === 'anthropic') {
        headersObj['x-api-key'] = key
        headersObj['anthropic-version'] = '2023-06-01'
      } else {
        headersObj.Authorization = 'Bearer ' + key
      }
      headers.filter((h) => h.name.trim()).forEach((h) => {
        headersObj[h.name.trim()] = h.value
      })
      const res = await fetch(base + '/models', { headers: headersObj })
      if (!res.ok) throw new Error(String(res.status))
      const json = (await res.json()) as { data?: { id?: string }[] }
      const ids = (json.data ?? []).map((m) => m?.id).filter((x): x is string => !!x)
      if (ids.length === 0) throw new Error('empty')
      setModels((prev) => Array.from(new Set([...prev, ...ids])))
      setFetchMsg(t('channelFetchDone').replace('{n}', String(ids.length)))
    } catch {
      setFetchMsg(t('channelFetchFailed'))
    } finally {
      setFetching(false)
    }
  }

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
    <div key={`edit-${channel.id}`} className={`${styles.page} ${styles.viewIn}`}>
      <div className={styles.detailHead}>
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
        <button
          type="button"
          className={styles.addInline}
          disabled={fetching}
          onClick={autoFetch}
        >
          {fetching ? t('channelFetching') : t('channelFetchAuto')}
        </button>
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
            {t('add')}
          </button>
        </div>
      </div>

      {fetchMsg ? <div className={styles.note}>{fetchMsg}</div> : null}

      <div className={styles.saveBar}>
        <Button variant="primary" size="l" block onClick={save}>
          {t('save')}
        </Button>
      </div>
      <div className={styles.footerBack}>
        <button type="button" className={styles.linkBtn} onClick={onBack}>‹ {t('setBack')}</button>
      </div>
    </div>
  )
}

/** 模型/渠道管理页（设置 → 服务商与 API） */
export const ProviderPanel = ({
  onViewChange,
  backRef,
  listHeader,
  listFooter,
}: {
  /** 当前是否在内层页面（详情/编辑），用于让外层顶部返回键逐层回退 */
  onViewChange?: (nested: boolean) => void
  /** 外层顶部返回键调用：若在内层页面则回退一层并返回 true */
  backRef?: { current: (() => boolean) | null }
  /** 仅列表页显示的内容（API Key 区等） */
  listHeader?: ReactNode
  /** 仅列表页底部显示的内容（设备设置、返回按钮等） */
  listFooter?: ReactNode
}) => {
  const t = useTranslate()
  const [view, setView] = useState<{ kind: 'list' } | { kind: 'detail'; id: string } | { kind: 'edit'; id?: string }>({ kind: 'list' })
  const viewRef = useRef(view)
  viewRef.current = view
  useEffect(() => {
    onViewChange?.(view.kind !== 'list')
  }, [view.kind])
  useEffect(() => {
    if (!backRef) return
    backRef.current = () => {
      const v = viewRef.current
      if (v.kind === 'list') return false
      if (v.kind === 'edit') {
        const id = v.id
        setView(id ? { kind: 'detail', id } : { kind: 'list' })
      } else {
        setView({ kind: 'list' })
      }
      return true
    }
    return () => {
      backRef.current = null
    }
  }, [backRef])
  const all = useChannels((s) => s.list)
  const official = all.filter((c) => !!c.official)
  const custom = all.filter((c) => !c.official)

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
    <div key="list" className={`${styles.page} ${styles.viewIn}`}>
      {listHeader}
      <DefaultSection />
      <div className={styles.groupLabel}>{t('channelOfficial')}</div>
      <div className={styles.card}>
        {official.map((c) => (
          <ChannelCard key={c.id} c={c} onOpen={(x) => setView({ kind: 'detail', id: x.id })} />
        ))}
      </div>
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
      {listFooter}
    </div>
  )
}
