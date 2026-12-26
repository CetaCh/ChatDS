import { useTranslate } from '../../i18n/index.js'
import {
  setThinkingDepth,
  setReplyWordLimit,
  setStepTokenLimit,
  useSettings,
} from '../../services/settings.js'
import styles from './TokenControlPage.module.css'

const DEPTHS: { value: '' | 'low' | 'medium' | 'high'; key: 'setTokenDepthDefault' | 'setTokenDepthLow' | 'setTokenDepthMedium' | 'setTokenDepthHigh' }[] = [
  { value: '', key: 'setTokenDepthDefault' },
  { value: 'low', key: 'setTokenDepthLow' },
  { value: 'medium', key: 'setTokenDepthMedium' },
  { value: 'high', key: 'setTokenDepthHigh' },
]

/** Token 控制：思考深度 / 回复字数上限 / 单步 Token 上限 */
export const TokenControlPage = () => {
  const t = useTranslate()
  const depth = useSettings((s) => s.thinkingDepth)
  const wordLimit = useSettings((s) => s.replyWordLimit)
  const tokenLimit = useSettings((s) => s.stepTokenLimit)

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.title}>{t('setTokenDepthTitle')}</div>
        <div className={styles.hint}>{t('setTokenDepthHint')}</div>
        <div className={styles.segments}>
          {DEPTHS.map((d) => (
            <button
              key={d.value || 'default'}
              type="button"
              className={depth === d.value ? `${styles.seg} ${styles.segOn}` : styles.seg}
              onClick={() => setThinkingDepth(d.value)}
            >
              {t(d.key)}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.card}>
        <div className={styles.title}>{t('setReplyWordLimitTitle')}</div>
        <div className={styles.hint}>{t('setReplyWordLimitHint')}</div>
        <div className={styles.row}>
          <input
            className={styles.input}
            type="number"
            min={0}
            value={wordLimit || ''}
            placeholder={t('setTokenNoLimit')}
            onChange={(e) => setReplyWordLimit(Number(e.target.value) || 0)}
          />
          <span className={styles.unit}>{t('setTokenWordUnit')}</span>
        </div>
      </div>
      <div className={styles.card}>
        <div className={styles.title}>{t('setStepTokenLimitTitle')}</div>
        <div className={styles.hint}>{t('setStepTokenLimitHint')}</div>
        <div className={styles.row}>
          <input
            className={styles.input}
            type="number"
            min={0}
            value={tokenLimit || ''}
            placeholder={t('setTokenNoLimit')}
            onChange={(e) => setStepTokenLimit(Number(e.target.value) || 0)}
          />
          <span className={styles.unit}>token</span>
        </div>
      </div>
    </div>
  )
}
