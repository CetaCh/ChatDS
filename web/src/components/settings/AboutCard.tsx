import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { renderLog } from '../update/renderLog.js'
import { CURRENT_CHANGELOG, CHANGELOG_IS_MARKDOWN } from '../../services/changelog.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import { fetchLatestVersion, type VersionInfo } from '../../services/update/index.js'
import { UpdateDialog } from '../update/UpdateDialog.js'
import { IconChevronRightOutline14, IconCheckedOutline14, IconChangelogOutline16 } from '../base/icons.js'
import logoUrl from '../../assets/logo.png'
import styles from './AboutCard.module.css'

/** 版本号直接写死在包里，发版时改这里即可（构建时由 rspack DefinePlugin 注入） */
declare const __APP_VERSION__: string
declare const __APP_VERSION_CODE__: number

const currentInfo = (): { version: string; code: number } => {
  // 优先用原生返回的真实包信息，保证设置里显示的版本与安装包一致
  try {
    const raw = (window as unknown as { DSFC_NATIVE?: { info?: () => string } }).DSFC_NATIVE?.info?.()
    if (raw) {
      const o = JSON.parse(raw)
      const code = parseInt(o.versionCode, 10)
      if (Number.isFinite(code) && code > 0) {
        return { version: String(o.version ?? '—'), code }
      }
    }
  } catch {
    /* ignore */
  }
  return {
    version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '—',
    code: typeof __APP_VERSION_CODE__ === 'number' ? __APP_VERSION_CODE__ : 0,
  }
}

/** 关于：分组卡片风格（与设置页其他页面一致） */
export const AboutCard = () => {
  const t = useTranslate()
  const [checking, setChecking] = useState(false)
  const [latest, setLatest] = useState<VersionInfo | null>(null)
  const [{ version, code }] = useState(currentInfo)
  const [log, setLog] = useState<string | null>(null)
  const [changelogOpen, setChangelogOpen] = useState(false)
  const hasStatusLog = typeof (window as unknown as { DSFC_NATIVE?: { statusLog?: () => string } }).DSFC_NATIVE?.statusLog === 'function'
  const year = new Date().getFullYear()

  const check = async () => {
    if (checking) return
    setChecking(true)
    try {
      const info = await fetchLatestVersion()
      if (info.versionCode > code) {
        setLatest(info)
      } else {
        showToast(t('aboutUpToDate'))
      }
    } catch {
      showToast(t('aboutCheckFailed'))
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <img className={styles.heroLogo} src={logoUrl} width={72} height={72} alt="" />
        <div className={styles.heroName}>ChatDS</div>
        <div className={styles.heroVer}>
          {t('aboutVersion')} {version}
          <span className={styles.heroCode}>（{code}）</span>
        </div>
      </div>

      <div className={styles.groupTitle}>{t('aboutVersion')}</div>
      <div className={styles.card}>
        <button type="button" className={styles.row} disabled={checking} onClick={() => void check()}>
          <span className={styles.rowTitle}>{checking ? t('aboutChecking') : t('aboutCheckUpdate')}</span>
          <span className={styles.rowValue}>
            {version}（{code}）
          </span>
          <span className={styles.rowChev}>
            <IconChevronRightOutline14 />
          </span>
        </button>
        <button
          type="button"
          className={styles.row + ' ' + styles.rowBorder}
          aria-expanded={changelogOpen}
          onClick={() => setChangelogOpen((v) => !v)}
        >
          <span className={styles.rowIcon} aria-hidden="true">
            <IconChangelogOutline16 />
          </span>
          <span className={styles.rowTitle}>{t('aboutChangelog')}</span>
          <span className={styles.rowValue}>{t('aboutChangelogSub')}</span>
          <span className={styles.rowChev + (changelogOpen ? ' ' + styles.rowChevOpen : '')}>
            <IconChevronRightOutline14 />
          </span>
        </button>
      </div>
      {changelogOpen ? (
        <div className={styles.changelogCard}>
          <div className={styles.changelogHead}>
            <span className={styles.changelogBadge}>{version}</span>
          </div>
          {CURRENT_CHANGELOG ? (
            <div className={styles.changelogBody}>{renderLog(CURRENT_CHANGELOG, CHANGELOG_IS_MARKDOWN)}</div>
          ) : (
            <div className={styles.changelogLoading}>{t('aboutChangelogEmpty')}</div>
          )}
        </div>
      ) : null}

      {hasStatusLog ? (
        <>
          <div className={styles.groupTitle}>{t('aboutDebug')}</div>
          <div className={styles.card}>
            <button type="button" className={styles.row} onClick={() => setLog(String((window as any).DSFC_NATIVE?.statusLog?.() ?? ''))}>
              <span className={styles.rowTitle}>{t('aboutStatusLog')}</span>
              <span className={styles.rowValue}>{t('aboutView')}</span>
              <span className={styles.rowChev}>
                <IconChevronRightOutline14 />
              </span>
            </button>
          </div>
        </>
      ) : null}
      {log !== null ? (
        <div className={styles.card} style={{ marginTop: 10 }}>
          <pre className={styles.log}>{log || t('aboutNoLog')}</pre>
          <div style={{ padding: '0 16px 14px' }}>
            <Button variant="outlined" size="s" onClick={() => setLog(null)}>{t('aboutHide')}</Button>
          </div>
        </div>
      ) : null}

      <div className={styles.groupTitle}>{t('aboutLicense')}</div>
      <div className={styles.card}>
        <div className={styles.infoRow}>
          <span className={styles.infoTitle}>{t('aboutFramework')}</span>
          <span className={styles.infoValue}>DeepSeek chat-demo（MIT）</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoTitle}>{t('aboutModifiedBy')}</span>
          <span className={styles.infoValue}>CetaCh</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoTitle}>{t('aboutLicenseName')}</span>
          <span className={styles.infoValue}>MIT License</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoTitle}>{t('aboutFonts')}</span>
          <span className={styles.infoValue}>MiSans · Tourney (OFL)</span>
        </div>
      </div>
      <p className={styles.note}>
        {t('aboutFramework')} DeepSeek chat-demo (MIT License) · CetaCh
      </p>
      <p className={styles.note}>{t('aboutCopyright', { year })}</p>
      <p className={styles.noteDim}>{t('aboutDisclaimer')}</p>

      {latest ? (
        <UpdateDialog
          info={latest}
          onCancel={() => setLatest(null)}
          onDownload={() => {
            try {
              window.open(latest.downloadUrl, '_blank')
            } catch {
              showToast(t('aboutOpenLinkFailed'))
            }
          }}
        />
      ) : null}
    </div>
  )
}
