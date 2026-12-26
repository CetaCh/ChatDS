/**
 * ChatDS Turbo 系统能力：时间、位置、天气、文件目录读写、摄像头。
 *
 * 涉及隐私/高危权限的能力（位置、目录、摄像头）不直接执行：
 * 先进入待确认队列，由 TurboOverlay 弹出确认框，用户同意后才会真正读取；
 * 拒绝则跳过该条指令。每条指令只询问一次。
 */
import { create } from 'zustand'

export type TurboPermissionKind = 'location' | 'file' | 'camera' | 'bluetooth'

/** 可勾选的资源项（例如允许共享的会话列表） */
export type TurboPermissionChoice = { id: string; label: string }

export type TurboPermissionRequest = {
  id: number
  kind: TurboPermissionKind
  /** 给用户看的说明 */
  detail: string
  /** 可选：让用户勾选要共享的项 */
  choices?: TurboPermissionChoice[]
  /** 执行函数；choices 存在时参数是用户选中的 id 列表 */
  run: (selected?: string[]) => Promise<void> | void
  /** 拒绝时的回调 */
  reject: () => void
}

type TurboSystemState = {
  pending: TurboPermissionRequest[]
  /** 最近一次结果提示 */
  result: string | null
  /** 免确认模式：调试里的统一测试使用，跳过弹窗直接执行 */
  bypassPermission: boolean
}

export const useTurboSystem = create<TurboSystemState>(() => ({
  pending: [],
  result: null,
  bypassPermission: false,
}))

/** 打开/关闭免确认模式（仅调试用）；关闭时清空残留请求 */
export const setTurboBypassPermission = (bypass: boolean) => {
  useTurboSystem.setState({ bypassPermission: bypass, ...(bypass ? {} : { pending: [] }) })
}

let seq = 0

/** 申请一次用户确认；同意后执行，拒绝则跳过 */
export const requestTurboPermission = (
  kind: TurboPermissionKind,
  detail: string,
  run: (selected?: string[]) => Promise<void> | void,
  reject: () => void = () => {},
  choices?: TurboPermissionChoice[]
) => {
  // 调试统一测试：免确认，直接执行
  if (useTurboSystem.getState().bypassPermission) {
    try {
      void Promise.resolve(run(choices?.map((c) => c.id))).catch(() => {})
    } catch {
      /* ignore */
    }
    return
  }
  seq += 1
  useTurboSystem.setState((state) => ({
    pending: [...state.pending, { id: seq, kind, detail, choices, run, reject }],
  }))
}

export const resolveTurboPermission = async (id: number, allow: boolean, selected?: string[]) => {
  const request = useTurboSystem.getState().pending.find((p) => p.id === id)
  if (!request) return
  useTurboSystem.setState((state) => ({
    pending: state.pending.filter((p) => p.id !== id),
  }))
  if (allow) {
    try {
      await request.run(selected)
    } catch (error) {
      useTurboSystem.setState({
        result: '执行失败：' + (error instanceof Error ? error.message : String(error)),
      })
    }
  } else {
    request.reject()
  }
}

/** 停止生成时：取消所有待确认的权限请求，避免工具一直挂着 */
export const cancelAllTurboPermissions = () => {
  const pending = useTurboSystem.getState().pending
  if (pending.length === 0) return
  useTurboSystem.setState({ pending: [] })
  for (const p of pending) {
    try {
      p.reject()
    } catch {
      /* ignore */
    }
  }
}

export const setTurboSystemResult = (result: string | null) =>
  useTurboSystem.setState({ result })

// ---------- 各能力实现 ----------

/** 当前日期时间（本地时区） */
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export const readCurrentTime = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${WEEKDAYS[d.getDay()]} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 通过浏览器读取位置 */
export const readLocation = (): Promise<{ lat: number; lon: number }> =>
  new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('当前环境不支持定位'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lon = pos.coords.longitude
        // 过滤明显无效的坐标（如 0,0 或超出范围）
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          reject(new Error('定位返回了无效坐标'))
          return
        }
        if (lat === 0 && lon === 0) {
          reject(new Error('定位返回了无效坐标（0,0）'))
          return
        }
        resolve({ lat, lon })
      },
      (err) => reject(new Error(err.message || '定位失败')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    )
  })

