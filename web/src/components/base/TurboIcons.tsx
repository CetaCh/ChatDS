/**
 * ChatDS Turbo 能力图标：每个能力一个独立线框 SVG（16px，currentColor）。
 * 与 TurboMark 闪电/速度线同一风格：圆角线框、统一 1.3 描边。
 */
import type { TurboFeatureId } from '../../services/turbo.js'

const S = (children: React.ReactNode) => (
  <svg width={16} height={16} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
    {children}
  </svg>
)
const P = (d: string, extra?: React.SVGProps<SVGPathElement>) => (
  <path d={d} stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" {...extra} />
)

const ICONS: Record<TurboFeatureId, React.ReactNode> = {
  repeat: <>{P('M2.5 6.5h11M11 3.5l2.5 3L11 9.5')}{P('M13.5 9.5h-11M5 6.5 2.5 9.5 5 12.5')}</>,
  macro: <>{P('M3 8h1.5m2 0h1.5m2 0H12M12 5.5 14.5 8 12 10.5')}</>,
  echo: <>{P('M2.5 5c2 0 3-1 3-2.5M2.5 8c3.5 0 5.5-2 5.5-5M2.5 11c5 0 8-3 8-8')}</>,
  range: <>{P('M2.5 12.5 6 6l3 4 4-7')}{P('M10.5 3.5h2.5V6')}</>,
  loop: <>{P('M12.5 5.5A5 5 0 1 0 13 10.5')}{P('M13 2.5v3h-3')}</>,
  template: <>{P('M3 2.5h10v11H3z')}{P('M5.5 6h5M5.5 8.5h5M5.5 11h3')}</>,
  lineRepeat: <>{P('M2.5 4.5h11M2.5 8h11M2.5 11.5h7')}</>,
  wordRepeat: <>{P('M2 8h4M6 6v4M8 8h3M11 6v4M13 8h1')}</>,
  charRepeat: <>{P('M3 8h2.5m3 0H11m3 0h1')}</>,
  pattern: <>{P('M2.5 4h11M2.5 8h11M2.5 12h11', { strokeDasharray: '2 2' })}</>,
  lorem: <>{P('M3 3.5h10M3 6.5h10M3 9.5h10M3 12.5h6')}</>,
  placeholder: <>{P('M8 2.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2.5 13.5c0-2 2.5-3 5.5-3s5.5 1 5.5 3')}</>,
  mirror: <>{P('M8 2v12M6 4.5 2.5 8 6 11.5M10 4.5 13.5 8 10 11.5')}</>,
  sequence: <>{P('M2.5 11.5h2v-2h2v-2h2v-2h2v-2h2')}{P('M11.5 3.5h2v2')}</>,
  count: <>{P('M3 4h10M3 8h10M3 12h10')}{P('M6 2.5v11', { strokeDasharray: '1.5 2' })}</>,
  summaryLine: <>{P('M2.5 4h11M2.5 8h8M2.5 12h5')}</>,
  title: <>{P('M3 4h10M8 4v8M6 12h4')}</>,
  caption: <>{P('M3 5h10M4.5 8h7M5.5 11h5')}</>,
  highlight: <>{P('M2.5 11.5h11v2h-11z')}{P('M5 3.5 11 9.5M8 2.5 13.5 8')}</>,
  badge: <>{P('M8 2 13 4v4c0 3-2.3 5-5 6-2.7-1-5-3-5-6V4l5-2z')}{P('M5.5 8 7.3 9.8 10.5 6.5')}</>,
  callout: <>{P('M2.5 4.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7z')}{P('M8 4.5v4M8 10.8v.2')}</>,
  inlineNote: <>{P('M2.5 8h11M5 4.5v7M8 4.5v7M11 4.5v7')}</>,
  toast: <>{P('M2.5 8a5.5 5.5 0 1 1 11 0 5.5 5.5 0 0 1-11 0z')}{P('M8 5v3.5M8 10.8v.2')}</>,
  dialog: <>{P('M2.5 3.5h11v9h-11z')}{P('M5.5 6H10.5M5.5 9H8.5')}</>,
  confirm: <>{P('M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M5.5 8 7.2 9.7 10.5 6.5')}</>,
  alertStyle: <>{P('M8 2.5 14 13H2L8 2.5z')}{P('M8 6v3.5M8 11.4v.2')}</>,
  banner: <>{P('M2.5 3.5h11v4h-11z')}{P('M8 7.5v6M5.5 13.5h5')}</>,
  particle: <>{P('M8 3v2M8 11v2M3 8h2M11 8h2')}{P('M4.5 4.5 6 6M10 10l1.5 1.5M11.5 4.5 10 6M6 10l-1.5 1.5')}</>,
  css: <>{P('M4 2.5 3 13.5h10l-1-11H4z')}{P('M5.5 6h5M5.5 8.5h5M5 11h4')}</>,
  cssVar: <>{P('M3 8h2M11 8h2M6 8a2 2 0 1 0 4 0 2 2 0 0 0-4 0z')}</>,
  cssTheme: <>{P('M8 2.5a5.5 5.5 0 1 0 0 11c1.2 0 2-.8 2-1.8 0-.8-.5-1.2-.5-1.9 0-.9.8-1.5 1.8-1.5h.5a2 2 0 0 0 1.7-2.6A5.5 5.5 0 0 0 8 2.5z')}</>,
  cssFont: <>{P('M3 12.5 6.5 3.5 10 12.5M4.4 9h4.2')}{P('M11.5 7.5v5M11.5 9.5c.6-.8 2.3-.8 2.3.8v2.2')}</>,
  cssAnimation: <>{P('M8 3v10M3 8h10')}{P('M5 5 11 11M11 5 5 11', { strokeDasharray: '1.5 2.5' })}</>,
  cssLayout: <>{P('M2.5 3.5h11v9h-11z')}{P('M2.5 7h11M7 7v5.5')}</>,
  cssHide: <>{P('M2.5 8c1.6-2.5 3.7-3.8 5.5-3.8S12 5.5 13.5 8c-1.6 2.5-3.7 3.8-5.5 3.8S4.1 10.5 2.5 8z')}{P('M3 3l10 10')}</>,
  cssShow: <>{P('M2.5 8c1.6-2.5 3.7-3.8 5.5-3.8S12 5.5 13.5 8c-1.6 2.5-3.7 3.8-5.5 3.8S4.1 10.5 2.5 8z')}{P('M8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z')}</>,
  cssScroll: <>{P('M3 3.5h10v9H3z')}{P('M12 5.5v3M12 5.5l-1 -1M12 5.5l1 -1')}</>,
  cssHighlight: <>{P('M3 4.5h10v2H3z', { opacity: .9 })}</>,
  cssPrint: <>{P('M4 6V2.5h8V6M4 10.5H2.5V6h11v4.5H12')}{P('M5 9.5h6v4H5z')}</>,
  cssMark: <>{P('M8 2.5 9.8 6.2l4.2.6-3 3 .7 4.2L8 12.1 4.3 14l.7-4.2-3-3 4.2-.6L8 2.5z')}</>,
  cssGlow: <>{P('M8 4v8M4 8h8')}{P('M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5', { strokeDasharray: '1 2' })}</>,
  cssCard: <>{P('M2.5 4.5h11v7h-11z')}{P('M5 7h6M5 9.2h4')}</>,
  cssTable: <>{P('M2.5 3.5h11v9h-11zM2.5 7h11M6.5 3.5v9M10 3.5v9')}</>,
  cssCode: <>{P('M5.5 5 2.5 8l3 3M10.5 5l3 3-3 3M9 4 7 12')}</>,
  copyBlock: <>{P('M5 5h7v7.5H5z')}{P('M3.5 10.5V3.5H11')}</>,
  download: <>{P('M8 2.5v7M5.5 7 8 9.5 10.5 7M2.5 12.5h11')}</>,
  link: <>{P('M6.5 9.5a2.5 2.5 0 0 0 3.5 0l2-2a2.5 2.5 0 0 0-3.5-3.5l-1 1M9.5 6.5a2.5 2.5 0 0 0-3.5 0l-2 2a2.5 2.5 0 0 0 3.5 3.5l1-1')}</>,
  progress: <>{P('M2.5 6.5h11v3h-11z')}{P('M2.5 6.5h6v3h-6z', { fill: 'currentColor', stroke: 'none' })}</>,
  steps: <>{P('M2.5 8h2M5.5 8h2M8.5 8h2M11.5 8h2')}{P('M4 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', { opacity: 0 })}</>,
  checklist: <>{P('M2.5 4.5h2v2h-2zM2.5 9.5h2v2h-2zM6 5.5h7M6 10.5h7')}{P('M5.7 5.3l.7.6 1.2-1.2')}</>,
  table: <>{P('M2.5 3.5h11v9h-11zM2.5 6.5h11M5.5 6.5v6M8 6.5v6M10.5 6.5v6')}</>,
  tabs: <>{P('M2.5 4.5h3.5v7H2.5z')}{P('M6 4.5h7.5v7H6z')}</>,
  keyboard: <>{P('M2.5 4.5h11v7h-11z')}{P('M4.5 7h1M7 7h1M9.5 7h1M5 9.5h6')}</>,
  shortcut: <>{P('M4 2.5h8a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5z')}{P('M5.5 6h4M7.5 6v4.5')}</>,
  confetti: <>{P('M3 13l3-3M5 9l2 2M10 3l.8 2.2L13 6l-2.2.8L10 9l-.8-2.2L7 6l2.2-.8L10 3z')}{P('M3.5 4.5 4 5M12 11l.5.5')}</>,
  timeNow: <>{P('M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M8 5v3.2l2 1.2')}</>,
  locationRead: <>{P('M8 14s4.5-4 4.5-7a4.5 4.5 0 1 0-9 0c0 3 4.5 7 4.5 7z')}{P('M8 5.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z')}</>,
  weather: <>{P('M4.5 12h7a2.8 2.8 0 0 0 .3-5.6A4 4 0 0 0 4 6.8 2.7 2.7 0 0 0 4.5 12z')}{P('M8 2v1')}</>,
  fileList: <>{P('M3.5 2.5h6l3 3v8h-9z')}{P('M6 7h4M6 9.5h4M6 12h2')}</>,
  fileRead: <>{P('M3.5 2.5h6l3 3v8h-9z')}{P('M6 8.5h4M6 11h3')}</>,
  memory: <>{P('M8 2.8a3.2 3.2 0 0 1 3.2 3.2v1.1a2.6 2.6 0 1 1 0 5.1v.6a3.2 3.2 0 0 1-6.4 0V6a3.2 3.2 0 0 1 3.2-3.2z')}{P('M8 8v4')}</>,
  fileWrite: <>{P('M3.5 2.5h6l3 3v8h-9z')}{P('M6 11l4-4 1.5 1.5-4 4H6v-1.5z')}</>,
  camera: <>{P('M2.5 5.5h2l1-1.5h5l1 1.5h2v7h-11z')}{P('M8 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z')}</>,
  heartRate: <>{P('M8 13.5S2.5 10.2 2.5 6.3A3 3 0 0 1 8 4.6a3 3 0 0 1 5.5 1.7c0 3.9-5.5 7.2-5.5 7.2z')}{P('M4.8 8h1.7l.8-1.5.9 2.5.8-1h2')}</>,
  imageList: <>{P('M3 3.5h10v9H3z')}{P('M5.5 7.2l2 2 1.5-1.5 2 2.2')}{P('M10.5 5.8h.01')}</>,
  imageRead: <>{P('M3 3.5h10v9H3z')}{P('M5.5 9.5l2.5-2.5 1.2 1.2 1.8-1.8 1.5 1.5')}{P('M10.8 5.6h.01')}</>,
  imageShow: <>{P('M2 8s2.5-4 6-4 6 4 6 4-2.5 4-6 4-6-4-6-4z')}{P('M8 6.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z')}</>,
  cssBlock: <>{P('M3 2.5h10v11H3z')}{P('M5.5 6h5M5.5 8.5h5')}</>,
  htmlBlock: <>{P('M5.5 4 2.5 8l3 4M10.5 4l3 4-3 4')}</>,
  htmlDialog: <>{P('M3 2.5h10v8H3z')}{P('M6 13.5h4M8 10.5v3')}</>,
  stop: <>{P('M4 4h8v8H4z')}</>,
  pad: <>{P('M2.5 8h2M6 8h4M11.5 8h2')}{P('M6 5.5v5M10 5.5v5')}</>,
  prefix: <>{P('M2.5 4.5h4M2.5 8h11M2.5 11.5h11')}</>,
  suffix: <>{P('M9.5 4.5h4M2.5 8h11M9.5 11.5h4')}</>,
  indent: <>{P('M2.5 4.5h11M6 8h7.5M6 11.5h7.5')}{P('M4 6.5v3')}</>,
  wrap: <>{P('M2.5 5h11M2.5 8h8a2 2 0 1 1 0 4H8')}</>,
  numlist: <>{P('M3 4.5h1v3M3 7.5h1M6 6h7M6 9.5h7M6 12.5h4')}</>,
  bullet: <>{P('M3 5h1M6 5h7M3 8h1M6 8h7M3 11h1M6 11h7')}</>,
  join: <>{P('M2.5 8h3M10.5 8h3')}{P('M8 5v6M6.5 6.5 8 8l1.5-1.5M6.5 9.5 8 8l1.5 1.5')}</>,
  split: <>{P('M8 2.5v11M5 5 2.5 8 5 11M11 5l2.5 3L11 11')}</>,
  dedup: <>{P('M3 4.5h7M3 8h5M3 11.5h3')}{P('M11 3.5 13.5 6 11 8.5')}</>,
  trimm: <>{P('M2.5 4h11M2.5 8h6M2.5 12h11')}</>,
  wrapcase: <>{P('M4 5h5l2 2-2 2H4M4 9h5M9 13l2-2 2 2')}</>,
  divider: <>{P('M2.5 8h11')}</>,
  mark: <>{P('M3 11l6-6 3 3-6 6H3z')}{P('M8 5l3 3')}</>,
  strike: <>{P('M3 8h10M4 5.5h8M4 10.5h8')}</>,
  underline: <>{P('M5 3v5a3 3 0 0 0 6 0V3')}{P('M3.5 13.5h9')}</>,
  italic: <>{P('M6 3h6M4 13h6M9.5 3 6.5 13')}</>,
  bold: <>{P('M4.5 3h4a2.5 2.5 0 0 1 0 5h-4zM4.5 8h4.5a2.5 2.5 0 0 1 0 5H4.5z')}</>,
  quote: <>{P('M3 4.5h3v3H3zM9 4.5h3v3H9z')}{P('M3 12h10')}</>,
  emoji: <>{P('M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M5.5 6.5h.01M10.5 6.5h.01M5.5 9.5c1 1.2 2.4 1.2 5 0')}</>,
  space: <>{P('M2.5 6h11M2.5 10h11')}</>,
  center: <>{P('M2.5 4h11M4 8h8M2.5 12h11')}</>,
  color: <>{P('M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M8 5v6')}</>,
  bgcolor: <>{P('M3 3h10v10H3z', { strokeDasharray: '2 2' })}{P('M6 6h4v4H6z')}</>,
  size: <>{P('M4 5V3.5h8V5M8 3.5v9M6.5 12.5h3')}</>,
  shimmer: <>{P('M8 2v3M8 11v3M2 8h3M11 8h3M4.5 4.5l2 2M9.5 9.5l2 2M11.5 4.5l-2 2M6.5 9.5l-2 2')}</>,
  glitch: <>{P('M2.5 5h4l2 2H13.5M2.5 9h5l1-1.5h4M2.5 12h6')}</>,
  neon: <>{P('M8 3 2.5 13h11L8 3z')}{P('M8 7v3')}</>,
  grid: <>{P('M2.5 2.5h5v5h-5zM8.5 2.5h5v5h-5zM2.5 8.5h5v5h-5zM8.5 8.5h5v5h-5z')}</>,
  columns: <>{P('M2.5 3h4.5v10H2.5zM9 3h4.5v10H9z')}</>,
  row: <>{P('M2.5 4h4.5v8H2.5zM9 4h4.5v8H9z')}</>,
  stack: <>{P('M3 2.5h10v3.5H3zM3 7h10v3.5H3zM3 11.5h10V15H3z')}</>,
  card: <>{P('M2.5 3h11v10h-11z')}{P('M4.5 6h7M4.5 9h5')}</>,
  section: <>{P('M2.5 4h11M4 8h8M4 11.5h6')}</>,
  accordion: <>{P('M3 3.5h10v3H3zM3 9.5h10v3H3z')}{P('M9 5l1 1 1-1M9 11l1 1 1-1')}</>,
  spacerline: <>{P('M2.5 8h11M5 5v6M11 5v6')}</>,
  indentBlock: <>{P('M4 3h8v3H4zM4 9.5h8v3H4z')}{P('M2 7v2')}</>,
  panel: <>{P('M2.5 3h11v10h-11z')}{P('M2.5 6h11')}</>,
  button: <>{P('M3 5h10v6H3z')}{P('M6 8h4')}</>,
  input: <>{P('M2.5 5h11v6h-11z')}{P('M4.5 8h2')}</>,
  toggle: <>{P('M2.5 8a3 3 0 0 1 3-3h5a3 3 0 0 1 0 6h-5a3 3 0 0 1-3-3z')}{P('M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z')}</>,
  slider: <>{P('M2.5 8h11')}{P('M9 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z')}</>,
  select: <>{P('M2.5 4h11v4h-11z')}{P('M9 5.5l1.5 1.5L12 5.5M5 11h8')}</>,
  radio: <>{P('M4 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z')}{P('M4 8h2M9 5h4M9 8h4M9 11h4')}</>,
  checkbox: <>{P('M3 3.5h4v4H3zM3 8.5h4v4H3z')}{P('M4.5 5.5l1 1 1.5-2M10 6h3M10 11h3')}</>,
  timer: <>{P('M8 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z')}{P('M8 5.5V8l1.5 1.5M6 2h4')}</>,
  counter: <>{P('M4 3.5h8v9H4z')}{P('M8 5.5v3M6.5 7h3')}</>,
  rating: <>{P('M8 2.5 9.8 6l3.7.5-2.7 2.7.6 3.8L8 11.2 4.6 13l.6-3.8L2.5 6.5 6.2 6 8 2.5z')}</>,
  gauge: <>{P('M3 11a5 5 0 0 1 10 0')}{P('M8 11l2.5-3')}</>,
  spinner: <>{P('M8 2.5a5.5 5.5 0 1 1-3.9 1.6')}</>,
  battery: <>{P('M3 5h9v6H3zM12 7v2h1.5V7z')}{P('M5 7h2M5 9h4')}</>,
  screen: <>{P('M2.5 3h11v7h-11z')}{P('M5 13h6M8 10v3')}</>,
  clipboard: <>{P('M4 3h8v10H4z')}{P('M6 3V2h4v1M6 6h4M6 8.5h4')}</>,
  clipboardWrite: <>{P('M4 3h8v10H4z')}{P('M6 8h4M8 6v4')}</>,
  share: <>{P('M8 2.5v7M5.5 5 8 2.5 10.5 5')}{P('M3.5 8v4.5h9V8')}</>,
  vibrate: <>{P('M5 4h6v8H5z')}{P('M2.5 6v4M13.5 6v4')}</>,
  notify: <>{P('M8 3a3 3 0 0 0-3 3v3l-1.5 2h9L11 9V6a3 3 0 0 0-3-3z')}{P('M6.5 13h3')}</>,
  openApp: <>{P('M4 3h8v10H4z')}{P('M6.5 3v2M9.5 3v2M7 8l1.5 1.5L10 8')}</>,
  flashlight: <>{P('M5 2.5h6v3H5zM6 5.5v8h4v-8M7 8h2')}</>,
  wifi: <>{P('M2.5 6.5c3-3 8-3 11 0M4.5 9c2-2 5-2 7 0')}{P('M8 11.5h.01')}</>,
}

import iconStyles from './TurboIcons.module.css'

/** 动态图标：部分能力图标带轻量动画 */
const ANIMATED: Partial<Record<TurboFeatureId, string>> = {
  spinner: iconStyles.spin,
  shimmer: iconStyles.pulse,
  timer: iconStyles.spin,
  glow: iconStyles.pulse,
  neon: iconStyles.pulse,
  vibrate: iconStyles.wobble,
}

export const TurboFeatureIcon = ({ id, animated = false }: { id: TurboFeatureId; animated?: boolean }) => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={animated ? ANIMATED[id] : undefined}
  >
    {ICONS[id] ?? P('M8 3v10M3 8h10')}
  </svg>
)
