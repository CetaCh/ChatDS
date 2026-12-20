import { useEffect, useState } from 'react'
import { pushBack } from '../../app/backStack.js'
import { useTranslate } from '../../i18n/index.js'

/** 帮助与反馈文档地址（官网文档页） */
export const DOC_URL = 'https://cetach.github.io/ChatDS/doc.html'

/** 帮助与反馈：在 WebView 里打开文档，适配返回键 */
export const HelpPage = ({ onBack }: { onBack: () => void }) => {
  const t = useTranslate()
  const [open, setOpen] = useState(false)

  // 打开文档时把返回键交给「关闭文档」
  useEffect(() => {
    if (!open) return
    return pushBack(() => setOpen(false))
  }, [open])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 16px 0' }}>
      <div style={{ fontSize: 17, fontWeight: 600 }}>{t('helpTitle')}</div>
      <p style={{ fontSize: 13.5, color: 'var(--dsw-alias-label-second)', lineHeight: 1.7, margin: 0 }}>
        {t('helpDesc')}
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          height: 46, borderRadius: 14, border: 'none', cursor: 'pointer',
          background: 'var(--dsw-alias-button-primary-bg)', color: '#fff', fontSize: 15, fontWeight: 600,
        }}
      >
        {t('helpOpen')}
      </button>
      <a
        href="https://github.com/CetaCh/ChatDS/issues"
        target="_blank"
        rel="noopener noreferrer"
        style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--dsw-alias-button-primary-bg)' }}
      >
        {t('helpFeedback')}
      </a>
      {open ? (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 2000, background: 'var(--dsw-alias-bg-base)',
            display: 'flex', flexDirection: 'column',
          }}
        >
          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '10px 12px', borderBottom: '1px solid var(--dsw-alias-border-l2)',
            }}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                height: 34, padding: '0 12px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l2)',
                background: 'transparent', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', fontSize: 14,
              }}
            >
              {t('helpBack')}
            </button>
            <div style={{ fontSize: 15, fontWeight: 600 }}>{t('helpTitle')}</div>
          </div>
          <iframe
            title={t('helpTitle')}
            src={DOC_URL}
            style={{ flex: 1, width: '100%', border: 0, background: 'transparent' }}
          />
        </div>
      ) : null}
    </div>
  )
}
