import { create } from 'zustand'

/**
 * 导入进度：提升到全局，这样关闭设置面板后进度条依然可见，
 * 导入结束（无论成功失败）后自动清空。
 */
export type ImportProgress = {
  phase: 'downloading' | 'parsing'
  percent: number
} | null

export const useImportProgress = create<{ progress: ImportProgress }>(() => ({
  progress: null,
}))

export const setImportProgress = (progress: ImportProgress) =>
  useImportProgress.setState({ progress })
