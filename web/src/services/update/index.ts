/**
 * 版本检查：从仓库的 version.txt 读取最新版本信息。
 * 源文件格式（自定义 key:value 行）：
 *   version:Release 12.5
 *   version:code:88
 *   log_md:true
 *   dl_link:https://.../ChatDS-x.y.apk
 *   update_log:"> 第一行
 *   第二行"
 */

const RAW = 'https://raw.githubusercontent.com/CetaCh/ChatDS/main/version.txt'
/** 统一走 ghproxy 镜像：直连 raw 在部分网络下不可用，首次检查会卡在直连超时 */
const PROXIES = [
  'https://gh-proxy.com/',
  'https://gh-proxy.org/',
  'https://ghproxy.net/',
]

export type VersionInfo = {
  versionName: string
  versionCode: number
  /** 更新日志，log_md 为 true 时按 Markdown 渲染 */
  log: string
  logIsMarkdown: boolean
  downloadUrl: string
}

const parse = (text: string): VersionInfo | null => {
  const lines = text.split(/\r?\n/)
  let versionName = ''
  let versionCode = 0
  let logMd = false
  let link = ''
  const logLines: string[] = []
  let inLog = false

  for (const raw of lines) {
    const line = raw
    if (inLog) {
      // 多行日志以引号结尾
      if (/"\s*$/.test(line)) {
        logLines.push(line.replace(/"\s*$/, ''))
        inLog = false
      } else {
        logLines.push(line)
      }
      continue
    }
    if (line.startsWith('version:code:')) {
      versionCode = parseInt(line.slice('version:code:'.length).trim(), 10) || 0
    } else if (line.startsWith('version:')) {
      versionName = line.slice('version:'.length).trim()
    } else if (line.startsWith('log_md:')) {
      logMd = line.slice('log_md:'.length).trim() === 'true'
    } else if (line.startsWith('dl_link:')) {
      link = line.slice('dl_link:'.length).trim()
    } else if (line.startsWith('update_log:')) {
      const v = line.slice('update_log:'.length)
      if (v.startsWith('"')) {
        const rest = v.slice(1)
        if (rest.endsWith('"')) {
          logLines.push(rest.slice(0, -1))
        } else {
          logLines.push(rest)
          inLog = true
        }
      } else {
        logLines.push(v)
      }
    }
  }
  if (!versionName && !versionCode) return null
  return {
    versionName,
    versionCode,
    log: logLines.join('\n').trim(),
    logIsMarkdown: logMd,
    downloadUrl: link,
  }
}

/** 依次尝试直连和镜像，任一成功即返回 */
export const fetchLatestVersion = async (signal?: AbortSignal): Promise<VersionInfo> => {
  // 先走镜像，最后才回退直连（镜像都失败时再试一次）
  const targets = [...PROXIES.map((p) => p + RAW), RAW]
  let lastError: unknown = null
  for (const url of targets) {
    try {
      const res = await fetch(url, { signal, cache: 'no-store' })
      if (!res.ok) {
        lastError = new Error('HTTP ' + res.status)
        continue
      }
      const text = await res.text()
      const info = parse(text)
      if (info) return info
      lastError = new Error('格式无法解析')
    } catch (e) {
      lastError = e
    }
  }
  throw lastError ?? new Error('无法获取版本信息')
}

/** 比较版本码，判断是否有更新 */
export const isNewer = (latest: VersionInfo, currentCode: number) =>
  latest.versionCode > currentCode
