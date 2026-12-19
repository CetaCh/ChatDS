/**
 * 系统返回键的层栈：
 * 弹层（设置、选择器、语音选择、弹窗等）打开时入栈，返回键先关最上层；
 * 栈空时才交给页面（回会话列表）或原生（再按一次退出）。
 */
type Handler = () => void

const stack: Handler[] = []

/** 入栈一个「返回键关闭」处理器，返回注销函数 */
export const pushBack = (handler: Handler): (() => void) => {
  stack.push(handler)
  return () => {
    const i = stack.lastIndexOf(handler)
    if (i >= 0) stack.splice(i, 1)
  }
}

/** 弹出栈顶并执行；返回 true 表示已被某层消费 */
export const popBack = (): boolean => {
  const handler = stack[stack.length - 1]
  if (!handler) return false
  stack.pop()
  try {
    handler()
  } catch {
    /* ignore */
  }
  return true
}

export const hasBackLayer = () => stack.length > 0