// WMO 天气代码 → 中文
const WEATHER_CODES: Record<number, string> = {
  0: '晴', 1: '大致晴朗', 2: '部分多云', 3: '阴',
  45: '雾', 48: '雾凇',
  51: '小毛毛雨', 53: '毛毛雨', 55: '大毛毛雨',
  56: '冻毛毛雨', 57: '强冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨',
  66: '冻雨', 67: '强冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒',
  80: '小阵雨', 81: '阵雨', 82: '强阵雨',
  85: '小阵雪', 86: '强阵雪',
  95: '雷阵雨', 96: '雷阵雨伴冰雹', 99: '强雷暴',
}

/** 查询天气：先用 Open-Meteo 的地理编码找到地点，再取当前天气 */
export const fetchWeather = async (place: string): Promise<string> => {
  const name = place.trim() || '北京'
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=zh&format=json`
  )
  if (!geoRes.ok) throw new Error('地点查询失败')
  const geo = (await geoRes.json()) as { results?: { latitude: number; longitude: number; name: string }[] }
  const hit = geo.results?.[0]
  if (!hit) throw new Error('找不到地点：' + name)
  const wRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`
  )
  if (!wRes.ok) throw new Error('天气查询失败')
  const w = (await wRes.json()) as {
    current?: { temperature_2m?: number; relative_humidity_2m?: number; weather_code?: number }
  }
  const cur = w.current
  if (!cur) throw new Error('天气数据为空')
  const desc = WEATHER_CODES[cur.weather_code ?? -1] ?? '未知天气'
  return `${hit.name}：${desc}，${cur.temperature_2m ?? '?'}°C，湿度 ${cur.relative_humidity_2m ?? '?'}%`
}

// ---------- 原生文件与摄像头桥 ----------

type NativeBridge = {
  listDir?: (id: string, path: string) => void
  readFile?: (id: string, path: string) => void
  writeFile?: (id: string, path: string, text: string) => void
  camera?: (id: string) => void
  heartRate?: (id: string) => void
  heartScan?: (id: string) => void
  heartBind?: (id: string, address: string, name: string) => void
  heartUnbind?: (id: string) => void
  heartReconnect?: () => void
  heartStatus?: (id: string) => void
  openBluetoothSettings?: () => void
  requestBluetoothPermission?: () => void
  companionPair?: (id: string) => void
}

const native = (): NativeBridge | undefined =>
  (window as unknown as { DSFC_NATIVE?: NativeBridge }).DSFC_NATIVE

type Callback = (ok: boolean, data: string) => void
const callbacks = new Map<string, Callback>()
let cbSeq = 0

const waitNative = (invoke: (id: string) => void): Promise<string> =>
  new Promise((resolve, reject) => {
    const id = `sys${++cbSeq}`
    const timer = window.setTimeout(() => {
      callbacks.delete(id)
      reject(new Error('操作超时'))
    }, 30000)
    callbacks.set(id, (ok, data) => {
      window.clearTimeout(timer)
      callbacks.delete(id)
      if (ok) resolve(data)
      else reject(new Error(data || '操作失败'))
    })
    invoke(id)
  })

// 原生回调入口（android-bridge.js 或 MainActivity 调用）
declare global {
  interface Window {
    __dsfcSysDone?: (id: string, ok: boolean, data: string) => void
    __dsfcHeartRate?: (id: string, ok: boolean, bpm: string) => void
  }
}

if (typeof window !== 'undefined') {
  window.__dsfcSysDone = (id: string, ok: boolean, data: string) => {
    callbacks.get(id)?.(ok, data)
  }
  window.__dsfcHeartRate = (id: string, ok: boolean, bpm: string) => {
    callbacks.get(id)?.(ok, bpm)
  }
}

export const listDirectory = async (path: string): Promise<string> => {
  const bridge = native()
  if (!bridge?.listDir) throw new Error('当前环境不支持读取目录')
  return waitNative((id) => bridge.listDir?.(id, path))
}

