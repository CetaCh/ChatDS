import { useState } from 'react'
import {
  setRawEnabled,
  setRawHeaders,
  setRawMergeMode,
  setRawRequest,
  useSettings,
} from '../../services/settings.js'
import styles from './RawRequestSetting.module.css'

/** 请求原数据：覆盖发往 /chat/completions 的请求体与请求头（值 null 表示删除该字段） */
export const RawRequestSetting = () => {
  const enabled = useSettings((s) => s.rawEnabled)
  const mergeMode = useSettings((s) => s.rawMergeMode)
  const request = useSettings((s) => s.rawRequest)
  const headers = useSettings((s) => s.rawHeaders)
  const [showPreview, setShowPreview] = useState(false)

  return (
    <div className={styles.panel}>
      <label className={styles.row}>
        <span className={styles.label}>启用请求原数据覆盖</span>
        <button
          type="button"
          className={styles.switch + (enabled ? ' ' + styles.switchOn : '')}
          aria-pressed={enabled}
          onClick={() => setRawEnabled(!enabled)}
        >
          <span className={styles.knob} />
        </button>
        <span className={styles.hint}>{enabled ? '已开启' : '只使用自动生成的参数'}</span>
      </label>
      <div className={styles.card}>
        <div className={styles.cardTitle}>合并方式</div>
        <div className={styles.radios}>
          <button
            type="button"
            className={styles.radio + (mergeMode === 'merge' ? ' ' + styles.radioOn : '')}
            onClick={() => setRawMergeMode('merge')}
          >
            <span className={styles.dot} />
            <span>
              <b>合并追加</b>
              <small>在自动生成的请求体上深合并（推荐）</small>
            </span>
          </button>
          <button
            type="button"
            className={styles.radio + (mergeMode === 'replace' ? ' ' + styles.radioOn : '')}
            onClick={() => setRawMergeMode('replace')}
          >
            <span className={styles.dot} />
            <span>
              <b>完全替换</b>
              <small>忽略自动生成的请求体，只用下面的 JSON</small>
            </span>
          </button>
        </div>
      </div>
      <div className={styles.card}>
        <div className={styles.cardTitle}>请求体覆盖（JSON）</div>
        <textarea
          className={styles.textarea}
          placeholder={'{\n  "temperature": 0.2,\n  "top_p": 0.9\n}'}
          value={request}
          onChange={(e) => setRawRequest(e.target.value)}
          spellCheck={false}
        />
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btn}
            onClick={() => {
              try {
                setRawRequest(JSON.stringify(JSON.parse(request || '{}'), null, 2))
              } catch {
                /* 无效 JSON 保持原样 */
              }
            }}
          >
            格式化
          </button>
          <button type="button" className={styles.btn} onClick={() => setShowPreview((v) => !v)}>
            {showPreview ? '收起预览' : '预览最终请求'}
          </button>
        </div>
        {showPreview ? (
          <pre className={styles.preview}>
            {(() => {
              try {
                return JSON.stringify(
                  mergeMode === 'replace' ? JSON.parse(request || '{}') : JSON.parse(request || '{}'),
                  null,
                  2
                )
              } catch {
                return '请求体 JSON 无效'
              }
            })()}
          </pre>
        ) : null}
      </div>
      <div className={styles.card}>
        <div className={styles.cardTitle}>额外请求头（JSON）</div>
        <textarea
          className={styles.textarea}
          placeholder={'{ "X-Title": "ChatDS" }'}
          value={headers}
          onChange={(e) => setRawHeaders(e.target.value)}
          spellCheck={false}
        />
        <div className={styles.note}>值为 null 表示删除默认请求头（例如 Authorization）。</div>
      </div>
    </div>
  )
}
