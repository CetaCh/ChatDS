/** 仿聊模式：本地模拟的联系人、朋友圈与个人资料（全部存本机） */
export type Profile = {
  /** 昵称 */
  name: string
  /** 头像（base64 data url 或空） */
  avatar: string
  /** 个性签名 */
  signature: string
  /** 自定义 ID，显示为账号 ID */
  wxid: string
  /** 地区 */
  region: string
}

export type MomentComment = {
  id: string
  author: string
  text: string
}

export type Moment = {
  id: string
  /** 发布者昵称，'me' 表示自己 */
  author: string
  authorAvatar: string
  text: string
  /** 图片（base64） */
  images: string[]
  /** 位置标签 */
  location?: string
  createdAt: number
  likes: string[]
  comments: MomentComment[]
}

export type Conversation = {
  id: string
  /** 对方昵称 */
  name: string
  avatar: string
  /** 绑定的角色卡 id（有则走角色人设的 AI） */
  characterId?: string
  /** 来自原生会话的引用 id（导入时不复制历史，只引用） */
  sourceSessionId?: string
  /** 最后一条消息预览 */
  preview: string
  /** 最后消息时间 */
  updatedAt: number
  unread: number
  /** 是否群聊 */
  isGroup: boolean
}

export type WechatMessage = {
  id: string
  conversationId: string
  /** me / other */
  from: 'me' | 'other'
  /** 群聊里的发送者名 */
  senderName?: string
  senderAvatar?: string
  text: string
  createdAt: number
  /** 系统消息（时间分隔、撤回提示） */
  system?: boolean
}
