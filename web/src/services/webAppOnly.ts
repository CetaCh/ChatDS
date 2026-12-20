/**
 * 网页版：App 独占功能只保留入口外壳，点开统一提示下载 App 版。
 * 这里集中放文案与提示动作，避免各处各写一份。
 */
import { showToast } from '../components/base/toastState.js'

/** App 版下载页（GitHub Release 页），网页版提示里的链接 */
export const APP_DOWNLOAD_URL = 'https://github.com/CetaCh/ChatDS/releases/latest'

/** 网页版里 App 独占功能的统一提示 */
export const showAppOnlyToast = () => {
  showToast({
    key: 'webAppOnlyHint',
    link: { href: APP_DOWNLOAD_URL, key: 'webAppDownload' },
  })
}

/** 网页版构建标记 */
export const WEB_ONLY = (() => {
  try {
    return typeof __WEB_ONLY__ === 'boolean' ? __WEB_ONLY__ : false
  } catch {
    return false
  }
})()
