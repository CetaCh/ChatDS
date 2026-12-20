/**
 * ChatDS Turbo 品牌标识（与 Enhancer 同级）：
 * 双闪电 + 速度线图标，大字 Turbo 斜体粗体渐变，上方小字 ChatDS，下方小字 Output & Compression。
 */
export const TurboMark = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="turbo-mark">
    <defs>
      <linearGradient id="tb-mark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#B8F2FF" />
        <stop offset="0.45" stopColor="#4DC4FF" />
        <stop offset="1" stopColor="#2563FF" />
      </linearGradient>
    </defs>
    {/* 主闪电 */}
    <path d="M14.5 2 L5 14 h5 l-1.5 8 L19 10 h-6 l1.5-8 Z" fill="url(#tb-mark)" />
    {/* 速度线 */}
    <path d="M3 6.5 h4 M2.5 10 h3" stroke="url(#tb-mark)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

export const TurboLockup = ({ compact = false }: { compact?: boolean }) => (
  <span className={compact ? 'turbo-lockup turbo-lockup-compact' : 'turbo-lockup'}>
    <TurboMark size={compact ? 16 : 20} />
    <span className="turbo-lockup-text">
      <span className="turbo-lockup-top">ChatDS</span>
      <span className="turbo-lockup-main">Turbo</span>
      <span className="turbo-lockup-sub">Output &amp; Compression</span>
    </span>
  </span>
)
