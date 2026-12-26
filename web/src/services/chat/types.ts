import type { TranslationMessage } from '../../i18n/index.js'
import type { ApiErrorKind } from '../api/client.js'
import type {
  ChatModel,
  MessageUsage,
  ServerToolBlock,
  StopDetails,
  StopReason,
  TextCitation,
} from '../api/types.js'

/**
 * 消息附件。id 是本地标识（IndexedDB files 表的主键，原件按它存储，所有引用同一 id 的消息共用一份），
 * 导入的附件沿用导出产物里的文件 ID；本地没有原件的附件只展示文件名，不进入请求。
 * serverId 是 Files API 返回的 file_id，导入的数据或尚未上传成功的文件为 null，发送前补传。
 */
export type FileAttachment = {
  id: string
  serverId: string | null
  name: string
  size: number
  /** 附件类别；导入时沿用归档的 is_image，不由 MIME 识别结果决定。 */
  isImage: boolean
  /** 具体 MIME；导入时没有原件或无法识别的为空字符串，不影响图片身份。 */
  mimeType: string
  /** 当前 serverId 对应的上传图片已确认符合长边限制。旧记录缺少此字段。 */
  imageSizeChecked?: boolean
}

/** 本地消息的分支关系；字段缺省时按线性消息列表处理。 */
type MessageBranch = {
  parentId?: string | null
  /** 当前选中的下一条消息；切换版本时保留每条分支原有的选择。 */
  selectedChildId?: string
}

export type UserMessage = MessageBranch & {
  id: string
  role: 'user'
  content: string
  files: FileAttachment[]
  createdAt: number
  /** 语音消息：音频存在本地 files 表（不上传服务端），文字内容为转写结果 */
  voice?: { fileId: string; duration: number }
}

/** 思考块：thinking_delta 累积，签名随 signature_delta 到达；历史轮次的思考服务端会丢弃，不回传 */
export type ThinkingPart = {
  type: 'thinking'
  thinking: string
  signature?: string
  /** content_block_start 的时间；没有事件时间的历史块缺省 */
  startedAt?: number
  /** content_block_stop（或回复结束）的时间 */
  endedAt?: number
  /** 仅有耗时、没有事件时间时保存秒数。 */
  elapsedSeconds?: number
}

/** 文本块：text_delta 累积，citations_delta 追加引用 */
export type TextPart = {
  type: 'text'
  text: string
  citations?: TextCitation[]
  /** 服务端提示文案，仅用于展示，不作为模型回答参与上下文或续写。 */
  isTemplate?: boolean
}

/** 服务端工具调用与结果块按协议原样保存；历史请求只回传 read_link 调用与结果 */
export type ReplyBlock = ThinkingPart | TextPart | ServerToolBlock

/** Client-side Turbo tool execution step (recorded for display) */
export type ToolStep = {
  id: string
  name: string
  args: string
  status: 'running' | 'done' | 'error' | 'denied'
  result?: string
}

/**
 * pending：已发出请求，还没收到事件；streaming：正在接收；
 * done：收到 message_stop；stopped：用户停止或页面关闭；error：请求或流出错
 */
export type ReplyStatus = 'pending' | 'streaming' | 'done' | 'stopped' | 'error'

export type AssistantMessage = MessageBranch & {
  id: string
  role: 'assistant'
  /** 群组对话里这条回复的角色 id；普通对话/单角色会话不设置 */
  speakerId?: string
  createdAt: number
  /** 未记录模型时为 null，续写使用当前默认模型。 */
  model: ChatModel | null
  /** 请求时是否开启深度思考 */
  thinking?: boolean
  /** 请求时是否声明 deepseek_web_search；关闭时仍声明 deepseek_read_url */
  search?: boolean
  /** 本轮请求的系统信息快照；各回答版本独立保存，续写沿用。历史消息中缺省的快照保持为空。 */
  latestReminder?: string
  /** 是否允许作为续写前缀；仍需满足回复状态与内容限制。 */
  prefix: boolean
  status: ReplyStatus
  /** 可识别的内容块按接收顺序排列；续写产生的块追加在已有块之后 */
  blocks: ReplyBlock[]
  stopReason?: StopReason
  stopDetails?: StopDetails
  /** 流在 message_stop 之前被截断，但已收到结束原因：内容可能不完整 */
  truncated?: boolean
  /** Turbo 客户端工具执行记录（按发生顺序） */
  toolSteps?: ToolStep[]
  /** 最近一次请求的用量，续写后更新 */
  usage?: MessageUsage
  /** 回放结束时间（用于估算输出速度） */
  finishedAt?: number
  error?: {
    /** upload：发送前补传附件失败，请求没有发出 */
    kind: ApiErrorKind | 'upload'
    message: string
    status?: number
    localMessage?: TranslationMessage
    /** 仅 upload：重新上传是否可能成功（网络、限流、服务端繁忙）；过大、格式不支持为 false */
    retryable?: boolean
  }
}

export type Message = UserMessage | AssistantMessage

/** 沉浸模式的一个状态条目 */
export type ImmersiveField = { label: string; value: string }

/** 沉浸模式：角色状态卡片内容 + 回溯快照（每次修改前压入） */
export type ImmersiveState = {
  fields: ImmersiveField[]
  /** 历史快照（最多保留一定数量），用于回溯 */
  history: ImmersiveField[][]
}

/** 剧情模式的一个选项 */
export type StoryChoice = { id: string; text: string; source: 'ai' | 'user' }

/** 剧情模式状态：背景图与立绘（dataURL 持久化在本地）、当前场景、选项 */
export type StoryState = {
  background?: string
  sprites: { id: string; name: string; dataUrl: string }[]
  choices: StoryChoice[]
  scene?: string
  history: { scene?: string; choices: StoryChoice[]; background?: string }[]
}

export type Session = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /** 包含所有分支的消息，按创建顺序存储。 */
  messages: Message[]
  /** undefined 表示线性消息列表；null 表示空会话。 */
  rootMessageId?: string | null
  /** Enhance 场景（会话级）；undefined 表示未启用 */
  enhance?: string
  /** ChatDS Turbo 会话级开关：true/false 覆盖全局，undefined 跟随全局 */
  turbo?: boolean
  /** 沉浸模式：AI 角色状态卡片（姓名/情绪/时间/位置等）与历史快照 */
  immersive?: ImmersiveState
  /** 沉浸模式开关 */
  immersiveEnabled?: boolean
  /** 剧情模式：背景/立绘、选项、场景状态与历史快照 */
  story?: StoryState
  /** 剧情模式开关 */
  storyEnabled?: boolean
  /** 剧情世界观扩展（用户可编辑的世界观设定， appended 到系统提示） */
  worldView?: string
}

/** 会话列表元数据；消息只在打开会话时加载。 */
export type SessionSummary = Pick<Session, 'id' | 'title' | 'createdAt' | 'updatedAt'> & {
  enhance?: string
  turbo?: boolean
}

/** 显式提取字段，避免将完整会话的消息带进列表。 */
export const toSessionSummary = (session: SessionSummary): SessionSummary => ({
  id: session.id,
  title: session.title,
  createdAt: session.createdAt,
  updatedAt: session.updatedAt,
  ...(session.enhance ? { enhance: session.enhance } : {}),
  ...(session.turbo !== undefined ? { turbo: session.turbo } : {}),
})
