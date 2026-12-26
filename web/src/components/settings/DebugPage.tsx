import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  clearLog,
  formatTime,
  getLog,
  logCounts,
  logText,
  subscribeLog,
  type LogKind,
} from '../../services/debug/log.js'
import { executeDirective, performTurboStep } from '../../services/turboLoop.js'
import { TURBO_FEATURES } from '../../services/turbo.js'
import { setTurboBypassPermission } from '../../services/turboSystem.js'
import { logTool } from '../../services/debug/log.js'
import { showToast } from '../base/toastState.js'
import { copyText } from '../../utils/clipboard.js'
import styles from './DebugPage.module.css'

/** 工具测试用的常用指令（不调用 AI，直接在本机执行） */
const TOOL_PRESETS: { label: string; name: string; args: string }[] = [
  { label: '时间', name: 'time', args: '' },
  { label: '重复展开', name: 'repeat_3', args: 'hello' },
  { label: '分隔线', name: 'divider', args: '1' },
  { label: 'Toast 提示', name: 'toast', args: '测试提示' },
  { label: '清单', name: 'checklist', args: '项目一; 项目二; 项目三' },
  { label: '列目录', name: 'list', args: '.' },
  { label: '列图片', name: 'images', args: '.' },
  { label: '天气', name: 'weather', args: '北京' },
]

type Tab = 'log' | 'tool'

