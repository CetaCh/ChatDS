import { renderLog } from './renderLog.js'
import { Button } from '../base/Button.js'
import { Modal } from '../base/Modal.js'
import type { VersionInfo } from '../../services/update/index.js'
import { useTranslate } from '../../i18n/index.js'
import styles from './UpdateDialog.module.css'

export const UpdateDialog = ({
  info,
  onCancel,
  onDownload,
}: {
  info: VersionInfo
  onCancel: () => void
  onDownload: () => void
}) => {
  const t = useTranslate()
  return (
    <Modal
      title={t('updateFound')}
      onClose={onCancel}
      closable={false}
      footer={(close) => (
        <>
          <Button variant="outlined" size="m" onClick={close}>
            {t('updateCancel')}
          </Button>
          <Button
            variant="primary"
            size="m"
            disabled={!info.downloadUrl}
            onClick={() => {
              onDownload()
              close()
            }}
          >
            {t('updateDownload')}
          </Button>
        </>
      )}
    >
      <div className={styles.version}>{info.versionName}</div>
      <div className={styles.log}>
        {info.log ? renderLog(info.log, info.logIsMarkdown) : t('updateNoLog')}
      </div>
    </Modal>
  )
}
