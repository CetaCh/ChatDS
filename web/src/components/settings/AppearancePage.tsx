import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { APPEARANCE_ITEMS, type AppearanceGroup, type AppearanceItem } from '../../services/appearance/registry.js'
import {
  clearSessionAppearance,
  getSessionAppearance,
  setSessionAppearanceItem,
  useAppearance,
} from '../../services/appearance/appearance.js'
import { useChatStore } from '../../services/chat/store.js'
import { IconBookmarkOutline16, IconChevronRightOutline14, IconCloseOutline16 } from '../base/icons.js'
import styles from './AppearancePage.module.css'

const GROUP_ORDER: AppearanceGroup[] = ['background', 'bubble', 'text', 'border', 'animation', 'misc']

const GROUP_LABEL: Record<AppearanceGroup, string> = {
  background: '背景',
  bubble: '气泡',
  text: '文字',
  border: '描边与面板',
  animation: '动效',
  misc: '其他',
}

export const AppearancePage = () => {
  const t = useTranslate()
  const values = useAppearance((s) => s.values)
  const set = useAppearance((s) => s.set)
  const resetGroup = useAppearance((s) => s.resetGroup)
  const resetAll = useAppearance((s) => s.resetAll)
  const [open, setOpen] = useState<AppearanceGroup | null>('background')
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<'global' | 'session'>('global')
  const activeId = useChatStore((s) => s.activeId)
  const activeTitle = useChatStore((s) => s.sessions.find((x) => x.id === s.activeId)?.title ?? '')
  const [sessionOverrides, setSessionOverrides] = useState<Record<string, unknown>>({})
  useEffect(() => {
    setSessionOverrides({ ...getSessionAppearance(activeId) })
  }, [activeId, scope])

  /** 当前作用域下的取值：会话模式下优先会话覆盖，否则全局值 */
  const effective = (id: string) =>
    scope === 'session' && Object.hasOwn(sessionOverrides, id)
      ? (sessionOverrides[id] as string | number | boolean)
      : values[id]

  const write = (id: string, value: string | number | boolean) => {
    if (scope === 'session' && activeId) {
      setSessionAppearanceItem(activeId, id, value)
      setSessionOverrides((prev) => ({ ...prev, [id]: value }))
      return
    }
    set(id, value)
  }

  const q = query.trim().toLowerCase()
  const grouped = useMemo(() => {
    const map: Record<AppearanceGroup, AppearanceItem[]> = {
      background: [], bubble: [], text: [], border: [], animation: [], misc: [],
    }
    for (const item of APPEARANCE_ITEMS) {
      if (q && !item.label.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) continue
      map[item.group].push(item)
    }
    return map
  }, [q])

  const renderControl = (item: AppearanceItem) => {
    const v = effective(item.id)
    if (item.kind === 'color') {
      const color = typeof v === 'string' && v ? v : '#000000'
      return (
        <span className={styles.colorControl}>
          <input
            type="color"
            className={styles.colorInput}
            value={color}
            onChange={(e) => write(item.id, e.target.value)}
            aria-label={item.label}
          />
          {typeof v === 'string' && v ? (
            <button type="button" className={styles.clearColor} aria-label="清除" onClick={() => write(item.id, '')}>
              <IconCloseOutline16 />
            </button>
          ) : null}
        </span>
      )
    }
    if (item.kind === 'toggle') {
      return (
        <button
          type="button"
          role="switch"
          aria-checked={!!v}
          className={v ? `${styles.switch} ${styles.on}` : styles.switch}
          onClick={() => write(item.id, !v)}
        >
          <span className={styles.knob} />
        </button>
      )
    }
    if (item.kind === 'select') {
      return (
        <select
          className={styles.select}
          value={String(v)}
          onChange={(e) => write(item.id, e.target.value)}
          aria-label={item.label}
        >
          {(item.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )
    }
    if (item.kind === 'number') {
      const num = Number(v)
      return (
        <span className={styles.numberControl}>
          <input
            type="range"
            className={styles.range}
            min={item.min ?? 0}
            max={item.max ?? 100}
            step={item.step ?? 1}
            value={num}
            onChange={(e) => write(item.id, Number(e.target.value))}
            aria-label={item.label}
          />
          <input
            type="number"
            className={styles.numInput}
            min={item.min}
            max={item.max}
            step={item.step ?? 1}
            value={num}
            onChange={(e) => {
              const n = Number(e.target.value)
              if (Number.isFinite(n)) write(item.id, n)
            }}
            aria-label={item.label}
          />
          {item.unit ? <span className={styles.unit}>{item.unit}</span> : null}
        </span>
      )
    }
    if (item.kind === 'image') {
      return (
        <input
          type="text"
          className={styles.textInput}
          value={String(v ?? '')}
          placeholder="图片 URL"
          onChange={(e) => write(item.id, e.target.value)}
          aria-label={item.label}
        />
      )
    }
    return (
      <input
        type="text"
        className={styles.textInput}
        value={String(v ?? '')}
        onChange={(e) => write(item.id, e.target.value)}
        aria-label={item.label}
      />
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.searchBar}>
        <input
          className={styles.searchInput}
          type="search"
          placeholder={t('settingsSearchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className={styles.scopeRow}>
        <span className={styles.scopeLabel}>应用到</span>
        <div className={styles.scopeSeg}>
          <button
            type="button"
            className={scope === 'global' ? `${styles.scopeBtn} ${styles.scopeOn}` : styles.scopeBtn}
            onClick={() => setScope('global')}
          >
            全局
          </button>
          <button
            type="button"
            className={scope === 'session' ? `${styles.scopeBtn} ${styles.scopeOn}` : styles.scopeBtn}
            disabled={!activeId}
            onClick={() => setScope('session')}
          >
            当前会话{activeTitle ? `：${activeTitle.slice(0, 8)}` : ''}
          </button>
        </div>
        {scope === 'session' && activeId ? (
          <button
            type="button"
            className={styles.resetGroup}
            onClick={() => {
              clearSessionAppearance(activeId)
              setSessionOverrides({})
            }}
          >
            清除会话设置
          </button>
        ) : null}
      </div>
      <div className={styles.totalRow}>
        <span>共 {APPEARANCE_ITEMS.length} 项自定义{scope === 'session' ? '（本次会话）' : ''}</span>
        <button type="button" className={styles.resetAll} onClick={resetAll}>全部恢复默认</button>
      </div>
      {GROUP_ORDER.map((group) => {
        const items = grouped[group]
        if (items.length === 0) return null
        const expanded = open === group || !!q
        return (
          <div key={group} className={styles.group}>
            <div className={styles.groupHead}>
              <button
                type="button"
                className={styles.groupTitle}
                onClick={() => setOpen(open === group ? null : group)}
              >
                <span className={expanded ? `${styles.chev} ${styles.chevOpen}` : styles.chev}>
                  <IconChevronRightOutline14 />
                </span>
                <span>{GROUP_LABEL[group]}</span>
                <span className={styles.count}>{items.length}</span>
              </button>
              <button type="button" className={styles.resetGroup} onClick={() => resetGroup(group)}>
                重置
              </button>
            </div>
            {expanded ? (
              <div className={styles.card}>
                {items.map((item) => (
                  <div key={item.id} className={styles.row}>
                    <div className={styles.rowMain}>
                      <span className={styles.rowLabel}>{item.label}</span>
                      {item.hint ? <span className={styles.rowHint}>{item.hint}</span> : null}
                    </div>
                    <div className={styles.rowControl}>{renderControl(item)}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

/** 设置入口行图标占位，避免未使用导入告警 */
export const AppearanceIcon = IconBookmarkOutline16
