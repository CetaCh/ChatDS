/**
 * 低版本 WebView 兼容补丁。
 * vivo Y31s（Android 11 / WebView 83.0.4103.106）缺少 Object.hasOwn（Chrome 93+）
 * 与 Array.prototype.at（Chrome 92+），会在首屏渲染时直接抛错导致白屏。
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

if (typeof (Object as any).hasOwn !== 'function') {
  Object.defineProperty(Object, 'hasOwn', {
    value: function hasOwn(obj: unknown, key: PropertyKey): boolean {
      if (obj === null || obj === undefined) {
        throw new TypeError('Cannot convert undefined or null to object')
      }
      return Object.prototype.hasOwnProperty.call(Object(obj), key)
    },
    configurable: true,
    writable: true,
  })
}

if (typeof (Array.prototype as any).at !== 'function') {
  Object.defineProperty(Array.prototype, 'at', {
    value: function at<T>(this: T[], n: number): T | undefined {
      const len = this.length >>> 0
      let k = Math.trunc(n) || 0
      if (k < 0) {
        k += len
      }
      if (k < 0 || k >= len) {
        return undefined
      }
      return this[k]
    },
    configurable: true,
    writable: true,
  })
}
