import type { RemoteCard } from './remoteCards.js'

/**
 * 个性化推荐：不调用模型，用本地关键词画像给远程角色卡打分。
 * 画像来源：已拥有角色的标签/简介 + 最近会话标题与消息文本。
 */

/** 从文本里抽取的“兴趣词”（中文两字词 + 英文单词，过滤常见停用词） */
const STOP = new Set([
  '你好', '我们', '什么', '这个', '那个', '可以', '没有', '就是', '因为', '所以', '但是',
  '如果', '还是', '已经', '现在', '然后', '这样', '那样', '知道', '觉得', '一个', '一下',
  '帮我', '请你', '谢谢', '是的', '不是', '好的', '可以吗', '能不能',
])

export type InterestProfile = {
  /** 关键词 -> 权重 */
  weights: Map<string, number>
  /** 画像说明，用于在推荐页显示来源 */
  sources: string[]
}

/** 统计文本里的二元词频（中文按 2 字滑窗，英文按单词） */
const tokenize = (text: string): string[] => {
  const out: string[] = []
  const lc = text.toLowerCase()
  // 英文单词
  for (const m of lc.matchAll(/[a-z][a-z0-9]{2,}/g)) {
    out.push(m[0])
  }
  // 中文：按非汉字切分后 2 字滑窗
  for (const seg of lc.split(/[^\u4e00-\u9fa5]+/)) {
    if (!seg) continue
    if (seg.length === 1) {
      const w = seg
      if (!STOP.has(w)) out.push(w)
      continue
    }
    for (let i = 0; i < seg.length - 1; i += 1) {
      const w = seg.slice(i, i + 2)
      if (!STOP.has(w)) out.push(w)
    }
  }
  return out
}

/** 构建兴趣画像：来自已拥有角色 + 最近会话 */
export const buildInterestProfile = (input: {
  /** 已有角色的标签与简介 */
  ownedTexts: string[]
  /** 最近会话的标题与用户消息文本 */
  sessionTexts: string[]
}): InterestProfile => {
  const weights = new Map<string, number>()
  const bump = (text: string, weight: number) => {
    for (const w of tokenize(text)) {
      weights.set(w, (weights.get(w) ?? 0) + weight)
    }
  }
  input.ownedTexts.forEach((x) => bump(x, 3))
  input.sessionTexts.forEach((x) => bump(x, 1))
  const sources: string[] = []
  if (input.ownedTexts.length > 0) sources.push(`已拥有的 ${input.ownedTexts.length} 个角色`)
  if (input.sessionTexts.length > 0) sources.push(`${input.sessionTexts.length} 条最近对话`)
  return { weights, sources }
}

/** 给单张卡打分：命中关键词权重 + 标签/简介/人设文本命中 */
export const scoreCard = (card: RemoteCard, profile: InterestProfile): number => {
  const text = [
    card.name,
    card.tagline,
    card.title,
    card.persona,
    card.greeting,
    card.style,
    (card.tags || []).join(' '),
  ]
    .join(' ')
    .toLowerCase()
  let score = 0
  for (const tag of card.tags || []) {
    const w = profile.weights.get(tag.toLowerCase())
    if (w) score += w * 2
  }
  for (const [word, weight] of profile.weights) {
    if (text.includes(word)) score += weight
  }
  return score
}

/** 返回按分数排序的推荐卡（过滤掉 0 分的） */
export const recommendCards = (cards: RemoteCard[], profile: InterestProfile, limit = 30): RemoteCard[] => {
  if (profile.weights.size === 0) return []
  return cards
    .map((card) => ({ card, score: scoreCard(card, profile) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.card)
}
