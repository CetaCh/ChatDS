import { create } from 'zustand'

/** 首次启动开箱引导：只在首次打开时出现一次，完成或跳过都写 localStorage 标记 */
const KEY = 'chat-demo:onboarded'

const readOnboarded = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return true
  }
}

type OnboardingState = { show: boolean }

export const useOnboarding = create<OnboardingState>(() => ({
  show: !readOnboarded(),
}))

export const finishOnboarding = () => {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* ignore */
  }
  useOnboarding.setState({ show: false })
}

/** 是否已引导过（给设置里"重新查看开箱引导"用） */
export const resetOnboarding = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  useOnboarding.setState({ show: true })
}