export const readFile = async (path: string): Promise<string> => {
  const bridge = native()
  if (!bridge?.readFile) throw new Error('当前环境不支持读取文件')
  return waitNative((id) => bridge.readFile?.(id, path))
}

export const writeFile = async (path: string, text: string): Promise<string> => {
  const bridge = native()
  if (!bridge?.writeFile) throw new Error('当前环境不支持写入文件')
  return waitNative((id) => bridge.writeFile?.(id, path, text))
}

export const takeCameraPhoto = async (): Promise<string> => {
  const bridge = native()
  if (!bridge?.camera) throw new Error('当前环境不支持摄像头')
  return waitNative((id) => bridge.camera?.(id))
}

export const readHeartRate = async (): Promise<string> => {
  const bridge = native()
  if (!bridge?.heartRate) throw new Error('当前环境不支持读取心率')
  return waitNative((id) => bridge.heartRate?.(id))
}

/** 扫描心率设备列表（JSON 数组文本） */
export const scanHeartDevices = async (): Promise<string> => {
  const bridge = native()
  if (!bridge?.heartScan) throw new Error('当前环境不支持扫描心率设备')
  return waitNative((id) => bridge.heartScan?.(id))
}

/** 绑定并连接心率设备，之后持续推送心率 */
export const bindHeartDevice = async (address: string, name: string): Promise<string> => {
  const bridge = native()
  if (!bridge?.heartBind) throw new Error('当前环境不支持绑定心率设备')
  return waitNative((id) => bridge.heartBind?.(id, address, name))
}

export const unbindHeartDevice = async (): Promise<string> => {
  const bridge = native()
  if (!bridge?.heartUnbind) throw new Error('当前环境不支持解绑心率设备')
  return waitNative((id) => bridge.heartUnbind?.(id))
}

export const reconnectHeartDevice = () => {
  native()?.heartReconnect?.()
}

/** 查询心率设备当前连接状态（connected / connecting / address / lastBpm） */
export const getHeartStatus = async (): Promise<{
  connected: boolean
  connecting: boolean
  address: string
  lastBpm: number
}> => {
  const bridge = native()
  if (!bridge?.heartStatus) return { connected: false, connecting: false, address: '', lastBpm: 0 }
  try {
    const json = await waitNative((id) => bridge.heartStatus?.(id))
    const parsed = JSON.parse(json) as { connected?: boolean; connecting?: boolean; address?: string; lastBpm?: number }
    return {
      connected: !!parsed.connected,
      connecting: !!parsed.connecting,
      address: parsed.address ?? '',
      lastBpm: parsed.lastBpm ?? 0,
    }
  } catch {
    return { connected: false, connecting: false, address: '', lastBpm: 0 }
  }
}

export const openBluetoothSettings = () => {
  native()?.openBluetoothSettings?.()
}

/** 通过 CompanionDeviceManager 发起配对：系统弹出「选择要由 ChatDS 管理的设备」 */
export const companionPair = async (): Promise<string> => {
  const bridge = native()
  if (!bridge?.companionPair) throw new Error('当前环境不支持系统设备管理')
  // 系统配对窗口可能被用户取消或回调丢失：加超时兜底，避免页面一直停在扫描中
  const timeout = new Promise<string>((resolve) =>
    window.setTimeout(() => resolve(''), 60000)
  )
  return Promise.race([waitNative((id) => bridge.companionPair?.(id)), timeout])
}

/** 申请蓝牙权限：系统弹出「选择要由 ChatDS 管理的设备」授权对话框 */
export const requestBluetoothPermission = (): Promise<boolean> =>
  new Promise((resolve) => {
    const bridge = native()
    if (!bridge?.requestBluetoothPermission) {
      resolve(false)
      return
    }
    const win = window as unknown as {
      __dsfcBluetoothPermission?: (ok: boolean) => void
    }
    win.__dsfcBluetoothPermission = (ok: boolean) => {
      win.__dsfcBluetoothPermission = undefined
      resolve(ok)
    }
    bridge.requestBluetoothPermission()
  })
