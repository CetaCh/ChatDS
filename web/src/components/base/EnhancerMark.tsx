/**
 * ChatDS Enhancer 品牌锁屏（大字 + 小字）：
 * 大字 Enhancer 斜体粗体渐变，上方小字 ChatDS，下方小字 Designed For DeepSeek，
 * 配闪电星芒图标，突出主题。
 */
export const EnhancerMark = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="enhancer-mark">
    <defs>
      <linearGradient id="en-mark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#CFE0FF" />
        <stop offset="0.45" stopColor="#6E97FF" />
        <stop offset="1" stopColor="#2B52FF" />
      </linearGradient>
    </defs>
    <path d="M30 3 L12 27 h10 l-4 18 L38 20 h-10 l2-17 Z" transform="translate(-2 -2) scale(0.62)" fill="url(#en-mark)" />
    <path d="M41 4 l2.6 5.4 L49 12 l-5.4 2.6 L41 20 l-2.6-5.4 L33 12 l5.4-2.6 L41 4Z" transform="translate(-1 -1) scale(0.48)" fill="url(#en-mark)" opacity="0.95" />
  </svg>
)

export const EnhancerLockup = ({ compact = false }: { compact?: boolean }) => (
  <span className={compact ? 'enhancer-lockup enhancer-lockup-compact' : 'enhancer-lockup'}>
    <EnhancerMark size={compact ? 16 : 20} />
    <span className="enhancer-lockup-text">
      <span className="enhancer-lockup-top">ChatDS</span>
      <span className="enhancer-lockup-main">Enhancer</span>
      <span className="enhancer-lockup-sub">Designed For DeepSeek</span>
    </span>
  </span>
)
