import './app/polyfills.js'
import { installFlexGapPatch } from './app/flexGapPatch.js'
import { createRoot } from 'react-dom/client'
import { App } from './app/App.js'
import { ErrorBoundary } from './app/ErrorBoundary.js'
import { setupTheme } from './app/theme.js'
import { applyStoredFontScale } from './services/settings.js'
import { watchSystemBarColor } from './services/skin.js'
import { setupInsets } from './app/insets.js'
import { installHapticFeedback } from './services/haptics.js'
import { ensureKatex } from './services/markdown/katex.js'
if (__INTERNAL_BUILD__) {
  // 内部构建才启用 WeUI 视觉；Release 不引入 WeUI 样式
  void import('weui/dist/style/weui.css')
}
import './app/theme.css'
import './app/appearance.css'
import './app/global.css'

ensureKatex()
setupInsets()
installHapticFeedback()
installFlexGapPatch()
setupTheme()
applyStoredFontScale()
watchSystemBarColor()

createRoot(document.getElementById('root') as HTMLElement).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)
