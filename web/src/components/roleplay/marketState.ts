import { create } from 'zustand'

/** 角色卡市场打开状态：全局，避免放在侧边栏里随抽屉卸载而丢失 */
export const useMarket = create<{ open: boolean }>(() => ({ open: false }))

export const openMarket = () => useMarket.setState({ open: true })
export const closeMarket = () => useMarket.setState({ open: false })