/** 设置 → 调试：日志查看（ui/tool/api）与 Turbo 工具测试 */
export const DebugPage = () => {
  const t = useTranslate()
  const [tab, setTab] = useState<Tab>('log')
  const [kind, setKind] = useState<LogKind | 'all'>('all')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [toolName, setToolName] = useState('time')
  const [toolArgs, setToolArgs] = useState('')
  const [toolOutput, setToolOutput] = useState('')
  const [toolRunning, setToolRunning] = useState(false)
  // 逐项测试全部 Turbo 工具：一次测一项，结果出来点了「下一个」再继续
  const [batchRunning, setBatchRunning] = useState(false)
  const [batchIndex, setBatchIndex] = useState(-1)
  const [batchResults, setBatchResults] = useState<{ name: string; ok: boolean }[]>([])
  /** 逐项测试的可复制纯文本日志 */
  const [batchLog, setBatchLog] = useState('')
  /** 用户反馈：工具名 → 成功/失败 */
  const [feedback, setFeedback] = useState<Record<string, 'ok' | 'bad'>>({})
  const listRef = useRef<HTMLDivElement>(null)

  // 订阅日志变化
  useSyncExternalStore(subscribeLog, getLog, getLog)
  const items = getLog()
  const counts = logCounts()
  const filtered = kind === 'all' ? items : items.filter((e) => e.kind === kind)

  // 打开时滚到底
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [tab, kind])

  const copy = async (text?: string) => {
    const ok = await copyText(text ?? logText(kind === 'all' ? undefined : kind))
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      showToast(t('copied'))
    } else {
      showToast('复制失败')
    }
  }

  /** 直接执行一条 Turbo 工具指令（不经过模型） */
  const runTool = async (name: string, args: string) => {
    if (toolRunning) return
    setToolRunning(true)
    setToolOutput('执行中…')
    try {
      const result = await performTurboStep('__debug__', [{ name, args }], { silent: true })
      const steps = result.steps.map((s) => `${s.status === 'error' ? '✗' : '✓'} ${s.name} → ${s.result ?? ''}`)
      const out = steps.length ? steps.join('\n') : '（无工具结果）'
      setToolOutput(out)
    } catch (e) {
      setToolOutput('✗ ' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setToolRunning(false)
    }
  }

  /** 为每个 Turbo 能力构造一条测试指令（不调用 AI）；返回 null 表示跳过 */
  const buildTestCall = (id: string): { name: string; args: string } | null => {
    // 系统/交互类给一个合理默认参数，避免空参数解析失败
    const special: Record<string, { name: string; args: string }> = {
      timeNow: { name: 'time', args: '' },
      locationRead: { name: 'location', args: '' },
      weather: { name: 'weather', args: '北京' },
      fileList: { name: 'list', args: '.' },
      fileRead: { name: 'read', args: 'note.txt' },
      fileWrite: { name: 'write', args: 'test.txt; 测试内容' },
      camera: { name: 'camera', args: '' },
      heartRate: { name: 'heart', args: '' },
      memory: { name: 'memory', args: 'days=1; depth=5' },
      imageList: { name: 'images', args: '.' },
      imageRead: { name: 'image', args: 'pic.png' },
      imageShow: { name: 'imageview', args: 'pic.png' },
      clipboard: { name: 'clipboard', args: '' },
      clipboardWrite: { name: 'clipboardwrite', args: 'hello' },
      share: { name: 'share', args: '测试分享' },
      vibrate: { name: 'vibrate', args: '200' },
      notify: { name: 'notify', args: '标题; 内容' },
      openApp: { name: 'openapp', args: 'com.android.settings' },
      flashlight: { name: 'flashlight', args: 'on' },
      wifi: { name: 'wifi', args: '' },
      battery: { name: 'battery', args: '' },
      screen: { name: 'screen', args: '' },
      stop: { name: 'stop', args: '' },
    }
    if (special[id]) return special[id]
    // 其余工具直接按语法示例取指令名与括号内参数
    const meta = TURBO_FEATURES.find((f) => f.id === id)
    if (!meta) return null
    const syn = meta.syntax.trim()
    const m = /^([\w!]+?)(?:\((.*)\))?$/.exec(syn)
    if (!m) return null
    let name = m[1]
    let args = m[2] ?? ''
    // 带数字后缀的示例（repeat_100 等）降低数字，避免测试输出太长
    name = name.replace(/_(\d+)$/, (_, n) => '_' + Math.min(Number(n), 3))
    return { name, args }
  }

  /** 全部待测工具（固定顺序，不随渲染变化） */
  const toolQueue = useMemo(
    () =>
      TURBO_FEATURES.map((f) => ({ id: f.id, call: buildTestCall(f.id) })).filter(
        (x): x is { id: string; call: { name: string; args: string } } => x.call !== null
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const currentTool = batchIndex >= 0 ? toolQueue[batchIndex] : null

  /** 一键测试全部 Turbo 工具：免确认、不调用 AI，逐个执行并记录 */
  /** 测试队列里的第 i 项：只跑这一项，等用户点「下一个」再继续 */
  const runOne = async (i: number) => {
    const item = toolQueue[i]
    if (!item || batchRunning) return
    setBatchIndex(i)
    setBatchRunning(true)
    setBatchResults([])
    setTurboBypassPermission(true)
    const started = Date.now()
    let ok = false
    try {
      // silent：只执行、不把弹窗/横幅/粒子等效果弹到界面上
      const res = await performTurboStep('__debug__', [{ name: item.call.name, args: item.call.args }], { silent: true })
      const step = res.steps[0]
      let resultText = step?.result ?? ''
      ok = !!step && step.status !== 'error'
      if (!step) {
        const direct = await executeDirective(item.call.name, item.call.args, { silent: true })
        if (direct) {
          ok = direct.ok && !/^失败/.test(direct.result)
          resultText = direct.result
        }
      }
      logTool(item.call.name, item.call.args, resultText || '已执行', ok, Date.now() - started)
    } catch (e) {
      logTool(item.call.name, item.call.args, e instanceof Error ? e.message : String(e), false, Date.now() - started)
      ok = false
    }
    setTurboBypassPermission(false)
    setBatchRunning(false)
    setBatchResults([{ name: item.id, ok }])
    const t = new Date()
    const time = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`
    setBatchLog((prev) => `${prev}[${time}] ${ok ? '✓' : '✗'} ${item.id} ← ${item.call.name}(${item.call.args})\n`)
  }

  /** 开始逐项测试：从第一项开始 */
  const startStepper = () => {
    setFeedback({})
    setBatchResults([])
    setBatchLog('')
    void runOne(0)
  }

  /** 当前项有结果后：继续下一项 */
  const nextStep = () => {
    const next = batchIndex + 1
    if (next < toolQueue.length) void runOne(next)
  }

  const tabs = useMemo(
    () => [
      { id: 'log' as Tab, label: t('debugTabLog') },
      { id: 'tool' as Tab, label: t('debugTabTool') },
    ],
    [t]
  )
  const kindTabs: { id: LogKind | 'all'; label: string; count: number }[] = [
    { id: 'all', label: t('debugKindAll'), count: items.length },
    { id: 'ui', label: t('debugKindUi'), count: counts.ui },
    { id: 'tool', label: t('debugKindTool'), count: counts.tool },
    { id: 'api', label: t('debugKindApi'), count: counts.api },
  ]

  return (
    <div className={styles.page}>
      <div className={styles.tabBar} role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            className={tab === x.id ? `${styles.tab} ${styles.tabOn}` : styles.tab}
            onClick={() => setTab(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>

      {tab === 'log' ? (
        <>
          <div className={styles.toolbar}>
            <div className={styles.kindRow}>
              {kindTabs.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  className={kind === k.id ? `${styles.kind} ${styles.kindOn}` : styles.kind}
                  onClick={() => setKind(k.id)}
                >
                  {k.label}
                  <span className={styles.kindCount}>{k.count}</span>
                </button>
              ))}
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.btn}
                onClick={() => void copy()}
              >
                {copied ? t('copied') : t('copyLog')}
              </button>
              <button
                type="button"
                className={styles.btn}
                onClick={() => {
                  clearLog()
                  setExpanded(null)
                }}
              >
                {t('clearLog')}
              </button>
            </div>
          </div>

          <div className={styles.list} ref={listRef}>
            {filtered.length === 0 ? (
              <div className={styles.empty}>{t('debugLogEmpty')}</div>
            ) : (
              filtered.map((e, i) => {
                const expandedNow = expanded === i
                return (
                  <div key={`${e.t}-${i}`} className={styles.rowWrap}>
                    <div className={styles.rowLine}>
                      <button
                        type="button"
                        className={e.msg.startsWith('✗') ? `${styles.row} ${styles.rowErr}` : styles.row}
                        onClick={() => setExpanded(expandedNow ? null : i)}
                      >
                        <span className={styles.time}>{formatTime(e.t)}</span>
                        <span className={`${styles.tag} ${styles['tag_' + e.kind]}`}>{e.kind}</span>
                        <span className={styles.msg}>{e.msg}</span>
                      </button>
                      <button
                        type="button"
                        className={styles.rowCopy}
                        aria-label={t('copyLog')}
                        onClick={() => {
                          const one = `[${formatTime(e.t)}] [${e.kind}/${e.tag}] ${e.msg}${e.detail ? '\n    ' + e.detail.replace(/\n/g, '\n    ') : ''}`
                          void copy(one)
                        }}
                      >
                        ⧉
                      </button>
                    </div>
                    {expandedNow && e.detail ? (
                      <pre className={styles.detail}>{e.detail}</pre>
                    ) : null}
                  </div>
                )
              })
            )}
          </div>
        </>
      ) : (
        <>
          <div className={styles.testTitle}>{t('debugToolTestTitle')}</div>
          <div className={styles.testHint}>{t('debugToolTestHint')}</div>
          <div className={styles.stepperBar}>
            <button
              type="button"
              className={styles.runAllBtn}
              disabled={batchRunning}
              onClick={() => startStepper()}
            >
              {t('debugRunOneByOne')}
            </button>
            <span className={styles.stepCount}>
              {batchIndex >= 0 ? `${batchIndex + 1} / ${toolQueue.length}` : `0 / ${toolQueue.length}`}
            </span>
          </div>
          {currentTool ? (
            <div className={styles.batchResult}>
              <div className={styles.batchRow}>
                <span className={batchResults[0]?.ok ? styles.batchOk : styles.batchBad}>
                  {batchResults.length === 0 ? '…' : batchResults[0].ok ? '✓' : '✗'}
                </span>
                <span className={styles.batchName}>{currentTool.id}</span>
                {batchRunning ? (
                  <span className={styles.fbAutoBad}>{t('debugToolRunning')}</span>
                ) : batchResults[0]?.ok ? (
                  feedback[currentTool.id] ? (
                    <span className={feedback[currentTool.id] === 'ok' ? styles.fbOk : styles.fbBad}>
                      {feedback[currentTool.id] === 'ok' ? t('debugFeedbackOk') : t('debugFeedbackBad')}
                    </span>
                  ) : (
                    <span className={styles.fbBtns}>
                      <button
                        type="button"
                        className={styles.fbBtn}
                        onClick={() => setFeedback((f) => ({ ...f, [currentTool.id]: 'ok' }))}
                      >
                        {t('debugFeedbackOk')}
                      </button>
                      <button
                        type="button"
                        className={`${styles.fbBtn} ${styles.fbBtnBad}`}
                        onClick={() => setFeedback((f) => ({ ...f, [currentTool.id]: 'bad' }))}
                      >
                        {t('debugFeedbackBad')}
                      </button>
                    </span>
                  )
                ) : (
                  <span className={styles.fbAutoBad}>{t('debugFeedbackAutoFail')}</span>
                )}
              </div>
              <div className={styles.nextRow}>
                <button
                  type="button"
                  className={styles.fbBtn}
                  onClick={() => void copy(batchLog || '（暂无测试结果）')}
                >
                  {t('debugCopyResult')}
                </button>
                {batchIndex + 1 < toolQueue.length ? (
                  <button
                    type="button"
                    className={styles.runBtn}
                    disabled={batchRunning}
                    onClick={() => nextStep()}
                  >
                    {t('debugNextTool')}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
          <div className={styles.presetRow}>
            {TOOL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className={styles.preset}
                onClick={() => {
                  setToolName(p.name)
                  setToolArgs(p.args)
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className={styles.testForm}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{t('debugToolName')}</span>
              <input
                className={styles.input}
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                placeholder="time / repeat_3 / toast …"
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{t('debugToolArgs')}</span>
              <input
                className={styles.input}
                value={toolArgs}
                onChange={(e) => setToolArgs(e.target.value)}
                placeholder="(可选)"
              />
            </label>
            <button
              type="button"
              className={styles.runBtn}
              disabled={toolRunning || !toolName.trim()}
              onClick={() => void runTool(toolName.trim(), toolArgs)}
            >
              {toolRunning ? t('debugToolRunning') : t('debugToolRun')}
            </button>
          </div>
          <div className={styles.outputHead}>
            <span className={styles.outputLabel}>{t('debugToolOutput')}</span>
            <button
              type="button"
              className={styles.fbBtn}
              disabled={!toolOutput}
              onClick={() => void copy(toolOutput || '')}
            >
              {t('copyLog')}
            </button>
          </div>
          <pre className={styles.output}>{toolOutput || t('debugToolNoOutput')}</pre>
        </>
      )}
    </div>
  )
}
