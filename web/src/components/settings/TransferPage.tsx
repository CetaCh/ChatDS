import { useState } from 'react'
import { APPEARANCE_EXAMPLES } from '../../services/appearance/examples.js'
import { buildPack, importPack, packToString } from '../../services/transfer/transfer.js'
import { decodeTransfer, type TransferKind } from '../../services/transfer/code.js'
import { applyAppearance } from '../../services/appearance/appearance.js'
import { showToast } from '../base/toastState.js'
import { Button } from '../base/Button.js'
import { Modal } from '../base/Modal.js'
import styles from './TransferPage.module.css'

type Tab = 'import' | 'export' | 'examples'

const KIND_LABEL: Record<TransferKind, string> = {
  full: '换机导入码（全部数据）',
  cards: '角色卡导入码',
  appearance: '美化导入码',
}

const KIND_DESC: Record<TransferKind, string> = {
  full: '包含全部设置、渠道、书签、角色卡、会话与美化；可勾选是否带上 API Key。',
  cards: '只包含角色卡、群组和「我的形象」。',
  appearance: '只包含自定义美化的全部设置，适合分享主题。',
}

export const TransferPage = () => {
  const [tab, setTab] = useState<Tab>('import')
  const [input, setInput] = useState('')
  const [pasteResult, setPasteResult] = useState<string | null>(null)
  const [exportKind, setExportKind] = useState<TransferKind>('appearance')
  const [withApiKey, setWithApiKey] = useState(false)
  const [exported, setExported] = useState('')
  /** 应用内确认框（替代 window.confirm，WebView 原生框样式不统一） */
  const [confirmState, setConfirmState] = useState<{
    title: string
    desc: string
    onOk: () => void
    okText?: string
  } | null>(null)
  const ask = (title: string, desc: string, onOk: () => void, okText?: string) =>
    setConfirmState({ title, desc, onOk, okText })

  const importText = (text: string) => {
    const pack = decodeTransfer(text.trim())
    if (!pack) {
      setPasteResult('导入码无法解析，请检查是否完整复制。')
      return
    }
    ask('导入确认', KIND_LABEL[pack.kind] + '\n' + KIND_DESC[pack.kind], () => {
      const result = importPack(text.trim())
      if (!result) {
        setPasteResult('导入失败。')
        return
      }
      if (pack.kind === 'appearance') {
        // 美化导入后立即应用，无需刷新
        try {
          const raw = localStorage.getItem('chat-demo:appearance')
          if (raw) applyAppearance(JSON.parse(raw) as Record<string, string | number | boolean>)
        } catch {
          /* ignore */
        }
      }
      setPasteResult(`${KIND_LABEL[pack.kind]}导入成功：写入 ${result.keys.length} 项。${result.note}`)
      if (pack.kind === 'full') {
        ask('需要刷新', '换机导入完成，需要刷新页面让全部设置生效。现在刷新吗？', () => window.location.reload(), '刷新')
      }
    }, '导入')
  }

  const makeExport = () => {
    const pack = buildPack(exportKind, {
      withApiKey: exportKind === 'full' ? withApiKey : false,
      withSessions: false,
    })
    const code = packToString(pack)
    setExported(code)
    return code
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      showToast('已复制导入码')
    } catch {
      showToast('复制失败，请手动选择复制')
    }
  }

  const useExample = (code: string, name: string) => {
    ask(`套用示例主题「${name}」`, '会覆盖当前美化设置。', () => {
      const result = importPack(code)
      if (!result) {
        showToast('示例导入码解析失败')
        return
      }
      try {
        const raw = localStorage.getItem('chat-demo:appearance')
        if (raw) applyAppearance(JSON.parse(raw) as Record<string, string | number | boolean>)
      } catch {
        /* ignore */
      }
      showToast(`已套用：${name}`)
    }, '套用')
  }

  return (
    <div className={styles.page}>
      <div className={styles.tabs}>
        <button
          type="button"
          className={tab === 'import' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
          onClick={() => setTab('import')}
        >
          导入
        </button>
        <button
          type="button"
          className={tab === 'export' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
          onClick={() => setTab('export')}
        >
          导出
        </button>
        <button
          type="button"
          className={tab === 'examples' ? `${styles.tab} ${styles.tabOn}` : styles.tab}
          onClick={() => setTab('examples')}
        >
          示例主题
        </button>
      </div>

      {tab === 'import' ? (
        <>
          <div className={styles.hint}>
            把导入码粘贴到下面，支持换机码、角色卡码、美化码三种（ChatDSX:// 开头，也可直接裸 base64）。
          </div>
          <textarea
            className={styles.codeInput}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="粘贴导入码…"
            rows={5}
          />
          <Button variant="primary" size="l" block onClick={() => importText(input)}>
            导入
          </Button>
          {pasteResult ? <div className={styles.result}>{pasteResult}</div> : null}
        </>
      ) : null}

      {tab === 'export' ? (
        <>
          <div className={styles.hint}>选择要导出的导入码类型：</div>
          <div className={styles.kindList}>
            {(['appearance', 'cards', 'full'] as TransferKind[]).map((k) => (
              <button
                key={k}
                type="button"
                className={exportKind === k ? `${styles.kind} ${styles.kindOn}` : styles.kind}
                onClick={() => {
                  setExportKind(k)
                  setExported('')
                }}
              >
                <span className={styles.kindName}>{KIND_LABEL[k]}</span>
                <span className={styles.kindDesc}>{KIND_DESC[k]}</span>
              </button>
            ))}
          </div>
          {exportKind === 'full' ? (
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={withApiKey}
                onChange={(e) => setWithApiKey(e.target.checked)}
              />
              <span>包含 API Key（注意：导入码会暴露你的 API Key）</span>
            </label>
          ) : null}
          <Button variant="primary" size="l" block onClick={makeExport}>
            生成导入码
          </Button>
          {exported ? (
            <>
              <textarea className={styles.codeOutput} value={exported} readOnly rows={6} />
              <Button variant="outlined" size="m" block onClick={() => copy(exported)}>
                复制导入码
              </Button>
            </>
          ) : null}
        </>
      ) : null}

      {tab === 'examples' ? (
        <>
          <div className={styles.hint}>
            内置 {APPEARANCE_EXAMPLES.length} 个美化主题示例（不含图片），点击直接套用。
          </div>
          <div className={styles.exampleList}>
            {APPEARANCE_EXAMPLES.map((ex) => (
              <div key={ex.name} className={styles.exampleRow}>
                <button type="button" className={styles.exampleName} onClick={() => useExample(ex.code, ex.name)}>
                  {ex.name}
                </button>
                <button type="button" className={styles.exampleCopy} onClick={() => copy(ex.code)}>
                  复制码
                </button>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {confirmState ? (
        <Modal
          title={confirmState.title}
          onClose={() => setConfirmState(null)}
          footer={
            <>
              <Button variant="outlined" size="m" onClick={() => setConfirmState(null)}>
                取消
              </Button>
              <Button
                variant="primary"
                size="m"
                onClick={() => {
                  const fn = confirmState.onOk
                  setConfirmState(null)
                  fn()
                }}
              >
                {confirmState.okText ?? '确定'}
              </Button>
            </>
          }
        >
          <div className={styles.confirmText}>
            {confirmState.desc.split('\n').map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
