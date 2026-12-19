/** 角色卡：可独立分享的虚拟角色定义 */
export type Character = {
  id: string
  /** 角色名 */
  name: string
  /** 一句话简介 */
  tagline: string
  /** 头像（data:image/... base64，或空） */
  avatar: string
  /** 人设/设定正文，会作为 system prompt 的一部分 */
  persona: string
  /** 开场白 */
  greeting: string
  /** 谈话风格提示，例如「简短」「古风」 */
  style: string
  /** 永久记忆：用户可随时补充，每轮都会带入上下文 */
  memory: string
  createdAt: number
  updatedAt: number
}

/** 分享包：单个角色或群组 */
export type SharePack = {
  v: 1
  type: 'char' | 'group'
  chars: Character[]
  group?: Group
}

/** 群组：多个角色在同一对话里轮流出场 */
export type Group = {
  id: string
  name: string
  /** 成员角色 id，按出场顺序 */
  memberIds: string[]
  /** 群组背景/共同场景 */
  scene: string
  createdAt: number
}
