import { useEffect, useState } from 'react'
import { useSettings, readFontScale } from '../services/settings.js'

/**
 * 仿聊模式的主题：跟随应用设置里的主题偏好，
 * 也响应系统深浅色变化。
 */
export const useWechatTheme = (): 'light' | 'dark' => {
  const pref = useSettings((s) => s.themePreference)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // pref: 'light' | 'dark' | 'system'（跟随系统）
  if (pref === 'light') return 'light'
  if (pref === 'dark') return 'dark'
  return systemDark ? 'dark' : 'light'
}

export { readFontScale }
