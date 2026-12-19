import { create } from 'zustand'
import { playBack, playEnter, resetNav } from './anim.js'

const MODE_KEY = 'chat-demo:wechat-mode'

const readMode = (): boolean => {
  try {
    return localStorage.getItem(MODE_KEY) === 'true'
  } catch {
    return false
  }
}

/** 仿聊模式：开启后整体切换到聊天气泡界面，原生界面保留可随时切回 */
export const useWechatMode = create<{ on: boolean }>(() => ({ on: readMode() }))

export type Tab = 'chats' | 'contacts' | 'discover' | 'me'

type WechatUi = {
  tab: Tab
  /** 打开的会话 id，null 表示在列表 */
  openChatId: string | null
  /** 朋友圈全屏页 */
  momentOpen: boolean
  /** 个人资料编辑 */
  profileOpen: boolean
  /** 发布朋友圈 */
  composerOpen: boolean
  /** 通讯录里的子页面 */
  contactSub: 'new' | 'groups' | 'tags' | 'official' | null
  /** 搜索 */
  searchOpen: boolean
  /** 导入原生会话 */
  importOpen: boolean
}

const INITIAL: WechatUi = {
  tab: 'chats',
  openChatId: null,
  momentOpen: false,
  profileOpen: false,
  composerOpen: false,
  contactSub: null,
  searchOpen: false,
  importOpen: false,
}

export const useWechatUi = create<WechatUi>(() => ({ ...INITIAL }))

export const setWechatMode = (on: boolean) => {
  try {
    localStorage.setItem(MODE_KEY, on ? 'true' : 'false')
  } catch {
    /* ignore */
  }
  // 每次进入 / 退出都复位动画与页面状态，避免残留
  resetNav()
  useWechatUi.setState({ ...INITIAL })
  useWechatMode.setState({ on })
}

/** 只切换页签：同时清掉所有子页面 */
export const gotoTab = (tab: Tab) => {
  resetNav()
  useWechatUi.setState({ ...INITIAL, tab })
}

/** 进入会话：推入动画 */
export const gotoChat = (openChatId: string | null) => {
  if (openChatId) playEnter()
  else playBack()
  useWechatUi.setState({ openChatId })
}

const pop = (patch: Partial<WechatUi>) => {
  playBack()
  useWechatUi.setState(patch)
}
const push = (patch: Partial<WechatUi>) => {
  playEnter()
  useWechatUi.setState(patch)
}

export const openMoments = () => push({ momentOpen: true, tab: 'discover' })
export const closeMoments = () => pop({ momentOpen: false })
export const openComposer = () => push({ composerOpen: true })
export const closeComposer = () => pop({ composerOpen: false })
export const openProfile = () => push({ profileOpen: true })
export const closeProfile = () => pop({ profileOpen: false })
export const openContactSub = (contactSub: WechatUi['contactSub']) => {
  if (contactSub) playEnter()
  else playBack()
  useWechatUi.setState({ contactSub })
}
export const openSearch = () => push({ searchOpen: true })
export const closeSearch = () => pop({ searchOpen: false })
export const openImport = (v: boolean) => (v ? push({ importOpen: true }) : pop({ importOpen: false }))

/**
 * 处理返回：有子页面就退一层，否则回到消息页，最外层返回 false 交给原生退出。
 * 返回 true 表示已经消费了这次返回，原生不应退出应用。
 */
export const handleBack = (): boolean => {
  if (!useWechatMode.getState().on) return false
  const st = useWechatUi.getState()

  // 全屏页：先播退出动画，动画结束再切状态
  const hasFull = st.composerOpen || st.profileOpen || st.searchOpen || st.momentOpen
    || st.importOpen || st.contactSub || st.openChatId
  if (hasFull) {
    if (backing) return true
    backing = true
    playBack()
    window.setTimeout(() => {
      backing = false
      const cur = useWechatUi.getState()
      if (cur.composerOpen) closeComposer()
      else if (cur.profileOpen) closeProfile()
      else if (cur.searchOpen) closeSearch()
      else if (cur.importOpen) openImport(false)
      else if (cur.momentOpen) closeMoments()
      else if (cur.contactSub) openContactSub(null)
      else if (cur.openChatId) gotoChat(null)
    }, 280)
    return true
  }

  if (st.tab !== 'chats') { gotoTab('chats'); return true }
  setWechatMode(false)
  return true
}

/** 防止连按返回同时触发多次动画 */
let backing = false
