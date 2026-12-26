import type { CreateMessageRequest, MessageStreamEvent } from './types.js'

/**
 * OpenAI 兼容协议 → Anthropic 消息协议的适配层。
 * 请求体改成 /chat/completions 的格式，SSE 响应逐块翻译回 message_* 事件，
 * 这样上层（store / 渲染）完全不用区分供应商。
 */

type OAIMessage = { role: 'system' | 'user' | 'assistant'; content: string }

/** Anthropic 请求体 → OpenAI chat/completions 请求体 */
export const toOpenAIRequest = (
  body: CreateMessageRequest,
  model: string,
  stream: boolean
): Record<string, unknown> => {
  const messages: OAIMessage[] = []
  if (body.system) messages.push({ role: 'system', content: body.system })
  for (const m of body.messages) {
    // content 可能是字符串或内容块数组，统一压平为文本
    let text = ''
    if (typeof m.content === 'string') {
      text = m.content
    } else {
      for (const block of m.content) {
        if (block.type === 'text') text += block.text
      }
    }
    if (text) messages.push({ role: m.role, content: text })
  }
  return {
    model,
    messages,
    stream,
    ...(stream ? { stream_options: { include_usage: true } } : {}),
    ...(body.reasoning_effort ? { reasoning_effort: body.reasoning_effort } : {}),
    ...(body.max_tokens ? { max_tokens: body.max_tokens } : {}),
  }
}

/** 把 OpenAI 的 chunk 翻译成 Anthropic 事件 */
export const openAIToAnthropicEvents = function* (
  chunk: Record<string, unknown>,
  state: { started: boolean; index: number; id: string }
): Generator<MessageStreamEvent> {
  if (!state.started) {
    state.started = true
    yield {
      type: 'message_start',
      message: { id: state.id, model: String(chunk.model ?? ''), usage: undefined },
    }
    yield {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'text', text: '' },
    }
    state.index = 0
  }
  const choices = chunk.choices
  if (Array.isArray(choices) && choices.length) {
    const choice = choices[0] as {
      delta?: { content?: string }
      finish_reason?: string | null
    }
    const text = choice.delta?.content
    if (text) {
      yield {
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'text_delta', text },
      }
    }
    if (choice.finish_reason) {
      yield { type: 'content_block_stop', index: 0 }
      const usage = chunk.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined
      yield {
        type: 'message_delta',
        delta: {
          stop_reason: choice.finish_reason === 'length' ? 'max_tokens' : 'end_turn',
        },
        usage: usage
          ? {
              input_tokens: usage.prompt_tokens ?? 0,
              output_tokens: usage.completion_tokens ?? 0,
            }
          : undefined,
      } as MessageStreamEvent
      yield { type: 'message_stop' }
    }
  } else if (chunk.usage) {
    // 只有 usage 的末尾帧：收尾
    yield { type: 'content_block_stop', index: 0 }
    yield { type: 'message_stop' } as MessageStreamEvent
  }
}
