interface Sample {
  delta: number
  changed: boolean
  volume: number
  system?: number
  gain?: number
  buffering: boolean
  playing: boolean
  failed: boolean
}

export function diagnose(s: Sample) {
  if (s.changed) return '检测期间播放任务变化，请重试'
  const notes: string[] = []
  if (s.system === 0) notes.push('系统媒体静音，请调高媒体音量')
  if (s.volume === 0 || s.gain === 0) notes.push('播放器静音，请检查应用音量')
  if (s.failed) notes.push('播放失败，请查看最近事件')
  else if (s.buffering) notes.push('正在连接或缓冲，请检查网络和音源')
  else if (!s.playing) notes.push('播放器未在播放')
  else if (s.delta < 0) notes.push('进度回退，请重试')
  else if (s.delta <= 0.1) notes.push('原生播放器显示播放中，但进度停滞')
  else {
    notes.push('播放器进度推进 ' + s.delta.toFixed(1) + ' 秒')
    if (notes.length === 1) notes.push('进度不能确认实际出声。若仍无声，请检查媒体输出设备和音频焦点')
  }
  return notes.join('\n')
}
