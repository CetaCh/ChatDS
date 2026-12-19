import { Component, type ErrorInfo, type ReactNode } from 'react'

type State = { error: Error | null; info: string }

/**
 * 兜底错误边界：任何子组件抛异常时显示可读信息，而不是整页白屏。
 * 白屏时连返回键都会失效，所以这里必须给出能复制的错误栈。
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, info: '' }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ info: info.componentStack ?? '' })
    // 同时输出到控制台，便于 adb 抓取
    console.error('[ChatDS] 渲染异常:', error, info.componentStack)
  }

  render() {
    const { error, info } = this.state
    if (!error) return this.props.children
    const detail = `${error.name}: ${error.message}\n\n${error.stack ?? ''}\n${info}`
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        padding: '24px 18px', overflowY: 'auto',
        background: '#151517', color: '#E8E8EA',
        fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, lineHeight: 1.6,
      }}>
        <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: '#FF6B6B' }}>
          界面出错了
        </div>
        <div style={{ marginBottom: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {error.message || String(error)}
        </div>
        <div style={{
          maxHeight: '52vh', overflowY: 'auto', padding: 12, borderRadius: 10,
          background: 'rgba(255,255,255,.05)', whiteSpace: 'pre-wrap', wordBreak: 'break-all',
          color: '#9A9AA4', fontSize: 11,
        }}>
          {detail}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(detail).then(
                () => alert('已复制'),
                () => alert('复制失败')
              )
            }}
            style={{ flex: 1, padding: 12, borderRadius: 10, border: '1px solid rgba(255,255,255,.15)', background: 'transparent', color: '#E8E8EA' }}
          >
            复制错误
          </button>
          <button
            type="button"
            onClick={() => location.reload()}
            style={{ flex: 1, padding: 12, borderRadius: 10, border: 0, background: '#5B8CFF', color: '#fff', fontWeight: 600 }}
          >
            重新加载
          </button>
        </div>
      </div>
    )
  }
}
