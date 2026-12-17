export const events: string[] = []
export function trace(stage: string, error?: unknown) {
  const msg = String(error ?? '')
  const reason = /timeout|timed out/i.test(msg) ? '超时' : /network|connect|offline/i.test(msg) ? '网络异常' : /decode|format/i.test(msg) ? '解码异常' : /init failed/.test(msg) ? '初始化失败' : msg.match(/\b[45]\d{2}\b/)?.[0] ?? '失败'
  events.unshift(new Date().toTimeString().slice(0, 8) + '  ' + stage + (error == null ? '' : ' · ' + reason))
  events.splice(40)
}
