import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { pushBack } from '../../app/backStack.js'
import { Button } from '../base/Button.js'
import {
  closeTurboBanner,
  closeTurboDialog,
  useTurboRuntime,
  useTurboToast,
} from '../../services/turboRuntime.js'
import {
  resolveTurboPermission,
  setTurboSystemResult,
  useTurboSystem,
} from '../../services/turboSystem.js'
import styles from './TurboOverlay.module.css'

/** ChatDS Turbo 的界面效果：弹窗、顶部横幅、轻提示（由回复里的指令触发） */
export const TurboOverlay = () => {
  const { dialog, banner, particleTick, particleKind, card } = useTurboRuntime()
  const { id: toastId, text: toastText } = useTurboToast()
  const { pending, result } = useTurboSystem()
  const request = pending[0]
  // 可选资源（如允许共享的会话）：默认全选，用户可取消
  const [selected, setSelected] = useState<string[]>([])
  const choicesKey = request?.choices?.map((c) => c.id).join(',') ?? ''
  useEffect(() => {
    setSelected(request?.choices?.map((c) => c.id) ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choicesKey])

  // 弹窗打开时接入返回键栈
  useEffect(() => {
    if (!dialog) return
    return pushBack(() => closeTurboDialog())
  }, [dialog])

  // 横幅 6 秒后自动消失
  useEffect(() => {
    if (!banner) return
    const timer = window.setTimeout(() => closeTurboBanner(), 6000)
    return () => window.clearTimeout(timer)
  }, [banner])

  return createPortal(
    <>
      {dialog ? (
        <div className={styles.overlay} onClick={() => closeTurboDialog()}>
          <div className={styles.dialog} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className={styles.dialogTitle}>{dialog.title}</div>
            {dialog.body ? <div className={styles.dialogBody}>{dialog.body}</div> : null}
            {dialog.html ? (
              <iframe
                className={styles.htmlFrame}
                title="turbo-html-dialog"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;font:14px -apple-system,system-ui,sans-serif;color:inherit}</style></head><body>${dialog.html}</body></html>`}
              />
            ) : null}
            <div className={styles.dialogActions}>
              <Button variant="primary" size="m" onClick={() => closeTurboDialog()}>
                知道了
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {banner ? (
        <div className={styles.banner} role="status" onClick={() => closeTurboBanner()}>
          {banner.text}
        </div>
      ) : null}
      {request ? (
        <div className={styles.overlay} onClick={() => void resolveTurboPermission(request.id, false)}>
          <div className={styles.dialog} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className={styles.dialogTitle}>允许 Turbo 执行系统操作？</div>
            <div className={styles.dialogBody}>{request.detail}</div>
            {request.choices && request.choices.length > 0 ? (
              <div className={styles.choices}>
                <div className={styles.choicesHint}>选择允许共享的会话：</div>
                {request.choices.map((c) => (
                  <label key={c.id} className={styles.choice}>
                    <input
                      type="checkbox"
                      checked={selected.includes(c.id)}
                      onChange={(e) =>
                        setSelected((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)
                        )
                      }
                    />
                    <span className={styles.choiceLabel}>{c.label}</span>
                  </label>
                ))}
              </div>
            ) : null}
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => void resolveTurboPermission(request.id, false)}
              >
                拒绝
              </button>
              <Button
                variant="primary"
                size="m"
                onClick={() => void resolveTurboPermission(request.id, true, selected)}
              >
                允许
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className={styles.overlay} onClick={() => setTurboSystemResult(null)}>
          <div className={styles.dialog} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className={styles.dialogTitle}>Turbo 读取结果</div>
            <div className={styles.dialogBody}>{result}</div>
            <div className={styles.dialogActions}>
              <Button variant="primary" size="m" onClick={() => setTurboSystemResult(null)}>
                关闭
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {particleTick > 0 ? (
        <div key={particleTick} className={styles.particles} aria-hidden="true">
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className={styles.particle}
              style={{
                left: `${(i * 37) % 100}%`,
                animationDelay: `${(i % 8) * 0.12}s`,
                animationDuration: `${1.6 + (i % 5) * 0.3}s`,
                fontSize: `${10 + (i % 4) * 6}px`,
              }}
            >
              {particleKind === 'star' ? '✦' : particleKind === 'snow' ? '❄' : '•'}
            </span>
          ))}
        </div>
      ) : null}
      {card ? (
        <div className={styles.cardOverlay} onClick={() => useTurboRuntime.setState({ card: null })}>
          <div className={styles.cardBox} onClick={(e) => e.stopPropagation()}>
            {card.items.map((item, idx) => {
              if (item.kind === 'steps')
                return (
                  <ol key={idx} className={styles.cardSteps}>
                    {item.items.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ol>
                )
              if (item.kind === 'checklist')
                return (
                  <ul key={idx} className={styles.cardChecklist}>
                    {item.items.map((x, i) => (
                      <li key={i}>☐ {x}</li>
                    ))}
                  </ul>
                )
              if (item.kind === 'table')
                return (
                  <table key={idx} className={styles.cardTable}>
                    <tbody>
                      {item.rows.map((row, ri) => (
                        <tr key={ri}>
                          {row.map((cell, ci) => (
                            <td key={ci}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              if (item.kind === 'slider')
                return (
                  <div key={idx} className={styles.cardSlider}>
                    <input type="range" min={0} max={100} defaultValue={item.value} className={styles.sliderInput} />
                  </div>
                )
              if (item.kind === 'select')
                return (
                  <select key={idx} className={styles.widgetInput} defaultValue={item.options[0] ?? ''}>
                    {item.options.map((o, oi) => (<option key={oi} value={o}>{o}</option>))}
                  </select>
                )
              if (item.kind === 'radio')
                return (
                  <div key={idx} className={styles.widgetGroup}>
                    {item.options.map((o, oi) => (
                      <label key={oi}><input type="radio" name={`turbo-radio-${idx}`} /> {o}</label>
                    ))}
                  </div>
                )
              if (item.kind === 'checkbox')
                return (
                  <div key={idx} className={styles.widgetGroup}>
                    {item.options.map((o, oi) => (
                      <label key={oi}><input type="checkbox" /> {o}</label>
                    ))}
                  </div>
                )
              if (item.kind === 'input')
                return <input key={idx} className={styles.widgetInput} placeholder={item.placeholder} />
              if (item.kind === 'toggle')
                return (
                  <div key={idx} className={styles.widgetGroup}>
                    <label><input type="checkbox" defaultChecked={item.on} /> 开关</label>
                  </div>
                )
              if (item.kind === 'timer')
                return <div key={idx} className={styles.cardText}>计时器：{item.seconds} 秒</div>
              if (item.kind === 'counter')
                return <div key={idx} className={styles.cardText}>计数器初始值：{item.start}</div>
              if (item.kind === 'rating')
                return <div key={idx} className={styles.widgetGroup}>{Array.from({ length: item.max }).map((_, i) => (<span key={i} style={{ fontSize: 24 }}>☆</span>))}</div>
              if (item.kind === 'gauge')
                return <div key={idx} className={styles.cardText}>仪表值：{item.value}</div>
              if (item.kind === 'spinner')
                return <div key={idx} className={styles.widgetGroup}><span className={styles.spinner} /></div>
              if (item.kind === 'button')
                return (
                  <div key={idx} className={styles.widgetGroup}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.widgetBtn}>{item.label}</a>
                  </div>
                )
              if (item.kind === 'battery')
                return <div key={idx} className={styles.cardText}>电量</div>
              if (item.kind === 'tabs')
                return (
                  <div key={idx} className={styles.cardTabs}>
                    {item.tabs.map((tab, ti) => (
                      <div key={ti} className={styles.cardTab}>
                        <b>{tab.label}</b>
                        <span>{tab.content}</span>
                      </div>
                    ))}
                  </div>
                )
              return (
                <div key={idx} className={styles.cardText}>
                  {item.text}
                </div>
              )
            })}
            <div className={styles.cardActions}>
              <Button variant="primary" size="s" onClick={() => useTurboRuntime.setState({ card: null })}>
                关闭
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {toastText ? (
        <div key={toastId} className={styles.toast} role="status">
          {toastText}
        </div>
      ) : null}
    </>,
    document.body
  )
}
